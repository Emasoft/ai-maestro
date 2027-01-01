# Security-spine fix summary

Branch: `governance-rules`. All edits verified against current code before touching
(claim-verification). No commits/pushes made — working tree left for orchestrator.

## Result

- **tsc `--noEmit`: 0 errors** (exit 0).
- **Tests**: 133 passed / 0 failed across 4 files (see Test results below).
- **Fixed: 5 candidates. Skipped: 5 candidates.**

---

## FIXED

### 1. IRON-gate coverage gap (TOP PRIORITY) — `services/element-management-service.ts`

**Verified**: `assertAgentMayNotUserScope` (def ~176) was called at ONLY 3 sites
(InstallElement ~562, ChangePlugin ~3168, ChangeSkill ~4060). Confirmed the sibling
state-adding pipelines were UNGATED, and confirmed `buildAuthContext`
(`lib/agent-auth.ts:382-391`) sets `isSystemOwner=false` for EVERY agent token
(both model-ON and model-OFF) — so the gate's owner-only check is sound (find-security #4).

Fixes applied (each mirrors the exact inline pattern of the 3 existing sites: runs
after auth, fail-closed, authority from VERIFIED `authContext.isSystemOwner`, never a
body field):

- **`changeSimpleElement`** (backs ChangeAgentDef/ChangeCommand/ChangeRule/ChangeOutputStyle)
  — added `G00b` IRON gate at the top of the try (before any mkdir/copyFile/writeFile/rm).
  This helper's `authContext` is OPTIONAL, so the gate is guarded: a user-scope
  state-adding action with NO authContext fails **closed** (`authContext is mandatory…`);
  local scope / `remove` are unaffected. **Confirmed reachable** via the 4 exported
  wrappers (all pass a required authContext).
- **`ChangeMCP`** (highest severity — installs code-executing servers) — added `G00b`
  IRON gate after `gate0Auth`, before the `claude mcp add-json` shell-out.
- **`ChangeMarketplace`** — added `G00b` IRON gate after `gate0Auth`, before `G01`.
  Marketplaces have NO scope param (inherently host-wide), so the call passes a
  literal `scope:'user'`; `remove` is not gated (reduces reach).
- **Supporting change — `USER_SCOPE_STATE_ADDING_ACTIONS`** (~164): added `'add'`.
  ChangeMCP/ChangeMarketplace's state-adding verb is `add` (not `install`), so the
  set had to recognize it. **INERT at the 3 original sites** (none use `add`), verified.
- **Supporting change — `assertAgentMayNotUserScope` signature**: widened `scope` param
  from `'local'|'user'` to `string` so ChangeMCP's `'user'|'local'|'project'` union
  type-checks without a cast (the guard already no-ops for any value != `'user'`).

