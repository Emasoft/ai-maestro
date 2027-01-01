# TRDD-W636KQBN — worker-2 report

## Diagnosis: FIXTURE DRIFT (not a rule regression)

Reproduced under `bash scripts/with-node.sh node --import tsx scripts/trddgrep.mjs validate --rule STALE-COLUMN`:
exactly 1 live WARN (`979DBDAA`). `2XV78BND` (the second card the test previously named) still exists,
still `column: todo`, but its STATE block no longer trips `STATE_READS_DONE`.

Root cause, found by diffing history:
- Commit `bb031694` (2026-08-20T22:35) appended ~700 chars to the top of `2XV78BND`'s `## STATE`
  block, for an unrelated reason (documenting an ASSISTANT-MANAGER approval).
- `STATE_READS_DONE` (`lib/trdd-doctor.ts:355-356`) scans only the first 1200 chars after the
  `## STATE` heading.
- Ran the same regex against the pre-commit blob (`git show bb031694^:<path>`): it matched the
  standalone word "resolved" inside "a resolved `userSender` block" — a pre-existing false
  positive on the rule's own regex, unrelated to any actual "done" claim.
- The commit's insertion pushed that substring past the 1200-char window, so the card legitimately
  stopped qualifying. `979DBDAA` is unchanged.

Conclusion: the corpus changed (for a reason unrelated to this rule, incidentally clearing a
pre-existing false positive); the rule (`lib/trdd-doctor.ts`) was not touched and did not regress.
No neuter is owed — no rule code was edited.

## Changes made
- `tests/unit/pillar-grep-cli.test.ts`: updated the STALE-COLUMN test's expected count 2 → 1,
  pinned to `979DBDAA` by id, and extended the census comment with the full reproduction chain
  (kept the prior history, did not delete it).
- `design/tasks/TRDD-...-W636KQBN-...md`: added a `## RESOLVED` section recording the diagnosis
  and evidence, and checked all 4 acceptance boxes.
- `lib/trdd-doctor.ts`: untouched.

## Verification
- `bash scripts/with-node.sh npx vitest run tests/unit/pillar-grep-cli.test.ts` → 35 passed / 35.
- `bash scripts/with-node.sh npx tsc --noEmit` → exit 0, no output.
