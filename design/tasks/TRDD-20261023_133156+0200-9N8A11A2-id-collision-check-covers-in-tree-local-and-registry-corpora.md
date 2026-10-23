---
trdd-id: 9N8A11A2
title: Id-collision check covers in-tree LOCAL and registry corpora (defect a)
column: blocked
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-23T13:42:13+0200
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
approval-datetime: 2026-10-23T13:31:56+0200
parent-trdd: 7KY62GNB
blocked-by: [3Z8RW9PB]
pre-block-column: todo
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ 3Z8RW9PB
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
---

# Id-collision check covers in-tree LOCAL and registry corpora (defect a)

## Problem

`collisionRoots()` scans this project's three roots + the registry, and KEEPS the legacy slug-dir root while it holds cards (31 today, §9 M13)

## Acceptance

- [ ] a fixture id present only in `<repo>/.claude/local/design` makes `new` re-roll, and so does one present only in the legacy slug-dir root
- [ ] a neuter (old root list) reddens

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C3. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:27+0200 — column → blocked. ordered after its blockers per plan §7
