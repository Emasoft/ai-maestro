---
trdd-id: 0F5OXA7Y
title: trddgrep validate GRAPH-FALSE-COMPLETE should tolerate superseded parents and recorded successor work
column: blocked
status: tasked
created: 2026-10-08T22:19:10+0200
updated: 2026-10-08T22:40:49+0200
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
approval-datetime: 2026-10-08T22:19:10+0200
blocked-by: MANAGER approval of the manager-tier re-tiering (softens the GRAPH-FALSE-COMPLETE guard; D3 floor)
pre-block-column: backburner
---

# trddgrep validate GRAPH-FALSE-COMPLETE should tolerate superseded parents and recorded successor work

## Problem
GRAPH-FALSE-COMPLETE is raised from the frozen parent's frontmatter, so child-side repairs cannot clear it: five janitor-board cases (SLFMG704, EQ792YPX, ULEGRT01, PH8SAQKS, K60FT7PJ) with real open children. Terminal cards are frozen (3P-ZON-07) - reopening a completed parent to silence a warning would misstate history.

## Proposed fix
(1) A superseded parent tolerates open children (supersession deliberately leaves work behind). (2) A completed parent may declare open children as successor work via a validator-recognised STATE line ONLY — never a frontmatter field, because the terminal-freeze rule (3P-ZON-07) makes the frozen parent's frontmatter permanently uneditable, and a validator keyed on a field it can never carry would warn forever. The STATE block is the card's append-only growth surface, which the freeze preserves. Review finding 2026-10-08: the card's original 'field or STATE line' arm contradicted the very freeze rule it cites.

## Verification
validate on a superseded card with open children exits clean; a completed card with the successor-work declaration and open children exits clean; a completed card with undeclared open children still warns.

## Estimated risk
MED - softens an existing guard; needs a positive control that the undeclared case still warns.

## Approval log

- 2026-10-08T22:19:10+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-08T22:40:00+0200 — RE-TIERED to manager (was none, self-mandated): the change softens the GRAPH-FALSE-COMPLETE governance guard, which the D3 objective floor maps to manager. The prior self-mandate is void — a mandate that fails the authority ladder is a forged approval (aimaestro-trdd-approval Part D4). Moved to design/proposals/ as a proposal; awaiting MANAGER/USER.
