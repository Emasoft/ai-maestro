# creation-helper session/response routes: owner-only

## Before fix (new test file, 12 tests)
5 failed / 7 passed. For an ordinary authenticated agent, session POST/DELETE/GET and response GET all reached the service (no 403).
response GET also reached the service with NO credential (expected 401 failed too). Unauth session handlers already 401; owner positive controls passed.

## Change
- response/route.ts: GET(request) starts with enforceSystemOwner (import NextRequest + enforceSystemOwner). Why-comment added.
- session/route.ts: three authenticateFromRequest blocks replaced by enforceSystemOwner; import swapped (no remaining use). Why-comment at each.
- tests/unit/creation-helper-routes-owner-only.test.ts (new): per handler agent->403 no service call, unauth->401 no service call, owner->service once.
- Files were rewritten via `fastedit create --force` because fastedit edit refused an import-line edit (model hallucination x9) and --replace cannot target imports.
  The replacement content for session/route.ts was generated with a python one-off into /tmp (not a project file).

## After fix
New file: 12/12 pass.
Neuter (removed guard line in response GET): red = "response GET: authenticated agent gets 403", "response GET: unauthenticated gets 401". Restored, cmp-identical to good copy.
Related files (14 files mentioning creation-helper): 12 passed, 2 failed, 241/243 tests.
tsc --noEmit: 0 lines.

## Failures needing an out-of-scope write (stale ledgers, they now correctly say these routes are guarded)
1. tests/unit/agent-route-authorization-coverage.test.ts:261 COLLECTION_UNREVIEWED still lists 'creation-helper/session/route.ts' -> delete it. (Received list: creation-helper/kill, health only.)
2. tests/unit/headless-handler-auth-ledger.test.ts UNGUARDED_LEDGER stale entries: GET/POST/DELETE session, GET response, GET raw-materials (headless-router.ts; driven by the other worker's change, not mine).

## Callers (all browser fetches from the dashboard, session cookie = system owner under default model; none server/agent-side; no scripts/agents/plugins/rules hit)
- components/AgentCreationHelper.tsx:131 (DELETE session), :214 (POST session), :224 (GET session), :295 and :381 (GET response)
- app/page.tsx:397 (POST session)
Caveat: with the user-authority model ON, isSystemOwner means active MAESTRO, so a normal user's wizard is refused (same as raw-materials).
