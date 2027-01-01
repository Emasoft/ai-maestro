# Purge describe removal (TRDD-BZW1QAZ5 W4)
Block lines 326-363 (4 it) replaced by 3 comment lines. it( count 27 -> 23. diff: 3 insertions, 38 deletions. vitest: 2 files, 109 tests passed.
Original sha1 f829f66df335b106b8861deca050de8b4eaec439. tldr banner goes to stderr, so `2>/dev/null` gives byte-exact parts.
Commands (in /tmp/purge-tests):
 tldr body F --from 1 --to 325 -f text 2>/dev/null | fastedit create part1.txt
 tldr body F --from 364 --to 474 -f text 2>/dev/null | fastedit create part3.txt
 cat part1 + lines326-363 + part3 | cmp - F  (SAME)
 fastedit create part2.txt --content '<3 comment lines>'
 fastedit join -o F part1.txt part2.txt part3.txt
