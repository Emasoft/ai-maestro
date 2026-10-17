---
trdd-id: RBIN12ZM
title: Owner rulings for ZD9R8LEF on the agent CLI session cookie and the canonical amp-aid scripts
column: todo
status: tasked
created: 2026-10-17T11:19:57+0200
updated: 2026-10-17T11:19:57+0200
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
approval-datetime: 2026-10-17T11:19:57+0200
---

# Owner rulings for ZD9R8LEF on the agent CLI session cookie and the canonical amp-aid scripts

Two owner decisions block TRDD-ZD9R8LEF (credentials on curl argv). (1) May the agent CLI (aimaestro-agent.sh family) send the human session cookie when no AID_AUTH is set? The janitor daemon runs aimaestro-agent.sh list and session command with no AID_AUTH and this host has a cli-session file, so a plain migration onto _aim_curl would likely make that unattended daemon act with the human credential (inferred, not run). Bearer-only means building a --bearer-only mode in _aim_curl; cookie allowed means no flag. (2) Which copy of the amp-*.sh and aid-*.sh scripts is canonical? They are the last scripts putting a credential on curl argv, and they do not source common.sh. Record each ruling verbatim here, then move this card to complete.

## Approval log

- 2026-10-17T11:19:57+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
