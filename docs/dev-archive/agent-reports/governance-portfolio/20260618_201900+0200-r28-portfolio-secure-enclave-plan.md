# Implementation Plan — Agent PORTFOLIO / Secure-Enclave Token System (R28 third check)

Branch: `governance-rules` @ 291758a4 · GOVERNANCE-RULES v4.0.2 · 2026-06-18

## 0. What R28 asks for, and what exists today

R28.2 mandates a **three-check** authz path for every agent API operation:
1. **AID identity** — already implemented (`lib/agent-auth.ts` resolves `agentId`).
2. **TITLE privilege** — already implemented (`lib/authorization.ts::authorize()` + `gate0Auth` in `services/element-management-service.ts`).
3. **Portfolio token** (NEW) — "when the operation requires approval, the presence in the agent's **portfolio** (a server-stored secure enclave, per agent, holding approval + mandate tokens) of the required **approval/mandate token** issued by the MANAGER or the (own-team) COS."

**VERIFIED ✓ check #3 does not exist.** `grep -rniE "mandate|portfolio|approval.token"` over `lib services app/api` returns only incidental matches (a comment in `sessions-service.ts:686`, the verb "approve" in transfers). There is **no** portfolio store, **no** mandate/approval token type, **no** third gate. This is greenfield.

**Architectural mirror to copy: `lib/ibct-scope-check.ts`.** It is the exact shape the third check should take — a `(ctx, operation) => string | null` pure helper, consumed inside `element-management-service.ts` immediately after `gate0Auth`. The portfolio check slots in beside it at `services/element-management-service.ts:2880-2887` (the `G00b: IBCT scope enforcement` block in `ChangePlugin`, replicated across every Change*/Create*/Delete* gate0 region). This is the single most important finding: **the insertion point and the contract already have a working precedent.**

### Existing token infra to reuse (don't reinvent)
- `lib/aid-token.ts` — opaque token issuance (`aim_tk_*`), SHA256-hashed at rest, `withLock('governance-tokens')` atomic file writes, in-memory cache w/ 5s TTL + `Map` index (`O(1)` constant-time lookup), `revokeTokensForAgent()`, `cleanupExpiredTokens()`, prune-on-load. **This is the template for the portfolio store.**
- `lib/signed-ledger.ts` + `lib/ledger-emit.ts` — append-only blake2b hash chain, host-key Ed25519 signatures, per-op `authAction/authAgentId/authActor` fields (canonicalize omit-when-absent), `registryLedger.append(op, path, diff, opts)`. R33/R34 recovery substrate.
- `lib/file-lock.ts::withLock` / `acquireLock`, `statePath()` from `lib/ecosystem-constants.ts` (resolves `~/.aimaestro/<dir>`), `lib/host-keys.ts::signHostAttestation` (Ed25519 host signing).

---

## 1. Data model — token shape, store, types

### 1.1 New type module `types/portfolio.ts` (NEW)
```ts
export type PortfolioTokenKind = 'approval' | 'mandate'

// approval = one specific privileged op (e.g. one CreateAgent); mandate = standing
// authority over a SCOPE for a window (e.g. team-creation mandate per R30.1/R30.2).
export interface PortfolioToken {
  token_id: string            // ulid/uuid — public handle (revocation, audit, ledger ref)
  kind: PortfolioTokenKind
  subject_agent_id: string    // the agent the token EMPOWERS (portfolio owner)
  // What the token authorizes. Reuse the IBCT "resource:action" grammar so the
  // verifier can share normalization with ibct-scope-check.ts.
  scope: string               // e.g. 'agent:create', 'team:manage', 'team:create-mandate'
  // Optional narrowing — approval tokens may pin a single target.
  target_agent_id?: string | null
  target_team_id?: string | null
  // Issuer provenance (R28.2: MANAGER or own-team COS only).
  issuer_agent_id: string
  issuer_title: 'manager' | 'chief-of-staff'
  issuer_team_id?: string | null   // for COS issuers, the team the mandate is scoped to
  // Lifecycle.
  uses_remaining: number | null    // approval: 1 (one-shot); mandate: null (unlimited within window)
  issued_at: string                // ISO 8601
  expires_at: string | null        // mandates: a TTL; approvals: short (e.g. 1h) or null
  // Crypto binding — see §2.
  issuer_sig: string               // Ed25519 over canonical(token minus issuer_sig)
  ledger_seq: number | null        // seq of the 'issue_portfolio_token' ledger entry (R34 anchor)
  status: 'active' | 'consumed' | 'revoked' | 'expired'
}

export interface AgentPortfolio {
  agent_id: string
  tokens: PortfolioToken[]
  updated_at: string
}
```
Add `'issue_portfolio_token' | 'consume_portfolio_token' | 'revoke_portfolio_token'` to `LedgerOp` in **`types/ledger.ts:18`** (the union is forward-compatible per its own header comment — old binaries still verify unknown ops).

