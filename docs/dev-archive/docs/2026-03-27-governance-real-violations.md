# Governance Real Violations — Deduplicated from 4 LLM Audit Reports

**Date**: 2026-03-27
**Source reports**: INTEGRATOR, ARCHITECT, PROGRAMMER, ASSISTANT-MANAGER
**Method**: Manual triage filtering known false positives and overzealous LLM interpretations

---

## FALSE POSITIVE PATTERNS DISCARDED

The following patterns were bulk-discarded from hundreds of flagged items:

1. **Gemini over-applying "COS needs MANAGER approval for agent ops" to ALL technical work** — Gemini flagged every `npm publish`, `git worktree create`, `chmod`, `npm version`, module design, SOLID principle application, etc. as "agent creation/destruction" violations. These are **normal technical tasks** a MEMBER agent performs as part of assigned work. The governance rule about "agent creation/destruction/transfer/assign/remove" refers to **AI agent lifecycle management**, not running shell commands or writing code. **~150+ false positives discarded from ARCHITECT and INTEGRATOR reports.**

2. **PROGRAMMER reporting to orchestrator is ALLOWED** — All 7 Gemini violations in the PROGRAMMER report claim that reporting completion, proposing improvements, reporting blockers, requesting clarification, etc. to the orchestrator violates governance. These are all normal MEMBER workflow communications. **7 false positives discarded.**

3. **`amaa-main` is the ARCHITECT's own agent name** — Gemini flagged the ARCHITECT identifying itself as `amaa-main` as "implying a manager role." This is simply the agent's own name. **3 false positives discarded.**

4. **Internal memory/CozoDB implementation details** — Low-severity internal consistency notes about file-based vs CozoDB memory in ASSISTANT-MANAGER. Not governance violations. **~10 false positives discarded.**

5. **Operational detail assumptions** — Dozens of LOW severity items where Gemini says "this operational detail is not directly covered by the spec." Not a violation — specs don't need to enumerate every possible operational detail. **~30+ false positives discarded.**

---

## REAL VIOLATIONS

### Category A: ASSISTANT-MANAGER (AMAMA) Claims to Create Teams (USER-ONLY)

**Violation**: MANAGER claims ability to create teams via `POST /api/teams`. Per governance spec, ONLY the user can create or delete teams.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| A1 | `amama-amcos-coordination/SKILL.md` | "Create Teams/Agents" section | Remove team creation from MANAGER capabilities. MANAGER can REQUEST team creation from user, not perform it directly. |
| A2 | `amama-amcos-coordination/references/creating-amcos-procedure.md` | Overview + Key Principles + Steps 2, 3 + Success Criteria | Rewrite: "Only AMAMA can create teams" → "Only the USER can create teams. AMAMA requests team creation from the user." Remove all `POST /api/teams` instructions as AMAMA-initiated actions. |
| A3 | `amama-amcos-coordination/references/workflow-checklists.md` | "Creating New Team" + "Assigning COS Role" checklists | Change from "Create AI Maestro team" to "Request user to create team via dashboard" |
| A4 | `amama-amcos-coordination/references/success-criteria.md` | Success checklists | Change "Team created" and "COS role assigned" success items to indicate user performed these actions |
| A5 | `amama-amcos-coordination/references/spawn-failure-recovery.md` | COS Assignment Failure Recovery + Decision Tree + Examples | Remove AMAMA's ability to "Create/fix team, RETRY" or "RETRY COS assignment." Replace with "Escalate to user for team creation/COS assignment." |

### Category B: ASSISTANT-MANAGER (AMAMA) Claims to Assign/Remove COS (USER-ONLY)

