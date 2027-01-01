# Orchestrator Role-Plugin (AMOA): Kanban Management Capabilities & Gaps

**Date:** 2026-03-28
**Investigated:** `/tmp/ai-maestro-orchestrator-agent/` (full plugin contents)
**Compared against:** AI Maestro `team-kanban` and `team-governance` skills

---

## 1. Executive Summary

The orchestrator role-plugin (AMOA) has a **comprehensive but partially outdated** kanban management system. It was designed around a **dual-system architecture** — its own GitHub Projects v2 management via Python scripts (`amoa_kanban_manager.py`) alongside the AI Maestro API (`team-kanban` skill). These two systems have **significant overlap and divergence** that creates confusion about which is the source of truth.

**Key finding:** The AMOA plugin knows about GitHub Projects v2 GraphQL but does NOT know about the AI Maestro `team-kanban` API (which acts as a GitHub Projects v2 proxy). The orchestrator uses its OWN scripts to manage GitHub Projects directly, bypassing AI Maestro's unified API layer.

---

## 2. What the Orchestrator Currently Knows

### 2.1 Task Creation and Assignment

**STRONG.** The orchestrator has detailed knowledge of:
- Task decomposition from design documents into assignable subtasks (skill: `amoa-orchestration-patterns`)
- Task complexity classification (reference: `task-complexity-classifier.md`)
- Agent selection by availability, skill match, and load balancing (references: `op-select-agent.md`, `agent-selection-guide.md`, `load-balancing.md`)
- Agent assignment via GitHub labels (`assign:<agent-name>`) (skill: `amoa-label-taxonomy`)
- Task-requirements-document format for each agent
- Dependency management: hard blocks, soft dependencies, circular detection (reference: `dependency-management.md`)
- Blocked task handling protocol (reference: `blocked-task-handling.md`)

**Scripts available:**
- `amoa_kanban_manager.py create-task` — creates GitHub issue with agent assignment
- `amoa_kanban_manager.py assign-task` — assigns via labels
- `amoa_kanban_manager.py notify-agent` — notifies agent via AI Maestro AMP
- `amoa_kanban_manager.py check-ready-tasks` — queries ready tasks
- `amoa_kanban_manager.py set-dependency` — sets task dependencies

### 2.2 Kanban Board Management

**STRONG but DUPLICATED.** The orchestrator has:
- Full 8-column system knowledge: Backlog → Todo → In Progress → AI Review → Human Review → Merge/Release → Done → Blocked
- Column code format rules (dashes, `status:` prefix labels, title case display)
- Safe column addition procedure via `gh-project-add-columns.py` (preserves existing option IDs)
- Pitfall documentation for `updateProjectV2Field` (replaces ALL options risk)
- GraphQL mutation reference (`github-projects-v2-graphql.md`)
- Board creation procedure (PROCEDURE 1 in `kanban-procedures.md`)
- Item movement between columns (PROCEDURE 3)
- Sync between labels and board state (PROCEDURE 4 via `amoa_sync_kanban.py`)

**Scripts available:**
- `amoa_kanban_manager.py update-status` — updates task status via labels
- `amoa_sync_kanban.py` — syncs label status with GitHub Project board
- `check-github-projects.py` — queries project board for pending items
- `gh-project-add-columns.py` — safely adds columns preserving assignments

### 2.3 Status Transitions

**STRONG.** Documented in `FULL_PROJECT_WORKFLOW.md`:
- Small tasks: In Progress → AI Review → Merge/Release → Done
- Big tasks: In Progress → AI Review → Human Review → Merge/Release → Done
- Blocked can be set from any column; task returns to previous column when unblocked
- Human Review is triggered via AMAMA (manager asks user to review)

### 2.4 Communication with Agents About Tasks

**STRONG.** Multiple layers:
- Message templates for all scenarios (skill: `amoa-messaging-templates`, 11+ template types)
- Task assignment messages via AMP (`agent-messaging` skill)
- ACK protocol with 5-minute timeout
- Status request protocol (polling every 10-15 min)
- Escalation chain: reminder → urgent → reassignment
- Agent state machine: Acknowledged → Active → Complete (with stall detection: No Progress → Stale → Unresponsive)
- Blocker reporting protocol with `type:blocker` issue creation
- Implementer interview protocol (pre-task and post-task verification)

### 2.5 PR Workflow

