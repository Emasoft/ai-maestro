# Quick Fix Instructions: Replace deprecated agent.alias with agent.name
Generated: 2026-04-10T00:15:00

## Changes Made

24 component files updated to remove all usages of the deprecated `agent.alias` property.

Patterns replaced:
- `agent.alias || agent.name` -> `agent.name`
- `agent.name || agent.alias` -> `agent.name`
- `a.alias` -> `a.name`
- `agent.alias` (standalone) -> `agent.name`
- Removed `alias` from search filter variables and allAgents mappings

All changes: FIXED
Review of the Changes: PASS
Lint check: PASS (no lint errors)
Type check: PASS (`npx tsc --noEmit` = zero errors)

## Files Modified
1. `components/MobileDashboard.tsx` - removed alias from display name chain and allAgents mapping
2. `components/MobileMessageCenter.tsx` - replaced alias with name in search, display, recipient check
3. `components/zoom/AgentCardView.tsx` - removed alias from display name and mapping
4. `components/sidebar/GroupCard.tsx` - removed alias from getInitials
5. `components/sidebar/TeamCard.tsx` - removed alias from getInitials
6. `components/team-meeting/SelectedAgentsBar.tsx` - removed alias from displayName
7. `components/MessageCenter.tsx` - replaced alias with name throughout (search, error msg, display, recipient)
8. `components/ImportAgentDialog.tsx` - replaced alias with name in ready state display
9. `components/team-meeting/MeetingTerminalArea.tsx` - removed alias fallback
10. `components/zoom/AgentProfileTab.tsx` - replaced alias with name in 6 locations
11. `components/zoom/AgentCard.tsx` - removed alias from displayName
12. `components/TabletDashboard.tsx` - removed alias from display and mapping
13. `components/team-meeting/TaskKanbanBoard.tsx` - removed alias from agent lookup and sessionName
14. `components/AgentList.tsx` - removed alias from sort comparators, display, and WakeAgentDialog prop
15. `components/team-meeting/MeetingSidebar.tsx` - removed alias from 3 locations
16. `components/team-meeting/AgentPicker.tsx` - removed alias from search filter and displayName
17. `components/team-meeting/TaskDetailView.tsx` - removed alias from option label
18. `components/team-meeting/TaskCreateForm.tsx` - removed alias from option label
19. `components/governance/TitleAssignmentDialog.tsx` - removed alias from agent name map
20. `components/team-meeting/MeetingChatPanel.tsx` - removed alias from name fallback
21. `components/MobileHostsList.tsx` - removed alias from display name
22. `components/team-meeting/RingingAnimation.tsx` - removed alias from displayName
23. `components/AgentProfile.tsx` - replaced alias in 5 locations (editable fields + dialog props)
24. `components/teams/TeamOverviewSection.tsx` - removed alias in 5 locations

## Notes
- Zero `.alias` references remain in components/ directory (verified via grep)
- `npx tsc --noEmit` passes with zero errors
- Pattern: `agent.alias` was used as a fallback after `agent.name` in most cases, making removal safe