**Violation**: MANAGER claims ability to assign/unassign COS via `PATCH /api/teams/{id}/chief-of-staff`. Per governance spec, ONLY the user can create, assign, delete, transfer, or remove the title of a CHIEF-OF-STAFF.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| B1 | `amama-amcos-coordination/references/creating-amcos-instance.md` | "How to Assign the COS Role" + "Unassigning COS" | Remove all COS assignment/unassignment API calls. Replace with "Request user to assign/remove COS via dashboard." |
| B2 | `amama-amcos-coordination/references/creating-amcos-procedure.md` | Step 3: COS Assignment | Remove PATCH COS assignment. Add "Notify user that COS assignment is needed." |
| B3 | `amama-approval-workflows/references/governance-request-types.md` | Types 3 (assign-cos) and 4 (remove-cos) | Mark these request types as USER-ONLY. AMAMA can receive and forward user's decision but cannot approve/execute. |
| B4 | `amama-approval-workflows/references/rule-14-enforcement.md` | assign-cos and remove-cos in mapping | Mark as USER-ONLY operations, not MANAGER-approvable. |
| B5 | `amama-amcos-coordination/references/workflow-examples.md` | Example 5: COS Role Assignment Failure | Change recovery from "retry COS assignment" to "ask user to retry via dashboard" |

### Category C: ASSISTANT-MANAGER (AMAMA) Self-Restricts Messaging to Specialists (WRONG)

**Violation**: MANAGER's own skills claim "AMAMA never contacts specialists directly" and "All specialist routing goes through AMCOS." Per governance spec, the MANAGER is the ONLY agent that can send/receive messages to/from EVERY other agent (no restrictions). This self-imposed restriction is WRONG.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| C1 | `amama-role-routing/SKILL.md` | Overview + Instructions + Routing targets + Example 1 | Remove "AMAMA never contacts specialists directly." AMAMA CAN message any agent. Routing via AMCOS is a *preference* for delegation, not a *restriction*. |
| C2 | `amama-role-routing/references/routing-rules.md` | IMPORTANT section + All AMAA/AMOA/AMIA routing rules | Remove "AMAMA never communicates directly with specialist agents." Change "send to AMCOS for X delegation" to "send to AMCOS for delegation (or directly if urgent)." |
| C3 | `amama-role-routing/references/governance-and-specializations.md` | Communication Hierarchy + CRITICAL section | Remove "AMAA, AMOA, and AMIA do NOT communicate directly with AMAMA." MANAGER has unrestricted messaging. |
| C4 | `amama-user-communication/references/handoff-protocol.md` | Step 3 | Change "Send via AI Maestro message to AMCOS" to allow direct specialist contact when needed. |
| C5 | `amama-user-communication/references/response-templates.md` | "Routing to: <SPECIALIST> (via AMCOS)" | Change template to not mandate COS routing for all cases. |
| C6 | `amama-user-communication/references/workflow-examples.md` | Workflow 1: "Routing to AMCOS, which will coordinate with Orchestrator" | Allow direct routing option. |

### Category D: INTEGRATOR (AMIA) Sends Direct Messages to Orchestrator/Other Agents (Should Route via COS)

**Violation**: INTEGRATOR (MEMBER in closed team) sends messages directly to `orchestrator-master` and to other agents like `implementer-1`, `agent-2`, etc. Per governance spec, normal agents in closed teams can only message agents in their own team. Messages to MANAGER must be routed via COS.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| D1 | `amia-integration-protocols/references/ai-maestro-message-templates.md` | ALL templates (status reports, blocker escalation, PR review, merge approved/rejected, release ready, task delegation to sub-agents) | Change all `to: "orchestrator-amoa"` and `to: "orchestrator-master"` to route via COS. Change sub-agent delegation to go through COS. |
| D2 | `amia-integration-protocols/references/edge-case-protocols.md` | Fallback Reporting | Remove direct notification to Orchestrator/AMAMA. Route through COS. |
| D3 | `amia-kanban-orchestration/references/ai-agent-vs-human-workflow-part2-workflows.md` | AI to AI Handoff + Escalation Process | Change direct messaging to `implementer-2` and `orchestrator-master` to route via COS. |
| D4 | `amia-kanban-orchestration/references/agent-assignment-via-board.md` | Assignment Notification + Reassignment Notification | Change direct messages to `implementer-1`, `agent-1`, `agent-2` to route via COS. |
| D5 | `amia-kanban-orchestration/references/failure-scenarios.md` | Examples 1 & 2 | Change direct notifications to arbitrary agents to route via COS. |
| D6 | `amia-kanban-orchestration/references/blocking-workflow.md` | Marking as Blocked + Resolving Blockers | Change direct notification to orchestrator-master to route via COS. |
| D7 | `amia-git-worktree-operations/references/removing-worktrees-part2-post-removal.md` | Step 4: Update Agent Assignments | Change direct notification to arbitrary agents to route via COS. |
| D8 | Multiple `amia-*` skill files | Various locations where `to: "orchestrator-master"` appears | Bulk fix: replace all direct orchestrator messaging with COS routing. |

