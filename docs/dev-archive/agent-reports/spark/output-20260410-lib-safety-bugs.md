# Quick Fix Instructions: Safety bugs in 4 lib/ files
Generated: 2026-04-10

## Changes Made

Change 1:
- File: `lib/index-delta.ts`
- Line(s): 409-431
- Change: `fs.openSync` moved inside `try` block; `fd` declared as `let fd: number | undefined`; `finally` guarded with `if (fd !== undefined)`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no errors in file)

Change 2:
- File: `lib/index-delta.ts`
- Line(s): 473-482
- Change: Added `if (!agent)` null check after `agentRegistry.getAgent()`, returns early with `success: false` result
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `lib/rag/search.ts`
- Line(s): 126-127
- Change: Added `if (queryTerms.length === 0) return []` guard before the term search loop to prevent division by zero at line 146
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `lib/rag/search.ts`
- Line(s): 158-173
- Change: Destructured `embedTexts` result into separate variable; added `if (!queryEmbedding)` guard that falls back to lexical-only results
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `lib/github-project.ts`
- Line(s): 595-607 (createTask)
- Change: Replaced `execSync` with shell string interpolation + `sq()` escaping with `spawnSync` using argument arrays. No shell involved.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `lib/github-project.ts`
- Line(s): 742-825 (updateTask)
- Change: Replaced all 5 `execSync` calls (edit title/body, view labels, remove labels, add labels, user labels) with `spawnSync` using argument arrays
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `lib/github-project.ts`
- Line(s): 867-877 (deleteTask)
- Change: Replaced `execSync` with `spawnSync` argument array for `gh issue close`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 8:
- File: `lib/cozo-db.ts`
- Line(s): 138-145
- Change: No change needed. The `:put agent_metadata {key => value, created_at, updated_at}` syntax IS valid CozoDB syntax for stored relations (key columns before `=>`, value columns after).
- Fix Applied: NOT A BUG
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `lib/index-delta.ts` - Fixed uninitialized fd in countFileLines + null agent check in runIndexDelta
2. `lib/rag/search.ts` - Fixed division by zero on empty terms + undefined embedding guard
3. `lib/github-project.ts` - Replaced all execSync shell string interpolation with spawnSync argument arrays

## Notes
- `lib/cozo-db.ts` was NOT modified -- the `:put {key => value}` syntax is correct CozoDB stored relation syntax
- Pre-existing type errors exist in `lib/meeting-registry.ts` and `services/messages-service.ts` (unrelated to these changes)
- The `execSync` import in `github-project.ts` is retained because `ghGraphQL()` and `checkGhAuth()` still use it for safe internal commands (no user-provided data)
