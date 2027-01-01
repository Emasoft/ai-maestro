# Brief — ledger row 31 (lean-worker, dispatched 2026-09-06 ~02:50, returned 02:55: 3/7 boxes ticked, validate rc 0)

KNOWN DEFECT IN THIS BRIEF (review fork, 02:55): step 3b says "Replace the stale claim line" — that OVERWRITES a dated 2026-08-20 fact. Correct form: keep the historical clause and add the re-measured one ("At authoring (2026-08-20) zero cards carried …; re-measured <date>: N/M"). Repaired forward by a follow-up worker; if re-spawning from this brief, use the corrected 3b.

Bounded card-verification task. Repo: ~/ai-maestro (branch governance-rules). Do NOT commit or push. Do NOT edit any file except the ONE card named below and your report. No autonomous project work beyond this brief (RULE 1).

CARD: run `find ~/ai-maestro/design -maxdepth 2 -iname "TRDD-*2UPK4XZG*.md" -type f` — exactly one file (in design/tasks/). Read it in full first. It is column `planned` (non-terminal) so body edits are legal.

CONTEXT: the card (authored 2026-08-20) asks for a `unblock-when:` / wait-condition recheck mechanism and claims "today zero cards carry `unblock-when:`/`wait-test:`". A scout found (a) the IND rule `~/.claude/rules/trdd-design-tasks.md` now documents `unblock-when:` and `review-after:` as normative, implemented in the janitor's `scripts/detectors/trdd-drift.py::evaluate_unblock_when` and `::review_after_epoch`; (b) `grep -rl "unblock-when:" design/` returns 4 hits today. So boxes 1-6 may already be satisfied UPSTREAM in the ai-maestro-janitor plugin.

STEPS:
1. For EACH acceptance box in the card, locate the implementing code in the janitor's installed cache: `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.4.14/` (read-only; grep `scripts/detectors/trdd-drift.py` and `tests/` for `unblock-when`, `evaluate_unblock_when`, `review_after`, `wait-test`). A box HOLDS only if you can cite file:line of code (not prose) that does what the box says. A box you cannot prove stays UNTICKED.
2. Measure: `grep -rl "^unblock-when:" ~/ai-maestro/design | wc -l` and the same for `wait-test:`.
3. Edits, ALL via the `trddgrep` CLI (never hand edits, never sed). Run `trddgrep edit --help` and `trddgrep append --help` first and follow them exactly:
   a. Tick each box that holds. (Added after the worker returned, not in the dispatched brief: the CLI has `trddgrep check-box <id> <n>`; the dispatched text said to use `trddgrep edit` on the box line.)
   b. (CORRECTED) Keep the dated claim and add the measurement: rewrite the line so it reads "At authoring (2026-08-20) zero cards carried `unblock-when:`/`wait-test:`; re-measured <date from `date +%Y-%m-%d`> via `grep -rl "^unblock-when:" design/`: N file(s) carry `unblock-when:`, M carry `wait-test:`". Never delete the historical count.
   c. Append ONE Approval-log line. The verb prepends NOTHING, so build the full line yourself: `trddgrep append 2UPK4XZG "## Approval log" "- $(date +%Y-%m-%dT%H:%M:%S%z) — verified against ai-maestro-janitor 3.4.14 scripts/detectors/trdd-drift.py: boxes <list> hold (<file:line each>), boxes <list> unproven; corpus count N unblock-when / M wait-test. Column unchanged."` — cite janitor paths RELATIVE to the plugin root; NO home path (`~`) anywhere in the card.
4. Verify: `grep -q "verified against ai-maestro-janitor" <card>`; `trddgrep validate <card>` exit code (0 clean, 1 findings, 2 could-not-run — report the code, do not `||` it).

REPORT: `~/ai-maestro/reports/lean-worker/$(date +%Y%m%d_%H%M%S%z)-2upk4xzg-verify.md` — per-box table (box text, HOLDS/UNPROVEN, janitor file:line), the exact trddgrep commands run, the validate exit code, and the card path.

Write scope: the one card file + the report. Nothing else.

REPORTING RULES:
- Return ONLY: "[DONE/FAILED] row31 2UPK4XZG verify - <k>/<n> boxes ticked, validate rc=<n>. Report: <filepath>"
- Max 2 lines. No code blocks.
