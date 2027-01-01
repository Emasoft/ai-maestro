# TRDD-HGE9T6VT measurement: headless vs the strict-route table (2026-10-17)

Method: read lib/sudo-guard.ts, services/headless-router.ts, security-registry.json, tests/unit/headless-*; enumerated headless routes with a throwaway node script (regex over the `routes` array, 254 entries, first-match per METHOD+concrete path, plus the DELEGATED_STRICT_ROUTES table). Ran vitest on the two existing coverage tests: 8/8 pass (VERIFIED).
Registry: 52 strict entries (VERIFIED, grep count). 27 are served headless, 25 are not.

## 1. Full mode: how the table is applied (VERIFIED)
- Not in middleware.ts (no mention of requiresSudo/sudo-guard/security-registry in ~/ai-maestro/middleware.ts). Each Next route calls `requireSudoToken(request, 'METHOD', '/path/[tpl]')` itself as its first statement, with the template spelled in the route (e.g. app/api/teams/route.ts:79, app/api/agents/[id]/route.ts:121,167).
- lib/sudo-guard.ts:63 `requireSudoToken`: first `ensureStrictRoutesChecked()` (L592; cross-checks registry strict set against SYSTEM_OWNER_ONLY_STRICT + AGENT_POLICY_PENDING + STRICT_AGENT_RULES via `assertStrictRoutesDeclared` L546, THROWS on disagreement, re-throws on every guarded request until fixed), then `if (!requiresSudo(method, pathTemplate)) return null` (non-strict: no check), then `authenticateFromRequest`; `!ctx.isSystemOwner` -> `requireAidTitle(...)` (agent path, never sudo); owner -> x-sudo-token verification.
- `requireAidTitle` (L871) is a NextResponse adapter over `decideAidTitle(auth, method, pathTemplate, pathname?)` (L755): (a) SYSTEM_OWNER_ONLY_STRICT -> 403 aid_title_forbidden; (a2) AGENT_POLICY_PENDING -> 403 agent_policy_undefined; (b) `const rule = STRICT_AGENT_RULES[routeKey]; if (!rule) return {status:403, error:'aid_title_forbidden', message:'This operation is not available to agents.'}` = fail closed for an undeclared strict route (agent path); (b2) `rule.deferToRoute` -> null; then authorize().
- Fail-open edges (VERIFIED by reading): a route absent from the registry is "normal" (requiresSudo false). A missing registry file warns and marks nothing strict (lib/security-registry.ts:108-109; sudo-guard.ts readStrictRouteKeys skips the cross-check when the file is absent).
- The headless-usable extraction already exists: `decideAidTitle` is pure (no NextRequest) and its docstring says it is the "TRDD-HGE9T6VT extraction" for a non-Next caller (L748-754). It has NO headless caller yet (headless-router.ts mentions it only in comments, L1264).

## 2. Every headless handler whose key is strict (27 of 52)
a = forwards to the full-mode Next handler; b = calls authorize() itself; c = neither (hand-rolled inline check or service-level auth, NOT the table). Line = `{ method:` entry start. Categories are VERIFIED unless marked INFERRED. "pins" = tests/unit/headless-strict-route-authz-coverage.test.ts (detector) category.

