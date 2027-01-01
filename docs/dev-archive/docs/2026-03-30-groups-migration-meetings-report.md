# Groups: Migration, Meeting Support, and Notifications

**Date:** 2026-03-30

## Task A: Auto-migrate open teams to groups

### Changes
- **`lib/group-registry.ts`** - Added `migrateOpenTeamsToGroups()` function and wired it into `loadGroups()` as lazy one-time migration.

### How it works
1. On first call to `loadGroups()`, checks for marker file `~/.aimaestro/teams/.groups-migrated`
2. If marker absent, reads `teams.json` and finds teams with `type === 'open'` or `type === undefined`
3. For each open team: creates a Group with same name, description, and `agentIds` mapped to `subscriberIds`
4. Removes migrated teams from `teams.json`
5. Both files written atomically (temp + rename)
6. Writes marker file so migration never runs again
7. Module-level `migrationChecked` flag prevents repeated filesystem checks within same process
8. Migration failure is non-fatal (logged, doesn't block normal operation)

### Safety
- Skips creating group if name already exists (case-insensitive)
- Imported `TeamsFile` type for proper typing of teams.json parsing
- Runs before the team-registry's own `loadTeams()` migration (which converts open -> closed), so open teams are intercepted first

---

## Task B: Wire groups into the meeting system

### Changes
- **`app/team-meeting/page.tsx`** - Added `?group=<groupId>` URL param support, passed as `groupParam` to `MeetingRoom`
- **`components/team-meeting/MeetingRoom.tsx`** - Added `groupParam` prop and a `useEffect` that fetches group data and maps `subscriberIds` to the meeting agent list via `LOAD_TEAM` dispatch

### How it works
1. Navigate to `/team-meeting?meeting=new&group=<groupId>`
2. MeetingRoom fetches `GET /api/groups/<groupId>`
3. Maps `group.subscriberIds` to `LOAD_TEAM` action (same as team loading)
4. `teamParam` takes precedence if both are provided
5. Groups don't create a backing team -- the meeting is ephemeral (no kanban/tasks)
6. Meeting interface already has `groupId?: string | null` field from earlier work

---

## Task C: Wire groups into notifications

### Changes
- **`services/groups-service.ts`** - Added `notifyGroupSubscribers(groupId, message, priority?)` function and `GroupNotifyResult` type
- **`app/api/groups/[id]/notify/route.ts`** - New API route: `POST /api/groups/[id]/notify` with body `{ message, priority? }`
- **`services/headless-router.ts`** - Added headless route for `/api/groups/[id]/notify`, imported `notifyGroupSubscribers`

### How it works
1. `POST /api/groups/<id>/notify` with `{ message: "...", priority?: "high" }`
2. Looks up group, iterates `subscriberIds`, calls `notifyAgent()` for each (same pattern as `notifyTeamAgents`)
3. Returns `{ results: [{ agentId, agentName, success, reason?, error? }] }`
4. Control characters stripped from group name and message (tmux injection prevention)

---

## Files modified
- `lib/group-registry.ts` - Migration logic + TeamsFile import
- `app/team-meeting/page.tsx` - groupParam URL param
- `components/team-meeting/MeetingRoom.tsx` - groupParam prop + group loading useEffect
- `services/groups-service.ts` - notifyGroupSubscribers function
- `services/headless-router.ts` - notify route + import
- `app/api/groups/[id]/notify/route.ts` - NEW API route

## TypeScript check
Pre-existing error in test file only (not from these changes). All production code compiles clean.
