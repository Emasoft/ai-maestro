# Quick Fix Instructions: API route bugs in well-known, help/agent, marketplace/skills
Generated: 2026-04-10

## Changes Made

Change 1:
- File: `app/.well-known/agent-messaging.json/route.ts`
- Line(s): 29-75 (entire GET handler)
- Change: Wrapped body in try-catch returning 503; added guard for undefined selfHostId/providerDomain; updated return type to include error shape
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (npx tsc --noEmit clean)
- Type check: PASS

Change 2:
- File: `app/api/help/agent/route.ts`
- Line(s): 14, 53-55
- Change: Imported `buildAuthContext`; replaced hardcoded `{ isSystemOwner: true }` with `buildAuthContext(auth)` to derive auth from actual request
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/marketplace/skills/[id]/route.ts`
- Line(s): 24-37
- Change: Wrapped `getMarketplaceSkillById` in try-catch returning 500; added `|| 500` fallback for `result.status`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/.well-known/agent-messaging.json/route.ts` - try-catch + undefined guard for selfHostId/providerDomain
2. `app/api/help/agent/route.ts` - privilege escalation fix: use request auth instead of hardcoded isSystemOwner
3. `app/api/marketplace/skills/[id]/route.ts` - try-catch + status fallback

## Notes
- `npx tsc --noEmit` passed with zero errors across all three files.
- The help/agent DELETE was the most critical fix: it was granting system-owner privileges to any authenticated caller. Now it derives the actual AuthContext from the request via `buildAuthContext(auth)`, so agent callers get agent-level permissions and only unauthenticated-but-bypassed callers (SF-058 Phase 1) get system-owner.
