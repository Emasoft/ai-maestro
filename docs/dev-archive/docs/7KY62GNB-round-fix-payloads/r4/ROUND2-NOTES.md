# Round 2 notes — measured facts to carry into the revised proposal (TRDD-7KY62GNB)

Measured 2026-10-23 by this session, first-hand:

1. `scopeOfDesignDir` at plugin 8cf05ee (`src/lib/pillar/kinds.ts:412`) already returns `local` for BOTH
   `<project>/.claude/local/design` and `~/.claude/projects/<slug>/design`; its docstring keeps the old
   layout "until the migration has run and the old layout is empty". So C4 box 3 half 1 is already true;
   only half 2 (stop inferring LOCAL from `.claude/local/`) remains, and it must follow D2 (7N3XAFKS).
2. Lint at 8cf05ee, `--no-index --rule SCOPE-CONTRADICTS-PATH`: slug folder rc 0 (1 card, no findings);
   in-tree `.claude/local/design` rc 0 (3 cards, no findings). No files written.
3. BAXXIG0J exists in BOTH LOCAL folders; `cmp` rc 0 (byte-identical), `column: todo`,
   `updated: 2026-09-04T22:09:07+0200` in both. D2's move must treat it as an identical duplicate
   (cmp equal: safe-delete the in-tree copy, no copy step), not as a card to copy.
4. HGBAMGGS (D4): the authorization line sits under `## Approval log` as a second bullet after the
   tool-written MANDATE line. Open decision for round 2.
5. Review round 1 finding "No MEASURE fork exists" is REJECTED: MEASURE fork adfafff814dbef027 was spawned
   in the same turn as the review fork, which a fork cannot see. Disclose this in round 2.
6. Item 1 is scoped to 8cf05ee: "already true at 8cf05ee, not measured at c74c84b". Nobody measured
   whether the slug folder classified as LOCAL at the pre-C4 commit, so C4 may not be credited for it.
7. PROPOSAL-v2 line 108 is FALSE: it says WY198OIP's card "exists nowhere on this machine". The card
   exists in the janitor repository's design/archived, column complete (PROPOSAL-r2 M6). The false claim
   reached no card and no plan line (grep).
8. PROPOSAL-v2 line 55 was overridden. It said C4 goes complete after a type-check that is clean, with any
   errors fixed first. C4 instead closed with box 3 split (half 1 `[x]`, half 2 `[~]` moved to E,
   TRDD-SQG3WBX8), and the type-check's 39 errors, identical at c74c84b, went to D4 (TRDD-HGBAMGGS)
   instead of being fixed first.
9. Scanner gap: a `[~]` box counts toward the checklist total but not as open (trdd-body.ts:144-147;
   trdd-doctor.ts:231-232 says "deliberately not doing this"). So a card with deferred boxes passes the
   terminal-column gate. C4 relies on this. Not measured: whether any check requires a `[~]` box to name the card it moved to.
