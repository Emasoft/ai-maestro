# Dimension: AUTH / IDENTIFICATION HARDNESS

**Scope premise.** The CLI script layer (`scripts/*.sh` → `~/.local/bin`) is an
UNTRUSTED convenience wrapper: it runs on the agent's own machine, on a
user-writable PATH, carrying the agent's `AID_AUTH`. The SERVER (`app/api/**` +
`lib/` + `services/`) is the only real security boundary. A finding is reported
as a real issue ONLY when there is a concrete **server-side gap** (a control the
server does not enforce) — every claim below was VERIFIED against actual source
(file:line), not trusted from the inventory maps.

**Layer tags (future-integrity architecture).**
- **L1** = the future code-sign + hash + scan-before-execute integrity layer
  (closes *script/file tampering*: a modified script halts).
- **L2** = SERVER AUTHORITY: the server derives identity + title from the
  AID-resolved registry record and enforces governance on every mutation
  regardless of client input. L1 does NOT replace L2 — a perfectly-signed
  script still carries the agent's `AID_AUTH`, and the agent can bypass the
  script and `curl` the API directly. L2 must be solid NOW.

**Headline verdict.** The L2 core is strong and was confirmed by reading source:
identity is established from a cryptographically-verified token whose payload is
server-stored, the governance title used in every `authorize()` decision is
re-derived server-side from the registry (never from a client header/body),
`authorize()` fails closed on errored auth, and the legacy no-password backdoor
(BYPASS-2) is closed. The findings below are the residual gaps — two of them
(AH-01 sudo non-binding, AH-02 PoP replay window) are genuine server-side
hardening gaps in the crypto-identity path; two (AH-06, AH-07) are total
server-boundary bypasses where a script mutates the local filesystem and the
server is never consulted.

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| AH-01 | Sudo token is one-shot + TTL but NOT bound to the operation/route, and the consuming caller's subject is discarded — a captured sudo token is replayable to ANY strict op within the TTL | MEDIUM | `lib/sudo-auth.ts:34-40,72-90,102-124`; `lib/sudo-guard.ts:40-45` | `SudoRecord` carries only `{tokenHash, expiresAt, subject}` — NO `operation`/`route`/`method`/`targetId` field (`sudo-auth.ts:34-40`). `issueSudoToken` binds `subject` (`:88`) but `requireSudoToken` accepts on `result.ok` and **never reads `result.subject`** and **never matches the token to `pathTemplate`/`method`** — those are used only by `requiresSudo()` (`sudo-guard.ts:36,40-45`). So a token minted intending "delete agent X" is equally valid for "delete team Y", "purge cemetery", or "set governance password" within the 60 s window, by any caller that obtains it. | partial | L2 | Bind the sudo token to the operation at mint (record `method`+`pathTemplate`+optional `targetId`), and at consume require (a) `subject === auth.agentId`/system-owner and (b) the request's route matches the token's bound operation. Keep the one-shot + TTL. |
| AH-02 | AID proof-of-possession is verified only against a 5-minute timestamp window with NO server-issued nonce/challenge and NO used-proof tracking — a captured proof is replayable for up to 5 min to mint additional governance tokens | MEDIUM | `lib/aid-token.ts:57,194-206`; `app/api/v1/auth/token/route.ts:126-140` | Proof signing input is `aid-token-exchange\n{timestamp}\n{serverUrl}` with a **client-chosen** timestamp (`aid-token.ts:202`); the only anti-replay is `Math.abs(now-timestamp) <= PROOF_TIMESTAMP_WINDOW_SECONDS` (=300, `:57,197-199`). The token route does NOT issue a challenge and does NOT record consumed proofs — there is no nonce store and no dedup of `(fingerprint,timestamp,signature)` (`token/route.ts:126-140`, straight to `verifyProofWithPublicKeyHex` then `issueGovernanceToken`). Server binds the proof to `http://localhost:${PORT}` (not `x-forwarded-host`, `:127-131`), which blocks cross-domain replay but NOT same-server replay within 5 min. Per-identity rate limit is 30/min (`:84`), so dozens of replays are allowed before throttling. | partial | both | L2: issue a one-time server challenge (nonce) the agent must sign, OR persist a short-lived consumed-proof set keyed by `sha256(signature)` and reject duplicates; consider shrinking the 300 s window. L1: signing the agent's keys/scripts reduces the chance a proof is captured by a tampered local tool, but does not close server-side replay. |
| AH-03 | `POST /api/hosts/register-peer` is a STATE-MUTATING route with NO handler-level `authenticateFromRequest`, and accepts the registrant's `publicKeyHex` trust-on-first-use (no Ed25519 verify of the registrant) | MEDIUM | `app/api/hosts/register-peer/route.ts:9-25`; `services/hosts-service.ts:675-743` | Route handler calls `registerPeer(body)` directly with no auth call (`register-peer/route.ts:16`). `registerPeer` does structural validation, propagation-depth/dedup, and self-registration guards (`hosts-service.ts:678-743`) but performs NO cryptographic verification of the registering peer — the peer's `publicKeyHex` is stored as self-asserted. Reachable by any caller with a middleware-shape-valid credential (including any authenticated agent token). Blast radius is limited: downstream USE of the peer key IS Ed25519-gated (governance-sync/requests verify `verifyHostAttestation` against the stored key), so a forged peer cannot forge governance state — but it can pollute the host list and seed a key the host will later trust for that hostId. | partial | L2 | Add `authenticateFromRequest`/`enforceSystemOwner` (peer registration is a host-operator action), and require the registrant to prove possession of the claimed host key (sign the registration with the peer host key) before storing it. |
| AH-04 | `POST /api/v1/governance/requests` (LOCAL submit branch) trusts client-supplied `requestedBy` / `requestedByRole` as the asserted submitter identity — only the governance password is verified, not the authenticated token | LOW | `app/api/v1/governance/requests/route.ts:90-125` | LOCAL branch validates `requestedBy`/`requestedByRole` for FORMAT only (`:101-110`) and verifies the governance `password` (server-side inside `submitCrossHostRequest`, `:121`); it does NOT cross-check `requestedBy`/`requestedByRole` against the authenticated token, unlike `POST /api/governance/transfers` which derives `requestedBy = auth.agentId`. Mitigated: the result is a QUEUED cross-host request a remote MANAGER must approve, and the approve route derives the approver from auth + password; and submission requires the governance password (an ordinary agent should not hold it). Blast radius = queue pollution / mislabeled submitter, not direct privilege escalation. | partial | L2 | Derive `requestedBy`/`requestedByRole` from the authenticated token (mirror `governance/transfers` L76); treat the body fields as advisory only. |
| AH-05 | `GET /api/sessions` has NO handler-level crypto auth — it relies solely on the middleware shape-check, which a syntactically-valid-but-fake `aim_session=` cookie passes; leaks the host session list (agent names, workdirs, hostnames) | LOW | `app/api/sessions/route.ts:16-35`; `middleware.ts:62-91` | Handler calls `listSessions()`/`listLocalSessions()` with no `authenticateFromRequest`/`enforceAuth` (`sessions/route.ts:16-27`). `middleware.hasCredential` is an explicitly-documented shape check, not a crypto verify (`middleware.ts:49-52,65`) — a cookie matching `aim_session=[A-Za-z0-9_+/=\-]+` passes. Contrast `GET /api/agents` which adds CC-GOV-008 handler auth. Not a mutation and not an identity-trust escalation, but an inconsistent metadata-read gate that leaks topology to a forged-cookie caller. | partial | L2 | Add `authenticateFromRequest` at the handler (match `GET /api/agents`); deny on `auth.error`. |
| AH-06 | `aimaestro-agent.sh skill install --scope user` writes `~/.claude/skills/<name>` directly on the local filesystem with NO API call — a state-mutating, user-scope install that the server NEVER sees, gated only by a bypassable local pattern-scan | HIGH | `scripts/agent-skill.sh:205-296,364-369` | Default `scope="user"` (`agent-skill.sh:206`) → `target_dir="$HOME/.claude/skills/$skill_name"` (`:283`) → local `unzip`/`cp` (`:315,356`). Zero HTTP, zero server boundary. The only check is `scan_skill_security` (`:365`), a local grep that a determined caller bypasses. This violates the "AI Maestro never installs user-scope" IRON rule (per project memory) with NO server enforcement BECAUSE the operation never touches the API — there is no L2 boundary to enforce. A signed script (L1) prevents tampering with the installer, but a script that legitimately offers user-scope install is itself the problem. | no | both | Route ALL element installs through the server API so the server can reject user-scope installs (only the human via Settings → Plugins may install user-scope). Until then this is an unmediated local write. L1 signing prevents the installer being altered; L2 (route-through-API) is the real fix. |
| AH-07 | `amp-send.sh` LOCAL (`.local`) delivery writes the message straight into the recipient's `~/.agent-messaging/.../inbox/` — completely bypassing the server `/api/v1/route` Ed25519 + comm-graph (`validateMessageRoute`) enforcement | HIGH | `scripts/amp-send.sh:466-509`; comm-graph server-only at `services/amp-service.ts:1197,1212` / `lib/communication-graph.ts` | When the recipient resolves to a local AMP dir (`amp-send.sh:485`), the script does `echo "$DELIVERY_MSG" > "${RECIPIENT_INBOX}/${SENDER_DIR}/${MSG_ID}.json"` (`:509`) — a direct filesystem write. The title-based directed comm-graph that forbids e.g. ORCHESTRATOR→MANAGER is enforced ONLY on the server route (`amp-service.ts:1197` derives sender title from registry, `:1212` calls `validateMessageRoute`); local FS delivery is NOT subject to it. So any local agent can inject a message into any other local agent's inbox regardless of the comm-graph, and that message text is content the recipient agent reads (prompt-injection surface). The only local mitigation is `apply_content_security` (`:505`), a pattern-scan injection-wrapper, NOT the comm-graph. | partial | both | Make local delivery go through `POST /api/v1/route` (or a localhost-internal equivalent) so `validateMessageRoute` + signature verification run for same-machine delivery too; do not let a `.local` shortcut skip the comm-graph. L1 signing hardens the sender script; L2 (route-through-server) closes the comm-graph bypass. |
| AH-08 | (Verified NON-issue, recorded for completeness) Title escalation via `POST /api/agents {governanceTitle:'manager'}` is NOT exploitable | INFO | `services/element-management-service.ts:98-129` (gate0Auth); `lib/authorization.ts:70-72,87-126`; `app/api/v1/auth/token/route.ts:143` | CreateAgent hardcodes the registry write role and applies the desired title only via `ChangeTitle` → `gate0Auth('change-title')` → `authorize` (manager/COS-only, never-self); AID token title is read from the registry after Ed25519 proof (`token/route.ts:143`), not from the request; `X-AMP-Sender-Role` is ignored (sender title is registry/attestation-derived). `authorize` fails closed on `auth.error` FIRST (`authorization.ts:70-72`). A client cannot inject a title into the policy path. | yes | L2 | None — control verified solid. Keep as regression anchor. |
| AH-09 | (Verified NON-issue) No residual no-auth-and-no-cookie acceptance — the legacy "open access when no password set" backdoor is closed; `X-Agent-Id` without `Authorization` is rejected | INFO | `lib/agent-auth.ts:53-92`; `middleware.ts:34-46,108-118` | Case 1 (no Bearer, no `X-Agent-Id`) requires a valid `aim_session` cookie else 401 — BYPASS-2 explicitly closed (`agent-auth.ts:55-83`). Case 2 (`X-Agent-Id` without `Authorization`) → 401 anti-spoof (`:87-91`). Middleware whitelist is only login/logout/session/setup-init/setup-verify/health/info/register; no localhost exemption (`middleware.ts:34-46`). The `authenticateAgent` switch ends in `throw` on the unreachable branch rather than a silent allow (`:174-175`). | yes | L2 | None — control verified solid. |

