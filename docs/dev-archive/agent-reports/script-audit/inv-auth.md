# Identity + Governance ENFORCEMENT Layer — Server-Side Inventory

**Scope:** AI Maestro fork at `~/ai-maestro`. The CLI script
layer (`scripts/*.sh` → `~/.local/bin`) runs on the agent's own machine on a
user-writable PATH carrying the agent's `AID_AUTH`, so it is an UNTRUSTED
convenience wrapper. This audit treats the SERVER (`app/api/**` + `lib/` +
`services/`) as the only real security boundary and asks, per control: **does the
server enforce it regardless of what the script sends?**

**Method:** read ACTUAL source, cite `file:line`. `server_enforced=yes` means a
script-side issue is moot (server re-derives / re-verifies); `no` means the
server trusts client-supplied data; `partial` = caveats.

**Bottom line:** the enforcement layer is **strongly server-side**. Identity is
established from a cryptographically verified token whose payload is server-stored;
governance title is **never** read from a request header/body in the policy path —
it is re-derived from the AID-resolved registry record on every decision; sudo
tokens are minted only after server-side password verification and are one-shot +
TTL-bound; the comm graph and cross-host governance both verify Ed25519 signatures
against server-stored public keys. Findings below are minor / advisory; the
verdict on every primary control is `server_enforced=yes`.

---

## 1. How agent identity is established server-side

**Verdict: `server_enforced=yes`.** Identity comes from a verified token whose
payload is a server-stored record. The `X-Agent-Id` header is only a
*consistency check*, never the source of identity.

### Three credential shapes (`lib/agent-auth.ts:48-176`, `authenticateAgent`)

| Credential | Detection | Identity source | Verified how |
|---|---|---|---|
| Browser session cookie `aim_session` | `authHeader===null && agentIdHeader===null` (L54) | system-owner (no agentId) | `validateSession(token)` (L63); invalid → 401 |
| AID governance token `aim_tk_*` | prefix (L101) | `aidRecord.agent_id` — **server-stored record** (L119) | `validateGovernanceToken(token)` (L102) |
| Session secret `mst_*` | `isSessionSecret` (L128) | agent matched by stored secret hash (L129) | `findAgentBySessionSecret` walks registry, `validateSessionSecret(secret, storedHash)` (L337) |
| Legacy AMP key `amp_live_sk_*` | fallthrough (L154) | `result.agentId` from `authenticateRequest` (L154) | AMP key validation |
| AIP/IBCT JWT `eyJ*` | async path (`agent-auth.ts:211`) | `claims.sub` after `verifyCompactIbct` EdDSA verify (L213) | issuer must be `aip:key:ed25519:` (L215) |

- **`X-Agent-Id` is a consistency check only.** For every token type, if
  `agentIdHeader` is present it MUST equal the token-resolved id, else **403**
  (`agent-auth.ts:111-116, 137-142, 164-168`). It is never used AS the identity.
- **No anonymous fallback.** `authHeader===null && agentIdHeader===null` with no
  valid cookie → 401 (`agent-auth.ts:80-83`). The legacy "open access when no
  password set" backdoor is explicitly CLOSED (BYPASS-2, `agent-auth.ts:55-61`):
  first-run must go through `POST /api/auth/setup-init` + `/setup-verify`.
- **`X-Agent-Id` without `Authorization` → 401** (anti-spoof, `agent-auth.ts:87-91`).

### AID token issuance is gated by Ed25519 proof-of-possession

`app/api/v1/auth/token/route.ts` (`POST /api/v1/auth/token`):

- Agent looked up from the **registry** by `metadata.amp.fingerprint` (primary,
  L97-103) or name alias (fallback, L106-108). Not found → 404 (L110).
- Server loads the agent's **stored** public key via `loadKeyPair(agent.id)`
  (L118); no keypair → 401 (L119-123).
- Proof verified by `verifyProofWithPublicKeyHex(body.proof, keyPair.publicHex, serverUrl)`
  (L133). `serverUrl` is hardcoded `http://localhost:${PORT}` — **`x-forwarded-host`
  is deliberately NOT trusted** to prevent replay against an attacker domain
  (L127-131). Invalid proof → 401 (L134-140).
- Proof itself (`lib/aid-token.ts:173-215`): Ed25519 `verify(null, signingInput, pubKey, sig)`
  over `aid-token-exchange\n{ts}\n{server_url}` (L202-206) with a **5-minute
  anti-replay window** (`PROOF_TIMESTAMP_WINDOW_SECONDS=300`, L57, checked L194-199).