**MODERATE.** The orchestrator knows:
- Implementer creates PR after orchestrator approval (post-task interview APPROVED)
- PR review request sent to Integrator (AMIA) via AMP
- PR status tracked in kanban: `ai-review` → `human-review` → `merge-release` → `done`
- Failed PR handling: feedback to agent, move back to `in-progress`
- 4 verification loops before PR approval (reference: `verification-loops.md`)
- GitHub Actions integration for automated PR reviews (skill: `amoa-github-action-integration`)

**MISSING:**
- No knowledge of `gh pr create` command syntax for agents
- No feature branch naming convention enforced
- No PR body template enforcement (template exists in `TEAM_REGISTRY_SPECIFICATION.md` but not linked to PR workflow skill)
- No knowledge of `gh pr merge` or merge strategy (squash vs merge vs rebase)

---

## 3. What the Orchestrator Does NOT Know

### 3.1 AI Maestro `team-kanban` API (CRITICAL GAP)

The orchestrator plugin has **ZERO knowledge** of the AI Maestro `team-kanban` skill endpoints:

| AI Maestro API Endpoint | AMOA Knowledge |
|------------------------|----------------|
| `GET /api/teams/{id}/tasks` | **Unknown** — uses own `check-github-projects.py` instead |
| `POST /api/teams/{id}/tasks` | **Unknown** — uses own `amoa_kanban_manager.py create-task` |
| `PUT /api/teams/{id}/tasks/{taskId}` | **Unknown** — uses own `amoa_kanban_manager.py update-status` |
| `DELETE /api/teams/{id}/tasks/{taskId}` | **Unknown** |
| `GET /api/teams/{id}/kanban-config` | **Unknown** |
| `PUT /api/teams/{id}/kanban-config` | **Unknown** |
| `GET /api/teams/stats` | **Unknown** |
| `kanban-sync.py link/unlink/status` | **Unknown** |

**Impact:** The orchestrator manages GitHub Projects directly via `gh` CLI and its own Python scripts, completely bypassing the AI Maestro unified API layer. This means:
1. AI Maestro dashboard kanban board may show stale data
2. No server-side caching benefits
3. No auth header enforcement
4. Field mapping differences (the AI Maestro API uses `_` separators like `in_progress`, AMOA uses `-` separators like `in-progress`)

### 3.2 GitHub Projects v2 `gh project` CLI Commands (PARTIAL GAP)

The orchestrator knows GraphQL mutations but has limited knowledge of the newer `gh project` CLI:

| `gh project` Command | AMOA Knowledge |
|----------------------|----------------|
| `gh project create` | Referenced in procedure but no syntax details |
| `gh project item-edit` | Referenced in PROCEDURE 3 but no full example |
| `gh project item-list` | Not referenced |
| `gh project field-list` | Not referenced |
| `gh project item-add` | Not referenced |
| `gh project item-delete` | Not referenced |
| `gh project view` | Not referenced |
| `gh project list` | Not referenced |

The scripts use `gh api graphql` directly instead of the higher-level `gh project` commands.

### 3.3 Feature Branch Workflow (MISSING)

The orchestrator has NO skill or reference for:
- Feature branch naming convention (e.g., `feature/issue-42-auth-middleware`)
- Branch creation instructions for agents
- Branch-per-task enforcement
- Merge strategy selection (squash/merge/rebase)
- Branch cleanup after merge
- Conflict resolution protocol between agent branches

### 3.4 Repo Cloning/Setup for Team Members (MISSING)

The orchestrator assumes repos already exist and agents have access. It has NO procedures for:
- Cloning the repo for new team members
- Setting up agent working directories
- Configuring git identity per agent (commit message format exists but no setup procedure)
- SSH key management for repo access
- Fork-based workflow vs shared-repo workflow

### 3.5 GitHub Projects v2 Advanced Features (MISSING)

- **Iterations/Sprints:** No knowledge of GitHub Project iterations (sprint planning)
- **Custom fields beyond Status:** No management of Priority, Effort, or custom fields via Project API
- **Views:** No knowledge of GitHub Project views (board, table, roadmap)
- **Workflows/Automations:** No management of GitHub Project built-in automations (auto-close on Done is documented as a pitfall but not managed)
- **Project templates:** No project template creation or application

### 3.6 Column System Mismatch (CRITICAL)

**AMOA 8-column system:**
| Column | Code | Label |
|--------|------|-------|
| Backlog | `backlog` | `status:backlog` |
| Todo | `todo` | `status:todo` |
| In Progress | `in-progress` | `status:in-progress` |
| AI Review | `ai-review` | `status:ai-review` |
| Human Review | `human-review` | `status:human-review` |
| Merge/Release | `merge-release` | `status:merge-release` |
| Done | `done` | `status:done` |
| Blocked | `blocked` | `status:blocked` |

