# AMIA Governance Violations Fix Report

**Date**: 2026-03-27
**Commit**: `9f5a088` on `/tmp/ai-maestro-integrator-agent` (main branch)
**Files modified**: 23 across 10 skill directories

## Category D: COS Routing (8 violations + 15 additional D8 bulk fixes)

All `Recipient: orchestrator-amoa`, `Recipient: orchestrator-master`, and direct agent messaging (`implementer-1`, `agent-1`, `agent-2`, `conflict-resolver-agent`, `code-reviewer-1`) changed to `Recipient: amcos-main` with COS forwarding notes.

### Files fixed:

| Violation | File | Changes |
|-----------|------|---------|
| D1 | `amia-integration-protocols/references/ai-maestro-message-templates.md` | 12 Recipient fields (sections 2-5) |
| D2 | `amia-integration-protocols/references/edge-case-protocols.md` | Fallback reporting references |
| D3 | `amia-kanban-orchestration/references/ai-agent-vs-human-workflow-part2-workflows.md` | Handoff + escalation |
| D4 | `amia-kanban-orchestration/references/agent-assignment-via-board.md` | Assignment + reassignment notifications |
| D5 | `amia-kanban-orchestration/references/failure-scenarios.md` | Failure report JSON + 2 examples |
| D6 | `amia-kanban-orchestration/references/blocking-workflow.md` | Blocker notification + unblock notification |
| D7 | `amia-git-worktree-operations/references/removing-worktrees-part2-post-removal.md` | Agent notification |
| D8 | `amia-integration-protocols/references/phase-procedures.md` | orchestrator-amoa reference |
| D8 | `amia-tdd-enforcement/references/test-engineering.md` | 2 orchestrator-master references |
| D8 | `amia-kanban-orchestration/references/proactive-kanban-monitoring.md` | orchestrator-amoa reference |
| D8 | `amia-kanban-orchestration/references/op-poll-kanban-changes.md` | orchestrator-amoa reference |
| D8 | `amia-kanban-orchestration/references/ai-agent-vs-human-workflow-part1-fundamentals.md` | implementer-1 reference |
| D8 | `amia-release-management/references/op-execute-rollback.md` | orchestrator-amoa reference |
| D8 | `amia-release-management/references/op-escalate-release-blocker.md` | 2 orchestrator-amoa references |
| D8 | `amia-github-integration/references/api-operations.md` | orchestrator-master reference |
| D8 | `amia-github-projects-sync/references/skill-integrations.md` | orchestrator-master reference |
| D8 | `amia-github-projects-sync/references/detailed-guide.md` | orchestrator-master reference |
| D8 | `amia-github-pr-workflow/references/merge-failure-recovery.md` | 3 orchestrator-amoa references |
| D8 | `amia-code-review-patterns/references/detailed-guide.md` | 3 orchestrator-amoa references + 1 direct agent |
| D8 | `amia-code-review-patterns/references/op-merge-decision.md` | orchestrator-amoa reference |
| D8 | `amia-quality-gates/references/op-execute-post-merge-gate.md` | orchestrator-amoa reference |
| D8 | `amia-quality-gates/references/op-escalate-failure.md` | 3 orchestrator-amoa references |

## Category F: Delegated Authority (1 violation)

| Violation | File | Changes |
|-----------|------|---------|
| F1 | `amia-kanban-orchestration/references/status-transitions.md` | Replaced "No other agent or automation has this permission" (2 occurrences in 5.6a and 5.6b) with "These permissions are delegated by the COS/MANAGER as part of the INTEGRATOR's assigned role." Added delegation note to Key Rules section. |

## Verification

Post-fix grep confirmed zero remaining `Recipient.*orchestrator` or `"to": "orchestrator` patterns in the skills directory.
