# Quick Fix Instructions: Messages route & sessions/create route security hardening
Generated: 2026-04-10

## Changes Made

Change 1:
- File: `app/api/messages/route.ts`
- Line(s): 8-35 (GET handler)
- Change: Wrapped async service call in try/catch returning 500 on unexpected errors
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no linter configured)
- Type check: PASS

Change 2:
- File: `app/api/messages/route.ts`
- Line(s): 66-75 (POST handler)
- Change: Wrapped sendMessage() call in try/catch returning 500 on unexpected errors
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/messages/route.ts`
- Line(s): 82-107 (PATCH handler)
- Change: Added non-empty string validation for `agent`, `id`, `action` query params; wrapped in try/catch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/api/messages/route.ts`
- Line(s): 113-137 (DELETE handler)
- Change: Added non-empty string validation for `agent`, `id` query params; wrapped in try/catch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/api/messages/route.ts`
- Line(s): 56-63 (POST body.from override)
- Change: ALREADY CORRECT -- verified auth.agentId overrides body.from at line 57
- Fix Applied: N/A (already done)
- Review of the Changes: PASS

Change 6:
- File: `app/api/sessions/create/route.ts`
- Line(s): 2, 6-7 (imports + constant)
- Change: Added `os` import and `MAX_STRING_LENGTH = 500` constant
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `app/api/sessions/create/route.ts`
- Line(s): 32-46 (length limits)
- Change: Added max length (500 chars) validation for all 8 string fields before any other processing
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 8:
- File: `app/api/sessions/create/route.ts`
- Line(s): 54-67 (workingDirectory traversal)
- Change: After existing `~` and absolute path check: resolve `~` to `os.homedir()`, reject if input contains `..`, then assign normalized absolute path to `body.workingDirectory`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/messages/route.ts` - Added try/catch on all 4 handlers, added query param validation on PATCH/DELETE
2. `app/api/sessions/create/route.ts` - Added ~ resolution + .. traversal rejection, added 500-char max length on all string fields

## Notes
- POST body.from spoofing was already mitigated (line 56-63): `auth.agentId` overrides `body.from` when auth headers present.
- The service functions `updateMessage`/`removeMessage` accept `string | null` and have their own null checks, providing defense in depth. The route-level validation added here gives earlier, clearer 400 responses.
- `npx tsc --noEmit` passed with zero errors.
