---
trdd-id: HMV9YD6B
title: Owner rulings on the 8 NEEDS-OWNER route reads left open by TRDD-91TLL7DW
column: proposal
status: proposed
created: 2026-10-17T02:11:41+0200
updated: 2026-10-17T02:18:16+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: audit
min-approval-requirement: user
scope: project
project-id: ai-maestro
approved: false
priority: 1
severity: high
labels: [security, agent-auth, owner-decision]
external-refs: [TRDD-91TLL7DW]
---

# Owner rulings on the 8 NEEDS-OWNER route reads left open by TRDD-91TLL7DW

## Decision needed

Owner rulings, copied verbatim from the last acceptance box of TRDD-91TLL7DW (the 8 items the audit left unchanged):

- public agent address lists

1. Are agent address lists public? `GET /api/agents/[id]/amp/addresses[/[address]]` and `.../email/addresses[/[address]]`
   (4 handlers + 4 headless twins) call no auth helper at all in full mode, so a forged `Bearer aim_tk_...` reads them.
- unauthenticated GET metadata, session and skills/settings

2. Should `GET /api/agents/[id]/metadata`, `GET /api/agents/[id]/session` and `GET /api/agents/[id]/skills/settings`
   (and headless twins) require an authenticated caller like `GET /api/agents/[id]` does (CC-GOV-008)? They have no auth call.
- unauthenticated GET v1 governance requests

3. `GET /api/v1/governance/requests` lists cross-host governance requests with no authentication in the handler; intended?
- who may change or delete a meeting

4. Who may modify or delete a meeting? `PATCH/DELETE /api/meetings/[id]` pass no caller to the service, so any
   authenticated agent can change any meeting (headless: only the router-wide gate). Not agent-id-from-request, found on the way.
- deleting a webhook with no creator and unauthenticated GET webhook

5. `DELETE /api/webhooks/[id]` binds to `createdBy` only `if webhook.createdBy` is set; may an agent delete a legacy
   webhook that has no creator? And `GET /api/webhooks/[id]` has no auth call.
- what register-peer and exchange-peers verify

6. `POST /api/hosts/register-peer` and `exchange-peers` call no auth helper and are not in the middleware whitelist; I
   labelled them mesh-bootstrap from their doc comment and did not read what registerPeer verifies — confirm.
- whether the fleet-monitor reads full, prompt, queue and metrics stay open to every agent

7. Should `GET /api/agents/[id]/{full,prompt,queue,metrics}` stay readable by every authenticated agent (the route
   comments call them the fleet-monitor surface; the queue holds queued command text)? Recorded as AUTH-READ-OPEN.
- whether a MANAGER should be able to read another agent's chat transcript

8. The chat fix is stricter than the monitor reads: a MANAGER can no longer read another agent's chat transcript (same as
   /api/conversations/parse already was). If a monitor needs that, it needs its own decided action.

Where they appear: items 1-3 are the NEEDS-OWNER rows of REVIEWED_UNBOUND in tests/helpers/agent-id-binding-scan.ts (and in tests/security/agent-id-binding-inventory.snap.txt); item 7's routes (agents/[id]/full, prompt, queue, metrics) are in that ledger as AUTH-READ-OPEN, so ruling them closed means binding them; items 4-6 and 8 are not agent-id-addressed reads and are described only in the worker report, archived to reports_dev/workers/20261007_063549-91TLL7DW.md (gitignored; its NEEDS OWNER section is copied into this card above so the decision does not depend on it), section NEEDS OWNER.

## Why it matters

TRDD-91TLL7DW cannot close until these are ruled. Items 1-3 are reachable today with any credential-shaped header in full mode, which has no semantic credential gate (TRDD-8J8J174D); item 4 lets any authenticated agent change or delete any meeting. A ruling that closes a read means binding those routes, which is follow-up work on TRDD-91TLL7DW.
Item 4 is verified (2026-10-17, code read) and filed as its own bug, TRDD-58HZDO77, because an open write is a defect whatever the exact policy; the ruling here only picks who besides the owner may edit a meeting.

## Acceptance

- [ ] Ruling recorded for: public agent address lists
- [ ] Ruling recorded for: unauthenticated GET metadata, session and skills/settings
- [ ] Ruling recorded for: unauthenticated GET v1 governance requests
- [ ] Ruling recorded for: who may change or delete a meeting
- [ ] Ruling recorded for: deleting a webhook with no creator and unauthenticated GET webhook
- [ ] Ruling recorded for: what register-peer and exchange-peers verify
- [ ] Ruling recorded for: whether the fleet-monitor reads full, prompt, queue and metrics stay open to every agent
- [ ] Ruling recorded for: whether a MANAGER should be able to read another agent's chat transcript

## Approval log
- 2026-10-17T02:18:15+0200 — NOTE: the item-4 claim was confirmed by reading app/api/meetings/[id]/route.ts and services/messages-service.ts; see TRDD-58HZDO77.
