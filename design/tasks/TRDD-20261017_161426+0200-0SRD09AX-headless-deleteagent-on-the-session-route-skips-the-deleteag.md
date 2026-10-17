---
trdd-id: 0SRD09AX
title: Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)
column: todo
status: tasked
created: 2026-10-17T16:14:26+0200
updated: 2026-10-17T16:24:05+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T16:14:26+0200
---

# Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)

Found while measuring TRDD-FUAK2C18 (report reports/trdd-fuak2c18/20261017_161229+0200-measure.md). On DELETE /api/agents/[id]/session?deleteAgent=true, full mode runs requireSudoToken and then the DeleteAgent all-in-one pipeline (its own governance gates: team, self, folder and archive rules, owner sudo). Headless runs the central strict gate (delete-session) and then the service's Gate 0 with authorize('delete-agent') and a plain deleteAgent(), skipping the pipeline: the bypass the full-mode route itself documents as API2-CRIT-02 (route.ts ~189-200). Likely a DECISION divergence (inferred, not run) for callers that delete-session allows but the pipeline refuses, e.g. an own-team chief of staff, the agent itself, or the owner without a sudo token; and a correctness gap (no archive, no rollback). The parity test (tests/unit/headless-fullmode-strict-parity.test.ts) never drives this query. Plan: measure read-only which callers headless lets through that full mode refuses; if confirmed, delegate ?deleteAgent=true in headless to the full-mode handler, the pattern already used for hard DELETE /api/agents/[id]; add parity rows for it.

## Approval log

- 2026-10-17T16:14:26+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Measurement

- 2026-10-17 MEASURED (report reports/trdd-0srd09ax/20261017_161801+0200-measure.md, worker-run in a scratch copy): CONFIRMED and worse than inferred. Headless DELETE /api/agents/[id]/session?deleteAgent=true runs a plain HARD delete (deleteAgent(agentId, true)) for the owner WITHOUT sudo, for a MANAGER, and for an own-team CHIEF-OF-STAFF; full mode refuses all three. Self and MEMBER are refused in both. delegateNextRoute already serves hard DELETE /api/agents/[id] and fits this branch. Per the owner ruling recorded on TRDD-OCVO05B4 (maximum strictness), delegating to the full-mode handler is right even though it makes headless owner deletes on this path need a sudo token, which headless cannot yet mint: that availability gap is OCVO05B4's to close, and the security hole is closed first.
