---
trdd-id: 4PDRRODA
title: STALE-COLUMN regex matches the verb resolved in technical prose
column: todo
status: tasked
created: 2026-10-16T17:23:40+0200
updated: 2026-10-16T17:23:40+0200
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
---

# STALE-COLUMN regex matches the verb resolved in technical prose

## Problem
lib/trdd-doctor.ts STATE_READS_DONE is /\b(RESOLVED|EXECUTION COMPLETE|check-mark emoji (DONE|COMPLETE|SHIPPED)|DEPLOYED + LIVE-VERIFIED)\b/i, tested on the first 1200 characters after a card STATE heading. The /i flag turns the status keyword RESOLVED into the ordinary verb: on 2026-10-16 the open card TRDD-RB72KQI2 got WARN STALE-COLUMN (STATE block reads as finished) because its STATE said "proves HOME resolved to the fake" (match at offset 882, measured with the rule own regex). Any open card whose STATE says e.g. "the import resolved to the mock" gets the same unexplained warning, and a warning that is always present stops being read.

## Proposed fix
Match status-shaped forms only: uppercase-only RESOLVED (drop /i for that alternative), or anchor to status phrases such as "RESOLVED:" / "Status: resolved". Keep the other alternatives behaviour.

## Verification
A unit test with an open card whose STATE contains lowercase "resolved" as a verb asserts no STALE-COLUMN; a test with "RESOLVED:" still warns; a neuter run (restore /i) reddens the first test. Run trddgrep validate on the corpus before and after and list every STALE-COLUMN finding that appears or disappears.

## Notes
Found by the review of commit 4f6db82e2 (TRDD-RB72KQI2), where the card was reworded instead; that rewording fixed one card only. Changing a lint rule changes findings corpus-wide, so it is its own change.

## Acceptance
- [ ] lowercase verb "resolved" in an open card STATE no longer triggers STALE-COLUMN
- [ ] status-shaped RESOLVED still triggers it
- [ ] corpus before/after STALE-COLUMN delta recorded

## Approval log

- 2026-10-16T17:23:40+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
