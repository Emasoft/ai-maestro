# Report: brittle pillar-grep-cli filter tests - card NOT filed (duplicate)

Date: 2026-10-22. Task: file one bugfix TRDD card about the two filter tests in tests/unit/pillar-grep-cli.test.ts that pin exact finding counts against the live corpus.

## Outcome

NOT FILED. The duplicate check found an existing card that already tracks this defect: TRDD-0JEX8XKF, title "pillar-grep-cli filter tests pin counts against the live corpus and fail", file design/tasks/TRDD-20261022_181101+0200-0JEX8XKF-pillar-grep-cli-filter-tests-pin-counts-against-the-live-cor.md, column backburner, created 2026-10-22T18:11:01+0200. The task says not to file when a card already tracks the test, so no card was created. No trddgrep write was made, so the read-back and validate steps for a new card were not run.

## Duplicate check

Needles searched in design/tasks and design/proposals: pillar-grep-cli, min-severity, live corpus.
- TRDD-0JEX8XKF matches all three needles. It covers the same two tests, the same two failures (5 ERROR MANDATE-FORGED rows; a STALE-COLUMN WARN row for SBJRNYYY), and the same proposed fix (fixture corpus). Its Problem cites line 389, which matches the test file.
- TRDD-VM3ZHVO5 (column planned, created 2026-10-20) tracks the same stale pins but decides a different fix (see Conflict below). Its last acceptance box routes the MANDATE-FORGED error half to TRDD-D5Z6B91H, which was referenced but not read.
- Other needle hits were not read.

## Facts verified (test file read this session, live corpus read-only)

- The describe block is at line 359: "trddgrep validate - --min-severity and --rule actually filter".
- runCli (lines 32-39) spawns scripts/trddgrep.mjs with cwd set to the repo root and no --design-dir, so both filter tests read the LIVE design/ corpus.
- Line 389: expect(r.stdout.trim()).toBe("") for --min-severity error. Lines 391-405: the exact five-row WARN pin (warnRows toEqual).
- Line 410: expect(r.stdout.trim()).toBe("") for --rule STALE-COLUMN.
- Lines 415-416: the NO-SUCH-RULE-EVER test also reads the live corpus but only expects empty output and exit 0, so it does not pin a count and is not in the failing set.
- Live corpus, read-only trddgrep validate run on 2026-10-22 (not via vitest): --min-severity error prints 5 ERROR MANDATE-FORGED rows (2JGN9GC8, JLA4OG1M, 41M8XTVK, 0F5OXA7Y, KU4SI6MQ), exit 1. --rule STALE-COLUMN prints 1 WARN row (SBJRNYYY), exit 0. These match the task facts.

## Conflict that needs a decision (not resolved here)

The block comment above the describe (its paragraph at lines 355-357) says: "A fixture corpus would be safer against drift, but the whole point is to pin the LIVE numbers the ledger cites - a fixture cannot fail if a future card silently breaks the filter on the real thing." So the live-corpus dependence was a deliberate choice, and the fixture fix proposed in the task and in TRDD-0JEX8XKF reverses it. The comment at line 387 also says the census moves and must be re-measured and re-pinned.

Three options are on record:
1. Fixture corpus for the filter tests, plus a separate live-corpus invariant test. This is the task proposal. TRDD-0JEX8XKF has the fixture half but not the invariant split.
2. Re-pin the live set as a set comparison that names the expected rows, and scope the WARN census to the rules under test (asserting ids, not a count). TRDD-VM3ZHVO5 decides this on 2026-10-20; the card does not discuss fixtures.
3. Keep the live pins and re-measure on each corpus change, which is what the test comment describes today.

The choice is for the user or the orchestrator. It matters because 0JEX8XKF and VM3ZHVO5 would pull the same tests in opposite directions. No note was added to either card.

## Not verified

- The vitest result of tests/unit/pillar-grep-cli.test.ts was not re-run. The earlier failing run is referenced by 0JEX8XKF as docs_dev/20261022_180938+0200-pillar-grep-cli-run.txt; that file exists but its contents were not read.
- The ticked or open state of the TRDD-VM3ZHVO5 acceptance boxes was not checked against the live tree.
