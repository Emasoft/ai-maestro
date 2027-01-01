
## STATUS 2026-10-22 (after compaction)
- The 5-file commit LANDED as 59d2c7d2a (re-verified pre-commit: round5c fixes present at trddgrep.mjs:1079/1085 and verify.test:435).
- The REVIEW fork on 59d2c7d2a returned: no BLOCKER. I checked its findings myself:
  - REFUTED, "takeover step 2 (re-read stamp under the lock) is unsupported": `foreignBuilderStamp(probe)` runs after BEGIN IMMEDIATE and before the inode guard (index-db.ts takeOverForeign, fn lines +23..+30). The message is correct.
  - ACCEPTED, the LOW rationale "the rebuild follows" is wrong when recordHeal throws. The error propagates out of openIndex (index-db.ts:915) after the delete, so nothing is rebuilt in that run. The NEXT open rebuilds, because the index is regenerable. Correct this on the card.
  - ACCEPTED, disclose on the card:
    - the precondition is worded three ways (detail "using it first", tick "each index first", CLI 1079/1085 "this index");
    - the detail suffix appears in every tryIndex walk-fallback warning (wider surface);
    - the 1085 advice text is untested;
    - "corrupt the rebuilt index" is asserted as fact although B1 is inferred;
    - "corpus-less cwd exits 2" was the reason for the text assertion, not a separate measurement.
  - ACCEPTED, a derived item: the CLI messages carry ai-maestro-specific advice (pm2 / yarn build), which must move behind the harness adapter at plugin extraction.
- NEXT: card-only commit on 7KY62GNB (spec docs_dev/3p-card-commit-spec.md), then file the cards listed above plus the harness-advice item.

## 2026-10-22 ~18:30 update
- The review fork on 724ddb3bb was VOID: the diff was not pasted into it.
- Its findings 2 (no STATE block) and 3 (the "reset" in item 5 is ambiguous) are valid. 531618039 was our own pre-amend digest; the reset set application_id to 0; 4 of the 5 still read 0, and the janitor's index reads 1281849066.
- Worker dispatched: docs_dev/3p-card-fix2-spec.md (fix item 5 and add a STATE block).
- NEXT:
  1. Commit the fix.
  2. Re-run the REVIEW fork with BOTH diffs, 724ddb3bb and the fix, plus both specs pasted verbatim.
  3. File the derived cards.
