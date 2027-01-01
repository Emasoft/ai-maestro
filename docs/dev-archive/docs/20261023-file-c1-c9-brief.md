# File C1–C9 under TRDD-7KY62GNB and revise the plan's §7 filer (worker brief)

RULE 1: do only this task. Do NOT run any git command (the orchestrator commits). Do NOT touch any file
not named here. Write gate: you are inside the ai-maestro checkout, so trddgrep writes are allowed.

D=~/ai-maestro/design
PLAN=~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md
COPY=/Volumes/EmaUITEK4TBSSD/Code/3-pillars-tasks-management/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md
Always pass `--design-dir $D` to trddgrep. Read `trddgrep --design-dir $D help` first.

## Part A — mint nine cards from the plan's §7 table (lines ~528-536 of $PLAN; read them with tldr)

For each row Cn, run `trddgrep --design-dir $D new` with:
- `--title "<row title>"` (strip colons), `--task-type feature` (C9: `docs`),
- `--author main-agent@ai-maestro --authority none --min-approval none`,
- `--assignee main-agent@ai-maestro` (if the CLI refuses a foreign assignee, keep this value; record the refusal),
- `--parent 7KY62GNB`, `--column todo`,
- `--body "$(cat <bodyfile>)"` where bodyfile (write it under
  /private/tmp/claude-501/-Users-USER-ai-maestro/5df7f89f-3145-4f72-9a7d-fb40d2af79be/scratchpad/)
  holds: a `## Problem` section = the row's scope cell verbatim; `## Acceptance` with ONE checkbox per
  clause of the row's "done when" cell (split on `;`), verbatim; and a line
  "Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row Cn.
  Implemented in the plugin repository by the plugin session; this card is written only by the supervising
  ai-maestro session, which records `<repo>@<sha>` in implementation-commits." NEVER put backtick text inside a
  double-quoted literal; only via `$(cat file)`.
Record each new id. Then for EVERY child, with `trddgrep set` (check `parent-trdd` first — `--parent` may already set it):
`parent-trdd 7KY62GNB`, `derived true`, `derived-kind eht`, `npt []`, `eht []`.
Ordering (use the REAL ids): C2 blocked-by [C1]; C3 [C2]; C5 [C4]; C6 [C2, C5]; C7 [C2]; C8 [C5, C6]; C9 [C5, C6, C8].
For each of those seven: `set <id> blocked-by "[...]"`, `set <id> pre-block-column todo`, then
`trddgrep --design-dir $D move <id> blocked --reason "ordered after its blockers per plan §7"`. C1 and C4 stay `todo`.

## Part B — parent
`set 7KY62GNB eht "[<the 25 existing ids, unchanged order>, C1..C9 ids]"` — read the current list first and keep it.
Then `trddgrep --design-dir $D append 7KY62GNB STATE "<line>"` with this line (fill the ids, date from `date +%Y-%m-%d`):
"- <date> REVISION PLAN DELIVERED: design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md (commits 3683ae1f7, 190e0e67d, 6bf4208aa and the commit carrying this line), sent to the plugin session by SendMessage and copied into the plugin repo's design/specs/proposals/. Its §7 cards are filed here as C1=<id> … C9=<id>, all depth-1 eht children. WRITER PROTOCOL: the supervising ai-maestro session is the only writer of this card and of C1-C9; the plugin session makes no writes in the ai-maestro repo and reports <repo>@<sha>, column changes and milestones to the supervisor, who records them. C1-C8 land before the first publish; C9 after publish and user-scope install (USER ruling 3)."

## Part C — plan text (fastedit ONLY; `fastedit --help`, then `fastedit diff "$PLAN"`)
1. In §7 replace the sentence "Filed with `trddgrep new` by the implementing plugin session, not by this plan." with:
   "Filed with `trddgrep new` by the supervising ai-maestro session, not by this plan and not by the plugin session: the plugin session makes no writes in the ai-maestro repository, and reports each `<repo>@<sha>` and each column change to the supervising session, which records them on the cards. Filed 2026-10-23 as C1 = TRDD-<id>, … C9 = TRDD-<id>."
2. Frontmatter: `spec-version: 0.2.2` → `0.2.3`; `updated:` = output of `date +%Y-%m-%dT%H:%M:%S%z`.
Pass payloads with backticks via a file, never a double-quoted literal. Re-read every changed line ±3 with tldr.
3. `cp "$PLAN" "$COPY" && cmp "$PLAN" "$COPY"; echo cmp=$?` (expect 0).

## Checks (each output + exit code in the report)
- `trddgrep --design-dir $D show <id>` for each child and for 7KY62GNB.
- `trddgrep --design-dir $D validate; echo rc=$?` and `trddgrep --design-dir $D lint --min-severity error; echo rc=$?` — report every finding naming 7KY62GNB or a new id.
- `specgrep --design-dir $D lint; echo rc=$?` → expect 0.
- `grep -c 'implementing plugin session' "$PLAN"` and list the new card file paths (needed for `git add`).

REPORTING RULES:
- Write ALL detailed output to ~/ai-maestro/docs_dev/20261023-file-c1-c9-worker-report.md
- Return ONLY: "[DONE/FAILED] file C1-C9 - <one-line result>. Report: <filepath>"
- Max 2 lines back. Tools: read with `tldr body "<file>" --from A --to B -f text`; edit files only with `fastedit`; cards only with trddgrep.
