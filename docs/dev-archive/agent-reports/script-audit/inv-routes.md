# AI Maestro — API Route Auth Inventory (script-touched surface)

Audited fork: `~/ai-maestro` (branch `governance-rules`).
Scope premise: CLI scripts (`scripts/*.sh` → `~/.local/bin`) are an UNTRUSTED
convenience layer (user-writable PATH, carry the agent's own AID_AUTH). The
SERVER (`app/api/**` + `lib/` + `services/`) is the only real security
boundary. `server_enforced=yes` means the control holds regardless of what a
script sends (script-side issues moot); `no` = server trusts client-supplied
data; `partial`/`unknown` = mixed / not fully traced.

Each route+method below was read in actual source and cross-referenced to the
enforcement primitives. Confidence markers: ✓ VERIFIED (read the code).

---

## 0. The enforcement primitives (read in full)

These four files ARE the boundary. Every route's verdict derives from how it
uses them.

### `middleware.ts` (✓ VERIFIED) — structural gate ONLY
- `middleware()` (L93) runs on `/api/:path*`. WHITELIST (L34-46): `auth/login`,
  `auth/logout`, `auth/session`, `auth/setup-init`, `auth/setup-verify`,
  `v1/health`, `v1/info`, `v1/register` — reachable with NO credential.
- `hasCredential()` (L62) is a **regex shape check**, NOT a crypto verify:
  accepts any `aim_session=<base64ish>` cookie OR `Bearer (aim_tk_|amp_live_sk_|mst_|eyJ)…`.
  A syntactically-valid-but-fake cookie PASSES middleware (per the file's own
  L8-12 doc). Full verify is each handler's job.
- `X-Forwarded-From` is honored ONLY for `pathname === '/api/v1/route'` (L84,
  SRV-CRIT-02 fix) and the value must be non-empty.

### `lib/agent-auth.ts::authenticateAgent` (✓ VERIFIED, L48-176) — identity DERIVED from token, never from body/header
- **No creds** → checks `aim_session` cookie via `validateSession`; valid ⇒
  system-owner `{}`; else 401 (BYPASS-2 closed, L55-83).
- **X-Agent-Id without Authorization** → 401 anti-spoof (L86-92).
- **`aim_tk_*`** (AID governance token) → `validateGovernanceToken`; title+team
  come from the SIGNED token record (L118-122). If `X-Agent-Id` is also present
  it MUST equal `aidRecord.agent_id` (L111) else 403.
- **`mst_*`** (server-issued session secret) → `findAgentBySessionSecret`
  (bcrypt-style hash match over registry, L329-352); title+team resolved FRESH
  from registry via `resolveGovernanceContext` (L144-150). `X-Agent-Id` must
  match (L137).
- **`amp_*`** legacy key → `authenticateRequest`; `X-Agent-Id` must match (L164).
- **`eyJ…`** IBCT/JWT (async path L201-238) → `verifyCompactIbct` (Ed25519);
  `sub` → agentId; title/team resolved fresh; carries `ibctScope`/`ibctMaxDepth`.
- **CRITICAL:** the client's `X-Agent-Id`/body `governanceTitle` are NEVER the
  source of identity — they are at most cross-checked-and-rejected-on-mismatch.

### `lib/route-auth.ts` (✓ VERIFIED) — handler wrappers
- `requireAuth` (L82) / `enforceAuth` (L139): full `authenticateFromRequest`
  crypto verify, fail-closed; also `checkWriteBlock` (L42) blocks ALL non-GET
  when kill-switch (`isLockedDown`) or ledger read-only (`isReadOnlyMode`).
- `enforceSystemOwner` (L161): same, PLUS rejects any `!ctx.isSystemOwner`
  (i.e. any agent token) with 403 — the ONLY-the-web-UI gate.
- `requireAuthAsync` (L110): adds IBCT/JWT verification.

### `lib/authorization.ts::authorize` (✓ VERIFIED, L55-180) — RBAC, title from VERIFIED auth
- Takes `AgentAuthResult` (server-derived) + action + targetAgentId — NOT the
  request body. `auth.error` ⇒ deny FIRST (AUTH-CRIT-01 fix, L70). `!agentId`
  (and no error) ⇒ system-owner allow.
- `title = auth.governanceTitle || lookupGovernanceTitle(auth.agentId)` (L80) —
  registry-backed, keyed by the VERIFIED agentId.
- Rules: `change-title` never-self + manager/COS-only (L87-113); `delete-agent`
  never-self + manager-only (L118-126); `manage-team` manager-only (L130);
  `register-agent` **deny-all-except-system-owner** (L142-144); universal
  no-self-modify (L150). A client cannot inject `governanceTitle` to escalate.

### `lib/sudo-guard.ts::requireSudoToken` (✓ VERIFIED) — strict-route 4th layer
- Reads `X-Sudo-Token`, one-shot 60 s TTL via `validateAndConsumeSudoToken`;
  no-ops for non-strict routes (`requiresSudo` from `security-registry.json`).

### `services/element-management-service.ts::gate0Auth` (✓ VERIFIED, L98-129)
- MANDATORY `authContext` (no "internal bypass", L104-110). `isSystemOwner` ⇒
  allow. Else builds `authResult` from **authContext** (server-derived, L117)
  and calls `authorize`. Every Change*/Delete* pipeline runs this as Gate 0.

**Net model:** identity + title are ALWAYS server-derived (signed token or
registry lookup keyed by the verified agentId, or Ed25519 host signature for
mesh). Client-supplied `governanceTitle`/`agentId`/`requestedBy`/`role` are
treated as DESIRED-target metadata or rejected-on-mismatch, never as authority.

---

## 1. Agents collection + lifecycle

| Route + method | Auth required | Identity source | server_enforced | Body schema (key fields) |
|---|---|---|---|---|
| `GET /api/agents` | `authenticateFromRequest` (handler, CC-GOV-008) | token | **yes** ✓ | — (query `q`) |
| `POST /api/agents` | `authenticateFromRequest` + Zod `.strict()` | `buildAuthContext(auth)` → `CreateAgent` | **yes** ✓ | `{name, label?, client?, program?, workingDirectory?, governanceTitle?, teamId?, avatar?, programArgs?, pluginName?, createSession?, owner?, tags?, model?, taskDescription?, githubRepo?}` — `governanceTitle` is DESIRED only |
| `GET /api/agents/[id]` | `authenticateFromRequest` (CC-GOV-008) | token | **yes** ✓ | — (UUID-validated) |
| `PATCH /api/agents/[id]` | `authenticateFromRequest`; `requireSudoToken('PATCH','/api/agents/[id]/title')` iff body has a CHANGEABLE_FIELD | `buildAuthContext(auth)` → `updateAgentById` → Change* (each runs gate0Auth) | **yes** ✓ | `UpdateAgentRequest`; changeable: `governanceTitle,name,workingDirectory,avatar,programArgs,program,githubRepo`; simple: `label,model,tags,…` |
| `DELETE /api/agents/[id]` | sudo (strict) + `authenticateFromRequest` | `buildAuthContext(auth)` → `DeleteAgent` (Gate0 `delete-agent`) | **yes** ✓ | query `?hard`, `?deleteFolder` |
| `POST /api/agents/register` | `requireAuth` | `auth.context` → `registerAgent` → `authorize('register-agent')` **deny-all-but-system-owner** (agents-core L1076) | **yes** ✓ | spreads body, but authority is authContext-only |
| `POST /api/agents/import` | `enforceAuth` + sudo (strict) | authContext | **yes** ✓ | import payload |
| `POST /api/agents/create-from-toml` | `enforceAuth` | authContext | yes ✓ (identity verified) | TOML profile |
| `POST /api/agents/create-persona` | `enforceAuth` | authContext | yes ✓ | persona spec |
| `GET /api/agents/by-name/[name]` | `enforceAuth` | token | **yes** ✓ | — |

**CRITICAL VERIFICATION — title escalation via `POST /api/agents` body:** ✓ NOT
exploitable. `CreateAgent` G04 (L6548-6562) hardcodes `role:'autonomous'` on the
registry write and NEVER passes the body `governanceTitle` to it. The desired
title is applied ONLY by calling `ChangeTitle(agent.id, desired.governanceTitle,
{authContext})` at G06/G07b (L6428+, L6494+), which runs `gate0Auth('change-title')`.
A non-manager caller's request to create a MANAGER ⇒ ChangeTitle DENIED ⇒ agent
rolled back. Server-enforced.

## 2. Agent sub-routes (`agents/[id]/*`)

| Route + method | Auth | Identity source | server_enforced |
|---|---|---|---|
| `POST /api/agents/[id]/wake` | `authenticateFromRequest` + buildAuthContext | token; manager-gate enforced downstream | **yes** ✓ |
| `POST /api/agents/[id]/hibernate` | `authenticateFromRequest` + buildAuthContext | token | **yes** ✓ |
| `POST /api/agents/[id]/session` | `requireAuth` | token | **yes** ✓ |
| `PATCH /api/agents/[id]/session` | `requireAuth` | token | **yes** ✓ |
| `GET /api/agents/[id]/session` | (read) | — | unknown (read) |
| `DELETE /api/agents/[id]/session` | `enforceAuth`; sudo when killing/unlinking (strict `/api/agents/[id]/session`) + `authenticateFromRequest` | token | **yes** ✓ |
| `POST /api/agents/[id]/transfer` | `enforceAuth` + sudo (strict) | token | **yes** ✓ |
| role-plugins `GET /api/agents/role-plugins` | `enforceAuth` (read) | token | yes ✓ |
| `POST /api/agents/role-plugins/install` | sudo (strict) + `requireAuth` | authContext | **yes** ✓ |
| `DELETE /api/agents/role-plugins/install` | sudo (strict) + `requireAuth` | authContext | **yes** ✓ |
| `POST /api/agents/role-plugins` | `enforceAuth` | token | yes ✓ |
| `DELETE /api/agents/role-plugins` | `enforceAuth` + sudo (strict) | token | **yes** ✓ |

## 3. Cemetery

| Route + method | Auth | server_enforced |
|---|---|---|
| `GET /api/agents/cemetery` | `authenticateFromRequest` | **yes** ✓ |
| `POST /api/agents/cemetery` (restore) | sudo (strict) + `authenticateFromRequest` | **yes** ✓ |
| `DELETE /api/agents/cemetery` (purge) | sudo (strict) + `authenticateFromRequest` | **yes** ✓ |

## 4. Sessions

| Route + method | Auth | Identity source | server_enforced | Body |
|---|---|---|---|---|
| `GET /api/sessions` | **NONE at handler** — middleware shape-check only | n/a | **partial** ⚠ | query `?local` |
| `POST /api/sessions/create` | `enforceAuth` + `authenticateFromRequest` + buildAuthContext | token (`authorize('create-session')` downstream) | **yes** ✓ | `{agentId?, …}` — agentId is target |
| `GET /api/sessions/[id]/route` | (read) | — | unknown (read) |
| `POST /api/sessions/[id]/stop` | sudo (strict) + `authenticateFromRequest` + `authorize('send-command', targetAgent.id)` | token | **yes** ✓ | — |
| `POST /api/sessions/[id]/restart` | sudo (strict) + auth + RBAC | token | **yes** ✓ | — |
| `POST /api/sessions/[id]/kill` | sudo (strict) + auth + RBAC | token | **yes** ✓ | — |
| `POST /api/sessions/[id]/command` (deprecated) | `authenticateFromRequest` + `authorize('send-command', targetAgent.id)` | token | **yes** ✓ | `{command}` |
| `POST /api/sessions/[id]/rename` | (see file) | token | yes ✓ (RBAC pattern) |
| `POST /api/sessions/activity/update` | `enforceAuth` | token | **yes** ✓ (identity); ⚠ see note | `{…activity}` |
| `POST /api/sessions/me/user-input` | `authenticateFromRequest` | token (self) | **yes** ✓ | input |
| `GET/POST/DELETE /api/sessions/restore` | `enforceAuth` | token | **yes** ✓ | — |

⚠ `GET /api/sessions` (L16) has NO `authenticateFromRequest`/`enforceAuth` in the
handler — it relies SOLELY on the middleware shape-check, which a fake-but-
well-formed `aim_session=` cookie passes (middleware does not crypto-verify).
Contrast `GET /api/agents` which adds CC-GOV-008 handler auth. Impact: leaks the
host's session list (agent names, workdirs) to a caller that forged a cookie
shape. NOT a mutation, NOT an identity-trust escalation — but an inconsistent
metadata-read gate. server_enforced=**partial**.
⚠ `sessions/activity/update` (L32 comment) notes RBAC "this agent == auth.agentId"
is NOT enforced — any authenticated agent can post activity for any session.
Identity is verified; per-target ownership is not. Low impact (activity state),
flagged as partial-on-authorization.

## 5. Teams

| Route + method | Auth | Identity source | server_enforced |
|---|---|---|---|
| `GET /api/teams` | (open read) | — | unknown (read) |
| `POST /api/teams` | `authenticateFromRequest` (→ ChangeTeam/manage-team gate0Auth) | authContext | **yes** ✓ |
| `GET /api/teams/[id]` | `authenticateFromRequest` | token | yes ✓ |
| `PUT /api/teams/[id]` | `authenticateFromRequest` + sudo (strict, when body carries privileged change) | authContext | **yes** ✓ |
| `DELETE /api/teams/[id]` | sudo (strict) + `authenticateFromRequest` | authContext | **yes** ✓ |
| `POST /api/teams/create-with-project` | `enforceAuth` | token | yes ✓ |
| `POST /api/teams/notify` | `authenticateFromRequest` | token | yes ✓ |
| `POST /api/teams/[id]/chief-of-staff` | `enforceAuth`; resolver uses `getManagerId()` server-side | server `managerId` | **yes** ✓ |
| `POST /api/teams/[id]/batch-create-agents` | `authenticateFromRequest` + buildAuthContext | authContext | yes ✓ |
| `GET/POST /api/teams/[id]/tasks`, `PUT/DELETE …/tasks/[taskId]` | `authenticateFromRequest` + buildAuthContext | token | yes ✓ |
| `GET/POST/PUT/DELETE …/documents[/docId]` | `authenticateFromRequest` | token | yes ✓ |
| `GET/PUT …/kanban-config` | `authenticateFromRequest` | token | yes ✓ |
| `GET/POST …/kanban/items`, `PATCH/DELETE …/items/[itemId]` | `authenticateFromRequest`; write gated by `isManager/isOrchestrator/isChiefOfStaff(auth.agentId,id)` | token-derived title | **yes** ✓ |
| `GET/POST …/repos` | `authenticateFromRequest` + buildAuthContext | token | yes ✓ |
| `GET …/composition-check`, `GET /api/teams/stats`, `GET /api/teams/names` | (read) | — | unknown (read) |

## 6. Governance (host-local)

| Route + method | Auth | Identity source | server_enforced | Body |
|---|---|---|---|---|
| `GET /api/governance` | (open read of manager state) | — | unknown (read) | — |
| `POST /api/governance/manager` (set/remove MANAGER) | `enforceSystemOwner` + governance password in `setManagerRole` | system-owner only | **yes** ✓ | `{agentId, password}` — agentId is TARGET |
| `POST /api/governance/password` | `enforceSystemOwner` + sudo (strict) + password | system-owner | **yes** ✓ | `{password,…}` |
| `PATCH /api/governance/user` | `authenticateFromRequest` + buildAuthContext | token | yes ✓ | user profile |
| `GET /api/governance/reachable` | (read) | — | unknown (read) | — |
| `GET/POST /api/governance/trust` | `enforceSystemOwner` | system-owner | **yes** ✓ | trust record |
| `DELETE /api/governance/trust/[hostId]` | `enforceSystemOwner` | system-owner | **yes** ✓ | — |
| `GET /api/governance/transfers` | `authenticateFromRequest` | token | yes ✓ | — |
| `POST /api/governance/transfers` | `authenticateFromRequest`; **`requestedBy = auth.agentId`** (NOT body, L76) + `isManager/isChiefOfStaffAnywhere(requestedBy)` (L97) | token | **yes** ✓ | `{agentId, fromTeamId, toTeamId, note}` |
| `POST /api/governance/transfers/[id]/resolve` | `authenticateFromRequest`; resolver from auth; `isManager`/`getManagerId` checks | token | **yes** ✓ | resolve verdict |

## 7. v1 governance / auth (AID + cross-host)

| Route + method | Auth | Identity source | server_enforced | Body / headers |
|---|---|---|---|---|
| `POST /api/v1/auth/token` | **Ed25519 proof-of-possession** vs agent's stored pubkey (`verifyProofWithPublicKeyHex`, L133) | issued token title = `agent.governanceTitle` from REGISTRY (L143), team from registry (L147) | **yes** ✓ | `{grant_type, agent_identity(b64url), proof, scope?}` |
| `POST /api/v1/auth/ibct` | **Ed25519 proof** (`verifyProofWithPublicKeyHex`, L68) | identity from verified proof | **yes** ✓ | `{proof, identity{public_key}}` |
| `POST /api/v1/auth/rotate-key` | Authorization header → `rotateKey(authHeader)` validates existing key | token (self) | **yes** ✓ | — |
| `POST /api/v1/auth/rotate-keys` | (service-validated) | token | yes ✓ (delegates to amp-service) |
| `DELETE /api/v1/auth/revoke-key` | (service-validated) | token | yes ✓ |
| `POST /api/v1/governance/requests` (LOCAL submit) | governance **password** (verified in `submitCrossHostRequest`); `requestedBy`/`requestedByRole` are **client-supplied** (L101-110) | password-gated; requestedBy NOT cross-checked vs auth token | **partial** ⚠ | `{type, password, targetHostId, requestedBy, requestedByRole, payload{agentId}}` |
| `POST /api/v1/governance/requests` (REMOTE recv, `fromHostId`) | **Ed25519 host signature** `verifyHostAttestation(signedData,sig,knownHost.publicKeyHex)` + ts freshness (L46-72) | host key | **yes** ✓ | body + `X-Host-Id/-Signature/-Timestamp` |
| `GET /api/v1/governance/requests` | (validated read) | — | unknown (read) | query filters |
| `POST /api/v1/governance/requests/[id]/approve` | `authenticateFromRequest`; **approver = `auth.agentId`** (self-assert blocked for agents, L41) + password verified in `approveCrossHostRequest` | token (or system-owner names approver) | **yes** ✓ | `{password, approverAgentId?}` |
| `POST /api/v1/governance/requests/[id]/reject` | `authenticateFromRequest` + password | token | yes ✓ | `{password,…}` |
| `POST /api/v1/governance/sync` | **Ed25519 host signature** + body-hash binding + ts freshness (L57-79) | host key | **yes** ✓ | `GovernanceSyncMessage` + `X-Host-*` |
| `GET /api/v1/governance/sync` | **Ed25519 host signature** (L92-106) | host key | **yes** ✓ | `X-Host-*` |

⚠ `POST /api/v1/governance/requests` LOCAL branch trusts body `requestedBy` /
`requestedByRole` as the asserted submitter identity (only the governance
`password` is verified, inside `submitCrossHostRequest`). These are NOT
cross-checked against the authenticated token. Because the result is a
QUEUED cross-host request that a remote MANAGER still must approve (the approve
route DOES derive approver from auth + password), the blast radius is limited to
queue-pollution / mislabeled-submitter, not direct privilege escalation. Marked
**partial** — recommend deriving `requestedBy`/`requestedByRole` from the
authenticated token like `governance/transfers` does (L76).

## 8. v1 AMP (messaging / registration / federation)

| Route + method | Auth | Identity source | server_enforced |
|---|---|---|---|
| `GET /api/v1/health`, `GET /api/v1/info` | none (whitelisted, public) | — | n/a (no secrets) |
| `POST /api/v1/register` | none (whitelisted bootstrap) | — | **yes** ✓ — onboarding cannot grant a governance title (title is registry-set later via ChangeTitle); mints an AMP key only |
| `POST /api/v1/route` | Authorization verified inside `routeMessage`; sender title = registry (`getAgent(auth.agentId)`, amp-service L861/L1197) for local, or **Ed25519 role-attestation** (`verifyRoleAttestation` vs forwarding host pubkey, L780-786) for mesh | token / attested host | **yes** ✓ — client `X-AMP-Sender-Role` header is NOT trusted; comm-graph (`validateMessageRoute`, L1212) uses the verified title |
| `GET/POST /api/v1/messages/pending`, `DELETE` (ack) | (AMP key validated in service) | token | yes ✓ |
| `POST /api/v1/messages/[id]/read` | (service) | token | unknown |
| `POST /api/v1/federation/deliver` | inbound federation; envelope signature verified in `deliverFederated` | envelope sig | partial/unknown (not script-called) |
| `GET /api/v1/mesh/chat`, `POST` | `enforceAuth` (+ `authenticateFromRequest` on POST) | token | yes ✓ |
| `GET /api/v1/mesh/chat/history` | `enforceAuth` | token | yes ✓ |
| `GET/POST /api/v1/mesh/humans` | `enforceAuth` (+auth on POST) | token | yes ✓ |
| `GET /api/v1/agents`, `GET /api/v1/agents/resolve/[address]` | (read) | — | unknown (read) |
| `GET/PATCH /api/v1/agents/me` | `authenticateFromRequest`; `DELETE` adds sudo (strict) | token (self) | **yes** ✓ |

## 9. Messages (host-local AMAMA mailbox)

| Route + method | Auth | Identity source | server_enforced |
|---|---|---|---|
| `GET /api/messages` | `authenticateFromRequest` | token | **yes** ✓ |
| `POST /api/messages` | `authenticateFromRequest` + buildAuthContext | token (sender = auth) | **yes** ✓ |
| `PATCH /api/messages` | `authenticateFromRequest` | token | yes ✓ |
| `DELETE /api/messages` | `authenticateFromRequest` | token | yes ✓ |
| `POST /api/messages/forward` | `authenticateFromRequest` | token | yes ✓ |
| `GET /api/messages/meeting` | `authenticateFromRequest` | token | yes ✓ |

## 10. Groups

| Route + method | Auth | server_enforced |
|---|---|---|
| `GET /api/groups` | (open read) | unknown (read) |
| `POST /api/groups` | `enforceAuth` + `authenticateFromRequest` + buildAuthContext | **yes** ✓ |
| `GET /api/groups/[id]` | (read) | unknown (read) |
| `PUT /api/groups/[id]` | `enforceAuth` + `authenticateFromRequest` | **yes** ✓ |
| `DELETE /api/groups/[id]` | `enforceAuth` + `authenticateFromRequest` | **yes** ✓ |
| `POST /api/groups/[id]/subscribe` | `enforceAuth` + `authenticateFromRequest` | **yes** ✓ |
| `POST /api/groups/[id]/unsubscribe` | `enforceAuth` + `authenticateFromRequest` | **yes** ✓ |
| `POST /api/groups/[id]/notify` | `enforceAuth` + `authenticateFromRequest` + buildAuthContext | **yes** ✓ |

## 11. Hosts

| Route + method | Auth | Identity source | server_enforced |
|---|---|---|---|
| `GET /api/hosts` | (open read) | — | unknown (read) |
| `POST /api/hosts` | `enforceSystemOwner` | system-owner | **yes** ✓ |
| `PUT /api/hosts/[id]` | `enforceSystemOwner` | system-owner | **yes** ✓ |
| `DELETE /api/hosts/[id]` | `enforceSystemOwner` | system-owner | **yes** ✓ |
| `GET /api/hosts/identity` | (read self identity) | — | unknown (read) |
| `GET /api/hosts/health` | (read) | — | unknown (read) |
| `POST /api/hosts/register-peer` | **NONE at route** → `registerPeer(body)`; structure-validated, loop/self-guards, but NO Ed25519 host-signature verify of the registrant (peer pubkey is self-asserted, stored TOFU) | n/a | **partial** ⚠ |
| `POST /api/hosts/exchange-peers` | **NONE visible at route** → service | unknown | partial/unknown |
| `GET/POST /api/hosts/sync` | `authenticateFromRequest` | token | yes ✓ |

⚠ `POST /api/hosts/register-peer` (`services/hosts-service.ts::registerPeer`
L675) does structural validation + propagation-loop + self-registration guards
but NO cryptographic verification of the registering peer — the peer's
`publicKeyHex` is accepted as self-asserted (trust-on-first-use). Middleware's
shape-check is the only gate before the handler. Downstream USE of that peer key
IS signature-gated (governance-sync/requests verify `verifyHostAttestation`
against the stored key), so a forged peer cannot forge governance state — but it
can pollute the host list. server_enforced=**partial** (TOFU registration;
signature-gated use).

---

## Summary of identity-trust findings (the audit's core question)

**The dominant pattern is correct and server-enforced.** Across the entire
script-touched surface, the SERVER derives the actor's identity + governance
title from (a) a signed AID/IBCT token, (b) a server-issued session secret hashed
in the registry, or (c) an Ed25519 host signature for mesh — and runs RBAC
(`authorize` / `gate0Auth`) against THAT, never against a client-supplied
`governanceTitle`/`role`/`agentId`. `X-Agent-Id` mismatches are rejected (403).
The headline escalation vectors a malicious script could try are all closed:

- `POST /api/agents {governanceTitle:'manager'}` → title applied only via
  `ChangeTitle` + `gate0Auth('change-title')`; non-manager ⇒ denied + rollback. ✓
- `POST /api/v1/auth/token` claiming a higher title → impossible; issued title
  read from registry after Ed25519 proof. ✓
- `POST /api/v1/route` with forged `X-AMP-Sender-Role: manager` → ignored; title
  is registry-derived (local) or attestation-verified (mesh). ✓
- `POST /api/governance/manager` to self-promote → `enforceSystemOwner` blocks
  any agent token. ✓

**Three client-trust / gap points worth tracking (none are direct privilege
escalation, but all are server-trusts-client or missing-handler-auth):**

1. **`POST /api/v1/governance/requests` (local branch)** — trusts body
   `requestedBy`/`requestedByRole`; only the governance password is verified.
   Mitigated by remote MANAGER approval (approve route derives approver from
   auth). Recommend deriving submitter from the token (mirror `transfers` L76).
   **partial**
2. **`GET /api/sessions`** — no handler-level crypto auth; relies on middleware
   shape-check only. Leaks session metadata (names/workdirs) to a forged-cookie
   caller. Inconsistent with `GET /api/agents` (which adds handler auth).
   **partial**
3. **`POST /api/hosts/register-peer`** — TOFU peer registration, no Ed25519
   verify of registrant (downstream USE is signature-gated). **partial**

Minor: `POST /api/sessions/activity/update` verifies identity but not
per-session ownership (any authed agent can post any session's activity).
