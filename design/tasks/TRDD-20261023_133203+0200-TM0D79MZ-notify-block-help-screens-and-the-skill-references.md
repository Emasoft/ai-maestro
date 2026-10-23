---
trdd-id: TM0D79MZ
title: NOTIFY block, help screens, and the skill references
column: blocked
status: tasked
created: 2026-10-23T13:32:03+0200
updated: 2026-10-23T13:42:17+0200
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
approval-datetime: 2026-10-23T13:32:03+0200
parent-trdd: 7KY62GNB
blocked-by: [D9VQWLCS, GJ8BIJDJ]
pre-block-column: todo
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ D9VQWLCS GJ8BIJDJ
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
---

# NOTIFY block, help screens, and the skill references

## Problem

§5.1 block and porcelain form; the help text of the 4 tools; the plugin own NEW skill with §6.1 references and checklists (plugin code, help text and the new skill are not blocked by ruling 3 and ship with the plugin)

## Acceptance

- [ ] every write verb prints the block
- [ ] a card with `min-approval-requirement: none` prints no judge line
- [ ] a neuter dropping the workgroup line reddens
- [ ] help-text diff reviewed

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C8. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T13:32:03+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:30+0200 — column → blocked. ordered after its blockers per plan §7