- **Title is taken from the registry**, not the request: `governanceTitle = agent.governanceTitle || 'autonomous'` (L143); teamId derived by looping `loadTeams()` server-side (L146-157). The issued token embeds these.

**Implication:** a script can present any `X-Agent-Id` / claimed title it wants —
the server never reaches the policy path without first resolving identity from a
token whose `agent_id` came from a server-stored record gated by an Ed25519 proof.

### Token validation (`lib/aid-token.ts:307-343`, `validateGovernanceToken`)

- O(1) lookup by `sha256(token)` into an in-memory index (L313/327), then
  `timingSafeEqual` on the single candidate (L335) + expiry check (L341).
- 1h lifetime (`TOKEN_LIFETIME_SECONDS=3600`, L56), issued under file lock,
  capped at 200 active (L278-283). Cache TTL reduced 30s→5s to shrink the
  post-revocation blind window (AUTH-MIN-01, L60-65). Revocation on delete/title-change
  via `revokeTokensForAgent` (L349).

---

## 2. How title / permission is determined

**Verdict: `server_enforced=yes`.** The title used for every authorization
decision is the AID-resolved registry value — **there is no path for a client
header/body to inject a title into the policy engine.**

### The chain: route → gate0Auth → authorize()

- Routes build the context with `buildAuthContext(authenticateFromRequest(request))`
  (e.g. `app/api/agents/[id]/route.ts:110, 168`) — the title field comes straight
  from the verified `AgentAuthResult`, never from the JSON body.
- `services/element-management-service.ts:98-129` (`gate0Auth`): the MANDATORY
  Gate 0 of every Change*/Delete* pipeline. `authContext.isSystemOwner` → allowed
  (L111-114; only reachable for a valid `aim_session`, since a *failed* auth never
  sets `isSystemOwner` — see below). Otherwise delegates to `authorize()` (L122).
  The old "missing authContext = authorized" bypass is CLOSED (BYPASS-1, L104-110);
  internal callers must mint a `buildSystemAuthContext(reason)` that goes through
  the same pipeline (`agent-auth.ts:304-319`).
- `lib/authorization.ts:55-180` (`authorize`) — the single RBAC engine:
  - **Fail-closed on errored auth FIRST** (AUTH-CRIT-01, L70-72): `if (auth.error) return {allowed:false}`. This closes the bug where a rejected token (`{error, agentId:undefined}`) slipped into the system-owner branch.
  - System-owner = no error AND no agentId (L74-77).
  - **Title resolution (L80):** `const title = auth.governanceTitle || lookupGovernanceTitle(auth.agentId)`. `auth.governanceTitle` originates from the AID token record / fresh registry resolution (§1) — NOT client input. The fallback `lookupGovernanceTitle(agentId)` (L190-208) re-reads `isManager`/`isChiefOfStaffAnywhere`/registry by the **verified** agentId. **Client cannot supply a title here.**
  - `change-title` (L87-113): no self-assignment ever; only `manager` (any) or `chief-of-staff` (own-team only, team re-derived via `lookupTeamIdForAgent`, L103-104). All others denied.
  - `delete-agent` (L118-126): MANAGER only, never self.
  - `manage-team` (L130-135): MANAGER only. `register-agent` (L142-144): system-owner only (not even MANAGER).
  - Universal "no agent modifies itself via API" (L150-152). COS scoped to own team via server-side `lookupTeamIdForAgent` (L162-172). Default deny (L174-179).
- **MANAGER status is server-stored** (`lib/governance.ts:199-204`, `isManager`):
  compares the verified `agentId` to `loadGovernance().managerId` from
  `~/.aimaestro/governance.json`. No header trust. governance.json is
  version-checked (L64-67), atomic-written (L116-120), and SignedLedger-backed
  (L24, L123-127).

### COS team scoping cannot be forged

A malicious agent can put a `team_id` in its own AID token, but that value was set
**server-side at issuance** by looping `loadTeams()` (`token/route.ts:146-157`).
`authorize()` additionally falls back to / cross-checks `lookupTeamIdForAgent(auth.agentId)`
(`authorization.ts:103-104, 166-167`), a server-side registry read. No cross-team
membership forgery.

---

## 3. Sudo-mode: mint / validate / consume / expire

**Verdict: `server_enforced=yes`** (one minor advisory gap, below).

### Mint (`POST /api/auth/sudo-password` → `app/api/auth/sudo-password/route.ts`)

- Caller must already be authenticated (`authenticateFromRequest`, L48; middleware
  rejects anonymous first). Subject bound to the caller: `system-owner` or
  `ctx.agentId` (L53).
