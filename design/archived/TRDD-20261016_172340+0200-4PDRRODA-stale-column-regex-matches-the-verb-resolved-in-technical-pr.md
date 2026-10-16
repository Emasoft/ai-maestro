---
trdd-id: 4PDRRODA
title: STALE-COLUMN regex matches the verb resolved in technical prose
column: complete
status: archived
created: 2026-10-16T17:23:40+0200
updated: 2026-10-16T17:39:25+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-16T17:23:40+0200
implementation-commits: [076bf6a0a]
---

# STALE-COLUMN regex matches the verb resolved in technical prose

## Problem
STATE_READS_DONE in lib/trdd-doctor.ts is tested on the first 1200 characters after a card STATE heading. The /i flag turns the status keyword RESOLVED into the ordinary verb: on 2026-10-16 the open card TRDD-RB72KQI2 got WARN STALE-COLUMN (STATE block reads as finished) because its STATE said "proves HOME resolved to the fake" (match at offset 882, measured with the rule's own regex). Any open card whose STATE says e.g. "the import resolved to the mock" gets the same unexplained warning, and a warning that is always present stops being read.

## Proposed fix
Match status-shaped forms only: uppercase-only RESOLVED (drop /i for that alternative), or anchor to status phrases such as "RESOLVED:" / "Status: resolved". Keep the other alternatives' behaviour.

## Verification
A unit test with an open card whose STATE contains lowercase "resolved" as a verb asserts no STALE-COLUMN; a test with "RESOLVED:" still warns; a neuter run (restore /i) reddens the first test. Run trddgrep validate on the corpus before and after and list every STALE-COLUMN finding that appears or disappears.

## Notes
Found by the review of commit 4f6db82e2 (TRDD-RB72KQI2), where the card was reworded instead; that rewording fixed one card only. Changing a lint rule changes findings corpus-wide, so it is its own change.
Tier none because STALE-COLUMN is WARN-only and blocks nothing; making it an ERROR would be a different tier.
- Implemented as two regexes behind one owner: case-sensitive /\bRESOLVED\b/ OR the remaining alternatives under /i. Tests in tests/unit/trdd-doctor.test.ts: (a) lowercase verb resolved → no warn, (b) "RESOLVED:" → warns, (c) lowercase "execution complete" → warns. Only (a) was neuter-verified (reverting the change reds it); (b) and (c) can fail by construction but were not neuter-run.
- Corpus STALE-COLUMN delta: none (only SBJRNYYY, unchanged), measured with the worktree's scripts/trddgrep.mjs at d9567f8e8 plus the change. A zero delta was expected because TRDD-RB72KQI2's triggering wording had already been reworded at 4f6db82e2.
- Found, not fixed: the ✅ alternatives can never match — the leading \b needs a word character immediately before ✅. Pre-existing; fixing it would enable a warning that has never fired, so it needs its own card and corpus delta.
- tests/unit/pillar-grep-cli.test.ts has 2 failures unrelated to this change: its live-corpus pins expect 0 ERROR rows and 0 STALE-COLUMN rows, and it receives MANDATE-FORGED on 2JGN9GC8, JLA4OG1M, 0F5OXA7Y, KU4SI6MQ (cards from 2026-10-08) and STALE-COLUMN on SBJRNYYY (STATE edited 2026-10-09). The installed trddgrep reads the main checkout's lib, so a worktree run cannot test this change there.
- A stash entry named "4pd-agent-a7c1" (this change, created for the neuter) remains in the shared stash list; the git safety guard blocked dropping it. Do not `git stash pop` without naming an entry.
- Verified on main at 076bf6a0a by the orchestrator: tests/unit/trdd-doctor.test.ts 146/146 pass; tsc --noEmit and eslint . --quiet clean; trddgrep validate shows one STALE-COLUMN (SBJRNYYY) and no finding on this card.

## Acceptance
- [x] lowercase verb "resolved" in an open card STATE no longer triggers STALE-COLUMN
- [x] status-shaped RESOLVED still triggers it
- [x] corpus before/after STALE-COLUMN delta recorded

## Approval log

- 2026-10-16T17:23:40+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-16T17:39:25+0200 — COMPLETE by main-agent@ai-maestro. fix merged and verified on main at 076bf6a0a.
