# Kanban UI — render the dynamic 17-column config

**Scope:** team-meeting kanban UI components only. Coded AGAINST the committed core
(commit f43e1f62: `types/task.ts`, `types/team.ts`, `lib/task-registry.ts`) — those
files were NOT modified. Verified clean: `git status` shows the three core files
untouched.

## Result

- `npx tsc --noEmit` → **0 errors**
- `npx eslint <edited files> --quiet` → **0 errors**
- `npx vitest run tests/task-registry.test.ts tests/services/teams-service.test.ts`
  → **137 passed / 0 failed** (the only unit tests exercising the kanban core +
  kanban-config; the `stderr` lines are intentional negative-path assertions).
  There are NO vitest unit tests for the edited React components (only `.scen.md`
  scenario files + `.report.md` artifacts), so none to run beyond the above.
- `yarn build` NOT run (per instructions). Git NOT touched (per instructions).

## Files edited (6 — all within the EDIT-ONLY list)

1. **components/team-meeting/KanbanCard.tsx**
   - Deleted the stale hardcoded `STATUS_ICON_MAP` (old ids: backlog/pending/
     in_progress/review/completed).
   - Added exported `resolveColumnIcon(iconName?)` — resolves a `KanbanColumnConfig.icon`
     NAME string to the actual lucide component via the lucide-react namespace,
     falling back to `Circle`. This is the single shared icon resolver reused by the
     board, TaskCard, etc.
   - Added new optional `column?: KanbanColumnConfig` prop; the card's fallback status
     icon now derives from `column.icon` (config-driven), not a 5-status map.
   - Replaced the `task.status === 'completed'` and `=== 'done'` literals with a
     `isCompleteStatus()` helper that treats the TRDD-v2 `'complete'` as terminal-done
     AND tolerates legacy `'completed'`/`'done'` on un-migrated rows.

2. **components/team-meeting/TaskKanbanBoard.tsx**
   - Deleted the incomplete `ICON_MAP` (missing 12 of the 17 lucide icons: PenTool,
     Send, Code, FlaskConical, Bot, UploadCloud, PackageCheck, Rocket, Radio,
     Activity, XCircle, Replace) and the now-unused icon imports.
   - Column icons now resolve via the shared `resolveColumnIcon(col.icon)`, so all 17
     default columns (and any custom kanbanConfig) render with the right icon.
   - Threaded the full `column` config down through `EnhancedColumn` to `<KanbanCard>`
     so each card derives its status icon from config.
   - Board already rendered from `cols = kanbanColumns || DEFAULT_KANBAN_COLUMNS` and
     already has `overflow-x-auto` for horizontal scrolling of the 17-column strip —
     left intact (satisfies the "render from team.kanbanConfig ?? DEFAULT" + horizontal
     scroll requirement). Fixed the IssueBrowserModal default column id `'backlog'` →
     `'todo'`.

3. **components/team-meeting/TaskCard.tsx**
   - Deleted the hardcoded `DEFAULT_STATUS_CONFIG` (5 old ids) and the hardcoded
     `['backlog','pending','in_progress','review','completed']` status cycle.
   - Added optional `kanbanColumns?` prop (falls back to `DEFAULT_KANBAN_COLUMNS`).
     Status-toggle icon resolves via `resolveColumnIcon`; icon tint derives from the
     column's dot color (`bg-*` → `text-*`); the click-cycle now walks the team's
     configured column order and wraps.
   - Strike-through uses `isCompleteStatus()`.

4. **components/team-meeting/TaskDetailView.tsx**
   - Blocked-task status gate updated from old `'pending'`/`'backlog'` to TRDD-v2
     triage ids `'todo'`/`'backburner'` via a `isTriageStatus()` helper (used in both
     the handler and the per-column status buttons).
   - Surfaced the new TRDD-v2 Task fields **read-only** (each shown only when present):
     `severity` (colored badge), `effort`, `releaseVia`, `relevantRules` (mono pills).
     Status buttons already rendered from `kanbanColumns ?? DEFAULT_KANBAN_COLUMNS`.

5. **components/team-meeting/TaskPanel.tsx**
   - Default-collapsed section key `{ completed: true }` → `{ complete: true }`.
   - Passes the resolved `columns` down to `<TaskCard kanbanColumns={columns} />` so
     the section's cards are config-driven. Already iterated columns from
     `kanbanColumns ?? DEFAULT_KANBAN_COLUMNS`.

6. **components/team-meeting/MeetingRightPanel.tsx**
   - Tasks badge count `t.status !== 'completed'` → `'complete'` (TRDD-v2 rename).

## Files intentionally NOT changed (on the edit list but no change warranted)

- **components/team-meeting/KanbanColumn.tsx** — dead (imported nowhere; the board uses
  its inline `EnhancedColumn`). It is already fully config-driven via its `config` prop
  with NO hardcoded status ids. Editing dead code adds risk with zero benefit, so left
  untouched (surgical). It still compiles against KanbanCard's new optional `column` prop.
- **components/teams/TeamKanbanSection.tsx** — already fetches `/api/teams/{id}/kanban-config`
  and passes `kanbanColumns` to the board, which falls back to DEFAULT_KANBAN_COLUMNS (all
  17 columns) when none. No hardcoded 5-column assumption present. Left untouched.

## Backward compatibility / consumers verified

- `OLD→NEW` status names used everywhere in TASK context (backlog→backburner,
  pending→todo, in_progress→dev, review→ai_review, completed→complete). Grep over the
  6 edited files shows the only remaining old-name literals are inside `isCompleteStatus`
  (deliberate legacy tolerance) and comments.
- New props on `KanbanCard` (`column?`) and `TaskCard` (`kanbanColumns?`) are OPTIONAL,
  so external consumers compile unchanged:
  - `components/team-meeting/MeetingRoom.tsx` → `<TaskKanbanBoard>` without `kanbanColumns`
    (board falls back to DEFAULT 17 cols).
  - `components/teams/TeamTasksSection.tsx` → `<TaskPanel>` without `kanbanColumns`
    (falls back to DEFAULT).
  - `app/teams/[id]/page.tsx` → `<TeamKanbanSection>` unchanged.
- `useTasks` `tasksByStatus` already buckets by the live (post-migration) status id, so
  the dynamic columns receive the right tasks with no hook change.

## Other-domain / denylist safety

- No `*.externbak` files touched.
- No committed core (`types/task.ts`, `types/team.ts`, `lib/task-registry.ts`) touched —
  confirmed via `git status`.
- No other-domain status code (foreign-approval, governance-request, transfer, host-sync,
  human-directory, governance, agent-state) touched.
- The other working-tree changes shown by `git status` (api routes, hooks/useTasks.ts,
  lib/github-project.ts, scripts/amp-*.sh, services/*) are pre-existing changes from the
  core commit / parallel workers — NOT introduced by this task.
