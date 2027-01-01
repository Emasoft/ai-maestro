# TRDD-MUB7NTRF — trddgrep in-place archived → superseded verb

## Files touched
- lib/trdd-store.ts:1035-1102 — new branch in `archiveTrdd`: when `trdd.zone === 'archived' && opts.state === 'superseded'`, refuse on published/live/failed source column (NON-EXEMPT release-pipeline statement), refuse on non-complete/completed source column, refuse (409) missing `--superseded-by`, refuse (404) unresolved `--superseded-by`, refuse (409) empty `--reason`, else `editAt()` in place (column, updated, superseded-by + Approval log line) — no zone move, no git mv. Fallback "already terminal" refusal preserved for every other archived/refused case (unit-tested unchanged).
- scripts/trddgrep.mjs:1334-1341 (help text) — documented the new in-place transition under `trddgrep move` help.
- tests/unit/trdd-store.test.ts — added `writeArchived()` fixture helper + 8 new tests in the `trdd-store lifecycle transitions` describe: accept (terminal target), accept (open target), refuse missing --superseded-by, refuse unresolved --superseded-by (404), refuse missing --reason, refuse published/live/failed (it.each, 3 cases), and one control confirming the pre-existing "cancelled on an archived card" refusal is unchanged.

## Neuter (recorded)
Changed line 1047 `if (trdd.zone === 'archived' && ...)` to `if (false && trdd.zone === 'archived' && ...)`, ran `npx vitest run tests/unit/trdd-store.test.ts`:
- Result: 8 failed / 40 passed — the exact 8 new tests reddened by name:
  - archive accepts an in-place complete → superseded edit on a card already in archived/
  - archive accepts the in-place edit with an OPEN (non-terminal) --superseded-by target
  - archive REFUSES the in-place edit (409) when --superseded-by is missing
  - archive REFUSES the in-place edit (404) when --superseded-by does not resolve
  - archive REFUSES the in-place edit (409) with no --reason
  - archive REFUSES the in-place edit (409) when the archived column is a release-pipeline statement: published
  - archive REFUSES the in-place edit (409) when the archived column is a release-pipeline statement: live
  - archive REFUSES the in-place edit (409) when the archived column is a release-pipeline statement: failed
- The pre-existing "archive still refuses a non-superseded state on an already-archived card" test correctly stayed GREEN under the neuter (unaffected code path).
- Restored the line, re-ran: 48/48 passed.

## tsc
- Before and after (post-restore): `bash scripts/with-node.sh npx tsc --noEmit` — exit 0, 0 lines of output, tree-wide (a second worker was concurrently editing unrelated continuity files; those did not produce any errors either, so nothing to attribute).

## PATH verification (bare `trddgrep`, never a repo-relative script)
- `command -v trddgrep` → `~/.local/bin/trddgrep`, a generated wrapper that `exec`s `node ... $AIM_ROOT/scripts/trddgrep.mjs "$@"` with `AIM_ROOT=~/ai-maestro` — my source edits execute directly under this PATH binary, no build step involved.
- `trddgrep help` output shows the new documentation block under `trddgrep move` verbatim (confirmed via bare command).
- Dry run against a scratch temp-dir fixture (never real design/): created an archived card `AAAA1111` (column: complete) and an open task `BBBB2222` (column: dev) under `$(mktemp -d)/design/`, then ran `trddgrep move AAAA1111 superseded --design-dir <tmp>/design --superseded-by TRDD-BBBB2222 --reason "dry run check" --approver tester`:
  - exit 0, output `AAAA1111 → column superseded`
  - file re-read: `column: superseded`, `superseded-by: [TRDD-BBBB2222]` — no zone move (file stayed under archived/).
  - A follow-up call on the now-already-superseded card (missing `--superseded-by`) correctly refused with exit 2 and message `AAAA1111 is "superseded" in archived/ — an in-place archived → superseded edit only covers a finished (complete/completed) card` (demonstrating the real refusal path fires through the PATH binary; it did not hit the missing-superseded-by branch specifically because the card's own state had already advanced past `complete` from the prior successful call — the missing-`--superseded-by` and unresolved-target and missing-`--reason` refusal branches are pinned directly by the unit tests above instead).
  - Temp dir removed after the check (never touched real design/).

## Not done (explicitly out of scope per the prompt)
- Acceptance box 2 (running the move on the two real archived cards G6A54OYK and 39OPYXQ9, and validating 0 TERMINAL-WITHOUT-CHECKLIST) is the coordinator's step, not this worker's — the card and design/ tree were not touched.
- Did not edit the TRDD card itself.
