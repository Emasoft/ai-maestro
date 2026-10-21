---
trdd-id: YQLAKLD9
title: realpath-only LOCAL write refusal is silent untested and unreachable from a spawned CLI
column: backburner
status: tasked
created: 2026-10-21T23:34:38+0200
updated: 2026-10-21T23:35:55+0200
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
approval-datetime: 2026-10-21T23:34:38+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# realpath-only LOCAL write refusal is silent untested and unreachable from a spawned CLI

The realpath-only LOCAL write refusal lives in the CLIs, is silent (bare exit 2, no 'refusing <verb>' line), is untested, and is unreachable from a spawned CLI. Move a writable: false flag into findDesignRoot's result so in-process callers inherit it, add a refusal message, and neuter-test both refusal sites. Follow-up of TRDD-18X03E6N.

## Approval log

- 2026-10-21T23:34:38+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
