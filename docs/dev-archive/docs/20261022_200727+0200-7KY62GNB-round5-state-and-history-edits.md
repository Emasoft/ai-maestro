# 7KY62GNB round-5 STATE and history edits

Card: design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md
Scope: the card file only. Nothing committed, nothing pushed, no other file touched.

## Edits (all through trddgrep edit, each with --at-line and --expect, every exit 0)

1. Line 29 (STATE bullet 1): the sentence 'Steps 0 to 2.4 have landed.' and its trailing space are removed. The guard requires a non-empty replacement, so the edit was written as OLD 'Steps 0 to 2.4 have landed. Step 2.3,' to NEW 'Step 2.3,'. The result equals a pure deletion.
2. Line 29: '0b (TRDD-S4CJ7CSY)' became '0b card filed (TRDD-S4CJ7CSY; janitor notification not recorded as sent)'.
3. Line 29: the parenthetical '(diagnosis: docs_dev/20261022_195325+0200-full-suite-5-failures-diagnosis.md)' was replaced with the A/B parenthetical given in the task. The text is written verbatim; the old docs_dev path no longer appears in the card.
4. Line 54 (history item 8g): the sentence 'Note added 2026-10-22: line numbers are as of round 5; current locators are in OPEN RISKS (b).' was appended to the end of the item. Nothing else in 8g changed.
5. updated: changed from 2026-10-22T20:02:39+0200 to 2026-10-22T20:06:56+0200 through trddgrep set (exit 0).

## Verification

- git diff hunks against HEAD (new-file numbering): 7, 20, 29-30, 32, 54. Lines 20, 30 and 32 are the changes that were already in the working tree before this task.
- Comparing the added (+) lines of the card diff before and after the edits: exactly three lines differ, the updated line, the line 29 STATE bullet and the new line 54 (8g). The pre-existing added lines are unchanged.
- trddgrep validate: exit 1 with 107 output lines. None of them names 7KY62GNB (0 matches). I did not run validate before the edits, so I cannot say whether the remaining findings are new. I did not classify the other findings.
- Whole-card read after the edits was not repeated. The checks above used the diff and grep counts instead.

## Scratch files (under /private/tmp, not in the repo)

- /private/tmp/7KY62GNB-e1-old.txt through /private/tmp/7KY62GNB-e4-new.txt (the OLD and NEW strings passed to trddgrep)
- /private/tmp/7KY62GNB-diff-before.txt and /private/tmp/7KY62GNB-diff-after-full.txt (card diffs before and after)
- /private/tmp/7KY62GNB-validate.log (validate output)
