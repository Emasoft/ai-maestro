---
trdd-id: D4F0E2S4
title: trddgrep new writes mandated-by none at a none floor while the overlay rule names self
column: backburner
status: tasked
created: 2026-10-22T20:36:51+0200
updated: 2026-10-22T20:36:51+0200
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
approval-datetime: 2026-10-22T20:36:51+0200
---

# trddgrep new writes mandated-by none at a none floor while the overlay rule names self

## Problem

- lib/trdd-create.ts:360 writes the line mandated-by with the raw value of opts.authorAuthority. A mandate at the none floor therefore gets the literal word none. On 2026-10-22 trddgrep new produced card TRDD-9ND9EDCP with min-approval-requirement none and mandated-by none.
- The overlay rule rules/aimaestro/aimaestro-trdd-approval.md line 280 defines mandated-by as the TITLE whose authority pre-approves it, with self at the none floor.
- The evaluators accept both spellings and treat self as none (rank 0): lib/trdd-doctor.ts:1449 (AUTHORITY_RANK of by, mapping self to none), lib/trdd-edit-guard.ts:296-300, lib/trdd-watchdog.ts:311,337,374. Both reduce to rank 0, so no MANDATE-FORGED or MANDATE-UNKNOWN-AUTHORITY finding fires on either (doctor lines 1452-1467). The doctor comment at trdd-doctor.ts:1507 says self is not a legal FLOOR value, only a mandated-by synonym.
- trddgrep set refuses to write mandated-by (approval fields are tool-owned), which is correct.
- Census, command: for v in none self; do grep -lE "^mandated-by: $v[[:space:]]*$" design/tasks/*.md design/proposals/*.md | wc -l; done. Result: mandated-by none = 103 cards, mandated-by self = 19 cards (design/tasks plus design/proposals, 2026-10-22).

## Question

1. Which spelling is canonical at the none floor: none (what the tool writes) or self (what the overlay prose names)?
2. Is the fix in lib/trdd-create.ts (emit self when the authority is none) or in the overlay prose (document none as legal)?
3. Does the invariant check accept both? Per the reads above yes (self maps to none before the rank lookup); confirm with a test on both spellings.

## Acceptance

- [ ] Canonical spelling decided, with the deciding source cited.
- [ ] Tool or prose fixed to match.
- [ ] Invariant check tested on both spellings, with a recorded neuter run.
- [ ] Existing cards carrying the non-canonical value counted (baseline 103 none, 19 self on 2026-10-22).

## Approval log

- 2026-10-22T20:36:51+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
