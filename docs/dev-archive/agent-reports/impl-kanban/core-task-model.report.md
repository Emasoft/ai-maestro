# Kanban pillar — CORE task model (TRDD-v2 14-stage pipeline)

**Branch:** governance-rules
**Scope:** widen kanban defaults to the 17-status TRDD-v2 model, add additive TRDD fields, migrate legacy statuses at read-time, validate statuses on write. The hard infra (free-string `TaskStatus`, `Team.kanbanConfig`, `KanbanColumnConfig`, any-status tasks API) from commit 7f802e46 was reused, NOT rebuilt.

## Result

- `npx tsc --noEmit` → **0 errors**
- `npx vitest run tests/task-registry.test.ts` → **58/58 passing**
- Cross-checked fixture consumers (NOT edited): `teams-service` 79/79, plus `sessions-service` + `element-management-service` + `agents-core-service` + `element-management-service.ChangeClient` + `governance-title-auth` = **259/259 passing**.
- `yarn build` NOT run, git NOT touched (per instructions).

## Files edited (allowlist only)

1. **types/task.ts**
   - (A) `DEFAULT_STATUSES` widened from the 5 legacy ids to the **17 TRDD-v2 ids** in the required order: `backburner, todo, design, dispatch, dev, testing, ai_review, human_review, complete, publish, published, deploy, live, live_auditing, blocked, failed, superseded`.
   - (C) `Task` gained 14 OPTIONAL additive fields: `severity`, `effort`, `parentTask`, `npt`, `eht`, `supersedes`, `supersededBy`, `relevantRules`, `releaseVia`, `implementationCommits`, `lastTestResult`, `publishedVersion`, `liveSince`. `taskType` kept as `string` (unchanged).

2. **types/team.ts**
   - (A) `DEFAULT_KANBAN_COLUMNS` widened to the **17 entries** with the exact id/label/color/lucide-icon table specified, in order. Ids/order kept in sync with `DEFAULT_STATUSES` (cross-noted in both files).
   - (B) `KanbanColumnConfig` gained OPTIONAL `roles?: string[]` (titles allowed to move a task into the column; undefined/empty = any). Interface only — no per-column roles populated.

3. **lib/task-registry.ts**
   - (D) Exported pure helper `migrateStatus(s)` over a `STATUS_MIGRATION` map (`backlog→backburner, pending→todo, in_progress→dev, review→ai_review, completed→complete`), idempotent (unknown/already-new passes through). Applied at **read time** in `loadTasks` (`.map(t => ({...t, status: migrateStatus(t.status)}))`).
   - (E) Status validation in `createTask` + `updateTask`: rejects a status not in `team.kanbanConfig?.map(c=>c.id) ?? DEFAULT_STATUSES` via `getTeam` (imported from `@/lib/team-registry`). Throws `Error('Invalid task status: …')`, matching the existing throw-on-invalid-input convention (`saveTasks` SF-028 / non-UUID teamId path). In `updateTask` the check fires only when `updates.status` is provided, preserving the "task-not-found returns `{task:null}`" path.
   - (F) Derived status-logic updated to the new terminal name: `resolveTaskDeps` isBlocked `!=='completed'` → `!=='complete'`; `updateTask` `wasCompleted`/`isNowCompleted` use `'complete'`; timestamp logic sets `startedAt` on `'dev'`, `completedAt` on `'complete'`, clears `startedAt` on `'backburner'`/`'todo'`, clears `completedAt` when status `!=='complete'`; `createTask` default status `'pending'` → `'todo'`. Both `createTask`'s data param and `updateTask`'s `Partial<Pick<Task,…>>` widened to accept+persist the new (C) fields.

4. **tests/task-registry.test.ts**
   - Added a `@/lib/team-registry` mock (`getTeam` → `null` by default → validation falls back to `DEFAULT_STATUSES`); re-established in `beforeEach` after `clearAllMocks`.
   - Migrated all legacy status literals in existing tests to the new names; updated `makeTask` default + `createTask` default assertion to `'todo'`.
   - Added new tests: `migrateStatus` (old→new + idempotent + custom passthrough), `loadTasks` normalizing an old-status task (+ mixed-status file), status validation rejecting a non-column status (defaults AND a custom-kanban team), new-status accept, and a TRDD-v2 field round-trip through `create`+`update`+`getTask`. Also added back/forward timestamp-clearing tests.

5. **tests/test-utils/fixtures.ts**
   - `makeTask` default status `'pending'` → `'todo'` (matches production default). Verified no fixture consumer asserts on the old default.

## On the "partial helper from a prior run" note

The prompt warned a prior interrupted run may have left an unused `validStatusesForTeam` (or similar) in `lib/task-registry.ts`. **It did not** — the file was in its pristine pre-task state (verified by grep before editing). I authored `validStatusesForTeam` fresh and **wired it into both `createTask` and `updateTask`**, so there are no unused declarations.

## Safety / consequence check (adversarial)

- No production code imports `lib/task-registry` (grep over `app/`, `services/`, `lib/`, `hooks/` for `from '@/lib/task-registry'` → empty). The tasks API routes (`app/api/teams/[id]/tasks/**`) go through `services/teams-service.ts`, whose `createTeamTask`/`updateTeamTask` use the GitHub-Projects path (`lib/github-project.ts`'s separate `createTask`/`updateTask`) and 400 when no GitHub project is linked. They never invoke task-registry and inject no legacy status. ⇒ the new write-time status validation cannot break any live runtime caller.
- DENYLIST honored: no api route / services / hooks / components / scripts / `*.externbak` / other-domain status code (foreign-approval, governance-request, transfer, host-sync, human-directory, governance, agent-state) touched.
- `getTeam` is synchronous (`Team | null`) and `validStatusesForTeam` degrades to `DEFAULT_STATUSES` on missing team, so validation never spuriously rejects.

~/ai-maestro/reports/impl-kanban/core-task-model.report.md
