# Worker brief — round 4 card writes (owning TRDD: TRDD-7KY62GNB)

You apply the writes specified in
`~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/PROPOSAL-v2.md`
(read it WHOLE first: `tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`).
Sections to execute: A2, B (ai-maestro copy ONLY), C, D (D1-D4). Section A1 is ALREADY committed
(7ef529b22) — do not redo it. RULE 1: do only this; nothing else.

## Hard constraints
- TRDD cards: write ONLY through trddgrep, always as
  `AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design <verb> …`.
  Never Edit/Write/sed/heredoc a card. Read a card whole with `tldr body` (command above).
- `edit` does not bump `updated:`. After the last edit to each card run
  `… set <id> updated "$(date +%Y-%m-%dT%H:%M:%S%z)"` — read the clock, never type a timestamp.
- NEVER touch `mandate:`, `mandated-by:`, `min-approval-requirement:`, `approved:`, `approval-*`.
- QUOTE RULE: no literal home path (`/Users/…`, `/Volumes/…`) may appear in any card or the plan.
  Write `~/.claude/projects/<slug>/design` style. The ~14:00Z USER quote is rendered as in PROPOSAL-v2's
  QUOTE RULE section. After all writes, prove it: `grep -nE '/Users/|/Volumes/'` over every file you
  touched must print nothing for lines you wrote (pre-existing hits: list them, do not "fix" them).
- Shell payloads: build `--replace` text in a file and pass `"$(cat file)"`; a backtick inside a
  double-quoted argument is command-substituted. Guard every payload variable non-empty before use.
  Re-read every written line after writing (`tldr body` on the range ±3).
- No git at all: no add, no commit, no stash, no checkout. The orchestrator commits.
- The plan file
  `~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md`
  is not a card: edit it with `fastedit` (Markdown: `--replace "<exact heading text>"`, then
  `fastedit diff`). Do not touch the plugin-repo copy.

## Specific steps beyond PROPOSAL-v2's text
1. A2 on the parent card (7KY62GNB) exactly as PROPOSAL-v2 section A2 states.
2. B: plan 0.2.3 → 0.2.4 in the ai-maestro copy, every bullet of section B, plus the Slug-spelling
   DECIDED bullets (single LOCAL root, slug input = as-typed design-root path or CLAUDE_PROJECT_DIR as
   typed, never process.cwd(); encoding `[^A-Za-z0-9]`→`-`; two-spelling lint).
3. C: every C bullet. C1 and C3 also get the sentence on the slug INPUT (as above) and C1 the worktree
   note. C4 YBJCY913: append the C4 report (notes 1-6, corrections, first-hand neuter, the type-check
   RESULT line verbatim from PROPOSAL-v2), tick its acceptance boxes ONLY where that evidence meets the
   box's own wording (report any box you cannot tick), then `move` it through
   dev → testing → ai_review → complete, one `move` per column. If `move` refuses a step, STOP C4 there
   and report the refusal verbatim. C6/C7: edit only if they name the LOCAL root (grep first).
4. D: file D1, D2, D3, D4 with `trddgrep new --title … --task-type … --parent 7KY62GNB --body "$(cat f)"`
   (bodies from section D, D2 including its RULE 0 basis sentence, D4 including the 39-error scope and
   the authorization line under `## Approval log`). Do not pass `--authority`; if `new` requires it,
   skip that card and report. After creating each: read it whole and confirm `parent-trdd: 7KY62GNB`,
   `derived: true`, `derived-kind: eht`, empty `npt:`/`eht:`; set any that `new` did not set. Then add
   all four new ids to the END of the parent's `eht:` list (keep every existing id, same order) and
   confirm by re-reading line 22.
5. Run `trddgrep --design-dir ~/ai-maestro/design validate` once at the end.
   Expected baseline: rc 1 with 5 pre-existing MANDATE-FORGED errors (0F5OXA7Y, 2JGN9GC8, 41M8XTVK,
   JLA4OG1M, KU4SI6MQ). Report any OTHER finding naming a card you touched.

## Report
Write ALL detail to
`~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/WORKER-REPORT.md`:
per step what you wrote (card id, line), the four new ids, every refusal verbatim, the home-path grep
output, the validate output. Return to the orchestrator ONLY:
"[DONE/FAILED] r4 card writes - <one-line result>. Report: <filepath>" (max 2 lines).
