---
trdd-id: SWJRN12Z
title: api_query expands extra_args unguarded under set -u on bash 3.2
column: complete
status: archived
created: 2026-10-17T05:46:12+0200
updated: 2026-10-17T06:45:30+0200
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
implementation-commits: [c65c34129]
---

# api_query expands extra_args unguarded under set -u on bash 3.2

Related: ZD9R8LEF (split out of its follow-up 5).

## Approval log

- 2026-10-17T05:46:12+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T06:45:30+0200 — COMPLETE by main-agent@ai-maestro. fixed in c65c34129; tests (v) and (w).

## Problem

scripts/shell-helpers/common.sh api_query passes "${extra_args[@]}" to _aim_curl; under set -u on /bin/bash 3.2 an empty array aborts with "unbound variable" when a caller passes no extra args. Pre-existing (present before 956b10c34). Fix: use "${extra_args[@]+"${extra_args[@]}"}".
Reproduced 2026-10-17: under /bin/bash 3.2.57 with set -u an empty "${a[@]}" aborts (unbound variable, rc 127) while the [@]+ form exits 0; the bash on PATH (5.3) does not abort. The expansion dates to 84383df2f (2025-12-13); the TRDD-FPE86FIF sweep (81fb5dc98) never touched common.sh. Line 651 is the only unguarded array expansion in common.sh.

## Acceptance

- [x] api_query with no extra args under set -u on /bin/bash 3.2 does not abort (test that fails with the old expansion) Done 2026-10-17: common.sh guarded; tests (v) (bash 3.2) and (w) (static, portable).
