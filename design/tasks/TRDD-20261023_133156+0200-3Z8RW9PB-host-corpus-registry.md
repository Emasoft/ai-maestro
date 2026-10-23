---
trdd-id: 3Z8RW9PB
title: Host corpus registry
column: blocked
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-23T13:42:12+0200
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
blocked-by: [G8X0AJ8X]
pre-block-column: todo
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ G8X0AJ8X
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
---

# Host corpus registry

## Problem

`~/.claude/3-pillars/corpora.json`; a corpus is appended (tmp+rename under a lockfile) the first time any invocation sees it, the only read-path write; `missing` is marked lazily, only by write verbs and `index-verify`, reads report a vanished corpus on stderr and write nothing (DD12); `env` lines

## Acceptance

- [ ] two fixture corpora both appear after one run each
- [ ] a removed one shows `missing` after a write verb or `index-verify`, not absent, and a read-only verb leaves the registry byte-identical
- [ ] a neuter (skip the append) reddens

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C2. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:26+0200 — column → blocked. ordered after its blockers per plan §7
