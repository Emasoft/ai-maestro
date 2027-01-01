# Card wording fix report

Generated: 20261022_195815+0200
Scope: two wording edits through trddgrep edit on design/tasks. No git add, no commit.

## Edit 1 - card 65ECACCW (file TRDD-20261022_184256+0200-65ECACCW-walk-fallback-writes-a-heal-record-when-the-index-binding-fa.md)

- Target: Acceptance line 45, the full yarn test suite box.
- First attempt without --at-line was refused by trddgrep ("could not run - edit #1 needs --at-line"), exit 2, card unchanged.
- Second attempt with --at-line 45 succeeded, exit 0.
- Box changed from ticked to unticked, and the text now says the condition is NOT met.

## Edit 2 - card 7KY62GNB (file TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md)

- Target: line 29, first bullet of the STATE block.
- Command used --at-line 29 with the whole current line as --expect and the whole line with the substring removed as --replace. Exit 0.
- Removed text: ", server not rebuilt" (20 characters). Line length went from 1088 to 1068.
- Occurrences of "server not rebuilt" left in the card: 0.

## Re-read verification

- Card 65ECACCW line 45 equals the new text exactly (grep -F -x, 1 match). Old ticked line occurrences: 0.
- Card 7KY62GNB line 29 equals the new text exactly (grep -F -x, 1 match).
- updated field after edits: UNCHANGED. Card 65ECACCW still shows "updated: 2026-10-22T19:56:11+0200" and card 7KY62GNB still shows "updated: 2026-10-22T19:55:46+0200", the values from before the edits. The two trddgrep edits did not bump the field. The TRDD rule asks for a bump on an edit that changes what the card asserts; this was not fixed because it is outside the two requested edits.

## Validation

- Command: AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design validate > /tmp/v2.txt 2>&1
- Exit code 1 (the validator reported findings), 107 output lines in /tmp/v2.txt.
- Lines naming 65ECACCW: 0. Lines naming 7KY62GNB: 0.
- Not verified: no validate run was taken before the two edits, so I cannot say the 107 lines are identical to the pre-edit set. The findings I sampled are on other cards (for example GRAPH-DECISION-BLOCKER on 2JGN9GC8, JLA4OG1M and 41M8XTVK).

## Not done

- No git add, no git commit, no git status check.
- No change outside design/tasks and this report.
