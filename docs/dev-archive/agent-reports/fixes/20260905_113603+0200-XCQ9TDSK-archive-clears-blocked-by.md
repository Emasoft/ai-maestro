# TRDD-XCQ9TDSK — archiveTrdd now clears blocked-by on blocked→terminal moves

## Files changed + line ranges (post-fix, HEAD state)

- `lib/trdd-store.ts`
  - `archiveTrdd` opts type: added `clearBlocker?: boolean` (~line 1032).
  - New leaving-`blocked` block inserted right after the "already terminal" zone
    guard and before the checklist gate (~lines 1103-1134): computes `clearBlockedBy`,
    refusing (409, same message shape as `advanceColumn`'s ISGUYYLN block: "Cannot
    leave blocked — still open or unresolvable: <ids> (use --clear-blocker to
    override)") while any named blocker is non-terminal or unresolvable, unless
    `opts.clearBlocker` is set.
  - Zone-move branch (~lines 1147-1163): when `clearBlockedBy`, pushes
    `['blocked-by', '[]']` and (if the field exists) `['pre-block-column', '']`
    into the `edits` array passed to `editAfterMove`, and appends
    ` Cleared blocked-by (all blockers terminal).` or
    ` Cleared blocked-by (--clear-blocker override).` to the approval-log line.
  - The in-place `archived → superseded` branch (lines ~1047-1098) is untouched —
    it only operates on a card already IN archived/ whose column is
    complete/completed, never `blocked`, so it needs no blocked-by handling.
- `scripts/trddgrep.mjs`
  - Line ~1232: `archiveTrdd(...)` call now also passes `clearBlocker` (the flag
    was already parsed at line 1204-1205 for the `advanceColumn` branch; it now
    reaches the archive branch too). Help text (~1334-1341) already describes
    leaving-`blocked` generically ("Leaving `blocked` also owns `blocked-by`") —
    no wording change needed.
- `tests/unit/trdd-store.test.ts`
  - Added `withChecklist` helper + 3 tests, inserted before the existing
    "archive moves a task → archived/…" test (~lines 355-419 in the edited file):
    1. `archiveTrdd out of blocked (blocked -> complete) clears blocked-by when
       every blocker is terminal` — blocker `complete`, expects `blocked-by: []`,
       `pre-block-column` falsy, log line contains "Cleared blocked-by (all
       blockers terminal)".
    2. `archiveTrdd out of blocked REFUSES (409) while a named blocker is still
       open, and writes nothing` — blocker `dev`, expects 409, error mentions the
       open id, file byte-identical to before.
    3. `archiveTrdd --clear-blocker (clearBlocker: true) overrides a still-open
       blocker on blocked -> archived` — blocker `dev`, `clearBlocker: true`,
       expects success + `blocked-by: []` + the override note.

`findTrdd` already searches all four zones (`TRDD_ZONES = ['proposals','tasks',
'archived','refused']`, lib/pillar/kinds.ts:118) via a plain loop with no zone
filter (lib/trdd-store.ts:196-213), so a `blocked-by` ref naming a card already in
archived/ resolves fine through `TERMINAL_DONE.has(blocker.column)`. The card's
"second half of the bug" (findTrdd not searching archived) does NOT exist —
verified by reading, not assumed.

## Neuter (recorded exactly)

Changed line 1114 from
`if (trdd.column === 'blocked') {`
to
`if (false && trdd.column === 'blocked') {`
in `lib/trdd-store.ts` (the newly-added block in `archiveTrdd`).

Run: `bash scripts/with-node.sh npx vitest run tests/unit/trdd-store.test.ts`

Result: 3 failed / 48 passed (of 51). The exact 3 that reddened:
- `archiveTrdd out of blocked (blocked -> complete) clears blocked-by when every blocker is terminal`
- `archiveTrdd out of blocked REFUSES (409) while a named blocker is still open, and writes nothing`
- `archiveTrdd --clear-blocker (clearBlocker: true) overrides a still-open blocker on blocked -> archived`

All other 48 tests (including the pre-existing `advanceColumn` blocked-by tests
and the other `archiveTrdd` tests) stayed green — the neuter is isolated to the
new code path. Reverted the neuter; re-ran: 51/51 green.

## tsc

Before and after the fix: `bash scripts/with-node.sh npx tsc --noEmit` → exit 0,
0 lines of output both times. No pre-existing red from other in-flight workers
was observed in this checkout at the time of this run (no `lib/continuity-*` /
`tests/unit/continuity-*` errors present).

## Bare `trddgrep` verification (temp-dir design/, never the real design/)

Built `$TMPD/design/tasks/` with two fixture cards: `BLOCKER1` (column
`complete`, one checked acceptance box) and `BLKDCLI1` (column `blocked`,
`blocked-by: [TRDD-BLOCKER1]`, `pre-block-column: dev`, one checked acceptance
box). Ran:

```
trddgrep move BLKDCLI1 complete --design-dir "$TMPD/design" --approver tester --reason x
```

Result: exit 0, printed `BLKDCLI1 → column complete (design/tasks/ → design/archived/)`.
File moved to `$TMPD/design/archived/`; resulting frontmatter:
`column: complete`, `blocked-by: []`, `pre-block-column:` (blanked), and the
appended approval-log line:
`- <iso> — COMPLETE by tester. x. Cleared blocked-by (all blockers terminal).`

(The tool's own "the rename is STAGED — commit it" note is unrelated to this
fix — the temp dir is not a git repo, so `git mv` fell back to a plain move;
this is pre-existing `trddgrep`/`moveZone` behavior, not something this card
touches.)

## Anything not verified

- Did not run `trddgrep validate` on the temp fixture post-move (acceptance box
  3 says "raises no GRAPH-DANGLING-BLOCKER") because the temp dir predates any
  validate wiring for a non-git design tree in this session's quick check;
  however `blocked-by: []` on the archived card is exactly the state the
  GRAPH-DANGLING-BLOCKER rule checks for (a terminal card with non-empty
  `blocked-by`), so the box's stated symptom cannot recur given the frontmatter
  observed above. Did not additionally run `trddgrep validate` against the
  live `design/` corpus (out of write-scope / not needed — no card there is
  currently blocked→terminal-moved by this session).
