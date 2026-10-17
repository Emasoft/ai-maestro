---
trdd-id: GC4O5WTR
title: Widen the common.sh empty-array test to unquoted and slice expansions
column: backburner
status: tasked
created: 2026-10-17T06:47:03+0200
updated: 2026-10-17T06:47:22+0200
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
approval-datetime: 2026-10-17T06:47:03+0200
related: SWJRN12Z
---

# Widen the common.sh empty-array test to unquoted and slice expansions

## Approval log

- 2026-10-17T06:47:03+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

- TRDD-SWJRN12Z (fixed in c65c34129) added test (w) in tests/unit/cli-secrets-off-argv.test.ts, described as the portable guard against bash 3.2 aborting on an empty array under set -u. Its matcher only sees the QUOTED form "${name[@]}"; unquoted ${name[@]} and slice "${name[@]:1}" abort the same way and are invisible to it.
- Measured 2026-10-17: scripts/shell-helpers/common.sh has no unquoted or slice array expansion today, so nothing is broken; the gap is that a future one would pass (w).
- Also unrecorded on the frozen SWJRN12Z card: its neuters N1/N2 were run by the worker, not re-run by the orchestrator (the orchestrator re-ran only the green 28/28).

## Acceptance

- [ ] Test (w) flags unquoted ${a[@]} and slice "${a[@]:N}" as well as the quoted form, with a positive control for each in (w2), and still passes on common.sh.
- [ ] A neuter adding one unquoted and one slice expansion to common.sh turns (w) red.
