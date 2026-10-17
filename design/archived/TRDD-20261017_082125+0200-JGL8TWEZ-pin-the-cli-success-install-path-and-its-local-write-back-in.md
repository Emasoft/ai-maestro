---
trdd-id: JGL8TWEZ
title: Pin the CLI-success install path and its local write-back in g11
column: complete
status: archived
created: 2026-10-17T08:21:25+0200
updated: 2026-10-17T08:27:38+0200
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
implementation-commits: [263346661]
---

# Pin the CLI-success install path and its local write-back in g11

Follow-up from TRDD-5B6U24CY (complete). tests/integration/createagent-g11-r17-core.test.ts now pins a successful R17 core install, but only through InstallElement's direct-write FALLBACK (services/element-management-service.ts ~:997-1014): child_process is mocked, so `claude plugin install` fails and the install step writes enabledPlugins with updateJson. The CLI-SUCCESS path is uncovered, including the belt-and-braces write-back for local claude installs (from ~:1015, end not read; the SCEN-012 comment calls it the R17.1/R17.6 guard).

## Acceptance

- [x] a g11 case makes the mocked CLI install SUCCEED and asserts the plugin is enabled afterwards
- [x] a case where the CLI reports success but leaves the entry absent, asserting the local write-back adds it (neuter: removing the write-back turns it red)
- (split out 2026-10-17: sharing the in-memory fs fixture between g08 and g11 is its own card, TRDD-KI3CTIF8)
- [x] neuters recorded

## Approval log

- 2026-10-17T08:21:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T08:21:32+0200 — PROVENANCE (main-agent@ai-maestro): TRDD-5B6U24CY is archived and immutable, so its review record lives here. That card's work passed adversarial review forks although its column jumped todo to complete: reviews of 007c1abc9 and the worker brief, of 3e2f3fcda, and of a3eee3fb0 with the closure 977586627. The closing review flagged the new g11 case's docstring as overstating G11 attribution (reworded in the test file) and raised the two items this card owns.
- 2026-10-17T08:27:37+0200 — closed by main-agent@ai-maestro. 263346661 adds two g11 cases on the CLI-success branch (CLI call execFileAsync at services/element-management-service.ts:982): A, the mocked CLI enables the plugin; B, it reports success but writes no entry and the local-claude write-back (:1016 onward) must add it after the CLI returned. Orchestrator rerun: 6 passed, 0 G11 WARN. Neuters: write-back branch disabled (main-agent rerun, :1016 made 'false &&', file restored via backup, git diff clean): only B red; CLI failing (worker-run): A and B red. LIMIT: CreateAgent does not surface InstallElement's EXE lines, so A's marker key proves the mocked CLI ran, not by itself that the fallback was skipped; A's title says 'no fallback'.
- 2026-10-17T08:27:38+0200 — COMPLETE by main-agent@ai-maestro. archived as complete (from column todo).
