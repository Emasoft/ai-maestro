# Quick Fix Instructions: Team-specific completion text in Agent Creation Wizard
Generated: 2026-04-08T14:20:00

## Changes Made

Change 1:
- File: `components/CreateAgentAnimation.tsx`
- Line(s): 3 (import), 12 (interface), 86 (default param), 114 (ReadyAnimation call), 423-479 (ReadyAnimation body)
- Change: Added `teamName` prop to `CreateAgentAnimationProps`, imported `Users` and `Moon` icons from lucide-react, and split `nextSteps` in `ReadyAnimation` into `autonomousNextSteps` (original) vs `teamNextSteps` (new team-specific cards). Team next steps show: "Registered in Team" with team name, "Starts Hibernated" explaining who can wake it, and "Team Communication" about messaging.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/AgentCreationWizard.tsx`
- Line(s): 499
- Change: Added `teamName` prop to `<CreateAgentAnimation>` call, resolving team name from `selectedTeamId` via the `teams` array (falls back to raw ID if name not found, passes `null` for autonomous agents).
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/CreateAgentAnimation.tsx` - Added team-aware completion cards in ReadyAnimation
2. `components/AgentCreationWizard.tsx` - Pass teamName prop to CreateAgentAnimation

## Notes
- No auto-wake logic added; team agents stay hibernated as specified.
- Autonomous agents (no team selected) see the original unchanged "Next Steps" cards.
- Team agents see three new cards: team registration confirmation, hibernation notice (MANAGER/user/COS can wake), and team communication info.