### 1.2 Storage layout
**Per-agent files under the agent store**, mirroring how `governance-tokens/active-tokens.json` lives under `statePath('governance-tokens')`:
```
~/.aimaestro/agents/portfolios/<subject_agent_id>.json   # AgentPortfolio (mode 0o600, dir 0o700)
```
**Decision: separate dir, NOT `agent.metadata`.** Rationale: (a) `agent.metadata` is `AgentMetadata` (`types/agent.ts:173`) round-tripped through every `saveAgents()` / `ChangeName` / `ChangeClient` pipeline — co-locating security tokens there risks accidental copy/leak during agent mutations and conflates the immutable-identity surface (R26) with revocable grants; (b) a dedicated dir gets its own `withLock('portfolios')` lane, independent cache, and independent backup; (c) keeps the registry diff clean (a token issue must NOT show up as an agent-record change in the registry ledger).

### 1.3 New store module `lib/portfolio-store.ts` (NEW) — clone `aid-token.ts` patterns
Functions (all `withLock('portfolios')` for writes, cached read with short TTL):
- `loadPortfolio(agentId): AgentPortfolio` — prune expired + consumed-with-no-uses on load.
- `issueToken(token: PortfolioToken): Promise<void>` — atomic append.
- `findActiveTokens(subjectAgentId): PortfolioToken[]` — read path.
- `consumeToken(tokenId): Promise<boolean>` — decrement `uses_remaining`; flip to `consumed` at 0 (one-shot approvals).
- `revokeToken(tokenId): Promise<number>` and `revokeTokensForSubject(agentId)` / `revokeTokensFromIssuer(issuerId)` — R28 revocation (see §6).
- `cleanupExpiredPortfolioTokens(): Promise<number>` — cron GC (wire into existing token-cleanup schedule alongside `cleanupExpiredTokens`).

---

## 2. Token signing (crypto binding)

**Sign with the host key, NOT the issuer's AID key.** The host already owns the trust root for the signed ledger (`lib/host-keys.ts::signHostAttestation`, `getHostPublicKeyHex`). The server *is* the issuer-of-record — it verified the issuer's AID + title before minting. Minting a token signed by the host key means verification is a single `verifyWithCurrentOrPrevious(canon, sig)` (same path the ledger uses, key-rotation-aware via `lib/key-rotation.ts`). This also makes R33 recovery trivial: the host can re-sign on replay because it holds the key.

- `canonical(token)` = deterministic JSON of every field except `issuer_sig` + `ledger_seq` + `status` (those are post-issue mutations). Reuse the omit-when-absent discipline from `signed-ledger.ts::canonicalize`.
- `issuer_sig = signHostAttestation(canonical(token))`.
- At verify time the server still re-checks `issuer_agent_id`'s **current** title (do NOT trust the embedded `issuer_title` alone — a demoted MANAGER's old tokens must die; see §6 revocation-on-demotion).

**Rejected alternative:** issuer-AID-key signatures. Would require persisting/looking up the issuer's public key at every verify, breaks if the issuer agent is deleted, and duplicates the host-attestation machinery for no security gain (the server is already the mint authority).

---

## 3. Issuance API — who may mint