- Kill-switch lockdown check (L32-37) + 5-attempt rate limit (L40-46).
- `issueSudoToken(password, subject)` (`lib/sudo-auth.ts:72-90`): verifies the
  governance password with **argon2/bcrypt** `verifyPasswordAuto(config.passwordHash, password)`
  (L77); mismatch → throws `sudo_mode_bad_password` → **403** (route L80-86, also
  records auth failure to the kill-switch). No password set → 503.
- Token = 32 random bytes base64url (L83); stored keyed by `sha256(token)` with
  `expiresAt` (L88). Raw token returned once, never persisted raw.

### Validate + consume (`lib/sudo-guard.ts` + `sudo-auth.ts:102-124`)

- Strict route handlers call `requireSudoToken(request, METHOD, pathTemplate)` as
  the FIRST statement (verified call sites: `agents/[id]/route.ts:105,151`;
  `teams/[id]/route.ts:115,186`; `sessions/[id]/kill/route.ts:19`;
  `agents/cemetery/route.ts:145,266`). These are **real call sites, not just an
  import** — confirmed by grep.
- `requiresSudo(method, pathTemplate)` (`lib/security-registry.ts:117-119`)
  consults `security-registry.json`; non-strict → guard is a no-op (idempotent,
  `sudo-guard.ts:36-38`).
- `validateAndConsumeSudoToken` (`sudo-auth.ts:102-124`): reads `X-Sudo-Token`,
  `sha256` lookup, `timingSafeEqual` (L115), expiry check (L118), then
  **`tokens.delete(tokenHash)` — one-shot** (L122). Missing/expired/unknown →
  structured 403 (`sudo-guard.ts:43-77`). TTL is config-driven
  `sessionAuth.sudoTokenTtlSeconds * 1000` (default 60s, `sudo-auth.ts:29-31`).
- Periodic + lazy sweep of expired records (`sudo-auth.ts:60-65, 136-144`).

### Strict-route registry is data-driven (`security-registry.json` + loader)

`security-registry.json:29-52` lists 22 strict entries (DELETE agent/team/session/
cemetery, PATCH title/security/auto-update, POST sessions stop/restart/kill,
transfer, import, role-plugins install, governance password, …). Loader
`lib/security-registry.ts:62-119` compiles `[param]`→`[^/]+` regexes; **default is
`normal`** for any unlisted route (L113). Note: a route is only sudo-gated if (a)
it's in the JSON AND (b) its handler actually calls `requireSudoToken` — the JSON
alone does not auto-wrap. The PATCH dispatcher reuses the `/api/agents/[id]/title`
key as a logical tag for the whole "agent destructive-op" family and gates on
`bodyHasChangeableField(body)` (`agents/[id]/route.ts:104-107`).

### Advisory gap — sudo subject not re-checked at consume

`validateAndConsumeSudoToken` returns `{ok, subject}`, but `requireSudoToken`
discards `subject` (`sudo-guard.ts:43-45`). So a sudo token minted by caller A is
accepted on a strict request by caller B if B somehow obtains it. Mitigations: the
token is one-shot, 60s TTL, high-entropy, and never stored client-side in a cookie
(returned in-memory). Real-world risk is low (single-user localhost + Tailscale-only
bind), but binding the consuming caller's identity to `subject` would close it.
**`server_enforced=partial` for the subject-binding sub-control; the sudo gate
itself is `yes`.**

---

## 4. Where who-can-do-what governance is enforced

**Verdict: `server_enforced=yes`** at every layer. Defence-in-depth, four layers:

1. **Global `/api/*` middleware** (`middleware.ts:93-122`): minimal WHITELIST
   (login/logout/session/setup-init/setup-verify/health/info/register, L34-46);
   everything else needs a *structurally* recognized credential (`hasCredential`,
   L62-91) — cookie `aim_session` or `Bearer (aim_tk_|amp_live_sk_|mst_|eyJ)…`
   else 401. **`X-Forwarded-From` is pathname-scoped to `/api/v1/route` only**
   (SRV-CRIT-02 fix, L54-60, 84-89) and empty values rejected (SRV-MIN-03). This is
   a cheap "looks-authenticated" gate; full verification is the handler's job.
2. **Per-route identity** via `authenticateFromRequest` (§1).
3. **Per-pipeline authorization** via `gate0Auth → authorize()` (§2).
4. **Sudo** for destructive ops (§3).

### Inter-agent messaging comm graph — server-derived sender title

**Verdict: `server_enforced=yes`.** The `X-AMP-Sender-Role` header is NOT trusted.

- `app/api/v1/route/route.ts:46-50` passes `X-AMP-Sender-Role` /
  `X-AMP-Sender-Role-Attestation` headers into `routeMessage`.