**AI Maestro default 5-column system:**
| Column | Code |
|--------|------|
| Backlog | `backlog` |
| To Do | `pending` |
| In Progress | `in_progress` |
| Review | `review` |
| Done | `completed` |

**Differences:**
1. **Separator:** AMOA uses `-` (dashes), AI Maestro uses `_` (underscores)
2. **Column count:** AMOA has 8, AI Maestro defaults to 5
3. **Column names:** `todo` vs `pending`, `done` vs `completed`
4. **Missing from AI Maestro defaults:** AI Review, Human Review, Merge/Release, Blocked
5. **Customizable:** AI Maestro columns are customizable via `PUT /kanban-config`, but AMOA does not know this

---

## 4. Scripts/Commands That Exist

### 4.1 Python Scripts (28 AMOA-specific scripts)

| Script | Purpose | Status |
|--------|---------|--------|
| `amoa_kanban_manager.py` | Core kanban CRUD | Works but bypasses AI Maestro API |
| `amoa_sync_kanban.py` | Label ↔ board sync | Works but not integrated with team-kanban |
| `amoa_sync_github_issues.py` | Sync module state with GitHub Issues | Works |
| `amoa_assign_module.py` | Assign module to agent | Works |
| `amoa_notify_agent.py` | Notify agent via AMP | Works |
| `amoa_poll_agent.py` | Poll agent for status | Works |
| `amoa_reassign_kanban_tasks.py` | Reassign tasks during agent replacement | Works |
| `amoa_reassign_module.py` | Reassign module to different agent | Works |
| `amoa_create_module_issues.py` | Create GitHub Issues from plan modules | Works |
| `amoa_compile_handoff.py` | Compile handoff doc for agent replacement | Works |
| `amoa_compile_replacement_context.py` | Compile context for failed agent | Works |
| `amoa_generate_replacement_handoff.py` | Generate replacement handoff document | Works |
| `amoa_confirm_replacement.py` | Confirm replacement agent ready | Works |
| `amoa_check_orchestration_phase.py` | Check orchestration phase status | Works |
| `amoa_check_orchestrator_status.py` | Check orchestrator loop status | Works |
| `amoa_check_plan_phase.py` | Check plan phase status | Works |
| `amoa_check_polling_due.py` | Check if agent polling is due | Works |
| `amoa_check_remote_agents.py` | Check remote agent status | Works |
| `amoa_check_verification_status.py` | Check verification loop status | Works |
| `amoa_verify_instructions.py` | Verify agent received instructions | Works |
| `amoa_update_verification.py` | Update verification status | Works |
| `amoa_start_orchestration.py` | Start orchestration phase | Works |
| `amoa_setup_orchestrator_loop.py` | Setup orchestrator loop | Works |
| `amoa_orchestration_status.py` | Get orchestration status | Works |
| `amoa_modify_module.py` | Modify module properties | Works |
| `amoa_register_agent.py` | Register agent in orchestration | Works |
| `amoa_init_design_folders.py` | Initialize design folder structure | Works |
| `amoa_design_search.py` | Search design documents | Works |
| `check-github-projects.py` | Query project board for pending items | Works |
| `gh-project-add-columns.py` | Safely add columns to project | Works |

### 4.2 Slash Commands (15 commands)

| Command | Purpose |
|---------|---------|
| `/amoa-start-orchestration` | Start orchestration phase |
| `/amoa-orchestration-status` | View orchestration phase progress |
| `/amoa-orchestrator-status` | Check orchestrator loop state |
| `/amoa-orchestrator-loop` | Start continuous orchestrator loop |
| `/amoa-cancel-orchestrator` | Cancel active loop |
| `/amoa-register-agent` | Register agent for orchestration |
| `/amoa-assign-module` | Assign module to agent |
| `/amoa-add-module` | Add new module during orchestration |
| `/amoa-modify-module` | Modify module properties |
| `/amoa-remove-module` | Remove pending module |
| `/amoa-prioritize-module` | Change module priority |
| `/amoa-reassign-module` | Reassign module to different agent |
| `/amoa-check-agents` | Check all agents status |
| `/amoa-reassign-kanban-tasks` | Reassign kanban tasks during replacement |
| `/amoa-generate-replacement-handoff` | Generate handoff for agent replacement |

---

## 5. Scripts/Commands That Are MISSING

### 5.1 Missing Scripts

