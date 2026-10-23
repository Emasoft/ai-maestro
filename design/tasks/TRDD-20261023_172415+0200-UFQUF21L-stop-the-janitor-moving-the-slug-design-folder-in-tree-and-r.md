---
trdd-id: UFQUF21L
title: Stop the janitor moving the slug design folder in-tree and read LOCAL cards from the slug folder
column: blocked
status: tasked
created: 2026-10-23T17:24:15+0200
updated: 2026-10-23T17:24:40+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T17:24:15+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
blocked-by: ["decision: user-go-ahead-to-file-the-janitor-issue"]
unblock-when: [decision:user-go-ahead-to-file-the-janitor-issue]
blocker-probe: sh -c "n=$(gh issue list --repo Emasoft/ai-maestro-janitor --state all --search \"TRDD-UFQUF21L in:body\" --json number --jq length 2>/dev/null); [ \"${n:-0}\" -ge 1 ] 2>/dev/null && echo FILED || echo NOT-FILED"
blocker-holds-if: not-match:^FILED$
pre-block-column: todo
---

# Stop the janitor moving the slug design folder in-tree and read LOCAL cards from the slug folder

## Problem
Measured in janitor 3.8.13: `_migrate_local_design` (`scripts/hooks/on-session-start-trdd-state.py:149-237`) moves
`~/.claude/projects/<slug>/design` into `<project>/.claude/local/design` at every SessionStart when the in-tree folder
holds no `TRDD-*.md`; otherwise it logs a DRIFT "human must resolve" line at every session (no done-marker exists;
the `MOVED-TO.txt` it writes is never read). `trdd_common.py` `local_design_root` returns the in-tree folder,
`design_roots()` and `trdd_files()` read it, and `ensure_local_design` scaffolds it. Under the 2026-10-23 USER ruling
LOCAL cards live in the slug folder. Once the plugin change C1 (TRDD-G8X0AJ8X) is published, LOCAL cards are written
to the slug folder and the next SessionStart moves them back in-tree. So this change must ship and be installed before
that publish.
## Scope
Janitor code, in the janitor repository (Emasoft/ai-maestro-janitor), requested through an issue filed there; this card
tracks it. The janitor rule-TEXT deltas stay on C9 (TRDD-B3X4SE8A). Implemented in the janitor repository by its
maintainer; this card is written only by the supervising ai-maestro session.
## Acceptance
- [ ] an issue is filed on Emasoft/ai-maestro-janitor naming the four readers above with file:line at 3.8.13, and its number is recorded here
- [ ] the janitor release that carries the change is named here, and at that tag `_migrate_local_design` no longer moves the slug folder in-tree (code read at the tag)
- [ ] at that tag `local_design_root` resolves `~/.claude/projects/<slug>/design` (code read at the tag)
- [ ] measured on a scratch project: LOCAL cards in the slug folder, with an empty in-tree folder, stay in place across a SessionStart
- [ ] that release is installed at user scope on this machine before the plugin publish that makes C1 live

## Approval log

- 2026-10-23T17:24:15+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
