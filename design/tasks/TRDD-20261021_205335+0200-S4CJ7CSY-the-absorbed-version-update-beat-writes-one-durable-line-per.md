---
trdd-id: S4CJ7CSY
title: the absorbed version-update beat writes one durable line per run with installed and published version
column: backburner
status: tasked
created: 2026-10-21T20:53:35+0200
updated: 2026-10-21T20:54:53+0200
current-owner: user
created-by: user
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: user
mandate: true
mandated-by: none
approved: true
approval-judge: user
approval-datetime: 2026-10-21T20:53:35+0200
---

# the absorbed version-update beat writes one durable line per run with installed and published version

## Approval log

- 2026-10-21T20:53:35+0200 — MANDATE issued by user (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

Measured 2026-10-21. The absorbed version-update step (services/auto-update-service.ts lines 623-663) records each run only as an entry with an outcome (updated, already-current or failed) and a message, appended to lastRunSummary. That list is a 200-entry ring shared with every other auto-update lane (lib/auto-update-settings.ts line 239), so a busy host evicts the version-update history, and no entry carries the installed or the published janitor version. The janitor asked for a durable per-run record so it can tell, after the fact, whether the server actually ran the chore and what it found.

## Proposed fix

Append one line per run of the version-update step to a dedicated append-only log under the server state dir: ISO timestamp, outcome, installed janitor version before the run, installed version after, published version seen in the marketplace, and whether a version-update request flag was consumed. Never truncate in place; rotate by size into a dated sibling file. Write it from the same place stampChoreRun is called, so the log and the chore stamp cannot disagree.

## Acceptance

- [ ] one line appears per absorbed version-update run, carrying timestamp, outcome, installed-before, installed-after, published version and request-consumed
- [ ] a test drives the step with a stubbed ChangePlugin and asserts the line, with a recorded neuter run
- [x] the card id is sent to the janitor session
