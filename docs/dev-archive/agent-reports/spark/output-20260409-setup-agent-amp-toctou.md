# Quick Fix Instructions: TOCTOU + silent skip in setup-agent-amp.mjs
Generated: 2026-04-09T23:55:00

## Changes Made

Change 1 (BUG 1 - TOCTOU in migrateSharedAMPInbox inbox):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): 218-228 (old 219-228)
- Change: Replaced `fs.access(destFile)` check-then-write with `fs.writeFile(destFile, ..., { flag: 'wx' })` + EEXIST catch
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A (.mjs)
- Type check: N/A (.mjs), syntax check PASS

Change 2 (BUG 2 - Unresolved recipient silent skip):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): 211
- Change: Added `console.warn(\`[AMP-SETUP] Skipping message: unresolved recipient "\${recipientAgent}" not found in registry\`)` before the skip
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A, syntax check PASS

Change 3 (BUG 1 - TOCTOU in migrateSharedAMPInbox sent):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): ~260
- Change: Replaced `fs.access` + `fs.copyFile` with `fs.readFile` + `fs.writeFile({ flag: 'wx' })` + EEXIST catch
- Fix Applied: FIXED
- Review of the Changes: PASS

Change 4 (BUG 1 - TOCTOU in migrateOldMessages inbox):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): ~320
- Change: Removed `fs.access` check, replaced `fs.writeFile` with `{ flag: 'wx' }` + EEXIST catch
- Fix Applied: FIXED
- Review of the Changes: PASS

Change 5 (BUG 1 - TOCTOU in migrateOldMessages sent):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): ~398
- Change: Removed `fs.access` check, replaced `fs.writeFile` with `{ flag: 'wx' }` + EEXIST catch
- Fix Applied: FIXED
- Review of the Changes: PASS

Change 6 (BUG 1 - TOCTOU in agent config copy):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): ~498-504
- Change: Replaced `fs.access(configPath)` check-then-write with `fs.writeFile(configPath, ..., { flag: 'wx' })` + EEXIST catch
- Fix Applied: FIXED
- Review of the Changes: PASS

Change 7 (BUG 1 - TOCTOU in agent keys copy):
- File: `scripts/setup-agent-amp.mjs`
- Line(s): ~509-514
- Change: Replaced `fs.access(private.pem)` check-then-write with `fs.writeFile(..., { flag: 'wx' })` + EEXIST catch for both key files
- Fix Applied: FIXED
- Review of the Changes: PASS

## Files Modified
1. `scripts/setup-agent-amp.mjs` - Fixed 6 TOCTOU race conditions (access-then-write -> atomic wx flag) and 1 silent data skip (added console.warn)

## Notes
- All 6 instances of `fs.access()` in the file have been eliminated (verified with grep: 0 matches)
- The `{ flag: 'wx' }` flag atomically creates the file exclusively; if it already exists, it throws EEXIST which we catch and skip
- `node --check` passes with no errors
