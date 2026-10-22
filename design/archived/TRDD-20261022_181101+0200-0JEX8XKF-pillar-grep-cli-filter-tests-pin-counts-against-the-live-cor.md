---
trdd-id: 0JEX8XKF
title: pillar-grep-cli filter tests pin counts against the live corpus and fail
column: cancelled
status: archived
created: 2026-10-22T18:11:01+0200
updated: 2026-10-22T20:30:36+0200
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
approval-datetime: 2026-10-22T18:11:01+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# pillar-grep-cli filter tests pin counts against the live corpus and fail

## Problem

Run 2026-10-22 of bash scripts/with-node.sh npx vitest run tests/unit/pillar-grep-cli.test.ts: 2 failed, 56 passed (58). Full output: docs_dev/20261022_180938+0200-pillar-grep-cli-run.txt. Both failures are in the describe "trddgrep validate — --min-severity and --rule actually filter" (assertion near tests/unit/pillar-grep-cli.test.ts:389). (1) "--min-severity error prints nothing (0 ERROR rows); --min-severity warn prints EXACTLY the five WARN rows in CLI order" - AssertionError: expected stdout to be empty, received 5 ERROR MANDATE-FORGED rows (cards 2JGN9GC8, JLA4OG1M, 41M8XTVK in design/tasks; 0F5OXA7Y, KU4SI6MQ in design/archived). (2) "--rule STALE-COLUMN prints exactly the 0 STALE-COLUMN findings and exits 0 (a filter matching nothing)" - received a WARN STALE-COLUMN row for SBJRNYYY. Cause: the tests pin counts against the LIVE design corpus (the test comment says to re-measure and re-pin when the corpus moves), so they fail whenever unrelated cards carry findings; the code under test is not shown wrong.

## Proposed fix

Run the filter tests against a fixture corpus (temp --design-dir with seeded cards: one ERROR, one WARN) instead of live design/, so expectations cannot drift.

## Acceptance

- [ ] both tests use a fixture design dir and pass regardless of live corpus findings
- [ ] a neuter run (disable the --min-severity filter in trddgrep) is recorded and reddens the fixture test
- [ ] full tests/unit/pillar-grep-cli.test.ts green

## Approval log

- 2026-10-22T18:11:01+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-22 — DUPLICATE of TRDD-VM3ZHVO5, which owns the fix (older, approved, branch decided 2026-10-20). The fixture-corpus approach proposed here conflicts with the deliberate live-corpus choice in the test block comment (tests/unit/pillar-grep-cli.test.ts lines ~355-357) and with VM3ZHVO5 decided fix. Cancelled in favour of VM3ZHVO5.
- 2026-10-22 — ARGUMENT PRESERVED: a live-corpus pin turns the suite red on every unrelated card edit. NOTE: the current red rows are MANDATE-FORGED, which VM3ZHVO5 routes to TRDD-D5Z6B91H, so the root cause may sit there and with the pending ruling on TRDD-NFJILSTT.
- 2026-10-22T20:30:36+0200 — CANCELLED by main-agent@ai-maestro. duplicate of TRDD-VM3ZHVO5, which owns the fix.
