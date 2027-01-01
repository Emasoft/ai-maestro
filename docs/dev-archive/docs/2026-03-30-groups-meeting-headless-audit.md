# Groups Meeting & Headless Router Audit Report

**Date:** 2026-03-30
**Files audited:** 5 files, ~1300 lines total

## 1. app/team-meeting/page.tsx

**Status: PASS**

- `groupParam` correctly extracted from `searchParams.get('group')` (line 16)
- Passed to `MeetingRoom` as prop alongside `teamParam` (line 19)
- Both params are `string | null` as expected

## 2. components/team-meeting/MeetingRoom.tsx

### 2a. groupParam handling (lines 273-294): PASS
- Fetches from `/api/groups/${groupParam}` correctly
- Maps `group.subscriberIds` to LOAD_TEAM action's `agentIds`
- Sets `groupId` state via `setGroupId(group.id)`
- Comment correctly notes "Groups don't have a backing team -- teamId stays null"

### 2b. groupId persisted on meeting record (lines 338-349): PASS
- `createMeeting` POST body includes `...(groupId ? { groupId } : {})`
- `meeting-registry.ts` createMeeting correctly persists groupId (line 86)

### 2c. No team auto-creation for group meetings (lines 305-336): PASS
- Line 308: `if (!resolvedTeamId && !groupId && state.teamName.trim())` correctly skips team creation when `groupId` is set
- Line 416: SF-045 effect also checks `!groupId` before creating a team

### 2d. RESTORE_MEETING handles groupId (lines 227-239): PASS
- Line 237: `if (meeting.groupId) setGroupId(meeting.groupId)` restores groupId before dispatching RESTORE_MEETING
- Meeting type includes `groupId?: string | null` (types/team.ts line 81)

### 2e. team= and group= mutual exclusivity (line 274): PASS
- Group-loading effect: `if (!isNewMeeting || !groupParam || teamParam) return` -- exits when teamParam is present
- Team-loading effect runs only when teamParam is present
- teamParam takes precedence. Correct behavior.

### 2f. FIXED: Missing `groupId` in useEffect dependency array
- **File:** MeetingRoom.tsx line 443
- **Issue:** SF-045 effect checks `!groupId` in condition (line 416) but the dependency array at line 443 was `[state.phase, state.teamName, state.selectedAgentIds, teamId]` -- missing `groupId`.
- **Risk:** Low (React batches state updates, so `groupId` is typically set before this effect fires), but violates React rules-of-hooks and could cause a stale closure bug after refactoring.
- **Fix:** Added `groupId` to the dependency array.

### 2g. NOTE: Group meetings have no kanban/right panel
- Lines 645 and 663 guard kanban/right panel on `teamId`, which is null for group-originated meetings
- This is intentional: groups don't have task boards or persistent chat. Not a bug.

## 3. services/headless-router.ts

**Status: PASS**

### 3a. All 8 group routes present: PASS
| # | Method | Pattern | Service Function |
|---|--------|---------|-----------------|
| 1 | POST | `/api/groups/[id]/notify` | `notifyGroupSubscribers` |
| 2 | POST | `/api/groups/[id]/subscribe` | `subscribeAgent` |
| 3 | POST | `/api/groups/[id]/unsubscribe` | `unsubscribeAgent` |
| 4 | GET | `/api/groups/[id]` | `getGroupById` |
| 5 | PUT | `/api/groups/[id]` | `updateGroupById` |
| 6 | DELETE | `/api/groups/[id]` | `deleteGroupById` |
| 7 | GET | `/api/groups` | `listAllGroups` |
| 8 | POST | `/api/groups` | `createNewGroup` |

### 3b. Route order: PASS
- Parameterized routes (lines 2187-2212) come before bare `/api/groups` (lines 2213-2218)
- Sub-resource routes (`/notify`, `/subscribe`, `/unsubscribe`) come before bare `[id]` routes
- Correct order prevents premature matching

### 3c. Handler signatures match service functions: PASS
- All 7 service functions imported at line 235-242
- Import list matches exactly what's exported from groups-service.ts
- Async/sync handled correctly: `listAllGroups()` is sync (no await), all others are async (awaited)

### 3d. Notify route validation: PASS
- Line 2189: validates `body?.message` is present and is a string before calling service
- Matches the Next.js route at `app/api/groups/[id]/notify/route.ts` line 21

### 3e. No duplicate route patterns: PASS
- Grep confirms each pattern appears exactly once

## 4. lib/group-registry.ts

**Status: PASS**

### 4a. withLock on migration: PASS
- Line 179: `withLock('groups-migration', () => { migrateOpenTeamsToGroups() })`
- Migration uses separate lock key ('groups-migration') from CRUD ('groups')
- Module-level `migrationChecked` flag prevents repeated checks within same process

### 4b. loadGroups/saveGroups atomic writes: PASS
- `saveGroups` (line 198): writes to `.tmp.${process.pid}` then renames atomically
- Migration (lines 148-156): same atomic pattern for both groups.json and teams.json

### 4c. createGroup name validation: PASS
- `validateGroupName` (line 220): sanitizes, checks min/max length, checks starts-with-alphanumeric, checks case-insensitive uniqueness
- `createGroup` (line 250): runs inside `withLock('groups', ...)` to prevent TOCTOU races

### 4d. Edge cases: PASS
- **Empty subscriberIds:** `data.subscriberIds ?? []` (line 264) defaults to empty array
- **Duplicate subscribe:** `addSubscriber` (line 326) checks `includes(agentId)` and returns group unchanged -- idempotent
- **Unsubscribe from non-subscribed:** `removeSubscriber` (line 353) checks `!includes(agentId)` and returns group unchanged -- idempotent

## 5. services/groups-service.ts

**Status: PASS**

### 5a. All exported functions match API route imports: PASS
| Function | Used by Next.js route | Used by headless router |
|----------|----------------------|------------------------|
| `listAllGroups` | groups/route.ts | line 2214 |
| `createNewGroup` | groups/route.ts | line 2218 |
| `getGroupById` | groups/[id]/route.ts | line 2204 |
| `updateGroupById` | groups/[id]/route.ts | line 2208 |
| `deleteGroupById` | groups/[id]/route.ts | line 2211 |
| `subscribeAgent` | groups/[id]/subscribe/route.ts | line 2197 |
| `unsubscribeAgent` | groups/[id]/unsubscribe/route.ts | line 2201 |
| `notifyGroupSubscribers` | groups/[id]/notify/route.ts | line 2193 |

### 5b. notifyGroupSubscribers: PASS
- Correctly loads group, validates subscribers exist
- Sanitizes group name and message (strips control characters) to prevent tmux injection
- Uses `notifyAgent` from notification-service with proper parameters
- Returns per-subscriber results array

### 5c. ServiceResult types: PASS
- All functions return `ServiceResult<T>` or `Promise<ServiceResult<T>>`
- Error paths return `{ error, status }`, success paths return `{ data, status }`
- Consistent with the pattern used in headless-router's `sendServiceResult`

## Summary

| Area | Issues Found | Fixed |
|------|-------------|-------|
| page.tsx | 0 | - |
| MeetingRoom.tsx | 1 (missing dep) | 1 |
| headless-router.ts | 0 | - |
| group-registry.ts | 0 | - |
| groups-service.ts | 0 | - |
| **Total** | **1** | **1** |
