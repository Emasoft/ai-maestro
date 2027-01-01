# Outside-the-flock note on TRDD-7KY62GNB (2026-10-22)

Card: design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md

Edit: trddgrep edit 7KY62GNB, batch of two triples, all-or-nothing, exit 0.
- Triple 1: line 31 (the STEP 3 DONE bullet, tail match on its last words), replaced by itself plus one new line: the OUTSIDE THE FLOCK bullet.
- Triple 2: line 7, updated: 2026-10-22T20:34:08+0200 changed to updated: 2026-10-22T20:35:56+0200. The edit verb never bumps updated: on its own (trddgrep help), so this was set explicitly from the clock.

Verification:
- git diff (saved at docs_dev/20261022-7KY62GNB-diff.txt) has exactly two hunks: line 7 updated, and one added line after the STEP 3 DONE bullet.
- grep -c -F -x of the full expected bullet text on the card returns 1.
- No other line of the card changed. The card was not in the git status list at session start, so no unrelated edits are mixed in.

Not done, by instruction: no git add, no commit.
