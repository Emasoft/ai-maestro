---
trdd-id: AHJWYJD9
title: Assert that g11 production calls go through the execFile promisify.custom stub
column: complete
status: archived
created: 2026-10-17T08:32:36+0200
updated: 2026-10-17T08:34:04+0200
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
approval-datetime: 2026-10-17T08:32:36+0200
implementation-commits: [bf29429d2]
---

# Assert that g11 production calls go through the execFile promisify.custom stub

Found by review of bb3d2d5de. tests/integration/createagent-g11-r17-core.test.ts gives its execFile stub a [promisify.custom] form so production (promisify(execFile), services/element-management-service.ts:43) resolves { stdout, stderr } as with the real execFile. Nothing tests that: removing the custom property leaves all 6 cases green, because production takes the same branch either way. The shape guards a future change that reads result.stdout. Deferred from the bb3d2d5de round by choice (it changes no outcome today), not forced by any review limit.

## Acceptance

- [x] in a CLI-success case, assert the vi.fn callback form of execFile was NOT called directly (production must go through the promisify.custom form)
- [x] neuter: deleting the custom property turns that assertion red; restore green
- [x] the other g11 cases still pass

## Approval log

- 2026-10-17T08:32:36+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T08:34:03+0200 — closed by main-agent@ai-maestro. bf29429d2: case A asserts the execFile callback form saw no core-plugin install call. Orchestrator rerun: 6 passed, 0 G11 WARN. Neuter worker-run only (deleting the promisify.custom property reddened only case A; restored by fastedit undo), not rerun by main-agent.
- 2026-10-17T08:34:04+0200 — COMPLETE by main-agent@ai-maestro. archived as complete (from column todo).
