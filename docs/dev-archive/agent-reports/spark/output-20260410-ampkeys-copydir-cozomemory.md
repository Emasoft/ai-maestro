# Quick Fix Instructions: lib bug audit (amp-keys, converter/fs, cozo-schema-memory)
Generated: 2026-04-10

## Changes Made

Change 1:
- File: `lib/amp-keys.ts`
- Line(s): 29
- Change: Investigated `require()` call in ESM context. The project is Next.js (no `"type":"module"` in package.json), tsconfig targets esnext but Next.js server compiles to CJS. The `require()` is already wrapped in try/catch. No bug confirmed.
- Fix Applied: N/A (no fix needed)
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `lib/converter/utils/fs.ts`
- Line(s): 108-148
- Change: `copyDir` had no error handling around `fs.readdir(src)` and `fs.copyFile()`. Added try/catch blocks: ENOENT on readdir returns silently (optional source), ENOENT on copyFile skips the file (race between readdir and copy), EACCES on both throws a clear descriptive error. All other errors re-thrown.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS (0 new errors; pre-existing import errors from missing esModuleInterop are unchanged)

Change 3:
- File: `lib/cozo-schema-memory.ts`
- Line(s): 245-283 (reinforceMemory), 425-461 (getRelatedMemories)
- Change: Investigated null access and division-by-zero. `reinforceMemory`: `newContext` can be null, but `escapeForCozo(null)` returns `'null'` (CozoDB null literal) -- correct behavior. `getRelatedMemories`: `depth` defaults to 2, used in comparison only -- no division, no null dereference. No bugs confirmed.
- Fix Applied: N/A (no fix needed)
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `lib/converter/utils/fs.ts` - Added ENOENT/EACCES error handling to copyDir

## Notes
- amp-keys.ts `require()` is safe: Next.js server-side runs as CJS, and the call is already in try/catch.
- cozo-schema-memory.ts functions are safe: `escapeForCozo` explicitly handles null/undefined inputs.
