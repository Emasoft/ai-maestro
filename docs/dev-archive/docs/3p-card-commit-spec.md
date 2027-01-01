# Spec — card-only update of TRDD-7KY62GNB (worker writes, orchestrator commits)

Repo: ~/ai-maestro (branch governance-rules). Card: find it with `trddgrep show 7KY62GNB` (run from the repo root). Read the WHOLE card first:
`tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`.
Write ONLY through `trddgrep` (append / set / edit). Never use Edit, Write, sed, or a heredoc on the card. Re-read every line you wrote. Watch for backticks in a shell payload: they are command-substituted. Write the payload to a file first and pass it with `"$(cat file)"`, or avoid backticks entirely.

## Task A — add a dated section `## Round 3-5 record (2026-10-22)` to the card body
Put it before `## Approval log` if that section exists; otherwise append it. Its lines:
1. USER decision on the stamp design, verbatim: "A" (option A = structural SCHEMA_DIGEST builder stamp).
2. USER decision on the takeover, verbatim: "Require an explicit flag (Recommended)". The reason: other processes holding open handles on the old inode can unlink the rebuilt index's -wal/-shm when they close (review 3 finding B1). This is INFERRED, not reproduced.
3. Design: the takeover is a REBUILD, never a stamp reset. Reset-and-adopt would put our digest on DDL we did not write (a lying stamp). This was an advisor decision, not a USER ruling.
4. A takeover is safe only after plan Step 8 (`yarn build && pm2 restart ecosystem.config.js --update-env`). A stale .next server is an older builder, and the two would ping-pong.
5. Census: 5 indexes stamped 531618039 were found and reset BEFORE the review. Backup: docs_dev/backups/stamp-531618039-20261022_155113+0200/.
6. A Step 8 check is still open: confirm the old binary ignores a non-zero application_id.
7. Implementation commits this session: 1cbe9820b, e5971952e, 1a643a295, 6d64e0aac, 48de2330c, 29aeeea38, 47b300c80, 48a9a61c3, 78d23caac, 59d2c7d2a.
   Also add every one of them that is missing to the frontmatter `implementation-commits:` list, preserving the existing entries (`trddgrep set`).
8. Corrections to earlier commit messages. Before writing each one, verify it with `git -C ~/ai-maestro show -s --format=%B <sha>`. If a claimed defect is NOT in that message, write "checked, no correction needed" for that sha instead of the correction.
   - 1cbe9820b: "forever" is inferred; its N1 cmp result came from the worker, not the orchestrator.
   - 48de2330c: "Measured" should read "derived".
   - e5971952e: the eslint run was partial, not whole-repo.
   - 1a643a295: overclaims. Name the exact sentence and say what is actually supported.
   - 6d64e0aac: its table_list claim was already corrected in the 29aeeea38 message.
   - 48a9a61c3: overclaims the temp-trigger pin; 78d23caac is the commit that pins it.
   - 59d2c7d2a:
     - (a) its disclosure "LOW: the rebuild follows" is wrong. If recordHeal throws after the delete, the error propagates out of openIndex and nothing is rebuilt in that run. The NEXT open rebuilds, because the index is regenerable, so the risk stays LOW.
     - (b) it did not disclose that the precondition is worded three ways: the detail says "using it first", the tick says "each index first", the CLI messages at trddgrep.mjs 1079/1085 say "this index".
     - (c) it did not disclose that the openIndex detail suffix appears in every tryIndex walk-fallback warning.
     - (d) it did not disclose that the 1085 advice text is untested.
     - (e) its 1085 message asserts "can corrupt the rebuilt index" as fact, while B1 is inferred.
     - (f) "a corpus-less cwd also exits 2" was the reason for adding the text assertion, not a separate measurement.
9. Review findings rejected, with reasons:
   - "--all --repair is a regression": it was already refused at HEAD.
   - The "answering from the walk" wording: LOW, left as is.
   - "Takeover step 2 (re-read the stamp under the lock) is unsupported": REFUTED. `foreignBuilderStamp(probe)` runs after BEGIN IMMEDIATE and before the inode guard in takeOverForeign (lib/pillar/index-db.ts).
10. Worker-tool disclosure: the round-5 workers used the Edit tool and `sed -i`, not fastedit. The orchestrator verified every written line in the interdiff.

## Task B — STATE block
If the card has a `## ⏵ STATE` block, update its NEXT-ACTION line so it reads exactly this: plan Step 2.3 landed (59d2c7d2a); next, file the derived cards listed in docs_dev/3p-round5-status.md, then plan Step 2.4. Bump `updated:` (trddgrep bumps it by default).

## Checks to run, then report
- `trddgrep validate` (exit 0 or 1 is fine; exit 2 means failure). Report any finding on THIS card.
- `git -C ~/ai-maestro status --short` must show only the card file as newly modified, plus the pre-existing dirty files.
- Do NOT commit and do NOT stage.

Write your report to ~/ai-maestro/reports/3-pillars/<ts>-card-7KY62GNB-update.md (ts from `date +%Y%m%d_%H%M%S%z`). It must list each correction: applied, or "no correction needed" with the message text you saw.
