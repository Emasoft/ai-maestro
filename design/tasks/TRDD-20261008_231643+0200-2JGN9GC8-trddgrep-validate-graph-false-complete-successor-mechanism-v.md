---
trdd-id: 2JGN9GC8
title: trddgrep validate GRAPH-FALSE-COMPLETE successor mechanism via child-side declaration
column: backburner
status: tasked
created: 2026-10-08T23:16:43+0200
updated: 2026-10-09T05:26:06+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-08T23:16:43+0200
superseded-by: 
blocked-by: 
pre-block-column: backburner
unblock-when: [decision: the owner answers the sudo-gated mandate revocation (2JGN9GC8 stays manager-floor; the void self-mandate stays recorded until then)]
blocker-probe: grep -c mandate false design/tasks/TRDD-20261008_231643+0200-2JGN9GC8-trddgrep-validate-graph-false-complete-successor-mechanism-v.md
blocker-holds-if: not-match:^ALL-CLEAR$
---

# trddgrep validate GRAPH-FALSE-COMPLETE successor mechanism via child-side declaration

## Approval log

- 2026-10-08T23:16:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-09T05:26:06+0200 — column → backburner by main-agent@ai-maestro. Human-decision wait has no gating card — backburner + unblock-when decision: is the legal shape (blocked+prose was unparseable to the resolver; review F1)

## Problem

Successor of TRDD-0F5OXA7Y (superseded 2026-10-08): the review found the parent's proposed mechanism internally broken — (a) its 'field/STATE line' arm contradicted the 3P-ZON-07 freeze, and (b) the corrected 'STATE-line ONLY' arm is ALSO illegal: a new STATE line on a terminal card is a body edit outside the freeze's enumerated exceptions (closing edit, append-only Approval log, archive-as-itself, falsely-contradicting-line removal), so a validator keyed on it could never see the declaration on the five live frozen janitor-board cases (SLFMG704, EQ792YPX, ULEGRT01, PH8SAQKS, K60FT7PJ).
CHILD-SIDE mechanism: the open children are editable (not frozen) — teach the validator to read a successor-of declaration from the OPEN CHILD's fields (e.g. the child names its frozen parent + successor-work kind in its own frontmatter or STATE), so a terminal parent with a declared open child exits clean while undeclared open children still warn. The parent-side STATE-line arm is DROPPED. Supersede-and-re-propose per review: this card is the manager-tier proposal; the void self-mandate on 0F5OXA7Y is retired by its superseded-by pointer.
validate on a completed parent whose open child carries the successor-of declaration exits clean; a completed parent with an UNDECLARED open child still warns (positive control); a card whose declaration names a parent that is NOT terminal warns (no decoration possible on live cards).
MED — softens GRAPH-FALSE-COMPLETE, so the undeclared-still-warns positive control is mandatory. min-approval-requirement: manager (governance-guard change, D3 floor); awaiting MANAGER/USER approval. Shared-file note: implementation touches scripts/trddgrep.mjs — sequence with 7P3K5H8B and SZZTVPJF.
- 2026-10-08T23:20:00+0200 — Authored as a manager-tier PROPOSAL (supersede-and-re-propose from TRDD-0F5OXA7Y per adversarial review finding 2). Awaiting MANAGER/USER.
## Approval log
## Estimated risk
## Verification
## Proposed fix
