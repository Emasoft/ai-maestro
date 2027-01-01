# Governance Simplification Changes — 2026-03-27

## Summary
Removed open teams and enforced single-team membership per the decision doc.

## Files Modified

### 1. `types/team.ts`
- `TeamType` changed from `'open' | 'closed'` to `'closed'` only (kept as deprecated alias for backward compat)
- Team interface `type` field comment updated to reflect always-closed semantics
- `chiefOfStaffId` comment updated (every team must have one, not just closed teams)

### 2. `lib/team-registry.ts`
- `validateTeamMutation()`: Removed TeamType validation (R1.7), removed COS-Closed Invariant (G5 auto-downgrade to open), removed COS-on-open check (R1.8). Replaced multi-closed-team constraint with single-team membership constraint (any agent can be in max 1 team, MANAGER exempt).
- `loadTeams()`: Migration now sets all teams to `type: 'closed'` (was defaulting to `'open'`). Migrates legacy open teams.
- `createTeam()`: Always creates with `type: 'closed'`. Removed G4 open-team revocation logic.
- `updateTeam()`: Removed G4 open-team revocation logic. Forces `type: 'closed'` on all updates.
- `deleteTeam()`: Removed `tasks-{id}.json` cleanup (local task storage removed). Kept `docs-{id}.json` cleanup for backward compat.

### 3. `services/teams-service.ts`
- Removed `import { loadTasks, ... } from '@/lib/task-registry'`
- Removed `TaskStatus`, `DEFAULT_STATUSES`, `VALID_TASK_STATUSES` (no longer needed)
- `createNewTeam()`: Removed `type` validation (was checking for 'open'|'closed'), always creates closed. Auto-COS plugin assignment no longer gated on `params.type === 'closed'`.
- `deleteTeamById()`: Removed `team.type === 'closed'` guard — always enforces MANAGER/COS authority for deletion.
- `getTeamsBulkStats()`: Returns `taskCount: 0` (local task storage removed; counts come from GitHub Projects per-team).
- `listTeamTasks()`: Returns empty array if no GitHub Project linked (local fallback removed).
- `getTeamTask()`: Returns 404 if no GitHub Project linked (local fallback removed).
- `createTeamTask()`: Returns 400 if no GitHub Project linked (local fallback removed).
- `updateTeamTask()`: Removed entire local file storage path (~60 lines). GitHub-only.
- `deleteTeamTask()`: Returns 400 if no GitHub Project linked (local fallback removed).

### 4. `lib/governance.ts`
- `isChiefOfStaffAnywhere()`: Removed `team.type === 'closed'` filter (all teams are closed).
- `getClosedTeamForAgent()`: Removed `team.type === 'closed'` filter.
- Added `getTeamForAgent()` as a semantic alias (singular, matches new single-team model).
- `getClosedTeamsForAgent()`: Removed type filter, marked `@deprecated` (use singular version).

### 5. `lib/team-acl.ts`
- Removed step 3 "Open teams have no ACL" bypass. All teams now enforce ACL.
- Updated JSDoc to reflect all-closed semantics.

### 6. `lib/task-registry.ts`
- **Moved** to `libs_dev/task-registry.ts.bak` (not deleted per RULE 0).
- Original file still exists in `lib/` (not removed from git tracking — that requires a separate commit).

## Files NOT Modified (already correct or out of scope)
- `hooks/useGovernance.ts` — Already had type filters removed in a previous edit
- `lib/message-filter.ts` — Uses `teams.filter(t => t.type === 'closed')` but this still works correctly since all teams will be 'closed'
- `services/governance-service.ts` — `team.type === 'closed'` checks are now always-true (harmless)
- `services/cross-host-governance-service.ts` — Same (always-true checks)
- `lib/governance-peers.ts` — Same
- `lib/governance-sync.ts` — Copies `team.type` which will always be 'closed'
- `types/governance.ts` — Re-exports TeamType (still valid)
- `app/api/governance/transfers/[id]/resolve/route.ts` — `toTeam.type === 'closed'` checks are now always-true
- `services/agents-core-service.ts` — `teams.filter(t => t.type === 'closed')` now returns all teams (correct)

## Build Result
`yarn build` passes with no TypeScript errors.