| registry key | headless line | cat | evidence |
|---|---|---|---|
| DELETE_/api/agents/[id] | 2281 | a (hard only) / c (soft) | `asksHard` -> delegateNextRoute(app/api/agents/[id]/route DELETE) L2286-2296; soft path = authenticateAgent + DeleteAgent pipeline, no sudo (L2297+). Detector: delegated |
| DELETE_/api/agents/[id]/session | 1430 | c | authenticateAgent then `unlinkOrDeleteAgentSession(..., buildAuthContext)`; the service does `if (!authContext.isSystemOwner) authorize(...)` (agents-core-service.ts ~L1891-1901, VERIFIED by grep window). No sudo token. |
| PATCH_/api/agents/[id]/session | 1414 | c | authenticateAgent + `sendAgentSessionCommand`; service-level authorize (agents-core-service.ts ~L1574-1593). No sudo token. |
| POST_/api/teams | 3663 | c | authenticateAgent + `createNewTeam({authContext})`; MANAGER check in service (teams-service.ts ~L325). No sudo token. |
| DELETE_/api/teams/[id] | 3640 | c | authenticateAgent + `DeleteTeam(..., {authContext, password: body.password})` (inline password, no sudo token) |
| PUT_/api/teams/[id] | 3609 | a | delegateNextRoute(app/api/teams/[id]/route PUT) L3636-3638 |
| PUT_/api/teams/[id]/orchestrator | 3546 | c | inline `isManager(...) \|\| isChiefOfStaff(...)` check L3562-3566; no sudo, no table |
| DELETE_/api/teams/[id]/orchestrator | 3574 | c | same inline check L3584-3587 |
| DELETE_/api/agents/cemetery | 2161 (dead) / DELEGATED_STRICT_ROUTES L4834 | a | matchRoute consults the `DELEGATED_STRICT_ROUTES` table first (L4800) -> delegateNextRoute(app/api/agents/cemetery/route DELETE). In-table entry L2161 is superseded dead code (own comment L4821-4824). Note the detector still lists this key as "neither" because it only parses the `routes` array. |
| POST_/api/governance/password | 2664 | a | builds NextRequest, calls `mod.POST(fakeReq)` with forwardAuthHeaders L2681-2686 |
| DELETE_/api/agents/role-plugins | 2208 | b | `authorize(auth,'manage-skills')` L2224; no sudo token |
| DELETE_/api/agents/role-plugins/install | 3928 | b | authorize(); no sudo |
| POST_/api/agents/role-plugins/install | 3893 | b | authorize(); no sudo |
| POST_/api/agents | 1319 | b | `authorize(auth,'create-agent')` L1331; own comment "Headless has no sudo" L1330 |
| PATCH_/api/agents/[id] | 2250 | a (exec-affecting bodies only) / c (other bodies) | delegateNextRoute for program/programArgs/workingDirectory bodies L2258-2260; rest in-table |
| GET_/api/agents/[id]/probe | 1833 | b | authorize() (detector: direct) |
| PATCH_/api/trdd/[id] | 4788 | a | delegateNextRoute |
| POST_/api/trdd/[id]/approve | 4752 | a | delegateNextRoute |
| POST_/api/trdd/[id]/refuse | 4757 | a | delegateNextRoute |
| POST_/api/trdd/[id]/promote | 4762 | a | delegateNextRoute |
| POST_/api/trdd/[id]/archive | 4767 | a | delegateNextRoute |
| POST_/api/sessions/[id]/stop | 972 | b | `authorize(auth,'send-command',...)` L995 |
| POST_/api/sessions/[id]/restart | 1116 | b | `authorize(auth,'restart-session',...)` L1135 |
| DELETE_/api/sessions/[id] | 917 | c | authenticateAgent + `deleteSession(..., buildAuthContext)`; service gate sessions-service.ts L1263-1272 (VERIFIED). No sudo. |
| POST_/api/agents/cemetery | 2132 | c | inline `buildAuthContext(auth).isSystemOwner` check L2137; no sudo token, no table |
| POST_/api/agents/import | 1262 | c | inline `isSystemOwner` check L1267 (message copied from decideAidTitle); no sudo token |
| POST_/api/agents/[id]/transfer | 1821 | a | delegateNextRoute L1827 |

Totals: a = 10 (incl. cemetery DELETE and the two partial rows), b = 7, c = 10. NONE of the 27 consults STRICT_AGENT_RULES / registry / decideAidTitle at runtime (VERIFIED: grep of headless-router.ts finds those names only in comments, L243, L1264). The b/c handlers reproduce the table's agent decision by hand and never enforce the owner sudo token (b: "Headless has no sudo").

## 3. Strict registry entries with NO headless handler (25; headless falls through -> 404)
First-match concrete-path test against all 254 route regexes + the delegated table found none for:
POST /api/agents/[id]/continuity/compact; POST /api/teams/create-with-project; POST /api/governance/email/configure; DELETE /api/governance/email; DELETE /api/settings/marketplaces; POST /api/agents/[id]/ensure-core; GET /api/agents/[id]/block-state; POST /api/agents/[id]/prompt/answer; POST /api/agents/[id]/queue; POST /api/agents/[id]/panel; POST /api/sessions/[id]/kill; PATCH /api/settings/security; PATCH /api/settings/agent-plugin-whitelist; PATCH /api/settings/auto-update; POST /api/settings/auto-update/run; POST+DELETE /api/governance/maestro-delegate; POST /api/agents/foreign-approvals/[id]/approve and /reject; POST /api/system/aid-recover; POST /api/oauth-rotator/reauth/start and /complete; POST+PATCH+DELETE /api/auth/dev-token.
Caveats: (1) INFERRED that nothing outside services/headless-router.ts (server.mjs, another router) serves them in headless; I did not read server.mjs. (2) The throwaway script is not committed; the detector test only counts routes whose derived template (`deriveRouteTemplate`, param NAMES are baked in as `[id]`) matches the registry key, so a headless route with a differently named param (e.g. `[sessionId]`) would be reported as "not served" by it; my concrete-path match does not have that blind spot.