## Notes on the two HIGH findings (AH-06, AH-07)

These are the clearest illustrations of the audit's core premise: **even a
perfectly-hardened L2 server is useless for an operation that never reaches the
server.** Both `skill install --scope user` and `amp-send` local delivery
short-circuit the API and mutate the local filesystem directly. The server has
NO opportunity to enforce the user-scope prohibition (AH-06) or the comm-graph
(AH-07). L1 (signing/scan-before-execute) prevents the *script binary* from being
tampered with, but the un-tampered script is itself performing an unmediated
mutation — so the durable fix is **L2**: route these operations through the
server so its authority applies. They are tagged `both` because L1 closes the
tamper vector and L2 closes the bypass vector; only L2 actually re-imposes
governance on the operation.

## Verification method

Every row was confirmed by reading the cited source in this session:
`lib/agent-auth.ts` (identity resolution, BYPASS-2 closure), `lib/aid-token.ts`
(PoP verify, token issue/validate, replay window), `app/api/v1/auth/token/route.ts`
(no nonce/challenge), `lib/sudo-auth.ts` + `lib/sudo-guard.ts` (one-shot/TTL but
no operation/subject binding), `lib/authorization.ts` + `services/element-management-service.ts`
(RBAC fail-closed, server-derived title), `middleware.ts` (shape-only gate, no
localhost exemption), `app/api/sessions/route.ts` and `app/api/hosts/register-peer/route.ts`
and `app/api/v1/governance/requests/route.ts` (handler-auth gaps),
`lib/amp-auth.ts` + `lib/session-secret.ts` (legacy-path fail-closed),
`scripts/agent-skill.sh` and `scripts/amp-send.sh` (client-side server bypasses).
The three inventory maps' core claims held up under skeptical re-reading; the
findings above are the residual server-side gaps they flagged as `partial` plus
the two `no-boundary` script bypasses, each promoted to a concrete remediation.
