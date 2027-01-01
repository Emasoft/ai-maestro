# TRDD-1G8FBSKZ — blocked-entry gate + pre-block-column write

## Files + line ranges touched

- `lib/trdd-store.ts`
  - `~745-786`: new local helpers `frontmatterDayLocal` (re-derived from
    `trdd-doctor.ts`'s `frontmatterDay`, not imported — importing would close a
    store→doctor→store cycle) and `hasOtherParkForm` (mirrors the doctor's PARKED
    predicate minus `column === 'blocked'` and minus `blocked-by`, which the caller
    checks separately: future `review-after:`, `hub-blocked`/`fleet-ask` label).
  - `advanceColumn` (~836-863 after edits, originally 793-809 window): new entry
    gate — when the target `column === 'blocked'`, refuse (409) unless `blocked-by`
    is non-empty or `hasOtherParkForm` is true; computes `setPreBlockColumn` (the
    column being left) only when absent/empty on the card, never overwriting a
    non-empty existing `pre-block-column`.
  - `~870-873` (in the write block after `setFrontmatterField(content, 'updated', …)`):
    writes `pre-block-column` when `setPreBlockColumn` is non-empty.
- `tests/unit/trdd-store.test.ts`
  - `~355-403` (inserted between the existing "leaving blocked" and "archiveTrdd
    out of blocked" sections): 4 new tests —
    1. empty blocked-by, no park form → 409, file byte-identical, column unchanged.
    2. non-empty blocked-by → 200, `pre-block-column` = column left (`dev`).
    3. future `review-after:` (no blocked-by) → accepted as valid park form.
    4. existing non-empty `pre-block-column` is kept, never overwritten.

No changes to `scripts/trddgrep.mjs` — the CLI already routes `move … blocked`
through `advanceColumn`, so the CLI needed no wiring.

## Recorded neuter

Dropped the refusal branch only (left `hasOtherParkForm`/`frontmatterDayLocal`
helpers in place, kept the `pre-block-column` write logic) — replaced the
`if (enteringRefs.length === 0 && !hasOtherParkForm(...)) { return {...} }` block
with a comment-only no-op, then ran the full file:

```
Tests  1 failed | 54 passed (55)
FAIL tests/unit/trdd-store.test.ts > trdd-store lifecycle transitions >
  advanceColumn into blocked REFUSES (409) with empty blocked-by and no other
  park form, and writes nothing
```

Exactly the refusal test reddened; the other 3 new tests plus all 51 pre-existing
tests stayed green (the acceptance/pre-block-column write logic is independent of
the refusal branch, as expected). Restored the file from `/tmp/trdd-store.ts.bak`
and re-ran: `55 passed (55)`.

## tsc before/after

- Before this task's edits (baseline `npx tsc --noEmit`): exit 0, 0 errors.
- After the fix (final state, file restored post-neuter): exit 0, 0 errors,
  0 hits for `trdd-store.ts` or `trdd-doctor.ts` in the output. (No tree-wide
  red observed; nothing to attribute to the concurrent `trdd-doctor.ts` worker.)

## Temp-dir PATH verification (bare `trddgrep` wrapper → this checkout's
scripts/trddgrep.mjs)

Built a scratch `design/{tasks,proposals,archived,refused}` under `mktemp -d`
with 3 cards: `VERI0001` (dev, no `blocked-by`), `SOME1234` (a resolvable
blocker, dev), `VERI0002` (dev, `blocked-by: [SOME1234]`).

```
$ trddgrep move VERI0001 blocked --design-dir <tmp>/design --approver tester --reason x
trddgrep: 3P-KAN-06: cannot move into blocked — `blocked-by` is empty and no
  other park form (a future `review-after:`, or a `hub-blocked`/`fleet-ask`
  label) is present. Set `blocked-by` (or one of those) first, then move.
exit=2

$ trddgrep move VERI0002 blocked --design-dir <tmp>/design --approver tester --reason x
VERI0002 → column blocked
exit=0
```

Resulting `VERI0002` frontmatter after the accepted move:

```yaml
column: blocked
blocked-by: [SOME1234]
pre-block-column: dev
```

Both exit codes and the message/field content match the acceptance criteria
exactly. Never ran against the real `design/`. Temp dir removed after the run.

## Not verified / out of scope

- Did not touch `lib/trdd-doctor.ts` or its tests (owned by the concurrent
  worker per the task's write-scope fence) — did not re-check whether
  `BLOCKED-NO-RESTORE-POINT` now fires zero times against the live corpus;
  that would require reading/running the doctor, which is out of scope here.
- Did not add a `hub-blocked`/`fleet-ask` label test case (only `review-after`
  was exercised as the "other park form" example) — the shared helper code
  path (`labels.includes(...)`) is identical to the `review-after` branch's
  `||` sibling and is the same code the doctor already relies on, so it was
  judged adequately covered by the doctor's own existing label-parsing tests;
  flagging this as a judgment call rather than a verified fact.
