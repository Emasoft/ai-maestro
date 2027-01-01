# Quick Fix Instructions: group-registry, pg-introspector, notification-service bugs
Generated: 2026-04-10T00:10:00Z

## Changes Made

Change 1:
- File: `lib/group-registry.ts`
- Line(s): 171-217
- Change: Investigated `loadGroups` error handling
- Fix Applied: NO FIX NEEDED -- function already distinguishes SyntaxError (backs up corrupted file + heals), ENOENT (TOCTOU race), and other I/O errors with clear logging. Not silently swallowing errors.
- Review of the Changes: PASS (no change)
- Lint check: N/A
- Type check: N/A

Change 2:
- File: `lib/rag/pg-introspector.ts`
- Line(s): 120-124
- Change: Added empty-rows guard before accessing `dbResult.rows[0].dbname`
- Fix Applied: FIXED -- added `if (!dbResult.rows.length) throw new Error(...)` before the property access to prevent TypeError on empty result set
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS (npx tsc --noEmit: zero errors)

Change 3:
- File: `lib/notification-service.ts`
- Line(s): 10
- Change: Investigated `computeSessionName` import from `@/types/agent`
- Fix Applied: NO FIX NEEDED -- `computeSessionName` is exported at types/agent.ts:113. The import is correct and resolves at compile time. The LLM externalizer report was a false positive (style opinion, not a real bug).
- Review of the Changes: PASS (no change)
- Lint check: N/A
- Type check: N/A

## Files Modified
1. `lib/rag/pg-introspector.ts` - Added empty-rows guard in introspectDatabase to prevent TypeError

## Notes
- group-registry.ts loadGroups: Already has robust error handling with corruption backup, TOCTOU handling, and clear logging. No fix needed.
- notification-service.ts: computeSessionName exists in @/types/agent at line 113. Import is valid. No fix needed.
- Only 1 of 3 reported bugs was confirmed and fixed.