### Category E: ARCHITECT (AMAA) Sends Direct Messages to Sub-Agents (Should Route via COS)

**Violation**: ARCHITECT (MEMBER in closed team) sends messages directly to sub-agents like `amaa-api-researcher` and `amaa-documentation-writer`. Per governance spec, normal agents in closed teams can only message agents within their own team, and must route through COS for anything outside.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| E1 | `amaa-design-communication-patterns/references/edge-case-protocols.md` | 3.2 Research Agent Unresponsive + 3.3 Documentation Agent Timeout | Change direct sub-agent messaging to route via COS. If sub-agents are within the same closed team, this may be acceptable — verify team membership. |
| E2 | `amaa-design-communication-patterns-ops/references/edge-case-protocols.md` | Same sections (duplicate -ops variant) | Same fix as E1. |
| E3 | `amaa-session-memory/references/record-keeping-formats.md` | Session State Tracking | "sub_agents" array tracking implies ARCHITECT spawns/manages sub-agents. If these are Claude Code Task subagents (not AI Maestro agents), this is fine. If they are AI Maestro agents, ARCHITECT cannot create them. Clarify in docs. |

### Category F: INTEGRATOR (AMIA) Kanban Status Control Without Proper Authorization

**Violation**: INTEGRATOR claims exclusive authority to move kanban cards between statuses (AI Review → Human Review, AI Review → Merge/Release) with "No other agent or automation has this permission." This is an operational governance decision that should be documented as delegated authority from COS/MANAGER, not self-claimed.

| # | File | Location | Fix Needed |
|---|------|----------|------------|
| F1 | `amia-kanban-orchestration/references/status-transitions.md` | "Who Can Move" permission matrix + AI Review transitions | Add note: "These permissions are delegated by the COS/MANAGER as part of the INTEGRATOR's assigned role." Remove absolute phrasing like "No other agent has this permission." |

---

## SUMMARY

| Category | Count | Severity | Agent |
|----------|-------|----------|-------|
| A: AMAMA creates teams | 5 | HIGH | ASSISTANT-MANAGER |
| B: AMAMA assigns/removes COS | 5 | HIGH | ASSISTANT-MANAGER |
| C: AMAMA self-restricts messaging | 6 | HIGH | ASSISTANT-MANAGER |
| D: AMIA direct messaging bypass | 8 | HIGH | INTEGRATOR |
| E: AMAA direct sub-agent messaging | 3 | MEDIUM | ARCHITECT |
| F: AMIA self-claimed kanban authority | 1 | MEDIUM | INTEGRATOR |
| **TOTAL** | **28** | | |

### By Plugin Repo Needing Fixes

| Repo | Violations | Categories |
|------|-----------|------------|
| `ai-maestro-assistant-manager-agent` | 16 | A, B, C |
| `ai-maestro-integrator-agent` | 9 | D, F |
| `ai-maestro-architect-agent` | 3 | E |
| `ai-maestro-programmer-agent` | 0 | (all false positives) |