| Missing Script | Purpose | Priority |
|----------------|---------|----------|
| `amoa_create_feature_branch.py` | Create feature branch for agent task | HIGH |
| `amoa_create_pr.py` | Create PR from agent's feature branch | HIGH |
| `amoa_merge_pr.py` | Merge approved PR | HIGH |
| `amoa_clone_repo.py` | Clone repo for new team agent | MEDIUM |
| `amoa_setup_agent_workspace.py` | Setup agent working directory | MEDIUM |
| `amoa_project_board_init.py` | Initialize GitHub Project with 8 columns + link to AI Maestro | HIGH |
| `amoa_sprint_planning.py` | Manage sprint/iteration planning | LOW |
| `amoa_velocity_report.py` | Generate velocity/throughput metrics | LOW |
| `amoa_kanban_to_maestro_sync.py` | Bridge AMOA scripts to AI Maestro `team-kanban` API | CRITICAL |

### 5.2 Missing Slash Commands

| Missing Command | Purpose | Priority |
|-----------------|---------|----------|
| `/amoa-create-branch` | Create feature branch for task | HIGH |
| `/amoa-create-pr` | Create PR from branch | HIGH |
| `/amoa-merge-pr` | Merge approved PR | HIGH |
| `/amoa-init-project-board` | Initialize project board with 8 columns | HIGH |
| `/amoa-link-github-project` | Link team to GitHub Project via AI Maestro API | CRITICAL |
| `/amoa-sprint-plan` | Plan sprint/iteration | LOW |
| `/amoa-velocity` | Show velocity metrics | LOW |

---

## 6. Missing Templates

| Missing Template | Purpose | Priority |
|------------------|---------|----------|
| Feature branch naming template | `feature/<issue>-<short-desc>` | HIGH |
| PR body template (for agent PRs) | Standardized PR format | HIGH (exists in TEAM_REGISTRY but not linked) |
| Sprint planning template | Sprint goal, capacity, task selection | LOW |
| Velocity report template | Weekly/sprint metrics | LOW |
| Repo setup instructions template | For new agents joining project | MEDIUM |
| Git config template per agent | Identity, hooks, branch protection | MEDIUM |

---

## 7. Undefined Communication Protocols

### 7.1 PR Lifecycle Messages (PARTIALLY DEFINED)

| Message | Defined? | Gap |
|---------|----------|-----|
| Task assignment to agent | YES | Fully defined |
| Agent reports completion | YES | Fully defined |
| Orchestrator approves PR creation | PARTIAL | No message template for "create PR from branch X" |
| Agent creates PR | NOT DEFINED | No protocol for agent to notify orchestrator of PR URL |
| PR review request to AMIA | YES | Fully defined |
| AMIA reports PR review result | YES | Fully defined |
| PR merge notification | NOT DEFINED | No message for "PR merged successfully" |
| Branch cleanup notification | NOT DEFINED | No protocol for post-merge cleanup |

### 7.2 Sprint/Iteration Protocols (NOT DEFINED)

- Sprint planning meeting protocol
- Sprint review/retrospective protocol
- Sprint velocity reporting format
- Sprint goal setting message template

### 7.3 AI Maestro API Integration Protocol (NOT DEFINED)

- When to use AMOA scripts vs AI Maestro `team-kanban` API
- How to reconcile differences in column systems
- How to bridge label-based status with API-based status
- Error handling when AI Maestro API is down but GitHub is reachable

---

## 8. Kanban Operations the Orchestrator CANNOT Perform Yet

| Operation | Capability | Blocker |
|-----------|------------|---------|
| Create task via AI Maestro API | NO | Does not know `POST /api/teams/{id}/tasks` |
| Move task via AI Maestro API | NO | Does not know `PUT /api/teams/{id}/tasks/{taskId}` |
| Read tasks via AI Maestro API | NO | Does not know `GET /api/teams/{id}/tasks` |
| Customize columns via AI Maestro API | NO | Does not know `PUT /api/teams/{id}/kanban-config` |
| Link team to GitHub Project | NO | Does not know `kanban-sync.py link` |
| Create feature branch for task | NO | No script exists |
| Create PR for completed task | NO | No script exists |
| Merge approved PR | NO | No script exists |
| Initialize project board with 8 columns via AI Maestro | NO | No integration between `gh-project-add-columns.py` and `PUT /kanban-config` |
| Get velocity metrics from AI Maestro | NO | Does not know bulk stats endpoint |
| Manage sprint iterations | NO | GitHub Projects iterations not supported |
| Set up agent workspace (clone, config) | NO | No script exists |

---

## 9. Recommendations

### 9.1 CRITICAL: Unify Kanban Systems

