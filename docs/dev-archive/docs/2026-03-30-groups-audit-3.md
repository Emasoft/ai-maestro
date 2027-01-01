# Groups UI Audit Report (2026-03-30)

## Files Audited

1. `components/governance/GroupSubscriptionSection.tsx`
2. `components/AgentProfile.tsx` (GroupSubscriptionSection integration)
3. `app/team-meeting/page.tsx` + `components/team-meeting/MeetingRoom.tsx`
4. `types/team.ts` (Meeting.groupId field)
5. `services/messages-service.ts` (CreateMeetingParams)
6. `lib/meeting-registry.ts` (createMeeting)
7. `app/api/groups/` routes (all 5 routes)
8. `services/headless-router.ts` (group route mirrors)

## Issues Found: 5 total (3 bugs fixed, 2 observations noted)

### BUG #1 (FIXED): groupId never persisted on meeting record

When starting a meeting from `?group=` param, the group's `groupId` was never stored on the meeting record, despite `Meeting` interface having `groupId?: string | null`.

**Root cause:** Three layers all missing groupId support:
- `createMeeting()` in `lib/meeting-registry.ts` did not accept `groupId`
- `CreateMeetingParams` in `services/messages-service.ts` did not include `groupId`
- `MeetingRoom.tsx` did not track or send `groupId`

**Fix:** Added `groupId` parameter to all three layers. Added `groupId` state to MeetingRoom. Pass groupId when creating meeting records.

### BUG #2 (FIXED): Group meetings spawned spurious teams

When meeting started from `?group=` param, `teamId` was null (correct per comment "Groups don't have a backing team"). However, `createMeetingRecord()` and the SF-045 effect both create a **team** when `teamId` is null. This caused every group meeting to unintentionally create a governance team with the group's name.

**Fix:** Added `!groupId` guard to both team-creation code paths (lines ~305 and ~413). Group-originated meetings now stay ephemeral as intended.

### BUG #3 (FIXED): Restored group meetings lost groupId

When restoring a persisted meeting that had a `groupId`, the restore function set `teamId` but never set `groupId`. On next render, the SF-045 effect would see `teamId === null && groupId === null` and create a spurious team.

**Fix:** Added `if (meeting.groupId) setGroupId(meeting.groupId)` to the restore function.

### Observation #4 (NOT A BUG): GroupSubscriptionSection hidden when no groups exist

When `groups.length === 0`, the component returns `null`. Users cannot discover the feature until at least one group is created (via API or CLI). This is acceptable since groups are typically created by system administrators.

### Observation #5 (NOT A BUG): GroupSubscriptionSection has no loading state

The fetch at mount shows nothing until groups load. For fast localhost responses this is fine. If latency becomes an issue, a skeleton loader could be added.

## Verified Correct

- **Imports**: All imports in GroupSubscriptionSection resolve correctly (`types/group`, lucide-react icons, React hooks)
- **API endpoints**: `/api/groups`, `/api/groups/[id]/subscribe`, `/api/groups/[id]/unsubscribe` all exist and match the fetch URLs
- **Response shapes**: `data.groups` (list) and `data.group` (single) match service return types
- **AgentProfile integration**: GroupSubscriptionSection is correctly imported at line 28, placed at line 608, receives correct props (`agentId={agent.id}`, `onDataChanged`)
- **Team vs Group types**: `Group.subscriberIds` (groups) vs `Team.agentIds` (teams) are correctly mapped in the group-loading effect (line 280: `group.subscriberIds`)
- **Headless router**: All 8 group routes (GET/POST list, GET/PUT/DELETE single, subscribe, unsubscribe, notify) correctly mirrored
- **Edge cases**: Dropdown hides when no available groups; X button on badges for unsubscribe; click-outside closes dropdown
- **No team/group param conflicts**: `teamParam` takes precedence over `groupParam` (line 270 guard)
- **TypeScript**: No type errors in modified files (pre-existing error in unrelated test file)

## Files Modified

1. `lib/meeting-registry.ts` — Added `groupId` param to `createMeeting()`
2. `services/messages-service.ts` — Added `groupId` to `CreateMeetingParams` and pass-through
3. `components/team-meeting/MeetingRoom.tsx` — Added `groupId` state, fixed 3 bugs
