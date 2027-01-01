# Groups API Routes & Headless Router Audit

**Date:** 2026-03-30
**Scope:** 6 route files + headless-router groups section + groups-service.ts

## Files Audited

1. `app/api/groups/route.ts`
2. `app/api/groups/[id]/route.ts`
3. `app/api/groups/[id]/subscribe/route.ts`
4. `app/api/groups/[id]/unsubscribe/route.ts`
5. `app/api/groups/[id]/notify/route.ts`
6. `services/headless-router.ts` (groups section, lines 2184-2219)
7. `services/groups-service.ts` (reference for function signatures)

## Verification Results

### Import Correctness
- **PASS** - All 7 service functions imported in headless-router match exports from groups-service.ts
- **PASS** - All Next.js route imports (`listAllGroups`, `createNewGroup`, `getGroupById`, `updateGroupById`, `deleteGroupById`, `subscribeAgent`, `unsubscribeAgent`, `notifyGroupSubscribers`) exist with matching signatures
- **PASS** - `group-registry.ts` exports all symbols imported by groups-service.ts (`loadGroups`, `createGroup`, `getGroup`, `updateGroup`, `deleteGroup`, `GroupValidationException`)
- **PASS** - `notification-service.ts` exports `notifyAgent` as imported by groups-service.ts

### Async/Await Correctness
- **PASS** - All async service functions (`createNewGroup`, `updateGroupById`, `deleteGroupById`, `subscribeAgent`, `unsubscribeAgent`, `notifyGroupSubscribers`) are properly awaited in both Next.js routes and headless-router
- **PASS** - Synchronous functions (`listAllGroups`, `getGroupById`) are correctly called without await in the Next.js routes. The headless router doesn't await them either (correct).

### HTTP Status Codes
- **PASS** - 400 for bad JSON, missing required fields
- **PASS** - 404 for group not found
- **PASS** - 201 for created (createNewGroup)
- **PASS** - 200 for success in all other operations
- **PASS** - Errors propagated via ServiceResult pattern consistently

### Input Validation
- **PASS** - `groups/route.ts POST`: JSON parse try/catch, service validates `name`
- **PASS** - `groups/[id]/route.ts PUT`: JSON parse try/catch, service validates via GroupValidationException
- **PASS** - `subscribe/route.ts`: Validates `agentId` is present and a string before calling service
- **PASS** - `unsubscribe/route.ts`: Same validation as subscribe
- **PASS** - `notify/route.ts`: Validates `message` is present and a string

### Headless Router Regex Patterns
- **PASS** - All 8 route patterns are syntactically correct
- **PASS** - Parameterized routes (`/api/groups/[id]/*`) come before base routes (`/api/groups`)
- **PASS** - `paramNames: ['id']` correctly matches the single capture group `([^/]+)`
- **PASS** - HTTP methods match the Next.js route exports (GET, POST, PUT, DELETE)

### Notify Route
- **PASS** - `app/api/groups/[id]/notify/route.ts` exists and correctly calls `notifyGroupSubscribers`
- **PASS** - Headless router has matching `/api/groups/[id]/notify` POST handler

## Issues Found & Fixed

### Issue 1 (BUG): Headless router POST /api/groups - null body crash
**File:** `services/headless-router.ts` line 2217
**Severity:** Medium
**Problem:** `readJsonBody(req)` returns `null` for empty request bodies. Passing `null` directly to `createNewGroup(body)` would cause a runtime crash when the service tries to destructure `{ name, description, subscriberIds }` from `null`.
**Fix:** Changed `readJsonBody(req)` to `readJsonBody(req) ?? {}` so an empty body becomes `{}`, which the service's name validation catches cleanly (returns 400 "Group name is required").

### Issue 2 (BUG): Headless router PUT /api/groups/[id] - null body crash
**File:** `services/headless-router.ts` line 2207
**Severity:** Medium
**Problem:** Same issue as Issue 1. `updateGroupById(params.id, body)` with `body = null` crashes when destructuring the updates parameter.
**Fix:** Changed `readJsonBody(req)` to `readJsonBody(req) ?? {}` so an empty body becomes a no-op update.

## Non-Issues Investigated

1. **Subscribe/unsubscribe headless routes skip agentId validation** - The Next.js routes validate `agentId` before calling the service, but the headless routes pass `body?.agentId` directly. This is safe because `subscribeAgent` and `unsubscribeAgent` both validate agentId internally (return 400 if falsy/non-string). Consistent with how other headless routes delegate validation to the service layer.

2. **`listAllGroups` not awaited in headless router** - Correct behavior since the function is synchronous. The team equivalent `listAllTeams` is also synchronous and is awaited in the headless router (harmless), while `listAllGroups` is not (also harmless). Minor inconsistency but zero impact.

3. **No `force-dynamic` on `[id]` route files** - Consistent with team `[id]` routes which also omit it. Only the root `route.ts` has it.

4. **No governance/auth on group routes** - Intentional per the comments: "No governance/authentication checks -- groups are open". Consistent with the design that groups are informal, unlike teams.

## Summary

| Check | Result |
|-------|--------|
| Import correctness | PASS |
| Async/await correctness | PASS |
| HTTP status codes | PASS |
| Input validation | PASS (2 fixes in headless-router) |
| Regex patterns | PASS |
| Notify route exists | PASS |
| Pattern consistency with team routes | PASS |

**2 bugs found, 2 fixed.** Both were null-body crash risks in the headless router for POST /api/groups and PUT /api/groups/[id].
