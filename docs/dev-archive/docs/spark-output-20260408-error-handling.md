# Quick Fix Instructions: Error handling in agent-startup, useHosts, client-capabilities
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `lib/agent-startup.ts`
- Line(s): 46-49
- Change: Replaced blanket catch that swallowed ALL errors (returning `[]`) with ENOENT-only default. Non-ENOENT errors (corruption, permission denied, I/O) are now rethrown.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (eslint --quiet: no output)
- Type check: PASS (pre-existing project-wide tsconfig issues unrelated to this change)

Change 2:
- File: `hooks/useHosts.ts`
- Line(s): 37-44
- Change: NO CHANGE NEEDED. Already has proper error handling: differentiates AbortError, sets error state via setError(), logs via console.error.
- Fix Applied: N/A (already correct)

Change 3:
- File: `lib/client-capabilities.ts`
- Line(s): entire file (283 lines)
- Change: NO CHANGE NEEDED. File contains only pure functions with static lookups into a CAPABILITIES record. No catch blocks, no file operations, no async, no fetch. No errors to swallow.
- Fix Applied: N/A (no catch blocks exist)

## Files Modified
1. `lib/agent-startup.ts` - Fixed catch block in discoverAgentDatabases(): only return [] for ENOENT, rethrow corruption/permission errors

## Notes
- `hooks/useHosts.ts` was already correctly implemented with error state and console.error
- `lib/client-capabilities.ts` has no error handling at all because it has no fallible operations (pure static lookups)
- The existsSync guard at line 23 of agent-startup.ts already handles the normal "no directory" case; the ENOENT in the catch is a safety net for race conditions
