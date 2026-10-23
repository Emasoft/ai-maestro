---
trdd-id: 98SYFA1K
title: Align the ai-maestro server LOCAL roots and conversationSlug to the slug rule
column: backburner
status: tasked
created: 2026-10-23T16:22:43+0200
updated: 2026-10-23T18:27:12+0200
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
approval-datetime: 2026-10-23T16:22:43+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# Align the ai-maestro server LOCAL roots and conversationSlug to the slug rule

## Problem

The ai-maestro server still has LOCAL-root and slug code that disagrees with the decided layout (LOCAL cards in ~/.claude/projects/<slug>/design/). Until this card lands the server may not list LOCAL cards in the slug folder, including those D2 (TRDD-7N3XAFKS) moves there; D2 does not wait on this card unless D2's server-listing box finds the server lists in-tree LOCAL cards today (decided 2026-10-23).

## Scope (ai-maestro code)

First measure which roots the installed ai-maestro trddgrep reads. Then align lib/pillar scope and reader code and lib/trdd-create.ts to the slug LOCAL root. Includes a MEASURED defect: lib/claude-conversation.ts:119 conversationSlug replaces only the slash character, so for any project whose path holds an underscore, a space or a dot (every .claude/worktrees/* session) it computes a slug folder that does not exist. Fix it to the one rule [^A-Za-z0-9] replaced by a dash, and test it with all three characters. Also: tests/unit/pillar-kinds.test.ts still imports isUserCorpusPath, which breaks when C4 YBJCY913 retires it (Step 8 repoint).

## Acceptance

- [ ] The roots the installed trddgrep reads are measured and recorded here.
- [ ] conversationSlug gives the existing slug folder for a path holding an underscore, a path holding a space and a path holding a dot, each tested.
- [ ] lib/trdd-create.ts and the lib/pillar scope code agree on the slug LOCAL root.
- [ ] tests/unit/pillar-kinds.test.ts no longer imports isUserCorpusPath.

## Approval log

- 2026-10-23T16:22:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
