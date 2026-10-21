---
trdd-id: LTAYAD2P
title: A relative AIM_PILLAR_INDEX_DIR silently degrades trddgrep to the walk and crashes the reaper with exit 1
column: backburner
status: tasked
created: 2026-10-22T00:16:58+0200
updated: 2026-10-22T00:17:12+0200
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
approval-datetime: 2026-10-22T00:16:58+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# A relative AIM_PILLAR_INDEX_DIR silently degrades trddgrep to the walk and crashes the reaper with exit 1

Measured 2026-10-22: with AIM_PILLAR_INDEX_DIR=rel/x, trddgrep next prints a one-line warning, walks, and exits 0; the reaper throws uncaught and exits 1 (a findings code) with a stack trace. A misconfigured override is a could-not-run condition: both must exit 2 with the one-line message. The walk fallback is for a failing native module, not for a bad setting.

## Approval log

- 2026-10-22T00:16:58+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
