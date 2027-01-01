# AI Maestro Governance Model v3

## 4 Governance Titles

| Title | Description | Plugin | Kanban Access |
|-------|-------------|--------|---------------|
| **MANAGER** | Singleton. Full authority over all teams and agents. | ai-maestro-assistant-manager-agent | Can manage (secondary) |
| **CHIEF-OF-STAFF** | Leads a team. Manages membership, routes external messages. | ai-maestro-chief-of-staff | Can manage (secondary) |
| **ORCHESTRATOR** | Primary kanban manager. Direct MANAGER communication. Task distribution. | ai-maestro-orchestrator-agent | **Primary manager** |
| **MEMBER** | Default. Standard team member. Reports to Orchestrator. | (any role-plugin) | View only |

## Key Rules

1. **ALL teams are closed** — no "open" teams exist. External messages route through COS.
2. **Each agent belongs to at most ONE team** at a time.
3. **COS must have a team.** MANAGER is usually teamless but can join/leave freely.
4. **ORCHESTRATOR is a governance TITLE** — NOT a specialization/role-plugin. It IS a governance level alongside MANAGER, COS, and MEMBER.
5. **Team creation auto-creates COS** (every team must have one).
6. **Governance password required** for title changes and team creation.

## Messaging Rules

| From \ To | MANAGER | COS | ORCHESTRATOR | MEMBER |
|-----------|---------|-----|-------------|--------|
| **MANAGER** | — | Direct | Direct | Via COS |
| **COS** | Direct | — | Direct | Direct (own team) |
| **ORCHESTRATOR** | Direct | Direct | — | Direct (own team) |
| **MEMBER** | Via COS | Direct | Direct | Direct (teammates) |

## Kanban Authority

- **ORCHESTRATOR**: Creates tasks, assigns to agents, moves cards, archives done items. PRIMARY kanban manager.
- **COS**: Can manage kanban when Orchestrator is absent. SECONDARY.
- **MANAGER**: Can manage kanban for oversight. SECONDARY.
- **MEMBER**: View-only. Reports completion via `amp-task-done.sh` to Orchestrator.

## Task Workflow

1. MANAGER → COS: project requirements
2. COS → Architect: design request
3. Architect → ORCHESTRATOR: design doc + component list
4. ORCHESTRATOR creates kanban tasks, assigns to programmers
5. Programmer: clones repo, branches, implements, submits PR, reports `amp-task-done.sh`
6. ORCHESTRATOR moves card to Review, notifies Integrator
7. Integrator: reviews PR, merges, reports done
8. ORCHESTRATOR moves card to Done

## What Changed from v2

- **ADDED**: ORCHESTRATOR as 4th governance title (was just a specialization)
- **REMOVED**: "open" teams — all teams are closed
- **REMOVED**: multi-team membership — each agent in at most 1 team
- **CHANGED**: ORCHESTRATOR can message MANAGER directly (no COS relay needed)
- **CHANGED**: Team creation now requires GitHub Project link (optional but recommended)
- **ADDED**: `orchestratorId` field on Team type