**Reachability notes (verified via exhaustive route grep):**
- Today the only route caller of the simple-element pipelines + ChangeMCP is
  `app/api/agents/[id]/remove-element/route.ts`, always with `action:'remove', scope:'local'`
  (never triggers the gate). ChangeMarketplace's only route
  (`app/api/settings/marketplaces` POST) is already `enforceSystemOwner`-gated and does
  not even call ChangeMarketplace (uses its own handlers). So none are exploitable via an
  agent route *today*. The gate is added as the **service-layer invariant** these functions
  were explicitly designed to carry ("holds for EVERY caller … soon-to-be-routed CLI verbs
  alike") — the exported functions accept `scope:'user'` + a state-adding action by signature
  and a MANAGER agent passes `gate0Auth`, so a future route/CLI verb would otherwise reopen
  the escalation. Defense-in-depth, fail-fast — matches the design intent + the 3 existing sites.

### 2. `amp-helper.sh` path traversal — `scripts/amp-helper.sh`

**Verified**: `AIM_AGENT_ID` (P2.5) and `CLAUDE_AGENT_ID` (P2) flow raw into
`AMP_DIR="${AMP_AGENTS_BASE}/${…}"`, and the auto-create block `mkdir -p "${AMP_DIR}/keys"`
would write OUTSIDE `~/.agent-messaging/agents/` for a value like `../../../../tmp/x`.
Shebang is `#!/usr/bin/env bash` (`[[ =~ ]]` available). Fixed both raw-ID branches with a
fail-closed UUID-format guard `[[ "$…" =~ ^[0-9a-fA-F-]{36}$ ]]` before use (charset admits
no `/` or `.` → traversal impossible), per the task's spec. The AIM_AGENT_NAME branch was
already index-lookup-constrained; the CLAUDE_AGENT_ID gap was the identical trivial guard.

### 3. `aid-maestro-token.sh` token-file TOCTOU — `scripts/aid-maestro-token.sh`

**Verified**: `MAESTRO_CACHE_DIR` (~119) was `mkdir -p`'d with no `chmod 700`; `save_cache`
(~161) wrote the `aim_tk_*` bearer file at the process umask THEN `chmod 600` (a
group/world-readable window on a umask-022 multi-user host). Fixed: `chmod 700` the cache
dir on create, and wrapped the file write in `( umask 077; … )` so it is mode 600 from the
instant it exists (subshell scopes the umask; trailing `chmod 600` retained for the
pre-existing-file overwrite case).

### 5. WebSocket deep-auth parity — `server.mjs`

**Verified** each of the 4 privileged upgrade paths:
- `/term` — already deep-validates via `isWsRequestAuthorized` in its connection handler
  (1114-1124). No change.
- `/v1/ws` — **self-authenticates in-band**: `handleAMPWebSocket` (`lib/amp-websocket.ts:109-121`)
  requires the first frame to be `{type:'auth',token}` and calls `validateApiKey` (real
  validation, closes 4003 on failure). **SKIPPED** (already covered).
- `/status` and `/companion-ws` — connection handlers receive NO `request` and never validate
  beyond the pre-handshake `wsHasCredential` SHAPE check → a forged-shape
  `Bearer aim_tk_AAAA…` reached the status stream / companion voice relay. **FIXED**: added a
  deep-auth branch in the `upgrade` handler that `await isWsRequestAuthorized(request?.headers)`
  before `handleUpgrade` (same NON-consuming authenticator `/term` uses — validates cookie +
  all bearer classes, so the browser dashboard's cookie path still works; confirmed
  `ws-auth-gate.ts` → `authenticateFromRequestAsync` handles cookies). Fail-closed on error.

### 6. Headless challenge try/catch — `services/headless-router.ts`

**Verified**: the `/api/v1/auth/challenge` headless handler (~1625) called
`await readJsonBody(req)` unwrapped. `readJsonBody` rejects malformed JSON with an Error
carrying `.status=400`, but the router's top-level catch (3911-3918) only maps
`.statusCode===413` → 413, else 500 — so bad JSON surfaced as 500 vs the full-mode route's
400. Fixed: wrapped `readJsonBody` in try/catch, emitting the same
`{error:'invalid_request', message:'Request body must be JSON'}` at 400. (The token handler
was left alone — full-mode token route returns 500 on bad JSON, so headless already matches.)

---

## SKIPPED (with reason — no behavior changed)

### 4. `token/route.ts` alias-auth (`consumeNonce(nonce, identity.fingerprint || '')`) — NOT a real regression

**Verified NOT reachable.** The challenge route (`app/api/v1/auth/challenge/route.ts:65-71`)
HARD-REQUIRES a fingerprint and binds the nonce to it (`lib/aid-nonce.ts` `issueNonce`).
`consumeNonce` requires the presented fingerprint to match the (non-empty) bound one. So a
successful exchange STRUCTURALLY requires presenting the same fingerprint used at /challenge —
alias-only (fingerprint omitted) can never succeed under the nonce-bound protocol; the `alias`
field serves only agent LOOKUP fallback (token/route.ts:107-109), not nonce binding. The real
client (`aid-maestro-token.sh`) always sends the fingerprint (exits without it at ~242; includes
it in `agent_identity` at ~209/217). The `|| ''` is correct fail-closed behavior for an
inconsistent request. "Fixing" alias-only would require relaxing the subject-binding — a relaxed
gate, forbidden by the task's security rules.

### 7. `lib/aid-nonce.ts` consume ordering (delete-before-fingerprint-check) — deliberate, harmless

**Verified DOCUMENTED-INTENTIONAL.** The module explicitly documents "DELETES the nonce on
first lookup (even on the failure branches)" as a single-use security property (lines 18-23,
100-118). Reordering to verify-before-burn would CHANGE the failure-path semantics (nonce no
longer burned on mismatch) — NOT behavior-preserving, so the task's "apply ONLY if clean,
behavior-preserving" condition fails. It is also already harmless: `consumeNonce` is called
AFTER Ed25519 proof verification (authenticate-before-consume, token/route.ts:134-158), so only
a holder of the agent's registered key can reach it, and such a caller can trivially request a
fresh nonce — no cross-user token-burn DoS (matches the review's own LOW rating). Left unchanged.

### 8. `/term` IDOR (any valid bearer → any `?name=` session) — DESIGN DECISION, flag only

Not changed. `isWsRequestAuthorized`/`authenticateFromRequestAsync` returns "is a valid
principal", not "owns this session", and the `/term` handler attaches a PTY for any
caller-supplied `?name=`. Whether terminal access is owner-only or any-authenticated is a
product access-model decision (localhost + Tailscale-gated). **Needs an owner decision** before
binding the principal to the requested session — do not auto-change.

### 9. `amp-helper.sh` `AGENT_WORK_DIR`-as-identity — accepted-by-design, flag only

`_amp_cwd="${AGENT_WORK_DIR:-$PWD}"` (~216) is an env-var identity source; in a fully-scrubbed
env with no `AIM_AGENT_NAME` there is no cross-check. Per the code's own note this is the same
same-OS-UID trust boundary `--id` already accepts. Flagged for owner confirmation; not changed.

### 10. `curl -d "$BODY"` argv exposure — defense-in-depth, flag only

The challenge/token request bodies pass via `curl -d "$VAR"` (visible in `ps` to same-UID
processes). LOW: the proof is now single-use nonce-bound (already consumed); fingerprint +
signed identity are low-secrecy. Optional `--data @-`-from-stdin hardening left for a future pass.

---

## Additional finding (not a named candidate) — `ChangeLSP` same gap family

`ChangeLSP` (`element-management-service.ts:4376`) also executes code and writes host-wide
(`~/.lsp.json`) when `agentId`/`agentDir` is null, with `gate0Auth` but no IRON gate. NOT fixed:
(a) it was not a reviewed candidate; (b) it has NO route caller today (verified — unreachable);
(c) it has no `scope` param, so the host-wide case is keyed on null-agentId, which needs a
different gate shape than the scope-based `assertAgentMayNotUserScope`. Recommend a follow-up
TRDD to extend service-layer coverage to ChangeLSP consistently.

---

## Test results

```
npx tsc --noEmit                                              → 0 errors (exit 0)
npx vitest run tests/integration/element-mgmt-user-scope-iron.test.ts   → 10 passed
npx vitest run tests/integration/element-mgmt-gate0-required.test.ts    → 15 passed
npx vitest run tests/unit/aid-nonce.test.ts                            → 10 passed
npx vitest run tests/services/element-management-service.test.ts       → 98 passed
```
Total 133 passed / 0 failed. (The `CLI exploded`/`MCP failed`/`FAILED` console lines are
expected SUT logs from the deliberate error-handling tests, not failures.)

## Files changed

- `services/element-management-service.ts` — USER_SCOPE_STATE_ADDING_ACTIONS (+`add`),
  `assertAgentMayNotUserScope` scope param widened, IRON gate added to `changeSimpleElement`,
  `ChangeMCP`, `ChangeMarketplace`.
- `scripts/amp-helper.sh` — UUID guards for `CLAUDE_AGENT_ID` + `AIM_AGENT_ID`.
- `scripts/aid-maestro-token.sh` — cache dir `chmod 700` + `umask 077` token-file write.
- `server.mjs` — WS deep-auth for `/status` + `/companion-ws` in the upgrade handler.
- `services/headless-router.ts` — challenge handler `readJsonBody` try/catch → 400.

## Code-health advisories (soft, not fixed — kept inline to match existing pattern)

The PostToolUse hook flagged cognitive-complexity bumps on `changeSimpleElement` (41→50),
`ChangeMCP` (24→26), `ChangeMarketplace` (60→62). Left inline because the gate blocks mirror
the exact inline pattern of the 3 pre-existing IRON-gate sites (task: "Match the surrounding
code style exactly"); extracting a helper would diverge from that established pattern.
