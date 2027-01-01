# Dispositions: review of 6e36ebbbd (TRDD-7KY62GNB STATE rewrite + C9 D3 line)

Review: ADVERSARIAL-REVIEW fork, 2026-10-23. Measurements by the main agent, same turn.

## Measured
- B1 (floor maybe `user`): NOT BLOCKING. Plan line 34: "PRRD golden rules are USER-only; nothing here edits one". Plan keeps the 22-column board (line 449). C9 card has no PRRD/G2/3.0.0 mention. PRRD G2.1 = the column vocabulary.
- S2 (is a D4 sweep live?): YES, and it FALSIFIES parent line 43 + C9 line 51. server.mjs starts lib/trdd-watchdog-scheduler.ts (6 h); pm2-error.log shows sweeps 2026-10-22 14:24 .. 2026-10-23 13:23 (801 scanned). lib/trdd-watchdog.ts has no write call; its messages say "MANAGER queue, not auto-revocation". A manual run (scripts/trdd-watchdog.mjs, exit 1) emits NO finding for B3X4SE8A: its computed floor is none. So "computed floor manager" was a hand classification, and "a D4 sweep inside the harness would re-classify C9 and un-authorize it" is false (live, detect-only, no raised floor).
- NEW: the live sweep flags 7KY62GNB and 18X03E6N ERROR MANDATE-FORGED (citing commits touched rules/aimaestro/aimaestro-pillar-cli-usage.md; floor manager from 3P-ZON-11) plus WARN D3-FLOOR-SUSPECT / MANDATE-BELOW-SUSPECT-FLOOR on 7KY62GNB. Present in the 13:23 report, i.e. pre-existing, not caused by 6e36ebbbd. The STATE head does not mention it. trddgrep validate (the doctor) does not flag these cards; it is a different check.
- S3 (C9 tail): C9 is 55 lines; lines 52-55 are blank, after the Approval log line 51. "About four blank lines" is exactly four: TRUE. Whether a trddgrep verb deletes a blank line: not measured.
- N6: C9 line 51 carries 8 backticks: matches payload.

## Accepted, not yet applied
- Line 44 (SHOULD-FIX): the reason for rejecting `blocked` is misplaced. By the NPT rule the EHTs already gate the parent dev through the edges; `blocked` would expose the constraint, not create it. The repair candidate is on the edges (retype or drop 18X03E6N blocked-by on the parent EHTs), not the column.
- S4 wording ("nothing runs it automatically"), N1 (hand classification), N2 (manager, not user), N3 (seven blocked C-cards).

## Constraints on any fix
- C9 Approval log is append-only: line 51 cannot be rewritten; a correction is an appended line.
- Two-round cap: this would be the third correction round on these cards. Advisor decides.
