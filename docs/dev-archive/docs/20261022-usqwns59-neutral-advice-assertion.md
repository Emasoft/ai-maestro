# TRDD-USQWNS59 test: neutral advice assertion
- Substring "first stop any other process using this index" confirmed verbatim at scripts/trddgrep.mjs:1085.
- Test edited (lines 485-487): positive assertion now on that substring; `not.toContain('restart a stale')` kept; comment replaced as specified.
- Note: "stop a stale ai-maestro server" occurs twice in trddgrep.mjs (lines 1079 and 1085); neuter A touched line 1085 only.
- Baseline: 2 files passed, 81 tests passed, exit 0.
- Neuter A (stop->restart a stale): exit 1, 1 failed/80 passed: "plain --repair on a foreign index changes nothing, exits 2 and names --take-over-foreign".
- Neuter B (neutral substring removed): exit 1, same single test red, 1 failed/80 passed.
- Restore: cmp against pre-copy identical; git diff on scripts/trddgrep.mjs empty; rerun green (2 files, 81 tests, exit 0).
- tsc --noEmit: exit 0, 0 lines. eslint --quiet on test file: exit 0, 0 lines.
