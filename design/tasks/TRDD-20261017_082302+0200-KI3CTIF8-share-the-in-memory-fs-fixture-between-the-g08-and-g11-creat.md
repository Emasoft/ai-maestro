---
trdd-id: KI3CTIF8
title: Share the in-memory fs fixture between the g08 and g11 CreateAgent tests
column: backburner
status: tasked
created: 2026-10-17T08:23:02+0200
updated: 2026-10-17T08:31:56+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: refactor
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T08:23:02+0200
---

# Share the in-memory fs fixture between the g08 and g11 CreateAgent tests

Split out of TRDD-JGL8TWEZ on review: an in-memory fs fixture (about 70 lines: files/dirs maps, a write recorder, ENOENT for absence, sync and promises variants) now exists twice, in tests/integration/createagent-g08-cross-client.test.ts (f081750af) and tests/integration/createagent-g11-r17-core.test.ts (3e2f3fcda), and the two copies will drift. A drift risk, not a defect.

## Acceptance

- [ ] one helper under tests/ provides the fixture and both files use it
- [ ] g08 and g11 still pass, and each still shows a neuter going red
- [ ] g11 also carries a CLI-success harness since 263346661 (runWithCliSuccess and the beforeEach restore of the failing execFile stub; the promisify.custom shape was added in bb3d2d5de); include it in the shared helper if it is reused elsewhere, or record why not
- [ ] carry the review notes on bb3d2d5de into the helper: (a) the promisify.custom shape is untested — removing it leaves all 6 g11 cases green; assert in the CLI-success case that the vi.fn callback form was NOT called, and neuter by deleting the custom property; (b) the hoisted vi.mock('child_process') factory reads the module-scope const failingCli, safe only because the factory runs lazily — move it into vi.hoisted or the factory; (c) a stub must be installed BEFORE importing the service, because production captures promisify(execFile) at module load (services/element-management-service.ts:43)

## Approval log

- 2026-10-17T08:23:02+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
