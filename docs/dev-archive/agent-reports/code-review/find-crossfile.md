# Cross-file linkage review — security-spine diff

**Verdict: none** — no broken cross-file linkages found. Every changed/removed/added symbol traces cleanly to its callers/callees.

## Verification ledger (all PASS)

1. **`validateAndConsumeSudoToken` REMOVED** — ZERO residual callers in src (grep of `lib app services server.mjs middleware.ts` = NONE). All 3 real call sites migrated to `verifyAndConsumeSudoToken(rawToken, spec)`:
   - lib/sudo-guard.ts:136 — passes `{ operation:{method,path:pathTemplate}, acceptSubject }`; maps `subject_mismatch`/`operation_mismatch`/`missing|expired|unknown` to HTTP shapes.
   - app/api/auth/webauthn/register/route.ts:60 — passes spec, handles new reason union.
   - app/api/auth/webauthn/credentials/route.ts:46 — same.
   New `ConsumeResult` reason union (`…|subject_mismatch|operation_mismatch`) is consumed correctly by all callers. Tests migrated to new name.

2. **`consumeNonce`/`issueNonce` (lib/aid-nonce.ts)** — arg + result shapes correct:
   - `issueNonce(fingerprint) -> {nonce,expires_in}|null`; caller app/api/v1/auth/challenge/route.ts:82 handles the `null` (503 nonce_capacity) and reads `issued.nonce/.expires_in`.
   - `consumeNonce(nonce,fingerprint) -> {ok}|{ok:false,reason}`; caller app/api/v1/auth/token/route.ts:158 passes both args and handles `.ok`/`.reason` (401 invalid_nonce).

3. **`isWsRequestAuthorized` (lib/ws-auth-gate.ts)** — WIRED correctly: server.mjs:1114-1124 awaits it inside `wss.on('connection')` at 1116, BEFORE remote-host routing (1127) and BEFORE local PTY attach (>1154). Closes socket on failure (`ws.close(1008)`) and on throw (`ws.close(1011)`, fail-closed). Passes `request?.headers` (Node lowercased headers) matching the gate's `get` helper. Non-consuming (pure-read validators), so a one-shot AID token isn't burned. `await import('./lib/ws-auth-gate.ts')` follows the established `.ts` dynamic-import pattern (~18 precedents in server.mjs) and full mode runs via `tsx server.mjs` per package.json (not plain node), so the `.ts` import resolves.

4. **`/api/v1/auth/challenge`** — whitelisted for anon bootstrap in middleware.ts:51 (`/^\/api\/v1\/auth\/challenge(\/|$)/`) AND mirrored in services/headless-router.ts:1630-1632.

5. **`requireSudoToken` (sudo-guard) signature** — UNCHANGED (`request, method, pathTemplate`); only internals refactored. Callers (app/api/settings/auto-update/route.ts:60, .../run/route.ts:27, etc.) unaffected. No exported-signature change to element-management-service in this diff.
