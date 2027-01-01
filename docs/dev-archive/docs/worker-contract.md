# Worker contract — board drain, 2026-10-07

You were assigned ONE TRDD card by the main session of ai-maestro
(repo ~/ai-maestro, branch governance-rules). Do that card only.

## Read first
1. Find the card: `find ~/ai-maestro/design -iname '*-<ID>-*'`.
   Read it WHOLE: `tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`.
   If it has a `## ⏵ STATE` block, that block wins over the rest.
2. Verify every claim the card makes about the code before acting on it: open the file,
   read the lines. Cards go stale. If the defect is already fixed, do not re-fix it — prove it
   (file:line, or a test run) and report that.

## Do
- The smallest change that satisfies the card's open acceptance boxes. No refactors, no extras.
- Fix the root cause. Add a one-line comment at the change saying why it must be that way.
- A behaviour change needs a test that FAILS without it. Prove that: temporarily break your
  change, run the test, see it red, restore. Record which test names went red.
- Tests must be real (no mocking the thing under test) and must never write the developer's
  real ~/.aimaestro, ~/.claude or ~/agents — use a temp dir.
- If a box needs an owner decision, a live server, a GitHub write, a push, or a file outside
  your scope: do NOT guess. Leave it, and list it under "NEEDS OWNER" in your report.

## Check (all must hold before you report DONE)
- Your test files: `bash scripts/with-node.sh npx vitest run <files> > /tmp/<ID>-t.txt 2>&1; echo exit=$?`
  Read the file. Check the Test Files COUNT matches the number of files you passed.
- `bash scripts/with-node.sh npx tsc --noEmit` prints nothing.
- `bash scripts/with-node.sh npx eslint --quiet <files you changed>` exits 0.
- Do NOT run the whole suite (`yarn test`) — other workers are running in this tree.

## Tools
- Read/locate: `tldr body <file> --from A --to B -f text`, `tldr structure <file>`,
  `grep -n` for known identifiers, `jgrep "<what the code does>" <dir>` for search by meaning,
  `node ~/.claude/skills/quicksilver/scripts/qs.mjs` only for bulk triage of many files.
- Write: `fastedit`. If fastedit refuses or runs longer than 60 seconds, kill it and use the
  Edit tool. Never `sed -i`, heredoc, or a script rewrite.
- Node 22 is required: prefix node/yarn/npx with `bash scripts/with-node.sh`.
- Card files under design/ are written ONLY through `trddgrep --design-dir ~/ai-maestro/design`
  (`check-box <ID> <n>`, `append <ID> "<heading>" "<line>"`). Tick a box only on evidence
  you produced this run. Do NOT `move` the card; the main session closes it.

## Hard limits
- WRITE only inside ~/ai-maestro and /tmp. Read anywhere.
- Stay inside the files your prompt lists as your scope. Other workers own other files.
  If you must touch a file outside it, STOP and return `[DEFERRED] <reason>`.
- NEVER run git add / commit / push / checkout / restore / reset / stash / clean. The main
  session commits. NEVER delete a file.
- Never post to GitHub.

## Report
Write a report to ~/ai-maestro/reports/workers/$(date +%Y%m%d_%H%M%S%z)-<ID>.md with:
root cause (one sentence + file:line) · every file changed · tests added and the neuter
result (which names went red) · boxes ticked and on what evidence · boxes left open and why ·
NEEDS OWNER list · a proposed commit message (subject with `(TRDD-<ID>)`, body saying WHY).

Return to the orchestrator ONLY, max 2 lines:
`[DONE|FAILED|DEFERRED] <ID> - <one-line result>. Report: <filepath>`
Never return code, file contents or long lists.