### 3.1 New route `app/api/agents/[id]/portfolio/route.ts` (NEW)
`[id]` = **subject** (the agent being empowered). **Quote the path in every `git add`** (`git add "app/api/agents/[id]/portfolio/route.ts"`) — shell glob-eats `[id]`.

- **`POST`** — issue a token. Body: `{ kind, scope, target_agent_id?, target_team_id?, ttl_seconds?, uses? }`.
- **`GET`** — list the subject's active tokens (subject itself, its issuer, or system-owner may read; per the `auth.agentId && auth.agentId !== id` idiom widened to "self OR issuer OR system-owner").
- **`DELETE`** (with `?token_id=`) — revoke (issuer or system-owner only).

### 3.2 Issuance authority gate (the mint guard) — new `lib/portfolio-issue-guard.ts`
`canIssue(authContext, body): { ok: boolean; reason?: string }`:
- Caller must be **MANAGER** (any subject) **or CHIEF-OF-STAFF of the subject's own team** (R28.2). Resolve caller title from `authContext.governanceTitle` (already fresh per `resolveGovernanceContext`); resolve subject team via `resolveTeamId`.
- **COS scope ceiling (R30):** a COS may mint `mandate` tokens ONLY for its own team's members and ONLY for `MEMBER`-class operations; a COS may **not** mint `team:create-mandate` or `agent:create` for non-members. Encode as an issuer→allowed-scope matrix.
- **MANAGER alone** may mint the `team:create-mandate` (R29.1/R30.1) and AUTONOMOUS/MAINTAINER lifecycle approvals (R29.3).
- **R32 hard line:** issuance is an **agent-callable** route (MANAGER/COS are agents) — it MUST be authorized purely by the R28 three-check (AID + title + — for the issuer — its own standing authority), **never** sudo-gated. Do NOT add `requireSudoToken` to the portfolio routes for agent callers. (The USER/UI may also mint via the dashboard; that path is session-cookie authed and MAY be sudo-gated, consistent with R32.2/R32.3.)

### 3.3 Ledger emission on issue (R34)
After a successful mint, `emitAgentOp('issue_portfolio_token', diff, { action:'issue-portfolio-token', agentId: issuerId, actor: callerIsUser ? 'user' : 'agent' })` — but **write the diff against a portfolio path**, not the registry. **Add a second exported helper to `lib/ledger-emit.ts`**: `emitPortfolioOp(op, tokenId, diff, auth)` that appends to a dedicated `agents/portfolios.ledger.json` (a new `SignedLedger` instance keyed off the portfolios dir), so portfolio history is its own auditable chain and doesn't pollute the agent-registry ledger. Capture the returned `seq` and write it back into the token's `ledger_seq` (this is the R34 anchor that makes the token "trusted" — see §7).

---

## 4. Verification — the third check in the authz path

### 4.1 New `lib/portfolio-check.ts` (NEW) — mirror `lib/ibct-scope-check.ts` exactly
```ts
// Operations that REQUIRE an approval/mandate token (beyond title). Empty/absent ⇒ no token needed.
const OPERATIONS_REQUIRING_TOKEN: Record<string, string> = {
  // Per R30.1: COS creating agents needs a mandate unless it holds a team-creation mandate.
  CreateAgent: 'agent:create',
  // Per R29/R30: a COS-driven team populate beyond the 5-base needs the mandate.
  CreateTeam: 'team:create',
  // extend as governance dictates — keep NARROW (security-first: only ops R28-R31 actually gate)
}

export function checkPortfolioToken(
  ctx: AuthContext,
  operation: string,
  target?: { agentId?: string; teamId?: string | null },
): string | null {
  // System-owner / MAESTRO-UI (no agentId) bypasses — they ARE the mint authority (R32.2).
  if (!ctx.agentId) return null
  const requiredScope = OPERATIONS_REQUIRING_TOKEN[operation]
  if (!requiredScope) return null               // op needs no token
  // MANAGER acting within its own R29 authority does NOT need a token to empower itself —
  // it IS the issuer. Gate only the *delegated* callers (COS and below).
  if (ctx.governanceTitle === 'manager') return null
  const tokens = findActiveTokens(ctx.agentId)  // from portfolio-store
  const match = tokens.find(t =>
    t.status === 'active' &&
    scopeSatisfies(t.scope, requiredScope) &&          // share normalizer w/ ibct (wildcards)
    (!t.target_agent_id || t.target_agent_id === target?.agentId) &&
    (!t.target_team_id  || t.target_team_id  === target?.teamId) &&
    issuerStillValid(t) &&                              // re-check issuer's CURRENT title (§6)
    ledgerAnchored(t))                                  // R34: token must have a ledger emission
  if (!match) return `Portfolio check denied: ${operation} requires an active "${requiredScope}" approval/mandate token issued by MANAGER or own-team COS`
  // approval tokens are one-shot — consume AFTER the op's gates pass, not here (see §4.3)
  return null
}
```