The AMOA plugin must be updated to use the AI Maestro `team-kanban` API as the primary interface, with direct `gh` CLI as fallback. This requires:

1. **New skill:** `amoa-maestro-kanban-integration` — teaches AMOA about the `team-kanban` API endpoints
2. **Update `amoa_kanban_manager.py`** to call AI Maestro API instead of `gh` CLI directly
3. **Align column systems:** Either configure AI Maestro with the 8-column system at project init, or update AMOA to accept the 5-column default and extend it

### 9.2 HIGH: Add Branch/PR Workflow

Add scripts and commands for the complete feature branch workflow:
1. `amoa_create_feature_branch.py` — creates `feature/<issue>-<desc>` branch
2. `amoa_create_pr.py` — creates PR with standardized body
3. `amoa_merge_pr.py` — merges PR (squash by default)
4. Add corresponding slash commands

### 9.3 HIGH: Project Board Initialization

Create a unified `amoa_init_project.py` that:
1. Creates GitHub Project (v2)
2. Adds the 8 standard columns via `gh-project-add-columns.py`
3. Links the team to the project via `kanban-sync.py link`
4. Stores project ID in `.ai-maestro/team-registry.json`

### 9.4 MEDIUM: Agent Workspace Setup

Create `amoa_setup_agent_workspace.py` that:
1. Clones the repo for the agent
2. Configures git identity per agent
3. Sets up required hooks
4. Verifies access permissions

### 9.5 LOW: Sprint/Velocity Features

- Sprint planning via GitHub Project iterations
- Velocity computation from task completion timestamps
- Burndown chart data generation

---

## 10. File Inventory

### Skills (21 total)
```
skills/amoa-agent-replacement/SKILL.md
skills/amoa-checklist-compilation-patterns/SKILL.md
skills/amoa-developer-communication/SKILL.md
skills/amoa-github-action-integration/SKILL.md
skills/amoa-implementer-interview-protocol/SKILL.md
skills/amoa-kanban-management/SKILL.md
skills/amoa-label-taxonomy/SKILL.md
skills/amoa-messaging-templates/SKILL.md
skills/amoa-module-lifecycle/SKILL.md
skills/amoa-module-management/SKILL.md
skills/amoa-module-sync/SKILL.md
skills/amoa-orchestration-commands/SKILL.md
skills/amoa-orchestration-guardrails/SKILL.md
skills/amoa-orchestration-loop/SKILL.md
skills/amoa-orchestration-patterns/SKILL.md
skills/amoa-plan-phase/SKILL.md
skills/amoa-progress-monitoring/SKILL.md
skills/amoa-remote-agent-coordinator/SKILL.md
skills/amoa-task-distribution/SKILL.md
skills/amoa-two-phase-mode/SKILL.md
skills/amoa-verification-patterns/SKILL.md
```

### Agents (6 total)
```
agents/ai-maestro-orchestrator-agent-main-agent.md
agents/amoa-checklist-compiler.md
agents/amoa-docker-container-expert.md
agents/amoa-experimenter.md
agents/amoa-task-summarizer.md
agents/amoa-team-orchestrator.md
```

### Commands (15 total)
```
commands/amoa-add-module.md
commands/amoa-assign-module.md
commands/amoa-cancel-orchestrator.md
commands/amoa-check-agents.md
commands/amoa-generate-replacement-handoff.md
commands/amoa-modify-module.md
commands/amoa-orchestration-status.md
commands/amoa-orchestrator-loop.md
commands/amoa-orchestrator-status.md
commands/amoa-prioritize-module.md
commands/amoa-reassign-kanban-tasks.md
commands/amoa-reassign-module.md
commands/amoa-register-agent.md
commands/amoa-remove-module.md
commands/amoa-start-orchestration.md
```

### Scripts (30+ total, AMOA-specific ones listed in Section 4.1)

---

## 11. Summary of Gap Severity

| Gap | Severity | Impact |
|-----|----------|--------|
| No knowledge of AI Maestro `team-kanban` API | **CRITICAL** | Dual kanban systems, stale dashboard data |
| Column system mismatch (dashes vs underscores, 8 vs 5) | **CRITICAL** | Tasks may fail to transition correctly |
| No feature branch workflow | **HIGH** | Agents cannot create branches or PRs |
| No project board initialization via AI Maestro | **HIGH** | Manual setup required for every project |
| No agent workspace setup | **MEDIUM** | Manual clone/config for every agent |
| No sprint/velocity features | **LOW** | No metrics tracking |
| PR lifecycle messages partially defined | **MEDIUM** | Gaps in PR creation/merge notifications |
