# Groups Feature Audit Report

**Date:** 2026-03-30
**Files audited:** `types/group.ts`, `lib/group-registry.ts`, `services/groups-service.ts`
**Compared against:** `types/team.ts`, `lib/team-registry.ts`, `services/teams-service.ts`

---

## Issues Found: 8 total (3 fixed, 5 noted)

### FIXED

#### 1. TOCTOU race in `subscribeAgent` (groups-service.ts:124-155, CRITICAL)
**Was:** `getGroup()` read outside lock, then `updateGroup()` inside lock. Concurrent requests could both see the same subscriberIds, causing duplicate entries or lost additions.
**Fix:** Added `addSubscriber()` to group-registry.ts that does read+check+write inside a single `withLock('groups')` call. `subscribeAgent` in groups-service.ts now delegates to it.

#### 2. TOCTOU race in `unsubscribeAgent` (groups-service.ts:161-192, CRITICAL)
**Was:** Same pattern as #1 — `getGroup()` outside lock, `updateGroup()` inside lock. Concurrent unsubscribes could produce stale subscriber lists.
**Fix:** Added `removeSubscriber()` to group-registry.ts (same lock-safe pattern). `unsubscribeAgent` in groups-service.ts now delegates to it.

#### 3. Missing `notified` field in `GroupNotifyResult` (groups-service.ts:199-205, MINOR)
**Was:** `notifyAgent()` returns `NotificationResult` with `{ success, notified, reason?, error? }`. The spread `{ agentId, agentName, ...result }` leaks `notified` into the result, but `GroupNotifyResult` didn't declare it.
**Fix:** Added `notified?: boolean` to `GroupNotifyResult` interface for type correctness.

### NOT FIXED (noted for awareness)

#### 4. Migration not under file lock (group-registry.ts:70, LOW)
`migrateOpenTeamsToGroups()` writes both `groups.json` and `teams.json` without acquiring file locks. If two Node.js processes start simultaneously, they could both run the migration and corrupt each other's writes. Mitigated by the marker file (`.groups-migrated`) and the `migrationChecked` module-level flag, but these are not cross-process safe. **Risk is LOW** because migration runs once at first startup and the marker file prevents re-runs.

#### 5. No individual subscriberId validation in `createNewGroup` (groups-service.ts:48-71, LOW)
When creating a group with `subscriberIds`, the array is validated as an array, but individual elements are not checked as valid UUIDs or verified against the agent registry. Invalid agent IDs would be stored silently. Teams-service has the same gap for `agentIds`, so this is **consistent** with existing patterns.

#### 6. No `description` sanitization (group-registry.ts:250-274, LOW)
`createGroup` sanitizes `name` but not `description`. However, teams-service also does not sanitize description, so this is **consistent**.

#### 7. `loadGroups()` silently returns `[]` on parse errors (group-registry.ts:192-194, LOW)
If `groups.json` is corrupt, `loadGroups()` catches the error and returns an empty array. This means all groups "disappear" until the file is fixed. Same pattern as `loadTeams()` in team-registry.ts (**consistent**), but worth noting — a corrupt file is silently hidden.

#### 8. `lastMeetingAt` field on Group type has no meeting infrastructure (types/group.ts:16, INFO)
The `Group` type has `lastMeetingAt?: string` and `updateGroup` accepts it, but groups are described as "no governance, no COS, no kanban — just a list of subscriber agents." Meetings are a team concept. This field may be unused or anticipatory. Not a bug, just a design question.

---

## Verification Summary

| Check | Result |
|-------|--------|
| All imports valid | PASS -- `withLock` from `lib/file-lock.ts`, `notifyAgent` from `lib/notification-service.ts`, `getAgent` from `lib/agent-registry.ts`, `ServiceResult` from `types/service.ts` all exist |
| UUID generation | PASS -- uses `v4 as uuidv4` from `uuid` package |
| Atomic writes | PASS -- temp+rename pattern matches team-registry |
| ServiceResult pattern | PASS -- matches teams-service (error check, status codes, try/catch) |
| Error messages descriptive | PASS |
| Input validation complete | PASS for name; subscriberIds elements not individually validated (consistent with teams) |
| GroupsFile interface exists | PASS (types/group.ts:19-22) |
| File locking on mutations | PASS after fix -- all write operations (create, update, delete, subscribe, unsubscribe) use `withLock('groups')` |

---

## Files Modified

- `lib/group-registry.ts` -- Added `addSubscriber()` and `removeSubscriber()` functions (lock-safe)
- `services/groups-service.ts` -- Rewrote `subscribeAgent`/`unsubscribeAgent` to use new lock-safe functions; added `notified` to `GroupNotifyResult`; updated imports
