# Measure: null identity vs strict gate (TRDD-HGE9T6VT, commit 85d71e123)

## 1. Paths that reach the gate with auth null
- VERIFIED services/headless-router.ts:5108 `let credentialAuth: AgentAuthResult | null = null`; it is only reassigned at :5111 inside `if (pathname.startsWith('/api/') && !HEADLESS_AUTH_WHITELIST.some(...))` (:5109).
- So null reaches headlessStrictDecision (:5132) in exactly these cases:
  a. Whitelisted /api paths (HEADLESS_AUTH_WHITELIST :4894-4913): auth/login, logout, session, setup-init, setup-verify, v1/health, v1/info, capabilities, v1/register, v1/auth/challenge, statusline/ingest. Block skipped, stays null.
  b. Non-/api paths: block skipped. Routes list has none (measured: NONAPI set empty over 254 routes).
  c. Peer exemption: :5031-5033 `if (pathname === '/api/v1/route' && x-forwarded-from) return { valid: true, auth: null }` (`auth: null` deliberate, comment :5029).
  d. Credential check throws: :5050 returns `{valid:false, auth:null}` but handle() returns 401 at :5113-5122 first, so the gate is never reached.
- Any other host-to-host call (no bearer/cookie, not whitelisted, not /api/v1/route) is rejected 401 by the structural gate (:5069-5078) before and after 85d71e123; it never reaches the strict gate.

## 2. Remote-host callers without agent credentials (VERIFIED by reading each call site)
Strictness = security-registry.json `entries`, 52 keys, all "strict". Nothing below is a registry key; wildcard matching checked by running requiresSudo (see 4).
| caller (file:line) | METHOD path | strict? |
|---|---|---|
| services/amp-service.ts:348 forwardToHost; lib/message-send.ts:310,587 (X-Forwarded-From) | POST /api/v1/route | no |
| lib/governance-sync.ts:124 (host signature headers) | POST /api/v1/governance/sync | no |
| lib/governance-sync.ts:249 | GET /api/v1/governance/sync | no |
| services/cross-host-governance-service.ts:756,798 | POST /api/v1/governance/requests, /requests/[id]/reject | no |
| lib/agent-directory.ts:295 | GET /api/agents/directory | no |
| lib/agent-registry.ts:2824 | GET /api/agents/by-name/[name] | no |
| services/agents-core-service.ts:1288 | GET /api/agents | no |
| services/agents-messaging-service.ts:111 | GET /api/agents/email-index | no |
| lib/host-sync.ts:164, services/hosts-service.ts:260,612 | GET /api/config | no |
| lib/host-sync.ts:364; server.mjs:2376 | POST /api/hosts/register-peer | no |
| lib/host-sync.ts:516,597 | POST /api/hosts/exchange-peers | no |
| services/sessions-service.ts:867 (httpPost) | POST /api/sessions/create | no |
| services/agents-docker-service.ts:73 | POST /api/agents/docker/create | no |
| services/agents-transfer-service.ts:1260 | POST /api/agents/import (no credential) | YES strict key POST_/api/agents/import |
Note: only the last row targets a strict template. It carries no bearer/cookie, so headless answered 401 at :5069-5078 before 85d71e123 and still does; the new gate is never reached. (services/agents-transfer-service.ts:1237 GET export targets selfHost, not remote.)

## 3. Conclusion
VERIFIED: no legitimate null-identity request hits a strict template. Null identities come only from whitelisted paths and /api/v1/route (peer); measured with requiresSudo over all 12 whitelisted/peer paths x GET/POST/PUT/PATCH/DELETE: zero strict. The only strict remote target (POST /api/agents/import) never reaches the gate (401 before). Therefore no request gets a new 403 from the null branch; pre-commit behaviour for the import case was identical 401 (:5069-5078, unchanged by the commit).
Caveat (INFERRED): a future strict route added to the whitelist or /api/v1/route would 403 (fail-closed by design, gate :89-91).

## 4. Narrowing in defaultIsStrict (lib/headless-strict-gate.ts:84-87)
Measured with tsx over __listHeadlessRoutesForTest (254 routes, literal = no "["): requiresSudo true via wildcard key but not an exact key, now ungated:
1. DELETE /api/sessions/restore (matches DELETE_/api/sessions/[id]) - handler services/headless-router.ts:880: owner-only (auth then isSystemOwner check, ~:882-885). Should NOT be strict; owner-only by hand. VERIFIED.
2. POST /api/sessions/me/restart (matches POST_/api/sessions/[id]/restart) - self-only, derived from auth.agentId (handler comment ~:1029-1037); deliberately non-strict. Should NOT be strict. VERIFIED by comment/gate doc; handler body not traced in full (INFERRED).
3. DELETE /api/agents/creation-helper/session (matches DELETE_/api/agents/[id]/session) - handler :1389-1395: authenticate then isSystemOwner or 403. Should NOT be strict (owner-only wizard). VERIFIED.
No other literal route is affected. Not an issue before the narrowing? Before it, each would get decideAidTitle with no rule -> 403 for agents; owner passes. So the narrowing preserves owner-only behaviour via handlers.

## 5. Existing test of a peer-forwarded strict request in headless
None. tests/unit/amp-forwarded-from-peer-auth.test.ts and tests/unit/headless-strict-gate-router.test.ts:220 drive POST /api/v1/route (non-strict). The null/undefined-auth fail-closed branch is unit-tested only through headlessStrictDecision directly (tests/unit/headless-strict-gate.test.ts) (not opened in detail; INFERRED from grep: no x-forwarded-from in it).

Scratch script (not in repo): /private/tmp/claude-501/-Users-USER-ai-maestro/8f2c3d74-a6e7-47cf-beef-6e216a7758d5/scratchpad/m.ts
