# Spec — second card-only fix on TRDD-7KY62GNB (worker writes, orchestrator commits)

Repo: ~/ai-maestro, branch governance-rules. Find the card with `trddgrep show 7KY62GNB` (run from the repo root). Read it whole first:
`tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`.
Write ONLY through `trddgrep edit|set|append`. Never use Edit, Write, sed, or a heredoc on the card. Put each payload in a scratch file and pass it as "$(cat file)"; the payloads contain NO backticks. Re-read every line you write.

## Fix 1 — replace item 5 of "## Round 3-5 record (2026-10-22)"
Old line, exact text:
5. Census: 5 indexes stamped 531618039 were found and reset BEFORE the review. Backup: docs_dev/backups/stamp-531618039-20261022_155113+0200/.
New line:
5. Census: 5 indexes under ~/.aimaestro/pillar-index carried stamp 531618039, which is THIS card's own pre-amend Step 2.3 digest (the first draft, before the digest source was widened to 1281849066), not another project's builder. They were reset before the review: application_id was set to 0, so the next open takes the same unstamped adopt-once path as every pre-stamp v5 index. That path assumes the DDL matches ours, the same assumption it makes for those other indexes; this was not verified separately. Measured 2026-10-22: 4 of the 5 still read 0, and ai-maestro-janitor-dc86f638d54b.sqlite now reads 1281849066 (adopted). Backup of all 5: docs_dev/backups/stamp-531618039-20261022_155113+0200/. This does not contradict item 3. Item 3 rejects putting our digest on DDL another builder wrote; these files were written by our own code.

## Fix 2 — add a STATE block right after the title/frontmatter, before the first body paragraph
Heading, exactly:
## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-22
Lines:
- Plan: ~/.claude/plans/zesty-percolating-tide.md. Steps 0 to 2.3 have landed. Step 2.3, the builder stamp plus the foreign-builder takeover, is 59d2c7d2a, with the record in 724ddb3bb and in this fix.
- USER decisions are quoted verbatim in "## Round 3-5 record (2026-10-22)" items 1-2. Takeover happens ONLY through trddgrep index-verify --repair --take-over-foreign.
- NEXT ACTION: file the derived cards listed in docs_dev/3p-round5-status.md (trddgrep new, linked from this card's eht:), then plan Step 2.4 (the USER-scope design-root resolver).
- OPEN: the Step 8 check (does the old binary ignore a non-zero application_id). Until Step 8 runs, the running .next server is an older builder; do not run a takeover before it.
- The older body paragraph (the 2026-10-20 recon) is history. Where it disagrees with this block, this block wins.

## Checks to run, then report
- `trddgrep validate`: exit 0 or 1 is fine, exit 2 means failure. Report any finding on THIS card.
- `git -C ~/ai-maestro diff --stat` must show only the card plus the pre-existing dirty files.
- Do NOT stage and do NOT commit.
Write the report to ~/ai-maestro/reports/3-pillars/<ts>-card-7KY62GNB-fix2.md (ts from `date +%Y%m%d_%H%M%S%z`). Return at most 2 lines.
