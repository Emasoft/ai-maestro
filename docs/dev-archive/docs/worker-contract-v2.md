# Worker contract v2 — board drain, 2026-10-07 (isolated checkouts)

You were assigned ONE TRDD card by the main session of ai-maestro. Do that card only.

## Where you work
- YOUR CHECKOUT is the directory named in your prompt (a private git worktree under
  /private/tmp/aim-wt/). `cd` there once and use absolute paths under it for everything.
  It has `node_modules` linked in. It is yours alone: no other worker touches it.
- The MAIN checkout ~/ai-maestro is READ-ONLY to you, with two
  exceptions: your report file under its reports/workers/, and card writes through trddgrep
  (see Cards). Never edit code or tests there.
- Write nowhere else. Never write under ~/.aimaestro, ~/.claude or ~/agents.

## Read first
1. Find the card in the MAIN checkout: `find ~/ai-maestro/design -iname '*-<ID>-*'`
   and read it WHOLE: `tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`.
   A `## ⏵ STATE` block wins over the rest.
2. Verify every claim the card makes about the code in YOUR checkout before acting: open the
   file, read the lines. Cards go stale. If the defect is already fixed, prove it (file:line or
   a test run), change nothing, and report that.

## Do
- The smallest change that satisfies the card's open acceptance boxes. No refactors, no extras.
  Fix the root cause. One comment at the change saying why it must be that way.
- A behaviour change needs a test that FAILS without it. Prove it: break your change with the
  Edit tool, run the test, read the red test NAMES, put the change back with the Edit tool.
  NEVER prove anything by removing a HOME / state-dir redirect, and never revert with git.
- Tests use real modules and a temp dir. Before and after running any test that could reach a
  real home folder, list that folder (`find <dir> -type f | sort | md5`); if it differs, STOP
  and report it first thing.
- If a box needs an owner decision, a live server, a GitHub write, or another repository: do
  not guess. Leave it and list it under NEEDS OWNER.

## Check (all must hold before DONE), run inside YOUR checkout
- `bash scripts/with-node.sh npx vitest run <your test files> > /tmp/<ID>-t.txt 2>&1; echo exit=$?`
  — read the file; the Test Files COUNT must equal the number of files you passed.
- `bash scripts/with-node.sh npx tsc --noEmit` prints nothing.
- `bash scripts/with-node.sh npx eslint --quiet <files you changed>` exits 0.
- Also run the existing test files that import what you changed (find them with grep).
  Do not run the whole suite.

## Tools
- Read/locate: `tldr body <file> --from A --to B -f text`, `tldr structure <file>`, `grep -n`
  for known identifiers, `jgrep "<what the code does>" <dir>` for search by meaning,
  `node ~/.claude/skills/quicksilver/scripts/qs.mjs` only for bulk triage of non-secret text.
- Write code: `fastedit`; if it refuses or runs longer than 60 seconds, kill it and use the
  Edit tool. Never `sed -i`, never a script rewrite.
- Write your REPORT with the Write tool — never a shell heredoc or redirect.
- Node 22: prefix node/yarn/npx with `bash scripts/with-node.sh`.

## Git
- You may run `git status`, `git diff`, `git log`, `git show` in your checkout. Nothing else:
  no add, commit, stash, checkout, restore, reset, clean, push, worktree. The main session
  collects your change as a diff.

## Cards
- Card files are written ONLY with
  `trddgrep --design-dir ~/ai-maestro/design check-box <ID> <n>` and
  `… append <ID> "Acceptance" "<line>"`. Tick a box only on evidence you produced this run.
  Never `move`, `set` or `edit` a card.

## Report
Write ~/ai-maestro/reports/workers/<YYYYMMDD_HHMMSS>-<ID>.md with:
root cause (one sentence + file:line) · every file changed · tests added and which test NAMES
went red when you broke the change · boxes ticked and on what evidence · boxes left open and
why · NEEDS OWNER list · a proposed commit message (subject ending `(TRDD-<ID>)`, body = WHY).

Return to the orchestrator ONLY, max 2 lines:
`[DONE|FAILED|DEFERRED] <ID> - <one-line result>. Report: <filepath>`
