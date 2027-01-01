# Quick Fix Instructions: Harden 3 API routes (error leaks, input validation)
Generated: 2026-04-10T00:15:00

## Changes Made

Change 1:
- File: `app/api/agents/[id]/export/route.ts`
- Line(s): 31
- Change: `new Response` -> `new NextResponse` for consistent response type
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/api/agents/[id]/export/route.ts`
- Line(s): 43-49
- Change: GET catch block no longer leaks `error.message` - replaced with generic "Failed to export agent"
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/agents/[id]/export/route.ts`
- Line(s): 71-77
- Change: POST catch block no longer leaks `error.message` - replaced with generic "Failed to create transcript export job"
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/api/agents/[id]/email/addresses/route.ts`
- Line(s): 63-66
- Change: Added email field validation before calling `addEmailAddressToAgent` - rejects if missing or non-string
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/api/groups/[id]/notify/route.ts`
- Line(s): 12-15
- Change: Added group ID format validation (`/^[a-zA-Z0-9_-]+$/`) before any processing
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `app/api/groups/[id]/notify/route.ts`
- Line(s): 39-42
- Change: Added priority enum validation - only `low`, `normal`, `high`, `urgent` accepted
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `app/api/groups/[id]/notify/route.ts`
- Line(s): 50-55
- Change: Catch block no longer leaks `err.message` - replaced with generic "Internal server error"
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/agents/[id]/export/route.ts` - Standardized on NextResponse, replaced error message leaks with generic messages
2. `app/api/agents/[id]/email/addresses/route.ts` - Added email field validation on POST
3. `app/api/groups/[id]/notify/route.ts` - Added group ID format validation, priority enum check, removed error message leak

## Notes
- All real errors are still logged server-side via `console.error` - only the client-facing response is generic.
- `npx tsc --noEmit` passed with zero errors.
- `npx eslint --quiet` passed with zero warnings/errors on all 3 files.
