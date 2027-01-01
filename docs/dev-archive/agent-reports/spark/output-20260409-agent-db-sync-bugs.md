# Quick Fix Instructions: agent-db-sync.mjs connection leak + registry validation
Generated: 2026-04-09

## Changes Made

Change 1:
- File: `lib/agent-db-sync.mjs`
- Line(s): 102-129 (was 86-111)
- Change: Wrapped CozoDb operations in try/finally to guarantee db.close() even on db.run() errors
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A (.mjs)
- Type check: N/A (.mjs), node --check PASS

Change 2:
- File: `lib/agent-db-sync.mjs`
- Line(s): 36-49 (was 26-33)
- Change: Added validation filter after parsing registry entries; rejects entries without a string `id` matching `/^[a-zA-Z0-9_@.\-]+$/`, logs warning for each invalid entry
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A (.mjs)
- Type check: N/A (.mjs), node --check PASS

## Files Modified
1. `lib/agent-db-sync.mjs` - Fixed db connection leak (try/finally) and added registry entry shape validation

## Notes
- Syntax verified with `node --check` (pass, no errors).
- The validIdPattern in getRegisteredAgents matches the same charset as validateAgentId, ensuring consistency.
