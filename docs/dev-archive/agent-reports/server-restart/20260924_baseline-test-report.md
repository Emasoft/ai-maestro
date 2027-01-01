# AI Maestro server restart — Step 1 BASELINE test run only

- HEAD: 884ce61b0 (matches expected)
- Command: `bash scripts/with-node.sh yarn test` (full suite)
- Exit code: 1
- Log: reports/server-restart/01-baseline-test.log (full raw output, 8108 lines)
- Failing-test list (clean, ANSI stripped): reports/server-restart/failing-tests-list.txt

## Summary

- Test Files: 7 failed | 531 passed (538)
- Tests: 19 failed | 6928 passed | 2 skipped (6949)
- Duration: 137.58s

## Failing test files (7) and failure counts

| File | Failures |
|---|---|
| tests/governance/enforcement-coverage.test.ts | 1 |
| tests/integration/createagent-g05c-gitignore.test.ts | 1 |
| tests/integration/createagent-g08-cross-client.test.ts | 4 |
| tests/integration/createagent-g11-r17-core.test.ts | 2 |
| tests/services/change-title-window.test.ts | 9 |
| tests/unit/pillar-grep-cli.test.ts | 1 |
| tests/unit/trdd-doctor.test.ts | 1 |

Total = 19, matches the reported "Tests 19 failed".

## Comparison to the known-before baseline

Known before: ~17 failures in 5 files — enforcement-coverage, createagent-g05c,
createagent-g08, createagent-g11, change-title-window.

Those 5 files are STILL failing (17 of the 19 failures land there, same shape as
before — not independently diffed test-by-test here, only file/count level).

**2 NEW failing test files not in the known-before set:**

1. `tests/unit/pillar-grep-cli.test.ts` — 1 failure:
   `trddgrep validate — --min-severity and --rule actually filter > --min-severity error
   prints nothing (0 ERROR rows); --min-severity warn prints EXACTLY the five WARN rows
   in CLI order`

2. `tests/unit/trdd-doctor.test.ts` — 1 failure:
   `THE GATE — the real corpus lints clean > design/ has zero ERROR-level findings`

Both look corpus/lint-related (design/ TRDD corpus now has ERROR-level findings, and
the trddgrep validate filter test disagrees with the live corpus's WARN/ERROR row
counts) — consistent with the coordinator's note about a defect in the committed
stamp guard on a bundled route calling it with the predicate unregistered. Not
diagnosed further; no fix attempted per instructions.

## What was NOT done (per updated instructions)

Per the coordinator's change of plan, steps 2-6 (backup .next, `yarn build`, pm2
restart, verification, oauth-rotator checks) were **not started** — build was never
invoked. The server was left in its prior STOPPED state. No code edits, no git
writes were made.