### 4.2 Insertion points (the "third check")
Insert the call **immediately after the `checkIbctScope` block** in each gate0 region of `services/element-management-service.ts`. Confirmed reference site: `services/element-management-service.ts:2880-2887` (`G00b` in `ChangePlugin`). Add a `G00c: portfolio token check` block to the gate0 region of every Change*/Create*/Delete* function whose op appears in `OPERATIONS_REQUIRING_TOKEN`. At minimum:
- `CreateAgent` (the COS-creates-agent path — R30.1)
- `CreateTeam` (R29/R30 mandate path)
Because the set is NARROW (security-first: only ops R28-R31 truly gate), most pipelines add nothing.

### 4.3 Consume-after-success ordering
For **approval (one-shot)** tokens: run the full pipeline (all gates pass + side effect persisted) **then** `consumeToken(tokenId)` + `emitPortfolioOp('consume_portfolio_token', ...)`, fire-and-forget like the existing post-op `emitAgentOp`. Consuming before the side effect would burn a token on a pipeline that later fails a downstream gate (e.g. R31 incomplete-team freeze). Mandate tokens (`uses_remaining: null`) are never consumed, only checked.

### 4.4 Do NOT touch `lib/route-auth.ts` / `lib/authorization.ts` signatures
The third check lives in the service layer beside `checkIbctScope`, NOT in `authorize()`. `authorize()` stays the title check (#2). This keeps the three checks cleanly separated and matches the existing IBCT precedent. `enforceAuth`/`requireAuth` keep returning `{ok,context,agentId}` unchanged — the route only does identity auth, the service does title+token (exactly as the `agents/[id]/route.ts:54` comment already states: "Identity auth only — authorization is handled by each Change* function").

---

## 5. Compatibility with the deferred file-integrity/signing layer

- The future **scan-before-execute / code-signing layer** is referenced in `design/proposals/TRDD-…-c94c60e9-script-ssot-and-signing-readiness.md:20` and `…-a6d93b9c-route-cli-mutations-through-api.md:24` (the "L1 class" of CLI mutations the server can't see). The portfolio system is **orthogonal and complementary**: portfolio tokens gate *who may invoke a privileged API op*; the signing layer gates *whether the code an op installs is trusted*. They compose — a `CreateAgent` that installs a role-plugin would (future) need BOTH a portfolio mandate (this plan) AND a passing CPV/signing scan (R27.3, deferred layer).
- **Forward-compat hook:** reserve an optional `attestation_ref?: string` field on `PortfolioToken` now (unused, omit-when-absent so it doesn't change the canonical signature). When the signing layer ships, a mandate can be bound to a specific signed-artifact digest, so a mandate granted for "install plugin X@sha256:…" can't be replayed against a tampered X. Reserving the field now avoids a token-schema migration later.
- The **portfolio ledger** (`agents/portfolios.ledger.json`, §3.3) uses the SAME `SignedLedger` class as the integrity baseline manifest discussed in `TRDD-…-d77a7d6e-secure-auto-restore.md` — so the deferred IMA/EVM upgrade path noted there (line 588) applies uniformly.

---

## 6. Revocation

Revocation is mandatory for R28 to mean anything. Wire portfolio revocation into existing lifecycle events (same places `revokeTokensForAgent` is already called):
- **Issuer demotion / title change** (`ChangeTitle` pipeline): when an agent loses MANAGER or COS, call `revokeTokensFromIssuer(issuerId)` — every token it minted dies. (Belt-and-braces: `issuerStillValid()` in §4.1 re-checks the issuer's *current* title at verify time, so a stale token is refused even if the revoke sweep missed it.)
- **Subject deletion** (`DeleteAgent` / soft-delete to cemetery): `revokeTokensForSubject(subjectId)`.
- **Team deletion** (`DeleteTeam`): revoke all mandates whose `issuer_team_id` == deleted team (R5 COS-immutability cascade).
- **Explicit** via `DELETE …/portfolio?token_id=` (issuer or system-owner).
- **Expiry**: `cleanupExpiredPortfolioTokens()` cron + prune-on-load.
Each revocation emits `revoke_portfolio_token` to the portfolio ledger.

---

## 7. Ties to the signed ledger (R33/R34)

- **R34 (ledger is ultimate truth):** `checkPortfolioToken` calls `ledgerAnchored(t)` → a token whose `ledger_seq` has no matching `issue_portfolio_token` entry in the portfolio ledger is **refused** (mirrors R34.1: a valid-looking AID with no ledger history = untrusted). This defends against a token forged by writing the JSON file directly — without a chained, host-signed ledger entry it can't pass.
- **R33 (recovery):** if `~/.aimaestro/agents/portfolios/*.json` is lost/corrupt, rebuild the active set by replaying the portfolio ledger (`issue` minus `consume`/`revoke`/expired). Add `reconstructPortfoliosFromLedger()` to `lib/ledger-startup.ts` (it already runs ledger verification at boot).
- The portfolio ledger verifies under the same key-rotation-aware path (`verifyWithCurrentOrPrevious`) as the registry ledger — no new crypto.

---

## 8. Risks + sequencing vs R32

| Risk | Mitigation |
|---|---|
| **R32 violation — accidentally sudo-gating an agent route.** The codebase still ships `lib/sudo-guard.ts` + `requireSudoToken`, and `agents/[id]/route.ts` PATCH already calls it. Adding portfolio routes, a dev might copy the sudo guard. | Portfolio issuance/verify is the R28 substitute for sudo on agent calls (R32.3). **Explicitly forbid `requireSudoToken` on `…/portfolio` for agent (Bearer/session-secret) callers.** Add a test asserting an agent POST to the portfolio route with a valid AID + title + (issuer authority) succeeds with NO `X-Sudo-Token`. USER/UI (session-cookie) mint path may stay sudo-gated. |
| **Privilege confusion: token check bypassed for system-owner / MANAGER.** | Deliberate and correct — `!ctx.agentId` (system-owner/MAESTRO-UI) and `manager` self-empowerment skip the token (they ARE the mint authority, R29). Document loudly; add tests for both bypass branches AND for COS-without-mandate denial. |
| **Stale token after issuer demotion.** | Two layers: revoke-sweep on `ChangeTitle` (§6) + `issuerStillValid()` re-check at verify (§4.1). |
| **Direct-file forgery of a token.** | `ledgerAnchored()` + host-key `issuer_sig` (§7) — file edits without a chained ledger entry are refused. |
| **Over-gating breaks existing flows.** | Keep `OPERATIONS_REQUIRING_TOKEN` NARROW; default = no token. Ship behind a flag-style empty map first, then enable per-op (CreateAgent, CreateTeam). |
| **One-shot consume on a later-failing pipeline.** | Consume AFTER all gates pass + side effect persisted (§4.3). |
| **Cache staleness allowing a revoked token.** | Match `aid-token.ts`: ≤5s cache TTL; revocation invalidates cache (rebuild index on save). |

### Sequencing
1. **Types + store** (`types/portfolio.ts`, `types/ledger.ts` op additions, `lib/portfolio-store.ts`) — no behavior change, fully testable in isolation.
2. **Signing + ledger** (`lib/ledger-emit.ts::emitPortfolioOp`, portfolio `SignedLedger`, `issuer_sig` via host key, `ledgerAnchored`).
3. **Issuance** (`app/api/agents/[id]/portfolio/route.ts`, `lib/portfolio-issue-guard.ts`) — mint works, nothing consumes yet.
4. **Verification** (`lib/portfolio-check.ts`) wired into `element-management-service.ts` gate0 (after `checkIbctScope`) for CreateAgent + CreateTeam, with `OPERATIONS_REQUIRING_TOKEN` initially empty (no-op), then enabled per-op.
5. **Revocation hooks** into ChangeTitle/DeleteAgent/DeleteTeam + cron GC.
6. **R33 recovery** in `lib/ledger-startup.ts`.
**Each step is independently shippable; gating (step 4 enable) is the only behavior-changing flip and is per-op reversible.**

---

## 9. Test strategy

- **Unit** (`tests/unit/portfolio-store.test.ts`, `portfolio-check.test.ts`, `portfolio-issue-guard.test.ts`): mint/consume/revoke/expiry round-trip; `checkPortfolioToken` null-vs-string for {no-token-needed, MANAGER bypass, system-owner bypass, COS with valid mandate, COS without mandate (denied), expired token, revoked token, target-mismatch, ledger-unanchored forgery}; issue-guard matrix (MANAGER any / COS own-team-MEMBER only / MEMBER denied / `team:create-mandate` MANAGER-only).
- **Crypto/ledger** (`portfolio-ledger.test.ts`): host-sig verify, key-rotation overlap, `reconstructPortfoliosFromLedger` replay == live store, tamper detection (edit token file → `ledgerAnchored` refuses).
- **R32 regression** (`portfolio-no-sudo.test.ts`): agent Bearer call to issue + a gated CreateAgent succeed with NO `X-Sudo-Token`; assert the route never invokes `requireSudoToken` for agent callers.
- **Integration** through `element-management-service`: COS `CreateAgent` denied without mandate → granted mandate → succeeds → one-shot approval consumed → second attempt denied.
- **Scenario (UI)**: extend a team-lifecycle scenario (e.g. SCEN-005/SCEN-010) — MANAGER mints a team-creation mandate via UI, COS populates extra MEMBER agents (R30.2), 5-base invariant holds; verify portfolio + ledger via read-only API. Follow `tests/scenarios/SCENARIOS_TESTS_RULES.md` (UI-only, cleanup-after).

---

## 10. Key files

**NEW:** `types/portfolio.ts` · `lib/portfolio-store.ts` · `lib/portfolio-check.ts` · `lib/portfolio-issue-guard.ts` · `app/api/agents/[id]/portfolio/route.ts` (quote in git add).
**EDIT:** `types/ledger.ts:18` (add 3 ops) · `lib/ledger-emit.ts` (add `emitPortfolioOp`) · `services/element-management-service.ts` (~`:2887` add `G00c` portfolio block to CreateAgent + CreateTeam gate0) · `lib/ledger-startup.ts` (R33 reconstruct) · `services/element-management-service.ts` ChangeTitle/DeleteAgent + DeleteTeam path (revocation hooks) · the existing token-cleanup cron (add `cleanupExpiredPortfolioTokens`).
**MIRROR/REFERENCE (do not edit):** `lib/ibct-scope-check.ts` (verifier template) · `lib/aid-token.ts` (store template) · `lib/signed-ledger.ts` + `lib/host-keys.ts` (crypto) · `lib/authorization.ts` (check #2, unchanged) · `lib/agent-auth.ts` (check #1, unchanged).

## 11. Open governance questions for the USER (do not assume)
1. **Exact op set that requires a token.** R28 says "when the operation requires approval" — R30.1 clearly gates COS `CreateAgent`. Does the USER want `CreateTeam`, plugin installs (R27.1), or `ChangeTitle` also token-gated, or keep the set minimal (CreateAgent only) for v1?
2. **Mandate default TTL** (R30 team-creation mandate) — bounded (e.g. until team complete per R31) or open-ended-until-revoked?
3. **Approval token lifetime** — match `aim_tk_` 1h, or shorter?
These are silver-rule-shaped decisions; recommend shipping the mechanism with the narrowest set (CreateAgent) and expanding `OPERATIONS_REQUIRING_TOKEN` as the USER directs.
