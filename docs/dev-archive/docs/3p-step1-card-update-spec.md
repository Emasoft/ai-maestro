# Step 1 card update — TRDD-18X03E6N (record fix 1-3, file follow-ups)

Use ONLY trddgrep for card writes (no Edit/Write/sed on cards). Pass `--author main-agent@ai-maestro` where an author is needed.
Read the card first: `F=$(trddgrep show 18X03E6N --porcelain | cut -f1)` or find it with
`find ~/ai-maestro/design -iname '*18X03E6N*'`, then
`tldr body "$F" --from 1 --to "$(grep -ac '' "$F")" -f text`.

## 1. Card 18X03E6N
- `implementation-commits`: [88e9882b5, f07c1c52f, 374978145] (`trddgrep set 18X03E6N implementation-commits "[88e9882b5, f07c1c52f, 374978145]"`).
- Move the column from backburner toward `testing` using only legal transitions (`trddgrep move`); if a step is refused, stop at the furthest legal column and report the refusal verbatim. Never past `testing`.
- Append (under a heading such as `## Implementation log`, via `trddgrep append`), one line each:
  1. 88e9882b5: walk-up search for design/, bounded at the git toplevel.
  2. f07c1c52f: start guard under .claude/local. CORRECTION (commit not amended): its message says the removed per-ancestor skip was the only route to the leak. That is false: a start under .claude/local with no LOCAL design/ (test f4) would reach the project design/ through the walk itself if there were no guard.
  3. 374978145: bounded walk stopping at .claude/local (rules local-walk-up, local-scope); a start detected only by realpath never walks; write verbs refuse there. Its message's phrase "a write never lands at <symlink>/design" is stronger than the evidence: that refusal is untested and unreachable from a spawned CLI.
  4. Neuters (worker-reported, reverted, cmp-verified): N11 detection off reddens e,f2,f3,f4,f5,f6; N12 realpath half off reddens f6 only; N13 local-scope->not-found reddens e,f4,f6; N14 branch-A stop removed reddens e,f3,f4. N1-N10: record as "earlier fixes, see their reports in docs_dev/" if the card does not already hold them; any neuter you cannot find in a docs_dev report: write NOT RUN (unrecorded).
  5. Verified by the orchestrator 2026-10-21: integration 18/18, tsc 0, eslint 0; unit failures = the 2 pre-existing in tests/unit/pillar-grep-cli.test.ts.

## 2. Follow-up cards (`trddgrep new --title "<title>" --task-type <type> --author main-agent@ai-maestro`), each then linked in 18X03E6N's `eht:` list (keep existing entries; derived cards have empty npt/eht). Body via --body: one paragraph stating the problem and where.
- (c) infra: pillars-lint, trdd-doctor, the watchdog and the bash launcher still resolve design/ from cwd only, not via findDesignRoot.
- (d) docs: `corpus=` in env output means two different things (the resolved designDir vs the corpus root).
- (e) docs: stale comments in lib/pillar/cli.ts near line 258 and scripts/trddgrep.mjs near line 209 describe the pre-walk-up behaviour.
- (f) docs: the pillar CLI usage doc has a stale LOCAL path and a half-stale "silently targets" sentence.
- (g) infra: the aimaestro overlay rules need re-seeding into existing agent workdirs.
- (h) bugfix: `mandated-by: none` written by tools vs the overlay's `self` spelling.
- (i) refactor: cost of one `git rev-parse` per CLI start.
- (j) docs: plan text note on the USER ruling-3 ordering (zesty-percolating-tide.md).
- (k) bugfix: a nested repo/sub/.claude/local is not treated as LOCAL scope (nearest-ancestor only).
- (l) bugfix: the realpath-only LOCAL write refusal lives in the CLIs, is silent (bare exit 2, no "refusing <verb>" line), untested, and unreachable from a spawned CLI; move a `writable: false` flag into findDesignRoot's result so in-process callers inherit it, add a refusal message, and neuter-test both refusal sites.
- (m) test: the `local-walk-up` stderr line ("bounded at <dir>") is not asserted by any test.

## Checks and report
- `trddgrep validate` and `trddgrep lint` — report counts for the touched cards only, verbatim.
- `git -C ~/ai-maestro status --short design/` — list exactly which card files you created/changed. Do NOT git add or commit anything.
- Write the report to ~/ai-maestro/docs_dev/<timestamp>-3p-step1-card-update-report.md (timestamp from `date +%Y%m%d_%H%M%S%z`).
