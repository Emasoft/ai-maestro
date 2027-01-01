# Quick Fix Instructions: BUG-003 Trust Auto-Accept for Wizard-Created Agents
Generated: 2026-04-10

## Changes Made

Change 1:
- File: `services/agents-core-service.ts`
- Line(s): 1374-1418 (new function), 1633-1637 (call site in wakeAgent)
- Change: Extracted trust auto-accept logic from inline anonymous function in wakeAgent() into a standalone exported `handleTrustAutoAccept(sessionName, agentName)` function. wakeAgent() now calls the extracted function.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new warnings)
- Type check: PASS (npx tsc --noEmit — zero errors)

Change 2:
- File: `services/sessions-service.ts`
- Line(s): 795-802
- Change: Added call to `handleTrustAutoAccept()` after program launch in `createSession()`, gated by `isFirstLaunch` and non-terminal program. Uses dynamic import to avoid circular dependency. Non-blocking (.catch(() => {})).
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `services/agents-core-service.ts` - Extracted handleTrustAutoAccept() as exported function; wakeAgent() delegates to it
2. `services/sessions-service.ts` - Calls handleTrustAutoAccept() after program launch in createSession()

## Notes
- The function is non-blocking and never throws — logs warnings on failure via .catch(() => {})
- Uses dynamic import in sessions-service.ts to avoid potential circular dependency issues
- Only fires for first-launch agents (launchCount === 0 or missing) to avoid false positives on "trust"/"folder" in normal output
- Placement is AFTER R17 plugin install and AFTER program launch, which is the correct order since the trust prompt appears when Claude starts
