---
trdd-id: S4CJ7CSY
title: the absorbed version-update beat writes one durable line per run with installed and published version
column: backburner
status: tasked
created: 2026-10-21T20:53:35+0200
updated: 2026-10-21T20:56:17+0200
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
- 2026-10-21T20:56:16+0200 — ORIGIN: the request came from the ai-maestro-janitor session (the server should write one durable line per run of its absorbed version-update beat: timestamp, outcome, installed version, published version). The orchestrator filed it under plan Step 0b of TRDD-7KY62GNB, which the USER approved; the USER did not review this card. created-by user and the MANDATE line above are what trddgrep new --author user writes, not a USER decision on this card. Body corrected the same day after review: scope narrowed to the four requested fields, unmeasured claims labelled.

## Problem

Measured 2026-10-21. The absorbed version-update step (services/auto-update-service.ts lines 623-663) records each run only as an entry with an outcome (updated, already-current or failed) and a message, appended to lastRunSummary. That list is a 200-entry ring (lib/auto-update-settings.ts line 239) that the master-toggle auto-update lane also writes; whether other lanes write it was not checked. Inferred, not measured: on a host with many update candidates per tick, older version-update entries are pushed out of the ring. The success and already-current entries carry no installed or published janitor version (the failure entry carries the raw error, not inspected). The step also calls stampChoreRun, which leaves a last-run stamp, so the gap is per-run history with version fields, not proof that the chore ran at all.

## Proposed fix

Required (the janitor's request): append one durable line per run of the version-update step carrying timestamp, outcome, installed janitor version and published janitor version. Suggested, not required: an installed-before and installed-after pair, whether a version-update request flag was consumed, a dedicated append-only file under the server state dir with size rotation, and writing it next to the stampChoreRun call. Reading the published version may need a marketplace read the step does not do today; cost and locking to be checked when implementing.

## Acceptance

- [ ] one line appears per absorbed version-update run, carrying timestamp, outcome, installed version and published version
- [ ] a test drives the step and asserts the line, with a recorded neuter run (a stubbed ChangePlugin is justified only because the real call updates the live janitor plugin)
- [x] the card id is sent to the janitor session
