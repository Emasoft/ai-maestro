# AMP Kanban/Task Shell Verbs — 14-stage help-text update

**Unit:** VERBS — update AMP kanban/task shell verbs help text to the 14-stage TRDD-v2 model.
**Date:** 2026-06-20
**Coded against committed core:** f43e1f62 (DO NOT re-edit core — confirmed unchanged).

## Scope and approach

The 6 verb scripts POST a **free-form** status string to the API (no in-script status
validation; validation lives in the committed `lib/task-registry.ts`). So they already work
mechanically with the new 17-id status set. The only changes needed were to **help text /
usage / examples / embedded valid-status lists** — no behavior changes, arg parsing untouched,
backward-compatible.

Canonical model used everywhere: the **14 TRDD-v2 pipeline stages** —
`backburner, todo, design, dispatch, dev, testing, ai_review, human_review, complete, publish,
published, deploy, live, live_auditing` — plus **3 exception states** `blocked, failed,
superseded`. This matches the committed `DEFAULT_STATUSES` (17 ids) in `types/task.ts` exactly
(first 14 = pipeline, last 3 = exceptions).

OLD→NEW mapping applied in all status examples: `backlog→backburner`, `pending→todo`,
`in_progress→dev`, `review→ai_review`, `completed→complete`.

## Files edited (EDIT-ONLY list — all 6 touched)

| File | Changes |
|---|---|
| `scripts/amp-kanban-create-task.sh` | `--status` help line → full 14-stage list + exceptions; header + show_help examples `--status review`→`--status ai_review`; success-output status fallback `"backlog"`→`"backburner"` |
| `scripts/amp-kanban-move.sh` | header "Status values" block, show_help "Status values" block, all 3 examples (`in_progress`→`dev`, `review`→`ai_review`, `completed`→`complete`) |
| `scripts/amp-kanban-list.sh` | `--status` filter help line → full 14-stage list + exceptions; header + show_help examples (`in_progress`→`dev`, `review`→`ai_review`) |
| `scripts/amp-kanban-archive.sh` | no status literals existed; added one-line description note that archive serves terminal states (published/live/failed/superseded) of the 14-stage pipeline |
| `scripts/amp-task-blocked.sh` | no status literals existed (sends an AMP message, not a status POST); added help note that this corresponds to the `blocked` exception state + pointer to `amp-kanban-move.sh <id> blocked` |
| `scripts/amp-task-done.sh` | no status literals existed (sends an AMP message, not a status POST); added help note that this corresponds to the `complete` column + pointer to `amp-kanban-move.sh <id> complete` |

### Note on amp-task-done / amp-task-blocked / amp-kanban-archive
These three scripts contain **no status literal at all** (verified by grep). `amp-task-done`
and `amp-task-blocked` send AMP messages with subjects "Task Complete"/"Task Blocked" — they do
NOT POST a kanban status. The task brief's "target status 'complete' / 'blocked'" is satisfied
conceptually: their subjects already align with the `complete`/`blocked` columns, and the new
help text now explicitly names the canonical column and points to `amp-kanban-move.sh` for the
actual status transition. `amp-kanban-archive` deletes a card via the API and likewise had no
status text; a clarifying terminal-state note was added. No behavior changed in any of the three.

## Denylist compliance (untouched)

- `types/task.ts`, `types/team.ts`, `lib/task-registry.ts` — **confirmed unchanged** via
  `git diff --name-only` (empty output).
- No `*.externbak` files touched.
- No other-domain status code touched (foreign-approval, governance-request, transfer,
  host-sync, human-directory, governance, agent-state).
- No git operations performed. No `yarn build` run.
- Other modified `.ts`/`.tsx` files visible in `git status` were changed by OTHER parallel
  workers, NOT by this unit. This unit edited ONLY the 6 `scripts/amp-*.sh` files.

## Verification

- `npx tsc --noEmit` → **exit 0, 0 errors** (shell scripts are not in the TS build; core untouched).
- `bash -n` on all 6 scripts → **all OK** (syntax valid).
- Leftover OLD status literals in the 6 files → **none** that are statuses. The only `Review`
  matches are the human-readable card *title* `"Review PR"` in two examples, whose `--status`
  value is correctly `ai_review`.
- No adjacent test files reference these CLI wrapper scripts (none to run).
- Help-text sections render the correct 14-stage list + 3 exception states (verified by reading
  back the edited `show_help` blocks).

## Result: PASS — all 6 verbs updated to the 14-stage TRDD-v2 model; tsc green; core & denylist intact.
