# Groups Sidebar Audit Report

**Date:** 2026-03-30
**Files audited:** GroupCard.tsx, GroupListView.tsx, SidebarViewSwitcher.tsx, AgentList.tsx
**Cross-referenced with:** TeamCard.tsx, TeamListView.tsx, types/group.ts

## Issues Found & Fixed

### 1. CRITICAL: `agents` prop not passed to GroupListView (AgentList.tsx:872)

**Before:** `<GroupListView searchQuery={searchQuery} />`
**After:** `<GroupListView agents={agents} searchQuery={searchQuery} />`

The `agents` prop had a default of `[]` so it didn't crash, but the Create/Edit modal's subscriber multi-select was always empty -- users could never add subscribers to groups.

### 2. GroupListView did not use GroupCard (pattern inconsistency)

TeamListView imports and uses TeamCard for rendering. GroupListView was inlining its own card markup, making GroupCard a dead component. The inlined cards were also missing:
- Subscriber avatar row
- `lastMeetingAt` display
- Confirm-before-delete (inline delete fired immediately)
- Start Meeting button

**Fix:** Rewrote GroupListView to import and use GroupCard, matching the TeamListView/TeamCard pattern exactly.

### 3. No "Start Meeting" functionality

TeamListView has `handleStartMeeting` using `useRouter` to navigate to `/team-meeting?meeting=new&team=${team.id}`. GroupListView had no router, no meeting handler, no meeting button.

**Fix:** Added `useRouter` import, `handleStartMeeting` handler navigating to `/team-meeting?meeting=new&group=${group.id}`, and wired it to GroupCard's `onStartMeeting` prop.

### 4. Description field uses textarea instead of input

GroupFormModal used `<textarea rows={2}>` for description while TeamFormModal uses `<input type="text">`. Changed to `<input>` for consistency.

## Verified OK (No Issues)

- **SidebarViewSwitcher.tsx**: `'groups'` correctly added to `SidebarView` type, `CircleDot` icon imported and used correctly.
- **GroupCard.tsx**: All imports exist (`formatDistanceToNow` from `@/lib/utils`, `Group` from `@/types/group`, `UnifiedAgent` from `@/types/agent`). Props match callers. Avatar display correct. Event handlers use `e.stopPropagation()`. Styling matches TeamCard pattern. Uses `subscriberIds` (not `agentIds`).
- **Group type fields**: All usages correctly reference `subscriberIds` (not `agentIds`). `lastMeetingAt` is optional and guarded.
- **API endpoints**: `/api/groups` GET/POST and `/api/groups/{id}` PUT/DELETE all exist and match the fetch calls.
- **TypeScript compilation**: No new errors introduced (only pre-existing error in `tests/agent-config-governance-extended.test.ts:1298`).

## Files Modified

1. `components/AgentList.tsx` -- Added `agents={agents}` prop to GroupListView (line 872)
2. `components/sidebar/GroupListView.tsx` -- Full rewrite to use GroupCard, add useRouter + meeting handler, make agents required, use `<input>` for description
