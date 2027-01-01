# Quick Fix Instructions: TerminalOutputBuffer GC leak prevention
Generated: 2026-04-09

## Changes Made

Change 1:
- File: `lib/cerebellum/session-bridge.mjs`
- Line(s): 34-37 (new), 62-66 (modified)
- Change: Added `close()` method to TerminalOutputBuffer that clears listeners Set and resets buffer string. Updated `removeBuffer()` to call `buffer.close()` before deleting from the map.
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: N/A (.mjs file)

## Files Modified
1. `lib/cerebellum/session-bridge.mjs` - Added close() method and GC-safe removeBuffer()

## Notes
- The close() method breaks strong references held by listener closures, allowing GC of session data when a buffer is removed.
- Existing clear() method only resets the buffer string but leaves listeners intact; close() is the full teardown.
