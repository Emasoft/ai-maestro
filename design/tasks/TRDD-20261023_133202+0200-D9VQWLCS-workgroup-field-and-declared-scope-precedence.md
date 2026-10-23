---
trdd-id: D9VQWLCS
title: workgroup field and declared-scope precedence
column: todo
status: tasked
created: 2026-10-23T13:32:02+0200
updated: 2026-10-23T17:26:35+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T13:32:02+0200
parent-trdd: 7KY62GNB
blocked-by: []
pre-block-column: 
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ YBJCY913
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
---

# workgroup field and declared-scope precedence

## Problem

mint `--scope`/`--workgroup`; one shared scope module `$P/src/lib/pillar/scope.ts` (with the `WORKGROUP_REQUIRED_SINCE` constant, DD8); the lint renames/additions of §5.1 including `WORKGROUP-NAME-INVALID` (Q9); the SAME change in ai-maestro's server `lib/pillar` copy in the same release window, or that copy removed first (§5.5)

## Acceptance

- [ ] a fixture matrix (declared × path × absent) gives the DD8 verdicts
- [ ] each new lint has a seeded violation in every shape the corpus uses and a neuter
- [ ] the server doctor and the plugin doctor give the same SCOPE verdicts on one fixture corpus

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C5. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] the DD8 path rows include `~/.claude/projects/<slug>/design` to local, with a neuter that removes that branch (kinds.ts:432 at 8cf05ee); no row encodes `<project>/.claude/local/design` to local, which TRDD-SQG3WBX8 retires (added 2026-10-23 by the supervising session)

## Approval log

- 2026-10-23T13:32:02+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:28+0200 — column → blocked. ordered after its blockers per plan §7
- 2026-10-23T17:10:51+0200 — column → todo by main-agent@ai-maestro. blocker YBJCY913 is complete Cleared blocked-by (all blockers terminal).
