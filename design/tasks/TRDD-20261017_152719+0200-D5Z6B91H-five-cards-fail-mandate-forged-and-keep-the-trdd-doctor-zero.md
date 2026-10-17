---
trdd-id: D5Z6B91H
title: Five cards fail MANDATE-FORGED and keep the trdd-doctor zero-ERROR test red
column: todo
status: tasked
created: 2026-10-17T15:27:19+0200
updated: 2026-10-17T15:29:48+0200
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
approval-datetime: 2026-10-17T15:27:19+0200
---

# Five cards fail MANDATE-FORGED and keep the trdd-doctor zero-ERROR test red

trddgrep validate on 2026-10-17 reports exactly 5 ERROR findings, all MANDATE-FORGED: 0F5OXA7Y, 2JGN9GC8, 41M8XTVK, JLA4OG1M, KU4SI6MQ. They make tests/unit/trdd-doctor.test.ts 'design/ has zero ERROR-level findings' fail at HEAD (confirmed on a clean HEAD worktree during TRDD-HGE9T6VT), so that gate is permanently red and therefore ignored. MANDATE-FORGED means a card claims mandate: true whose issuer title is below its min-approval-requirement (rule aimaestro-trdd-approval D4 step 3). Per card: read the finding and ask the MANAGER (or the owner) whether the mandate is real or forged; act only on that answer, through the tools. Never edit approval fields by hand. Done when trddgrep validate reports 0 ERROR and the test is green.

## Approval log

- 2026-10-17T15:27:19+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

- 2026-10-17 correction (review of b4cbad47f): revoking a mandate is the watchdog's or an approver's act, not an author's, and no tool here has a revoke verb, so do NOT set mandate false or move a card yourself. Per card, record the finding and ask the MANAGER (or the owner: 41M8XTVK already carries open owner questions) which way to settle it; act only on that answer, through trddgrep/aimaestro-trdd.sh. (A raise of min-approval-requirement to manager was tried and reverted: it voided this card's own tool-written self-mandate and made it a sixth MANDATE-FORGED error.)
