---
trdd-id: OCVO05B4
title: Owner ruling on whether headless mode must require the owner sudo token
column: todo
status: tasked
created: 2026-10-17T15:38:38+0200
updated: 2026-10-17T15:38:38+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: spike
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T15:38:38+0200
---

# Owner ruling on whether headless mode must require the owner sudo token

Full mode requires the system owner to present a fresh X-Sudo-Token (re-entered governance password) on every strict route. In headless mode the in-table paths of the 18 non-delegated strict rows (11 c + 7 b; for DELETE and PATCH /api/agents/[id] only the soft and non-exec halves, the other halves are delegated) never required the owner sudo token (a pre-existing gap; the router says "Headless has no sudo"). TRDD-HGE9T6VT increment A (85d71e123) preserved that by passing the owner through its gate; it did not create it. The routes headless delegates to full-mode handlers DO require the token (tests/unit/headless-hard-delete-requires-sudo.test.ts, cemetery purge). Measure first whether a sudo token can be minted in headless mode: if a mint path already works there, option (b) is mostly wiring, not a build. Question for the owner: (a) accept that headless owners bypass sudo (headless is an API-only, host-local mode), or (b) build a headless sudo issuance path so the owner path matches full mode. TRDD-HGE9T6VT's parity test (box 6) lists the owner sudo path as a known exception pointing here. Record the owner's answer verbatim, then move this card to complete.

## Approval log

- 2026-10-17T15:38:38+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
