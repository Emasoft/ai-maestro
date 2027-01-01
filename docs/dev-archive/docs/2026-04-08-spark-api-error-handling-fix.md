# Quick Fix Instructions: API Route Error Handling for v1 Auth + Register
Generated: 2026-04-08T12:00:00

## Changes Made

Change 1:
- File: `app/api/v1/auth/revoke-key/route.ts`
- Line(s): 9-28
- Change: Wrapped handler body in try-catch, added AMPError import, added console.error logging, returns 500 with structured AMPError on unhandled throws
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/api/v1/auth/rotate-key/route.ts`
- Line(s): 9-28
- Change: Wrapped handler body in try-catch, added AMPError import, added console.error logging, returns 500 with structured AMPError on unhandled throws
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/v1/register/route.ts`
- Line(s): N/A
- Change: No changes needed -- already has JSON parse try-catch (line 17-20), top-level catch (line 33-38), null data guard (line 29-31), and proper AMPError typing throughout
- Fix Applied: N/A (already correct)
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/v1/auth/revoke-key/route.ts` - Added top-level try-catch with console.error + AMPError response
2. `app/api/v1/auth/rotate-key/route.ts` - Added top-level try-catch with console.error + AMPError response

## Notes
- register/route.ts required no changes -- it already had comprehensive error handling matching the project pattern (JSON parse catch, null guard, top-level catch with AMPError typing)
- Both revoke-key and rotate-key are DELETE/POST endpoints that don't read a JSON body (auth is via header), so no JSON parse try-catch was needed
- The service functions (revokeKey, rotateKey) already validate the auth header internally and return ServiceResult with error/status, but if they throw unexpectedly, the new catch block prevents an unhandled 500 crash
- No input validation was needed beyond what the service layer already provides -- both routes only use the Authorization header which is validated by the service
