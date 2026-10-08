---
trdd-id: KU4SI6MQ
title: Adopt the trddgrep fix row in governance-trdd-kanban.md
column: blocked
status: tasked
created: 2026-10-08T22:19:24+0200
updated: 2026-10-08T22:40:57+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: docs
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-08T22:19:24+0200
blocked-by: MANAGER approval of the manager-tier re-tiering (edits the shipped governance rule file; D3 floor)
pre-block-column: backburner
---

# Adopt the trddgrep fix row in governance-trdd-kanban.md

## Problem
The shipped governance rule governance-trdd-kanban.md lacks the trddgrep fix row; a local copy that has it gets reverted on the next rule update. Moved from Emasoft/ai-maestro-janitor#312 (the janitor does not ship that rule file).

## Proposed fix
Add to the trddgrep verb table: | fix | repairs ALL findings on ONE target (fix <id> or fix --path <file>; --dry-run first); corpus-wide batch repair is yarn trdd:fix | W |

## Verification
The row is present in the shipped rule file and survives a rule re-push; trddgrep lint stays clean.

## Estimated risk
LOW - docs-only rule addition.

## Approval log

- 2026-10-08T22:19:24+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-08T22:42:00+0200 — RE-TIERED to manager (was none, self-mandated): the change edits the shipped governance rule file governance-trdd-kanban.md, which the D3 objective floor maps to manager (SILVER PRRD / governance file). The prior self-mandate is void (Part D4 forged-approval rule). Blocked on that approval.
