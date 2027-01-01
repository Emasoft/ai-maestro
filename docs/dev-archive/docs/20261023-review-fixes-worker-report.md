# Review fixes worker report (2026-10-23)

## Step 1: set-probes-v2
rc=0. Seven "probe now says" lines, all STILL-BLOCKED: G8X0AJ8X (3Z8RW9PB), 9N8A11A2 (3Z8RW9PB), D9VQWLCS (YBJCY913), GJ8BIJDJ (3Z8RW9PB D9VQWLCS), P4EWBVJM (3Z8RW9PB), TM0D79MZ (D9VQWLCS GJ8BIJDJ), B3X4SE8A (D9VQWLCS GJ8BIJDJ TM0D79MZ). Full output: scratchpad v2-out.txt.

## Step 2: positive controls on stored GJ8BIJDJ probe
- blocker-probe line count in GJ8BIJDJ card: 1.
- Archived complete card 12N53KYX: BLOCKERS-CLEARED rc0 (expected rc0 BLOCKERS-CLEARED path; matches expectation for a done id).
- 0JEX8XKF: BLOCKER-NOT-DONE rc0 (matches expected).
- ZZZZZZZZ: PROBE-UNAVAILABLE rc1 (matches expected).
- No argument: PROBE-UNAVAILABLE rc1 (matches expected).
Note: the task named the archived id as "take from the filename"; the grep chose 12N53KYX (column complete or completed), so the expected output is observed for that id.

## Step 3: set unblock-when on B3X4SE8A
rc=0. Written line (card TRDD-20261023_133203+0200-B3X4SE8A-spec-5-0-0-and-the-rule-deltas.md, line 29):
unblock-when: [decision: plugin published on Emasoft/emasoft-plugins and installed at user scope (USER ruling 3)]

## Step 4: STATE appends
- B3X4SE8A (C9): REFUSED, rc=2. Verbatim error: "trddgrep: no section named "STATE"; existing sections: ## Problem, ## Acceptance, ## Approval log — pass --create to add it". Not retried with --create (per instruction: record and continue). The C9 card has no ## STATE section, so state-c9.txt is NOT in the card.
- 7KY62GNB (parent): appended, rc=0, message "appended to existing ## STATE". The first-30-character check found the line once. The card has blocked-by 3 lines and decision 2 lines; no baseline was taken before the append, so "no backtick text vanished" is verified only as presence of the keywords, not as a before/after diff.

## Step 5: validate and specgrep
- trddgrep validate: rc=1 (findings). 5 ERROR lines, all MANDATE-FORGED (2JGN9GC8, JLA4OG1M, 41M8XTVK, 0F5OXA7Y, KU4SI6MQ); none name the ten listed ids. 102 WARN lines (including LEGACY-REFUSED-FOLDER and APPROVAL-NO-TOKEN). Full output: scratchpad v2-validate.txt.
- Named-id grep over validate output: 0 hits.
- specgrep lint: rc=0, "specgrep: 11 document(s), 382 record(s) — clean". Output: scratchpad specgrep-lint.txt.

## Outstanding
- C9 STATE block (state-c9.txt) not written: the card lacks a STATE section and the append refused. Owner decision needed: add a STATE section (trddgrep append --create) or leave it out.
