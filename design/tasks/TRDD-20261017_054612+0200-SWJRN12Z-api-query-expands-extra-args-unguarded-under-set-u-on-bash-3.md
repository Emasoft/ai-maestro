---
trdd-id: SWJRN12Z
title: api_query expands extra_args unguarded under set -u on bash 3.2
column: todo
status: tasked
created: 2026-10-17T05:46:12+0200
updated: 2026-10-17T06:16:25+0200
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
approval-datetime: 2026-10-17T05:46:12+0200
related: [ZD9R8LEF]
---

# api_query expands extra_args unguarded under set -u on bash 3.2

Related: ZD9R8LEF (split out of its follow-up 5).

## Approval log

- 2026-10-17T05:46:12+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

scripts/shell-helpers/common.sh api_query passes "${extra_args[@]}" to _aim_curl; under set -u on /bin/bash 3.2 an empty array aborts with "unbound variable" when a caller passes no extra args. Pre-existing (present before 956b10c34). Fix: use "${extra_args[@]+"${extra_args[@]}"}".

## Acceptance

- [ ] api_query with no extra args under set -u on /bin/bash 3.2 does not abort (test that fails with the old expansion)
