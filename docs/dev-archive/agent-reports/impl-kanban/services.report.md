# Unit SERVICES — 14-stage task/kanban parity

**Scope:** service-layer task/kanban handling brought to 14-stage (TRDD-v2) parity,
coding against committed core `f43e1f62` (types/task.ts, types/team.ts,
lib/task-registry.ts). Edited ONLY the three allowed files. Denylist (committed core,
*.externbak, other-domain status code) untouched.

## Result
- `npx tsc --noEmit` → **0 errors**.
- `npx vitest run tests/services/teams-service.test.ts` → **79/79 passing**.
- `git status` → only `lib/github-project.ts`, `services/teams-service.ts`,
  `services/headless-router.ts` modified. No denylist file changed. `yarn build` not run.
  Git not touched.

## Key architectural finding
`services/teams-service.ts:29` documents that the LOCAL task-registry was removed in the
2026-03-27 governance simplification — **kanban tasks flow through GitHub Projects
exclusively** via `lib/github-project.ts`. So the service-layer data path is:
`headless-router → createTeamTask/updateTeamTask → ghProject.createTask/updateTask`.
That is where the real 14-stage parity work had to land. `lib/task-registry.ts` (committed
core) is the single source of truth for the legacy→TRDD-v2 status migration; I reuse its
exported `migrateStatus()` rather than duplicating the map.

## lib/github-project.ts (the GitHub-Project column/status mapping)
- New helper `normalizeGhStatus(name)`: normalizes a GH Status option ("In Progress") →
  `in_progress` then runs committed-core `migrateStatus()` → `dev`. Idempotent for boards
  whose columns are already the new names. Single source of truth = task-registry.
- `mapProjectItemToTask` (READ): default status `'backlog'` → `'backburner'`; Status branch
  now uses `normalizeGhStatus`; work-started marker `status === 'in_progress'` →
  `status === 'dev'`.
- `getKanbanColumns`: each GH column id is the migrated 14-stage id, and when it matches a
  canonical `DEFAULT_KANBAN_COLUMNS` entry it inherits that stage's standard color + icon
  (new `DEFAULT_COLUMN_BY_ID` lookup); custom GH columns fall back to the palette.
- `createTask` (WRITE) / `updateTask` (WRITE): Status option matching switched to new
  `findStatusOption()` which compares migrated-id ↔ migrated-id, so moving a task with a
  new-name status ("dev") resolves to the GH column it maps to ("In Progress") on legacy
  boards AND to itself on new boards. Default create status `'backlog'` → `'backburner'`.
- `resolveTaskDeps`: terminal-DONE set updated from `['completed','done','closed']` to
  `['complete','published','live','completed','done','closed']` (TRDD-v2 terminals +
  GH-native + legacy fallback).
- New TRDD-v2 Task fields (severity, effort, parentTask, npt[], eht[], supersedes[],
  relevantRules[], releaseVia) round-trip through GitHub as prefixed issue labels
  (`severity:`, `effort:`, `parent:`, `npt:`, `eht:`, `supersedes:`, `rule:`, `release-via:`)
  — no native GH Project field exists for them. Helpers `trddMetadataLabels()` (build) and
  `consumeTrddMetadataLabel()` (parse, dropped from display labels). `createTask`/`updateTask`
  emit them; `updateTask` also adds the matching `removePrefixes` so an updated value replaces
  rather than accumulates; `mapProjectItemToTask` parses them back.

## services/teams-service.ts
- Imported `Task` type (was only `TaskWithDeps`).
- `CreateTaskParams` + `UpdateTaskParams`: added the 8 optional TRDD-v2 fields above.
- `createTeamTask` → `ghProject.createTask` and `updateTeamTask` → `ghProject.updateTask`:
  forward all 8 new fields. `setKanbanConfig`/`getKanbanConfig` already pass `roles?` through
  unchanged (no per-field validation strips it) — verified, no edit needed.

## services/headless-router.ts (parity with the Next.js routes)
- POST `/tasks` + PUT `/tasks/:taskId` whitelists: added the 8 TRDD-v2 fields (scalars
  String-coerced, arrays passed through), matching the existing `safeParams` style. This is
  the parity the Next.js zod routes will gain when their `.strict()` schemas are widened;
  the headless surface now accepts them today.
- PUT `/kanban-config` validation: now accepts the optional `roles?` per-column field
  (undefined OR string[]); error message updated. (Note: the Next.js kanban-config route's
  zod schema is `.strict()` and still lacks `roles` — but that route is OUT of my edit list.)

## Out-of-scope drift observed (NOT edited — not in my allowlist)
- `app/api/teams/[id]/kanban/items/[itemId]/route.ts` uses `lib/github-cli.ts` (a different
  module) with an old `statusMap` (`backlog/todo/in_progress/review/done`). It is a Next.js
  route, not one of my three files, and uses github-cli not github-project — left untouched.
- The Next.js `tasks` and `kanban-config` zod schemas don't yet carry the new fields /
  `roles?`. Widening them is a Next.js-route change outside this unit's allowlist.

## Note on the editing session
`lib/github-project.ts` (and once `services/teams-service.ts`'s import line) were silently
reverted to committed state mid-session whenever edits were batched in parallel — a race with
the harness file-state tracker (no project hook does this: only a SessionStart hook exists).
Resolved by applying edits strictly one-at-a-time with a grep verification between each; final
state confirmed by tsc (0) + the 79-test suite (green) + a git-status/grep integrity sweep.
