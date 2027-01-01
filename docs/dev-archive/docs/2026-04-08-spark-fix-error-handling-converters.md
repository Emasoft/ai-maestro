# Quick Fix Instructions: Fix error handling in converter parsers
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `lib/converter/parsers/kiro.ts`
- Line(s): 114 (now 114-116)
- Change: `catch { /* invalid JSON */ }` in `parseKiroAgents` now logs error with `console.error` including file path
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS (pre-existing esModuleInterop warnings unrelated to change)

Change 2:
- File: `lib/converter/parsers/kiro.ts`
- Line(s): 132 (now 134-138)
- Change: `catch { /* */ }` in `scanSteering` now only swallows ENOENT (missing directory), rethrows all other errors (permission, corruption)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `lib/converter/parsers/kiro.ts`
- Line(s): 149 (now 155-157)
- Change: `catch { /* */ }` in `scanMCP` now logs error with `console.error` including file path
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `lib/converter/parsers/kiro.ts`
- Line(s): 178 (now 186-188)
- Change: `catch { /* invalid JSON */ }` in `scanHooks` now logs error with `console.error` including file path
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `lib/converter/parsers/opencode.ts`
- Line(s): 67 (now 67-69)
- Change: `catch { /* */ }` in `scanMCP` now logs error with `console.error` including file path
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `lib/converter/parsers/opencode.ts`
- Line(s): 83 (now 85-89)
- Change: `catch { /* */ }` in `scanCommands` now only swallows ENOENT (missing directory), rethrows all other errors (permission, corruption)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `lib/converter/parsers/kiro.ts` - 4 catch blocks: JSON parse errors now log, fs.readdir ENOENT-only swallow
2. `lib/converter/parsers/opencode.ts` - 2 catch blocks: JSON parse error now logs, fs.readdir ENOENT-only swallow

## Files NOT Modified
3. `lib/converter/rewrite/body.ts` - No catch blocks found. File is pure string manipulation with no file I/O or try/catch. No changes needed.

## Error Handling Strategy Applied
- **JSON.parse failures** (user-supplied config files): `console.error` with file path + error, then skip the file (graceful degradation for malformed user data)
- **fs.readdir failures**: Only swallow ENOENT (directory doesn't exist = normal), rethrow EACCES/EPERM/etc (real errors that should propagate)
- **No excessive wrapping**: Did not add try/catch to functions that already handle errors correctly via `readFileOr` (which returns null for missing files)

## Notes
- Pre-existing `esModuleInterop` type errors in the converter module are unrelated to this change (Next.js tsconfig handles this at build time)
- ESLint passed with zero warnings/errors on all three files
