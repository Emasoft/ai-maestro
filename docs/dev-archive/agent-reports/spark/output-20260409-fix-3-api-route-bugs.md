# Quick Fix Instructions: Fix 3 API Route Bugs
Generated: 2026-04-09

## Changes Made

Change 1:
- File: `app/api/agents/creation-helper/kill/route.ts`
- Line(s): 25
- Change: Replaced silent `.catch(() => {})` with `.catch(err => console.error('[creation-helper] tmux kill failed:', err))`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (tsc --noEmit clean)
- Type check: PASS

Change 2:
- File: `app/api/agents/import/route.ts`
- Line(s): 22-26 (inserted after line 21)
- Change: Added file size guard `if (file.size > 10 * 1024 * 1024)` returning 413 status before processing
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (tsc --noEmit clean)
- Type check: PASS

Change 3:
- File: `app/api/agents/creation-helper/element-descriptions/route.ts`
- Line(s): 109-113 (inserted after JSON.parse catch block)
- Change: Added `if (!Array.isArray(results))` guard returning 500 with descriptive error before iterating
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (tsc --noEmit clean)
- Type check: PASS

## Files Modified
1. `app/api/agents/creation-helper/kill/route.ts` - Log tmux kill errors instead of swallowing
2. `app/api/agents/import/route.ts` - Reject uploads > 10MB (DoS prevention)
3. `app/api/agents/creation-helper/element-descriptions/route.ts` - Guard against non-array PSS output

## Notes
- All three fixes are defensive guards that prevent silent failures or crashes.
- `npx tsc --noEmit` passed with zero errors.
