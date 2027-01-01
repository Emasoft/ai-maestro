# TRDD-6AJ337ZA: delete (not revive) the check-mark alternatives
- lib/trdd-doctor.ts: STATE_DONE_ANYCASE now /\b(EXECUTION COMPLETE|DEPLOYED \+ LIVE-VERIFIED)\b/i, comment cites the card.
- tests/unit/trdd-doctor.test.ts: two new negative tests; the existing lowercase "execution complete" test is the positive control.
- Neuter (unanchored check-mark alternative re-added): both new tests red; restored, 148/148 green.
- trddgrep validate STALE-COLUMN lines identical before/after; tsc and eslint clean.
- Card: boxes 2 and 3 ticked, box 1 left unticked (superseded); three Notes appended.