## 4. Existing tests (VERIFIED, run: 8/8 green)
- tests/unit/headless-strict-route-authz-coverage.test.ts (DETECTOR, its own docstring: "measures, does not enforce"): parses the `routes` array, buckets strict routes served headless into DIRECT (authorize/decideAidTitle in body) / DELEGATED (import of app/api/.../route + mod.METHOD, with the target's guard mix pinned) / NEITHER, and pins the exact NEITHER list (10 keys) and DIRECT list (7). A NEW strict route served headless with no auth or delegation goes into NEITHER and the `toEqual` pin FAILS (so it would be noticed), but the failure is "update the snapshot", not "this is a fail-closed violation": a developer can just add it to the list. It does not fail for a hand-rolled inline check being weaker than the table, and it misses the DELEGATED_STRICT_ROUTES table (cemetery DELETE shows as NEITHER).
- tests/unit/headless-strict-routes-vs-registry.test.ts: asserts every key of `DELEGATED_STRICT_ROUTES` (only `DELETE /api/agents/cemetery`) is strict in the registry and declared in the sudo-guard tables; asserts the guard tables == registry strict set. It says nothing about the 27 served routes.
- Others in tests/unit that touch headless auth: headless-delegated-strict-routes.test.ts (real router.handle() on cemetery purge, positive control with sudo token), headless-handler-auth-ledger.test.ts (shrinking ledger: handler must contain an auth needle such as authenticateAgent/delegateNextRoute), headless-hard-delete-requires-sudo, headless-transfer-and-exec-fields-require-sudo, headless-teams-put-delegation, headless-router-auth-mirror.
- Also: tests/unit/strict-route-single-source.test.ts and sudo-guard-strict-agent-coverage.test.ts pin the full-mode tables vs the registry.
- Answer: no existing test enforces "headless is driven by the table / fails closed for an undeclared strict route". A new strict registry entry that headless serves via a fresh handler with only authenticateAgent() would trip the NEITHER snapshot only; one with an authorize() call (b) would pass silently.

## 5. Central pre-dispatch hook in handle() (VERIFIED, services/headless-router.ts:5019-5090)
`createHeadlessRouter().handle(req,res)`: parses `pathname`, `method`, `query`; (1) structural gate `_headlessHasCredential` (L5026-5038) for /api/* non-whitelisted; (2) `const matched = matchRoute(method, pathname); if (!matched) return false` (L5041-5044); (3) semantic gate `_headlessCredentialIsValid` -> 401 invalid_credential (L5065-5076); (4) `await matched.handler(req,res,matched.params,query)` inside try/catch (L5078). The natural insertion point is between (3) and (4), where credential validity is already established. Gap: `matchRoute` returns only `{handler, params}`, not the route's template or pattern (L4799-4823), so a registry lookup would need the matched route's `METHOD + template` (e.g. keep the `Route` object / derive it with `deriveRouteTemplate` from `route.pattern.source` + `paramNames`, and give DELEGATED_STRICT_ROUTES entries a key). Note the ordering comment at L5046-5062: the semantic gate was deliberately placed after matchRoute so unregistered paths still return false (404); a table check must keep that property.

## 6. Is STRICT_AGENT_RULES still module-private? (VERIFIED)
No. It is `export const STRICT_AGENT_RULES` (lib/sudo-guard.ts:380, frozen via Object.freeze; also SYSTEM_OWNER_ONLY_STRICT L215 and AGENT_POLICY_PENDING L311 are exported, `assertStrictRoutesDeclared` L546, `ensureStrictRoutesChecked` L592, `decideAidTitle` L755). Importers: only tests (tests/unit/strict-route-single-source.test.ts, headless-strict-routes-vs-registry.test.ts, sudo-guard-strict-agent-coverage.test.ts per its header comment, tests/authorization.test.ts, tests/integration/foreign-import-approval.test.ts); app/api routes mention it in comments/rule keys (grep -l hits e.g. app/api/teams/route.ts, app/api/agents/route.ts, not verified to import it). services/headless-router.ts does not import it. The sudo-guard-strict-agent-coverage.test.ts header (L51) still says "module-private on purpose" (stale comment).

## Net for the card
- The 2026-09-04 note ("headless does not consult the table") is still true at runtime: zero headless handlers read the table/`decideAidTitle`; but delegation (10 routes) now makes the full-mode gate run for a strict subset, and 17 served routes reproduce checks by hand (7 authorize(), 10 other), none of which enforces the owner sudo token.
- 25 of 52 strict routes are not served headless at all (404, fail closed by absence).
- Ready ingredients for a table-driven gate: exported STRICT_AGENT_RULES/SYSTEM_OWNER_ONLY_STRICT/AGENT_POLICY_PENDING, pure `decideAidTitle`, `deriveRouteTemplate`, a pre-handler slot after `_headlessCredentialIsValid`. Missing: matched-route template from `matchRoute`, a headless answer for the owner sudo token (headless mints none; own comment L1330, L4827), and a policy for the 10 c-rows whose service-level checks differ from the table.
