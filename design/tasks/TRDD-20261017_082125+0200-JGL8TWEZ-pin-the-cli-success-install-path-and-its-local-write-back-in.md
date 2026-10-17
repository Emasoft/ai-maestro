---
trdd-id: JGL8TWEZ
title: Pin the CLI-success install path and its local write-back in g11, and share the fs fixture
column: todo
status: tasked
created: 2026-10-17T08:21:25+0200
updated: 2026-10-17T08:21:32+0200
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
approval-datetime: 2026-10-17T08:21:25+0200
---

# Pin the CLI-success install path and its local write-back in g11, and share the fs fixture

Follow-up from TRDD-5B6U24CY (complete). tests/integration/createagent-g11-r17-core.test.ts now pins a successful R17 core install, but only through InstallElement's direct-write FALLBACK (services/element-management-service.ts ~:997-1014): child_process is mocked, so `claude plugin install` fails and the install step writes enabledPlugins with updateJson. The CLI-SUCCESS path is uncovered, including the belt-and-braces write-back for local claude installs (~:1015-1030, the SCEN-012 comment calls it the R17.1/R17.6 guard). Also: the in-memory fs fixture (~70 lines) now exists twice, in g08 (f081750af) and g11 (3e2f3fcda), and will drift.

## Acceptance

- [ ] a g11 case makes the mocked CLI install SUCCEED and asserts the plugin is enabled afterwards
- [ ] a case where the CLI reports success but leaves the entry absent, asserting the local write-back adds it (neuter: removing the write-back turns it red)
- [ ] the in-memory fs fixture is shared by g08 and g11 from one helper under tests/, both files still pass
- [ ] neuters recorded

## Approval log

- 2026-10-17T08:21:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T08:21:32+0200 — PROVENANCE (main-agent@ai-maestro): TRDD-5B6U24CY is archived and immutable, so its review record lives here. That card's work passed adversarial review forks although its column jumped todo to complete: reviews of 007c1abc9 and the worker brief, of 3e2f3fcda, and of a3eee3fb0 with the closure 977586627. The closing review flagged the new g11 case's docstring as overstating G11 attribution (reworded in the test file) and raised the two items this card owns.
