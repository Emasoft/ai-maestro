# A/B: 5 known failures on clean trees (eab736c60^ vs 778f36eef)
Worktrees (kept): /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/ab-parent, /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/ab-head. Raw: /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/ab-parent.txt, /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/ab-head.txt
Both: Test Files 4 failed (4), rc=1; identical 5 failing tests in both trees:
1 specs-in-sync "gen-specs.mjs --check exits 0": DRIFT design/specs/aimaestro-scripts-spec.md
2 amp-curl-abort-ratchet "scan set is real": curl scan found 31, expected >35
3 pillar-grep-cli "--min-severity error prints nothing": MANDATE-FORGED errors on cards 2JGN9GC8, JLA4OG1M, 41M8XTVK, 0F5OXA7Y (mandate by none rank0 on manager floor)
4 pillar-grep-cli "--rule STALE-COLUMN ...": WARN STALE-COLUMN on SBJRNYYY (STATE reads finished, column planned)
5 trdd-corpus-invariants "satisfies every structural invariant": decisionBlocker entries (2JGN9GC8, JLA4OG1M, ...) blocked-by decision pending human
Conclusion: failures exist on clean committed trees; eab736c60 does not change them.
# edit verb and updated:
trddgrep help (scripts/trddgrep.mjs:79-80,1808-1809): "--no-bump accepted for consistency with set/append/check-box, but a no-op: `edit` never touches `updated:` on its own — pass an explicit triple to change it."
Code comment scripts/trddgrep.mjs:1141-1147: --no-bump is a NO-OP for edit (runPillarEdit in lib/pillar/cli.ts never touches updated:). So edit does NOT bump updated: by design; set/append/check-box do bump unless --no-bump (lines 1315,1363,1396).
