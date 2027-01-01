# Quick Fix Instructions: API Route Validation/Logic Bug Fixes
Generated: 2026-04-09

## Changes Made

Change 1:
- File: `app/api/agents/[id]/hibernate/route.ts`
- Line(s): 32-38
- Change: Added bounds check for `sessionIndex` (must be 0-99) before passing to `hibernateAgent`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/api/agents/[id]/search/route.ts`
- Line(s): 118-119
- Change: Added validated `batchSize` local variable with range check (1-100, default 10) instead of passing raw `body.batchSize`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/agents/[id]/tracking/route.ts`
- Line(s): 49-53
- Change: Replaced unsafe `body.addSampleData as boolean` type assertion with safe `typeof` check that returns `undefined` for non-boolean values
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/api/agents/[id]/wake/route.ts`
- Line(s): 1, 38-43, 47-48
- Change: (a) Added `import path from 'path'`, (b) Added sessionIndex bounds check (0-99), (c) Wrapped `body.program` in `path.basename()` to prevent path traversal
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/api/agents/by-name/[name]/route.ts`
- Line(s): 10
- Change: Updated params type from `{ params: { name: string } }` to `{ params: Promise<{ name: string }> }` to match the dominant codebase pattern and align with the existing `await params` usage
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/agents/[id]/hibernate/route.ts` - sessionIndex bounds check
2. `app/api/agents/[id]/search/route.ts` - batchSize validation with default
3. `app/api/agents/[id]/tracking/route.ts` - safe boolean coercion for addSampleData
4. `app/api/agents/[id]/wake/route.ts` - sessionIndex bounds check + path.basename sanitization for program
5. `app/api/agents/by-name/[name]/route.ts` - params type aligned to Promise pattern

## Notes
- Pre-existing TS errors in `lib/converter/utils/fs.ts` (unrelated to these changes)
- No WIP code was removed per instructions
- SF-061 through SF-064 tags added for traceability
