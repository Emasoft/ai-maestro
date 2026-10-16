---
trdd-id: 481D40WN
title: A seven-hour production outage raised no alert in any heartbeat
column: todo
status: tasked
created: 2026-10-16T20:01:45+0200
updated: 2026-10-16T20:03:16+0200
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
approval-datetime: 2026-10-16T20:01:45+0200
---

# A seven-hour production outage raised no alert in any heartbeat

2026-10-16: the ai-maestro server crash-looped from 12:41 to 19:59 (pm2 restart_time 1555, exit 1, GET /api/sessions unanswered) and no janitor heartbeat or watchdog drift line reported it; the same heartbeats did surface memory use of unrelated processes (git fsck, fsearch). The liveness seam exists (TRDD-P7RPOR5O, ~/.aimaestro/server-liveness.json). Open questions: who reads that file and on what cadence, why a stale or absent liveness file produced no drift line, and whether the check belongs in this repo or in the janitor (then an issue on Emasoft/ai-maestro-janitor). Acceptance: a stopped or crash-looping server produces a drift line within one heartbeat, proven by a test that stops the server.

## Approval log

- 2026-10-16T20:01:45+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Acceptance

- [ ] which repo owns the check is decided (ai-maestro or janitor), with an issue filed if janitor
- [ ] a stopped or crash-looping server produces a drift line within one heartbeat, proven by a test that stops the server
- [ ] liveness probes and docs use an authenticated or auth-free check on 127.0.0.1 (CLAUDE.md's 'GET /api/sessions returns the agent list' now gets 401 unauthenticated)
