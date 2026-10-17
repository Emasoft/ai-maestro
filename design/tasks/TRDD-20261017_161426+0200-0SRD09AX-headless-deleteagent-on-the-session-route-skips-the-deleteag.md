---
trdd-id: 0SRD09AX
title: Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)
column: testing
status: tasked
created: 2026-10-17T16:14:26+0200
updated: 2026-10-17T16:34:08+0200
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
implementation-commits: [9d3c4aff1]
---

# Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)

Found while measuring TRDD-FUAK2C18 (report reports/trdd-fuak2c18/20261017_161229+0200-measure.md). On DELETE /api/agents/[id]/session?deleteAgent=true, full mode runs requireSudoToken and then the DeleteAgent all-in-one pipeline (its own governance gates: team, self, folder and archive rules, owner sudo). Headless runs the central strict gate (delete-session) and then the service's Gate 0 with authorize('delete-agent') and a plain deleteAgent(), skipping the pipeline: the bypass the full-mode route itself documents as API2-CRIT-02 (route.ts ~189-200). Likely a DECISION divergence (inferred, not run) for callers that delete-session allows but the pipeline refuses, e.g. an own-team chief of staff, the agent itself, or the owner without a sudo token; and a correctness gap (no archive, no rollback). The parity test (tests/unit/headless-fullmode-strict-parity.test.ts) never drives this query. Plan: measure read-only which callers headless lets through that full mode refuses; if confirmed, delegate ?deleteAgent=true in headless to the full-mode handler, the pattern already used for hard DELETE /api/agents/[id]; add parity rows for it.

## Approval log

- 2026-10-17T16:14:26+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T16:34:08+0200 — column → testing. fix landed 9d3c4aff1; full suite and archive-content question open

## Measurement

- 2026-10-17 MEASURED (report reports/trdd-0srd09ax/20261017_161801+0200-measure.md, worker-run in a scratch copy): CONFIRMED and worse than inferred. Headless DELETE /api/agents/[id]/session?deleteAgent=true runs a plain HARD delete (deleteAgent(agentId, true)) for the owner WITHOUT sudo, for a MANAGER, and for an own-team CHIEF-OF-STAFF; full mode refuses all three. Self and MEMBER are refused in both. delegateNextRoute already serves hard DELETE /api/agents/[id] and fits this branch. Per the owner ruling recorded on TRDD-OCVO05B4 (maximum strictness), delegating to the full-mode handler is right even though it makes headless owner deletes on this path need a sudo token, which headless cannot yet mint: that availability gap is OCVO05B4's to close, and the security hole is closed first.

## Acceptance

- [x] Hole measured: headless hard-deleted for MANAGER, own-team COS and owner without sudo where full mode refuses (reports/trdd-0srd09ax/20261017_161801+0200-measure.md).
- [x] Delegation landed: ?deleteAgent=true goes to the full-mode route via delegateNextRoute (9d3c4aff1); session-only path unchanged and still gated.
- [x] Parity rows for ?deleteAgent=true plus a pin that the full-mode handler received deleteAgent=true (tests/unit/headless-fullmode-strict-parity.test.ts, 199/199 with the coverage test, orchestrator-run).
- [x] MANAGER and own-team COS refusal pinned by the real DeleteAgent soft-only guard: tests/unit/delete-agent-soft-only.test.ts (8/8, orchestrator-run 2026-10-17); this card's parity rows alone do not pin it because DeleteAgent is mocked there.
- [x] Consumers grepped: no caller of deleteAgent=true and no parser of the old {success, deleted, sessionKilled} body in scripts/ or the plugin caches (.sh/.py/.ts/.js/.mjs).
- [ ] Full suite green on HEAD after 9d3c4aff1 (only the known pre-existing failures).
- [ ] Residual risk decided: whether the cemetery archive written before deletion captures the ~/agents/<name>/ folder contents; if not, this headless path is now an irreversible folder delete (owner plus sudo only, blocked until TRDD-OCVO05B4).
