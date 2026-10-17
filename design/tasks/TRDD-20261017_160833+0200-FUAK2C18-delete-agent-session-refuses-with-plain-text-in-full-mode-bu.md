---
trdd-id: FUAK2C18
title: DELETE agent session refuses with plain text in full mode but an error code in headless
column: todo
status: tasked
created: 2026-10-17T16:08:33+0200
updated: 2026-10-17T16:08:33+0200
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
approval-datetime: 2026-10-17T16:08:33+0200
---

# DELETE agent session refuses with plain text in full mode but an error code in headless

Found by the TRDD-HGE9T6VT parity test (tests/unit/headless-fullmode-strict-parity.test.ts, table UNEXPECTED_CATEGORY_DIVERGENCES; report reports/trdd-hge9t6vt/20261017_160652+0200-box6-fixforward.md). For DELETE /api/agents/[id]/session, callers CHIEF-OF-STAFF of another team, AUTONOMOUS and MEMBER: both modes refuse (same decision), but full mode answers 403 with an inline English message and no error code, while headless answers 403 aid_title_forbidden from the central strict gate. A client branching on the error code behaves differently by mode. Fix shape: make the full-mode route return the structured {error: aid_title_forbidden, message} the strict table defines (the code is the stronger contract), then delete those 3 rows from the table. The other 4 rows in that table (PATCH /api/agents/[id] rows 151/152, AUTONOMOUS and MEMBER) belong to HGE9T6VT increment B, not here. Done when the 3 rows are gone and the parity test is green.

## Approval log

- 2026-10-17T16:08:33+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
