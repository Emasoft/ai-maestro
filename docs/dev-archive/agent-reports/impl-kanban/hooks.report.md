# Unit HOOKS — `hooks/useTasks.ts` 17-status kanban migration

**Status:** DONE
**File edited (only one):** `hooks/useTasks.ts`
**Date:** 2026-06-20

## Scope respected
- Edited ONLY `hooks/useTasks.ts`.
- Did NOT touch committed core (`types/task.ts`, `types/team.ts`, `lib/task-registry.ts`),
  any `*.externbak`, or any other-domain status code (foreign-approval, governance-request,
  transfer, host-sync, human-directory, governance, agent-state).
- Did NOT run `yarn build`. Did NOT touch git (the stash push/pop below were a temporary,
  fully-reverted baseline check — working tree ended exactly as it started for this file,
  with my edit applied).

## Changes made

### 1. Repointed the three status memos to the new ids (exported names kept)
Old status literals → new ids, per the migration map:
- `pendingTasks`:   `t.status === 'pending'`    → `t.status === 'todo'`
- `inProgressTasks`:`t.status === 'in_progress'`→ `t.status === 'dev'`
- `completedTasks`: `t.status === 'completed'`  → `t.status === 'complete'`

The exported memo NAMES (`pendingTasks` / `inProgressTasks` / `completedTasks`) are
unchanged for caller compatibility; only the status they filter on changed. Added a
comment documenting the rename so future readers know why the name and the filtered id
differ. The generic `tasksByStatus` map was left as-is (per instructions).

### 2. Widened `createTask` param type with the new optional Task fields
Introduced `type CreateTaskInput` derived as
`{ subject: string } & Partial<Pick<Task, ...>>`, covering the original fields PLUS the
new TRDD-v2 fields (`severity`, `effort`, `parentTask`, `npt`, `eht`, `supersedes`,
`supersededBy`, `relevantRules`, `releaseVia`, `implementationCommits`, `lastTestResult`,
`publishedVersion`, `liveSince`) and the previously-missing-but-registry-supported
`externalProjectRef`, `acceptanceCriteria`, `handoffDoc`, `prUrl`, `reviewResult`.
Applied to both the `UseTasksResult` interface signature and the `useCallback` impl.

### 3. Widened `updateTask` param type with the new optional Task fields
Introduced `type UpdateTaskInput = Partial<Pick<Task, ...>>` mirroring
`lib/task-registry.ts::updateTask`'s `Partial<Pick<Task, ...>>`, including all the new
TRDD-v2 fields. Applied to both the interface signature and the `useCallback` impl.

### Why `Pick<Task, ...>` instead of re-listing literal unions
Deriving the param types from the committed `Task` interface keeps the hook in lockstep
with `lib/task-registry.ts` and prevents the two from drifting (e.g. `severity`/`effort`
literal unions are sourced from `Task`, not re-typed). Backward-compatible: the old
`createTask` param had `assigneeAgentId?: string`; `Task['assigneeAgentId']` is
`string | null`, and a caller passing a plain `string` still satisfies `string | null`,
so no existing caller breaks.

### Import cleanup
`TaskStatus` was previously imported only for the old inline `updateTask` param type.
After switching to `UpdateTaskInput` (which carries `Task['status']`, identical to
`TaskStatus`), `TaskStatus` was unused, so the import was reduced to
`import type { Task, TaskWithDeps } from '@/types/task'` to avoid an unused-import error.

## Self-verification

### `npx tsc --noEmit`
- **0 errors in `hooks/useTasks.ts`** (my file type-checks clean).
- Total project errors: 6, ALL in `services/teams-service.ts`
  (`error TS2304: Cannot find name 'Task'` at lines 131/132/138/161/162/168).
- These 6 are **pre-existing** and NOT mine: verified by stashing my edit and re-running
  `tsc` on the baseline — the same 6 errors are present without my change. `diff` of the
  baseline error set vs the with-my-edit error set is EMPTY → my edit introduced
  **zero new errors**. `services/teams-service.ts` was already dirty in the working tree
  (from another wave's in-flight edit) and is outside my allowed-edit list, so it is left
  untouched.

### `npx vitest run` on adjacent tests
- No test file imports/targets `useTasks` (searched `*.test.ts(x)` / `*.spec.ts(x)`;
  only non-test sources + CLAUDE.md reference it). Vitest step is N/A for this file.

### Consumers checked (consequence pass)
`useTasks` is consumed by `app/teams/[id]/page.tsx`, `components/teams/TeamTasksSection.tsx`,
and `components/team-meeting/MeetingRoom.tsx`. All still type-check (no new errors). The
widened param types are supersets, so no consumer call site breaks; `assignTask`'s internal
`updateTask(taskId, { assigneeAgentId })` still compiles against the new `UpdateTaskInput`.

## Result
DONE — `hooks/useTasks.ts` migrated to the 17-status core: memos repointed to
`todo`/`dev`/`complete` (names preserved), create/update param types widened to the new
optional fields, clean `tsc` for the file, zero new project-wide errors.
