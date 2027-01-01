# Quick Fix Instructions: Error handling in lib files
Generated: 2026-04-08T10:00:00

## Changes Made

Change 1:
- File: `lib/agent-directory.ts`
- Line(s): 91-101 (was 91-103)
- Change: `loadDirectory()` catch block was returning empty default for ALL errors including JSON corruption and permission failures. The `fs.existsSync()` check at line 82 already handles ENOENT (missing file), so the try/catch only executes when the file EXISTS but fails to read/parse. Changed to rethrow after logging, since corruption and permission errors must surface.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new lint issues)
- Type check: PASS (0 errors for agent-directory.ts in project-level tsc --noEmit)

Change 2:
- File: `lib/agent-directory.ts`
- Line(s): 318-320
- Change: `syncWithPeers()` inner catch block was silently swallowing network errors (only pushing host.id to failed list). Added `console.error` logging with the host ID for diagnosability. Error is NOT rethrown because the function is designed to continue syncing with remaining peers and return a summary of successes/failures.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

### Files NOT changed (with rationale):

**`lib/agent-cache.ts`** -- No changes needed. This is a client-side browser file using localStorage (not fs). Both catch blocks already have console.error logging and return sensible defaults. ENOENT pattern does not apply to browser localStorage.

**`lib/agent-messaging.ts`** -- No changes needed. This file has no catch blocks at all. Error handling is correct: throws for invalid agents, returns 0/empty for counts, delegates I/O to messageQueue.ts.

## Files Modified
1. `lib/agent-directory.ts` - Two catch block fixes: rethrow corruption in loadDirectory(), add logging in syncWithPeers()

## Notes
- saveDirectory() catch block (line 119) left unchanged: already logs and returns false for caller to handle.
- startDirectorySync() catch blocks (lines 356, 368) left unchanged: already have proper logging, rethrowing would crash the process.
