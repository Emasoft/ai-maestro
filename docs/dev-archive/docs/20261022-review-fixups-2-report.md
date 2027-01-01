# Card fixups, round 2 - report (2026-10-22)

Spec: /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/spec-fixups-2.md
Scope: edits made only with AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design edit. No commit, no stage, no push.
Replacement texts: /tmp/fix2/d4-line31-new.txt, /tmp/fix2/d4-line44-new.txt, /tmp/fix2/vm-line38-new.txt

## Edits (each one trddgrep edit call, exit 0, tool echoed the new line)

1. D4F0E2S4 line 31 (Problem section, the "Not a regression in the tool" bullet) replaced by the "No change in lib/trdd-create.ts" bullet. Diff:
- Not a regression in the tool: git log -G mandated-by -- lib/trdd-create.ts shows one commit, 744cc3315 (2026-08-20, server-side minting), and the tool has written the raw authority value since then. Inferred, not measured: ...
+ No change in lib/trdd-create.ts: git log -G mandated-by -- lib/trdd-create.ts shows one commit, 744cc3315 (2026-08-20, server-side minting), and since then that file has written the raw authority value. git log -S mandated-by: self over lib, scripts, app and services shows one commit, 80898e1e3 (2026-08-15, the D4 watchdog), so no other current code path is known to write self. Inferred, not measured: the archived self cards were written by hand or by a retired writer. Archived cards are frozen (rule 12), so whichever spelling loses stays on them.

2. D4F0E2S4 line 44 (Acceptance, neuter box): sentence replaced. Diff:
- ... removing the self-to-none ternary turns the self test red and leaves the none test green.
+ ... removing the self-to-none ternary at each of its five sites (lib/trdd-doctor.ts:1449, lib/trdd-edit-guard.ts:299, lib/trdd-watchdog.ts:312, 338, 375) turns that site s self test red and leaves its none test green.

3. VM3ZHVO5 line 38 (last box of the Acceptance section): the new box was inserted directly after it. Diff: one added line, no other change:
+ - [ ] Re-measure the live-corpus pins in tests/unit/pillar-grep-cli.test.ts after TRDD-7KY62GNB plan Step 8 re-points scripts/trddgrep.mjs at the plugin bundle.

## Check

- git diff -- design/ filtered to /tmp/fix2-diff.txt: 21 lines. All three items are in it: new bullet 1, old bullet removed 1, new sentence 1, old sentence removed 1, new box 1.
- The same diff also carries pending changes on other cards (2JGN9GC8, JLA4OG1M, 41M8XTVK, NFJILSTT) that were already in the working tree. I did not touch them and did not commit them.
- trddgrep validate: exit 1 (findings exist corpus-wide), 107 finding rows, saved to /tmp/fix2/validate.txt. Rows naming D4F0E2S4: 0. Rows naming VM3ZHVO5: 0.
- Positive control: the same grep finds 4 rows for 2JGN9GC8, so the grep does see finding ids.

## Notes for the caller

- trddgrep edit never bumps updated (per the tool help). D4F0E2S4 still reads updated 2026-10-22T20:41:35+0200 and VM3ZHVO5 still reads updated 2026-10-22T20:30:37+0200, although their assertions changed. The spec did not ask for a bump, so I did not add one. The TRDD rule (bump updated on assertion-changing edits) needs a decision by the caller.
- No validate finding was caused by these edits; the 107 rows are the pre-existing corpus state.
