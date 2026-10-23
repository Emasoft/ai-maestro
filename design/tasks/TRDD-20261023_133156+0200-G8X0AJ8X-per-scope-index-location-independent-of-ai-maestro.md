---
trdd-id: G8X0AJ8X
title: Per-scope index location independent of ai-maestro
column: todo
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-23T13:32:39+0200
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
derived: true
derived-kind: eht
npt: []
eht: []
---

# Per-scope index location independent of ai-maestro

## Problem

pillarIndexDirFor; drop the two rungs and both overrides (DD4); nested `*` gitignore; unwritable → warn + walk; re-point the 4 callers; `index-verify --all` over the registry

## Acceptance

- [ ] fixture: the PROJECT/LOCAL index lands in `.claude/local/pillar-index/` and `git status --porcelain --ignored` shows it ignored
- [ ] the USER index lands in `~/.claude/3-pillars/pillar-index/` under a redirected HOME
- [ ] nothing is created under `~/.aimaestro` or `~/.cache`
- [ ] a neuter (restore the `~/.aimaestro` rung) reddens a test named for it

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C1. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
