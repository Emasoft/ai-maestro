# Quick Fix Instructions: Remove deprecated .alias and unused showExportDialog in app/page.tsx
Generated: 2026-04-10T00:30:00

## Changes Made

Change 1:
- File: `app/page.tsx`
- Line(s): 112
- Change: Removed `const [showExportDialog, setShowExportDialog] = useState(false)` declaration
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/page.tsx`
- Line(s): 255-261
- Change: Removed `setShowExportDialog(true)` usage in Ctrl+E handler; replaced block with reserved comment
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/page.tsx`
- Line(s): 911, 937, 975
- Change: Replaced `{agent.label || agent.name || agent.alias}` with `{agent.label || agent.name}` (3 occurrences)
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/page.tsx`
- Line(s): 1017-1018
- Change: Replaced `a.name || a.alias || a.id` with `a.name || a.id` and `a.label || a.name || a.alias || a.id` with `a.label || a.name || a.id` in MessageCenter allAgents mapping
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/page.tsx`
- Line(s): 1030
- Change: Replaced `agentAlias={agent.alias}` with `agentAlias={agent.label || agent.name}` for WorkTree component
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `app/page.tsx`
- Line(s): 1082
- Change: Replaced `name: agent.label || agent.name || agent.alias` with `name: agent.label || agent.name` in AgentProfilePanel agentInfo
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `app/page.tsx`
- Line(s): 1194
- Change: Replaced `agentAlias={wakeDialogAgent?.alias}` with `agentAlias={wakeDialogAgent?.label || wakeDialogAgent?.name}` for WakeAgentDialog
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/page.tsx` - Removed all 10 `.alias` references (replaced with `.name` or `.label || .name`), removed unused `showExportDialog` state and its setter call

## Notes
- `npx tsc --noEmit` passes with zero errors after all changes
- The `alias` property does not exist in the session types (`types/session.ts`), confirming it was deprecated
- The `MessageCenter.AgentRecipient` interface still has an `alias` field -- that is its own internal type for display names, unrelated to the agent object's deprecated `.alias` property
- The `showExportDialog` state was declared and its setter called on Ctrl+E, but the state value was never consumed in any JSX conditional or prop -- fully dead code
