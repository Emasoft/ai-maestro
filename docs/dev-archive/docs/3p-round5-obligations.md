# TRDD-7KY62GNB round 5 — obligations to discharge at/after the 5-file commit

Verified 2026-10-22 (this turn, by reading the code): `takeOverForeign` (lib/pillar/index-db.ts:797) calls no
applyPragmas and sets no journal_mode; the "could not delete … untouched, nothing was recorded" throw (fn line +45)
precedes recordHeal (+57). So the B3 test's -shm byte-identity is deterministic: the B3 rejection stands.
tsc/eslint/81-tests results are PRE-compaction: re-run them before the commit.

## Disclose in the commit message and the card-only commit
- The worker used the Edit tool, not fastedit.
- (d) is untested; the CLI message "the index changed while it was being taken over; retry" is untested.
- Report item 3 says "-shm survivor"; the code and the test use -wal.
- Rejected round-5 findings and why:
  - `--all --repair` is already refused at HEAD.
  - The "answering from the walk" wording is LOW, left as is.
  - recordHeal failing after the delete means nothing is recorded: LOW, disclosed.
- Everything already listed in agent-handoff.md line 19.

## File as cards
- index_xinfo quotes identifiers with JSON.stringify.
- The 2 pillar-grep-cli failures.
- pillars-lint has no foreign-builder fallback.
- The tick repeats its line on every beat.
- A non-busy BEGIN IMMEDIATE error returns silently.
- The CLI inode-swap message is untested.

## Other
- Fix item 4 in scratchpad/3p-verify-foreign-spec.md.
