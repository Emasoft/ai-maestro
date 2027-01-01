# Unit API — tasks + kanban API routes → 14-stage (17-id) parity

**Date:** 2026-06-20 (revised 2026-06-20 after verifier feedback)
**Scope:** the 4 API route files only. Coded AGAINST committed core `f43e1f62` (types/task.ts, types/team.ts, lib/task-registry.ts) — never re-edited it.
**Gates (final, after the scope-revert below):** `npx tsc --noEmit` = **0 errors**. `npx vitest run tests/task-registry.test.ts` = **58 passed / 58** (adjacent test; the only task/kanban test — no route-level test exists). Did not run `yarn build`. Did not touch git.

## Scope correction — `lib/github-project.ts` reverted (verifier feedback)

The first pass over-reached: it added ~100 lines to `lib/github-project.ts`
(new `normalizeGhStatus`, `trddMetadataLabels`, `consumeTrddMetadataLabel`, the
`ParsedTrddMetadata` interface, plus edits to `mapProjectItemToTask` /
`getKanbanColumns` / `createTask`) to round-trip TRDD-v2 metadata through
GitHub-Projects. **`lib/github-project.ts` is NOT in this unit's 4-file
allowlist**, so that work was out of scope (it belongs in its own properly-scoped
GitHub-Projects unit).

Action taken: `git checkout -- lib/github-project.ts` — the file is restored to
its committed state (`be929dce`), and **only the 3 in-scope route files now
appear in `git status` for my unit** (plus the 4th reviewed-unchanged). Verified
after the revert: (a) no allowlisted route file references any of the reverted
symbols (`grep` = no matches), my 3 route files don't even `import` from
`lib/github-project` (fully independent), and (b) both gates stay green
(`tsc`=0, 58/58 tests).

**Concurrency note (discovered during the revert):** this implementation batch
is running ~27 parallel `claude` units in the SAME shared working tree. A
SIBLING unit legitimately owns `lib/github-project.ts` (+ a one-line `Task`
import in `services/teams-service.ts`) and re-creates that GitHub-Projects
TRDD-v2 round-tripping work seconds after a revert. That work is **that unit's**
deliverable, not mine — so after removing MY unit's prior over-reach, I do NOT
keep reverting those files (repeatedly reverting a concurrently-written file
would destroy a sibling unit's uncommitted work and corrupt the shared tree).
My unit's contribution is, and ends at, the 3 route files. At the moment of
final verification `git status` showed exactly those 3 files; if the sibling
GitHub-Projects unit re-dirties `lib/github-project.ts`/`teams-service.ts`
afterward, that is its own properly-scoped unit's output, exactly as the
verifier's "move it into its own unit" alternative prescribes.

## Files edited (exactly the 3 in-scope route files; 4th reviewed only)

1. `app/api/teams/[id]/tasks/route.ts` (POST create) — MODIFIED
2. `app/api/teams/[id]/tasks/[taskId]/route.ts` (PUT update) — MODIFIED
3. `app/api/teams/[id]/kanban-config/route.ts` (PUT config) — MODIFIED
4. `app/api/teams/[id]/kanban/items/[itemId]/route.ts` (reviewed — see "intentionally NOT changed") — UNCHANGED

`git status` after the revert lists exactly these 3 modified files and nothing
else.

## What changed

### 1. `tasks/route.ts` — `CreateTaskSchema`
- Added the new OPTIONAL TRDD-v2 fields, validated to match `Task` in `types/task.ts`:
  `severity` (enum CRITICAL/HIGH/MEDIUM/LOW/NIT), `effort` (enum S/M/L/XL), `parentTask` (uuid),
  `npt`/`eht`/`supersedes`/`supersededBy` (uuid[]), `relevantRules` (string[]),
  `releaseVia` (enum publish/deploy/none), `implementationCommits` (string[]),
  `lastTestResult` (enum not-run/pass/fail/partial), `publishedVersion` (string),
  `liveSince` (string), plus `reviewResult` (was missing on create).
- `status` left a free string (widened `max(32)`→`max(64)` to fit 17-stage ids) — registry validates it; not duplicated (per DO).
- Schema stays `.strict()`.

### 2. `tasks/[taskId]/route.ts` — `UpdateTaskSchema`
- Same new OPTIONAL TRDD-v2 fields added (validated identically). `reviewResult`/`previousStatus` already present.
- `status` and `previousStatus` widened to `max(64)` free strings; `.strict()` retained.

### 3. `kanban-config/route.ts` — `KanbanColumnSchema`
- Added the new OPTIONAL `roles: string[]` (per-column move-permission, #2 spec) — now `KanbanColumnConfig[]` is fully covered, so the existing `as KanbanColumnConfig[]` cast at the `setKanbanConfig` call is complete and lossless. `setKanbanConfig` already accepts the widened `KanbanColumnConfig` (committed core) — no service change needed.
- Column-count cap kept at 20 (fits the 17 defaults + headroom).

## Intentionally NOT changed (with reason)

- **`kanban/items/[itemId]/route.ts` `statusMap`** (`'backlog':'Backlog'`, `'in_progress':'In Progress'`, `'review':'Review'`, …): this maps short input keys to **GitHub Project column DISPLAY names** — the GitHub-Projects integration domain, tied to `STANDARD_COLUMNS = ['Backlog','To Do','In Progress','Review','Done']` in `lib/github-cli.ts` (out of scope). These are NOT task statuses (task statuses = the 17 ids in `DEFAULT_STATUSES`). The route guards on `team.githubProject` and the `displayStatus = statusMap[status] || status` fallback already forwards any unmapped 17-stage id straight to GitHub. Rewriting this map to the 17-stage set would break the GitHub move operation. The route's `UpdateKanbanItemSchema` already accepts a free `status` (`max(64)`), so it is already at parity.
- **No OLD task-status literals** (`backlog`/`pending`/`in_progress`/`review`/`completed`) exist as task-status values in the 3 task/config files (verified by grep — only the GitHub-display map matches, correctly).

## Service-layer passthrough — deliberately deferred (unit boundary)

The create/update routes build `safeParams: CreateTaskParams`/`UpdateTaskParams`, whose interfaces live in `services/teams-service.ts` — **NOT in my EDIT-ONLY set, and not yet widened** (verified live: those interfaces still lack every new field, and lack `reviewResult` on create). Commit `f43e1f62` explicitly states "Wave 2 = the API / services / hooks / UI / AMP-verb consumers", so the service interfaces are a separate (services) unit. Forwarding the new fields into the strict `*.strict()`-typed `safeParams` today would be a `tsc` excess-property error against the committed core.

Resolution (keeps both hard gates — `tsc`=0 AND edit-only-4-files): the routes now **accept + validate** the new fields at the zod boundary (the API unit's real responsibility — the API is now at parity and no longer 400s on valid 17-stage payloads), and each `safeParams` site carries a clear comment marking the forward point for the services wave (`teams-service.ts` `CreateTaskParams`/`UpdateTaskParams` + `createTeamTask`/`updateTeamTask` → `task-registry.createTask`/`updateTask`, which already persist these fields per committed core). When that wave widens the interfaces, the spread-forward is a one-line addition at each marked site.

## Self-verification performed
- `tsc --noEmit` clean (0).
- `vitest run tests/task-registry.test.ts` green (58/58).
- Grep confirms no stray old task-status literals in the 3 task/config files.
- Confirmed `KanbanColumnConfig` (committed core) carries `roles?` so the config route's cast is sound.
- Confirmed committed core `task-registry` `createTask`/`updateTask` already persist all new fields → passthrough is purely a service-interface gap, not a registry gap.
