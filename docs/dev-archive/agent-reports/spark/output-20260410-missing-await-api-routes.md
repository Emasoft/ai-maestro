# Quick Fix Instructions: Add missing await to 7 API route handlers
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `app/api/agents/role-plugins/required/route.ts`
- Line(s): 17-18
- Change: Added `await` to `getRequiredPluginForTitle(title)` + wrapped in try/catch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/api/agents/route.ts`
- Line(s): 29
- Change: Added `await` to `searchAgentsByQuery(query)`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/domains/[id]/route.ts`
- Line(s): 17, 43, 65
- Change: Added `await` to `getDomainById(id)`, `updateDomainById(id, body)`, `deleteDomainById(id)`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/api/domains/route.ts`
- Line(s): 14, 42
- Change: Added `await` to `listAllDomains()` and `createNewDomain(body)`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/api/github/orgs/route.ts`
- Line(s): 7
- Change: Added `await` to `listOrgs()`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `app/api/auth/logout/route.ts`
- Line(s): 20
- Change: Added `await` to `invalidateSession(token)`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `app/api/agents/creation-helper/heartbeat/route.ts`
- Line(s): 16
- Change: Added `await` to `heartbeatCreationHelper()`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/agents/role-plugins/required/route.ts` - await + try/catch added
2. `app/api/agents/route.ts` - await on searchAgentsByQuery
3. `app/api/domains/[id]/route.ts` - await on 3 domain service calls
4. `app/api/domains/route.ts` - await on 2 domain service calls
5. `app/api/github/orgs/route.ts` - await on listOrgs
6. `app/api/auth/logout/route.ts` - await on invalidateSession
7. `app/api/agents/creation-helper/heartbeat/route.ts` - await on heartbeatCreationHelper

## Notes
- All 7 underlying functions are currently synchronous. Adding `await` is a no-op today but future-proofs the routes if any service function becomes async later (prevents silent Promise-as-value bugs).
- The role-plugins/required route was the only one missing try/catch error handling; now added.
- `npx tsc --noEmit` passed with zero errors after all changes.