- `services/amp-service.ts`:
  - **Local sender:** `senderAgent = getAgent(auth.agentId!)` — registry record by
    **authenticated** id (L861). Title fed to the graph is
    `senderAgent.governanceTitle` (L1197), **NOT the header**.
  - **Mesh-forwarded sender:** title = `verifiedSenderRole` (L1197), which is set
    ONLY after `verifyRoleAttestation(attestation, forwardingHost.publicKeyHex)`
    succeeds (L780-787) — an Ed25519 attestation signed by the forwarding host's
    stored key. Invalid attestation → ignored (L789).
  - `validateMessageRoute(senderTitle, recipientTitle, …)` (L1212) then applies the
    directed graph (`lib/communication-graph.ts:236-…`), which fails closed on a
    null sender title (L263-265) and on unknown roles.
- **Known advisory in-code (AUTH-MAJ-02, `communication-graph.ts:285-326`):** the
  reply-only→human edge currently only checks `inReplyToMessageId` is a non-empty
  string; it does NOT load/verify the referenced message. Mitigated because the
  `recipientIsHuman` branch is dead today (human not yet AMP-routable) and `""` is
  rejected. Full enforcement tracked as TRDD-80557822. Not exploitable now.

### Cross-host governance — Ed25519 host-signature auth

**Verdict: `server_enforced=yes`.** Inbound cross-host governance routes verify a
host signature against a **stored** peer public key BEFORE processing:

- `app/api/v1/governance/requests/route.ts:49-66`,
  `requests/[id]/reject/route.ts:39-58`, `sync/route.ts:57-106` all call
  `verifyHostAttestation(signedData, hostSignature, knownHost.publicKeyHex)` and
  reject on failure.
- `services/cross-host-governance-service.ts`: outbound requests/rejections are
  signed with this host's Ed25519 key (`signHostAttestation`, L613-666); remote
  fields are copied via an **explicit allowlist** not spread (SF-001, L207); auto-
  approval gated by `shouldAutoApprove` against the manager-trust table (L34, L236).
  `receiveRemoteRejection` additionally checks the rejecting host is source/target
  of the request (L706-708).

---

## Server-enforcement summary

| Control | Server-enforced? | Key citation |
|---|---|---|
| Agent identity (no anonymous, no header-spoof) | **yes** | `agent-auth.ts:48-176`; `X-Agent-Id` mismatch→403 L111-116 |
| AID token gated by Ed25519 PoP, title from registry | **yes** | `token/route.ts:118-143`; `aid-token.ts:[REDACTED]` |
| Token validation (timing-safe, expiry, revocable) | **yes** | `aid-token.ts:[REDACTED]` |
| Title/permission from AID-resolved registry, not body | **yes** | `authorization.ts:80`; `gate0Auth` `element-management-service.ts:98-129` |
| Fail-closed on errored auth (no system-owner slip) | **yes** | `authorization.ts:70-72` (AUTH-CRIT-01) |
| MANAGER status server-stored + signed-ledger | **yes** | `governance.ts:199-204, 24` |
| Sudo mint requires argon2 password verify | **yes** | `sudo-auth.ts:72-90` |
| Sudo one-shot + TTL + timing-safe consume | **yes** | `sudo-auth.ts:102-124` |
| Strict routes actually call requireSudoToken | **yes** | call sites grep'd: `agents/[id]`, `teams/[id]`, `cemetery`, `sessions/[id]/kill` |
| Sudo subject re-checked at consume | **partial** | `sudo-guard.ts:43-45` discards `subject` (low risk) |
| Global `/api/*` credential gate | **yes** | `middleware.ts:93-122`; XFF pathname-scoped L84-89 |
| Comm-graph sender title server-derived | **yes** | `amp-service.ts:861, 1197`; attestation verify L780-787 |
| Cross-host governance Ed25519-verified | **yes** | `v1/governance/requests/route.ts:49-66`; service `:613-666, 207` |
| Reply-only→human inReplyTo not yet content-verified | **partial/advisory** | `communication-graph.ts:285-326` (dead branch today; TRDD-80557822) |

**Net:** Because identity is established from a cryptographically verified token
whose payload is server-stored, and because the title used in every authorization
decision is re-derived server-side from the AID-resolved registry record (never
from a client header/body), **a compromised/forged CLI script cannot escalate
privilege or impersonate another agent against this server.** The two `partial`
items (sudo subject-binding; reply-only inReplyTo content-verification) are
minor/advisory and already documented in-code; neither is exploitable under the
current single-user, Tailscale-only deployment.
