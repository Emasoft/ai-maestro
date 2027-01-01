# Set probes worker report (2026-10-23)

## Step 1: set-probes script
- Command exit: rc=0. Output file: docs_dev/20261023-set-probes-output.txt
- Every 'probe now says' line reads STILL-BLOCKED (7 of 7 cards: 3Z8RW9PB, 9N8A11A2, D9VQWLCS, GJ8BIJDJ, P4EWBVJM, TM0D79MZ, B3X4SE8A).

## Step 2: per-card probe lines
Each card's blocker-probe line ends with '_ <its blocker ids>' and contains no backslash-escaped quote. Each stored probe value, run with eval from ~/ai-maestro, printed STILL-BLOCKED (rc=0).

| Card | blocked-by | probe trailing ids | eval result |
|---|---|---|---|
| 3Z8RW9PB | G8X0AJ8X | G8X0AJ8X | STILL-BLOCKED |
| 9N8A11A2 | 3Z8RW9PB | 3Z8RW9PB | STILL-BLOCKED |
| D9VQWLCS | YBJCY913 | YBJCY913 | STILL-BLOCKED |
| GJ8BIJDJ | 3Z8RW9PB, D9VQWLCS | 3Z8RW9PB D9VQWLCS | STILL-BLOCKED |
| P4EWBVJM | 3Z8RW9PB | 3Z8RW9PB | STILL-BLOCKED |
| TM0D79MZ | D9VQWLCS, GJ8BIJDJ | D9VQWLCS GJ8BIJDJ | STILL-BLOCKED |
| B3X4SE8A | D9VQWLCS, GJ8BIJDJ, TM0D79MZ | D9VQWLCS GJ8BIJDJ TM0D79MZ | STILL-BLOCKED |

Probe check output: scratchpad probe-check.txt.

## Step 3: trddgrep validate
- Exit code: rc=1 (findings). Output file: docs_dev/20261023-validate-after-probes.txt (107 lines).
- Total ERROR lines: 5. All 5 are MANDATE-FORGED on 2JGN9GC8, JLA4OG1M, 41M8XTVK, 0F5OXA7Y, KU4SI6MQ.
- ERROR lines naming any of the listed ids (G8X0AJ8X 3Z8RW9PB 9N8A11A2 YBJCY913 D9VQWLCS GJ8BIJDJ P4EWBVJM TM0D79MZ B3X4SE8A 7KY62GNB): none. The grep for those ids in the output file returned no match.
- No card was edited by hand.
