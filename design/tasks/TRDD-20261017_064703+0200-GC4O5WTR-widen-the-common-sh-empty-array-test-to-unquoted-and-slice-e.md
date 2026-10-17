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
related: [SWJRN12Z]
---

# Widen the common.sh empty-array test to unquoted and slice expansions

## Approval log

- 2026-10-17T06:47:03+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

- TRDD-SWJRN12Z (fixed in c65c34129) added test (w) in tests/unit/cli-secrets-off-argv.test.ts, described as the portable guard against bash 3.2 aborting on an empty array under set -u. Its matcher only saw the QUOTED form "${name[@]}". Measured 2026-10-17 under /bin/bash 3.2.57: unquoted ${a[@]} and both ${a[*]} and "${a[*]}" abort the same way; the slice forms (quoted or unquoted, any offset), the length form and the :- default do not.
- common.sh has none of the aborting forms today (checked by the widened (w)), so nothing is broken; the gap was that a future one would pass (w).
- Also unrecorded on the frozen SWJRN12Z card: its neuters N1/N2 were run by the worker, not re-run by the orchestrator (the orchestrator re-ran only the green 28/28).

## Acceptance

- [x] Test (w) flags unquoted ${a[@]} and both [*] forms as well as the quoted form, ignores guarded forms and slices (which do not abort), with a positive control for each in (w2), and passes on common.sh.
- [x] A neuter adding one unquoted [@] and one quoted [*] expansion to common.sh turns (w) red.
