# Role-Plugin Project Workflow Gap Analysis

**Date:** 2026-03-28
**Analyzed by:** Orchestrator (Opus 4.6)
**Scope:** All 6 predefined role-plugins checked against the new project workflow requirements

## Summary Table

| Plugin | Has Project Scripts? | Has Multi-Repo? | Has Branch/PR? | Has Orchestrator Comms? | Has Kanban? | New Skills Needed |
|--------|:-------------------:|:---------------:|:--------------:|:----------------------:|:-----------:|:-----------------:|
| **AMPA (Programmer)** | NO | NO | YES (full) | YES (full) | NO (passive only) | 2 new skills |
| **AMIA (Integrator)** | NO | Partial (worktrees) | YES (full) | YES (full) | YES (full) | 1 new skill |
| **AMAA (Architect)** | NO | NO | NO (design-to-issue only) | NO (AMCOS only) | NO | 2 new skills |
| **AMCOS (Chief of Staff)** | NO | NO | NO | YES (team-scoped) | NO | 2 new skills |
| **AMAMA (Asst. Manager)** | NO | NO | NO (routing only) | YES (full, manager role) | Partial (routing) | 2 new skills |
| **AMOA (Orchestrator)** | NO | NO | NO | YES (full) | YES (full) | 2 new skills |

**CRITICAL FINDING:** ZERO plugins reference `amp-project-info.sh`, `amp-team-members.sh`, or any project/team discovery scripts. These scripts do not exist yet either. This is the biggest gap across all 6 plugins.

---

## Detailed Gap Analysis Per Plugin

### 1. AMPA (ai-maestro-programmer-agent) v1.0.20

**Current skills:** ampa-task-execution, ampa-orchestrator-communication, ampa-github-operations, ampa-project-setup, ampa-handoff-management

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. ampa-project-setup only covers language detection, package manager, linting, testing, SERENA activation. |
| Multi-Repo | **MISSING** | ampa-github-operations covers clone/fork of a single repo but has no multi-repo management, workspace organization, or cross-repo dependency awareness. |
| Branch/PR | **COMPLETE** | Full coverage: clone/fork, feature branch, conventional commits, PR creation, review response, PR update. All in ampa-github-operations with 6 reference docs. |
| Orchestrator Comms | **COMPLETE** | Full coverage: clarification, status, blocker, improvement, completion, feedback. All in ampa-orchestrator-communication with 6 reference docs. Uses globally installed agent-messaging skill. |
| Kanban | **PASSIVE ONLY** | Main agent mentions kanban in "What You Cannot Do" (AMOA manages kanban). ampa-task-execution references receiving task assignments with issue labels. No active kanban interaction. This is correct per role boundaries. |

**New skills needed:**
1. **`ampa-project-context`** — How to discover project info (team ID, repo URL, team members, project configuration) using AI Maestro project scripts. Reference: `amp-project-info.sh`, `amp-team-members.sh` (to be created). This enables the programmer to self-orient when joining a new project.
2. **`ampa-multi-repo-setup`** — Working directory conventions when a project spans multiple repos. How to clone additional repos, workspace organization (`~/agents/<persona>/repos/`), cross-repo dependency resolution.

---

### 2. AMIA (ai-maestro-integrator-agent) v1.0.0

**Current skills:** 20 skills covering code review, PR workflow, quality gates, CI failure, release mgmt, GitHub integration, kanban orchestration, label taxonomy, integration protocols, session memory, git worktrees, etc.

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. GitHub integration skill routes to sub-skills (PRs, Projects V2, Kanban, worktrees) but none reference project discovery scripts. |
| Multi-Repo | **PARTIAL** | Has amia-git-worktree-operations for parallel branch work. Has multi-user workflow references for multiple GitHub identities. But no explicit multi-repo management (cross-repo PRs, coordinated releases). |
| Branch/PR | **COMPLETE** | Extensive coverage: amia-github-pr-workflow (orchestrator-level PR coordination), amia-github-pr-checks, amia-github-pr-context, amia-github-pr-merge. Full review + merge authority. |
| Orchestrator Comms | **COMPLETE** | amia-integration-protocols has full message templates for AMOA communication (5-phase workflow). Receives integration requests from AMOA, reports back to AMOA. |
| Kanban | **COMPLETE** | amia-kanban-orchestration with Python scripts (get_board_state, move_card, check_completion). amia-github-projects-sync for Projects V2. Full GitHub Projects interaction. |

**New skills needed:**
1. **`amia-project-context`** — Same as AMPA: how to discover project info using AI Maestro project scripts. Since AMIA is shared across projects, it needs to dynamically resolve project context per integration request.

---

### 3. AMAA (ai-maestro-architect-agent) v1.0.0

**Current skills:** 14 skills (7 main + 7 -ops variants) covering design lifecycle, communication patterns, GitHub integration, hypothesis verification, design management, label taxonomy, requirements analysis, planning patterns, modularization, CI/CD design, documentation, API research, session memory.

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. GitHub integration is design-focused (create issues from designs, attach designs to issues, sync design status). |
| Multi-Repo | **MISSING** | No multi-repo awareness. Architecture designs are per-project but no cross-repo architecture patterns. |
| Branch/PR | **MISSING** | amaa-github-integration only creates/links GitHub issues from design docs. No branch creation, no PR workflow. This is correct per role — AMAA designs, doesn't implement. |
| Orchestrator Comms | **AMCOS-ONLY** | Communication hierarchy: AMAA reports to AMCOS only, not AMOA. This is correct per governance. amaa-design-communication-patterns handles messaging to AMCOS. |
| Kanban | **MISSING** | No kanban awareness. Design documents are tracked via design index (docs_dev/design/index.json) not kanban. Designs flow through AMCOS->AMOA->kanban. |

**New skills needed:**
1. **`amaa-project-context`** — How to discover project info (team ID, repo URL, team roster) to understand the scope of architectural decisions. Architects need project boundaries to make correct design choices.
2. **`amaa-multi-repo-architecture`** — Patterns for designing architectures that span multiple repositories. Module-to-repo mapping, cross-repo interfaces, shared library strategies, monorepo vs polyrepo decision framework.

---

### 4. AMCOS (ai-maestro-chief-of-staff) v1.0.0

**Current skills:** 26 skills covering agent spawning/termination/hibernation/replacement, coordination, permission management, failure detection/notification, recovery execution, emergency handoff, performance tracking, staff planning, skill/plugin management, resource monitoring, notifications (pre/post/ack/failure), memory initialization, context management, progress tracking, config snapshot, team coordination, label taxonomy, onboarding, transfer management.

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. Uses AI Maestro REST API (`/api/teams`) for team registry and `amcos_team_registry.py` for team management but no project-level discovery. |
| Multi-Repo | **MISSING** | No multi-repo awareness. When spawning agents, COS sets working directory but no multi-repo workspace setup. |
| Branch/PR | **MISSING** | No branch/PR capabilities. Correct per role — COS manages agent lifecycle, not code. |
| Orchestrator Comms | **TEAM-SCOPED** | Full messaging to MANAGER and own team members. Uses AMP protocol. Communication rules R6.1-R6.7 enforced. Correct per role. |
| Kanban | **MISSING** | No kanban awareness. COS manages agent lifecycle, AMOA manages kanban. Correct per role. |

**New skills needed:**
1. **`amcos-project-setup`** — When COS forms a team for a new project, it needs to: (a) discover project configuration (repos, tech stack), (b) set up workspaces for each agent, (c) clone repos into agent working directories, (d) configure agents with project context. Currently COS can spawn agents but has no project-aware workspace setup.
2. **`amcos-multi-repo-workspace`** — Setting up multi-repo workspaces for team agents. Clone strategy (fork vs clone), directory structure (`~/agents/<persona>/repos/<repo-name>/`), sharing repos between agents, workspace templates.

---

### 5. AMAMA (ai-maestro-assistant-manager-agent) v1.0.0

**Current skills:** amama-user-communication, amama-amcos-coordination, amama-approval-workflows, amama-role-routing, amama-label-taxonomy, amama-github-routing, amama-session-memory, amama-status-reporting.

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. Routes GitHub operations via amama-github-routing to specialists but no project discovery. |
| Multi-Repo | **MISSING** | No multi-repo awareness. amama-github-routing routes by operation type (issue, PR, kanban, release) but not by repo. |
| Branch/PR | **ROUTING ONLY** | amama-github-routing routes PR operations to AMIA via COS. Does not directly interact with branches/PRs. Correct per role. |
| Orchestrator Comms | **FULL** | Manager can message anyone (R6.3). Routes work to COS via AMP. amama-amcos-coordination handles all COS communication. |
| Kanban | **ROUTING** | amama-github-routing has task-system-sync and kanban monitoring references. Routes kanban operations to specialists. Does not directly manage kanban. |

**New skills needed:**
1. **`amama-project-creation`** — The manager receives "build X" requests from the user. Currently recommends team creation to user. Needs: (a) discovering/registering GitHub repos, (b) initializing project configuration in AI Maestro, (c) selecting tech stack, (d) coordinating with COS to set up workspaces. This is the entry point for the entire new project workflow.
2. **`amama-multi-repo-orchestration`** — When user requests work spanning multiple repos, AMAMA needs to understand multi-repo project configuration, recommend team structure, and set up cross-repo coordination through COS.

---

### 6. AMOA (ai-maestro-orchestrator-agent) v1.0.0

**Current skills:** amoa-orchestration-patterns, amoa-task-distribution, amoa-progress-monitoring, amoa-implementer-interview-protocol, amoa-label-taxonomy, amoa-messaging-templates, amoa-remote-agent-coordinator, amoa-kanban-management, amoa-orchestration-commands/guardrails/loop, amoa-plan-phase, amoa-module-lifecycle/management/sync, amoa-checklist-compilation-patterns, amoa-developer-communication, amoa-github-action-integration, amoa-two-phase-mode, amoa-verification-patterns, amoa-agent-replacement.

| Area | Status | Details |
|------|--------|---------|
| Project Scripts | **MISSING** | No awareness of project info/team member scripts. Uses `.ai-maestro/team-registry.json` for team contacts but no project discovery scripts. Uses `amoa_kanban_manager.py` for GitHub Projects. |
| Multi-Repo | **MISSING** | amoa-module-lifecycle/management/sync handle modules within a single project. No cross-repo task distribution or multi-repo coordination. |
| Branch/PR | **MISSING** | AMOA does not directly create branches/PRs. Delegates implementation to programmers, delegates review to AMIA. Correct per role. But has no skill to instruct programmers about which repo/branch for multi-repo work. |
| Orchestrator Comms | **FULL** | Full messaging via amoa-messaging-templates (11 template types). Communicates with AMCOS, implementers, testers, sub-agents. |
| Kanban | **FULL** | amoa-kanban-management with GraphQL mutations, column system, procedures, error handling. GitHub Projects V2 management. |

**New skills needed:**
1. **`amoa-project-context`** — How to discover project configuration (repos, tech stack, team roster) using AI Maestro project scripts. AMOA needs project context to correctly distribute tasks across repos and to correct agents.
2. **`amoa-multi-repo-task-distribution`** — When breaking tasks for multi-repo projects: (a) which repo each task targets, (b) cross-repo dependency ordering, (c) instructing programmers about repo/branch context, (d) coordinating cross-repo PRs with AMIA.

---

## Cross-Cutting Gaps

### Gap 1: Project Discovery Scripts (ALL 6 plugins)

**No plugin references project discovery scripts.** The scripts `amp-project-info.sh` and `amp-team-members.sh` do not exist yet. These need to be created in AI Maestro and then referenced by all role-plugins.

**Proposed scripts:**
- `amp-project-info.sh <team-id>` — Returns project configuration: repo URLs, tech stack, working directories, governance settings
- `amp-team-members.sh <team-id>` — Returns team roster: agent names, roles, statuses, session names
- `amp-project-repos.sh <team-id>` — Returns list of repos associated with a project/team

**Required AI Maestro API endpoints (may need creation):**
- `GET /api/teams/{id}/project` — Project configuration
- `GET /api/teams/{id}/members` — Team member list with roles
- `GET /api/teams/{id}/repos` — Associated repositories

### Gap 2: Multi-Repo Management (ALL 6 plugins)

**No plugin has explicit multi-repo project patterns.** Only AMIA has worktree operations (for parallel branches on the same repo, not multi-repo). The new project workflow must support projects spanning multiple GitHub repos.

**Proposed shared reference doc** (to be included in all plugins):
- `multi-repo-conventions.md` — Directory structure, clone strategies, workspace organization, cross-repo references

### Gap 3: New Project Onboarding Flow

The end-to-end flow for starting a new project is not documented in any plugin:

```
User -> AMAMA: "Build X for repo Y"
AMAMA -> User: recommend team creation
User -> Dashboard: create team, assign COS
AMAMA -> COS: work request with repo info
COS -> spawn AMOA, AMAA, AMIA, programmers
COS -> each agent: clone repo, set up workspace
AMAA -> design architecture -> handoff to COS -> AMOA
AMOA -> create kanban board, distribute tasks
AMOA -> programmers: task assignments with repo/branch context
Programmers -> feature branches, PRs
AMIA -> review, merge
```

Each plugin knows its part of this flow, but none knows the full picture including repo cloning and project configuration distribution.

---

## New Skills Needed Per Plugin

### AMPA (Programmer)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `ampa-project-context` | Discover project info, team roster, repo list via scripts | `amp-project-info.sh`, `amp-team-members.sh`, `amp-project-repos.sh` |
| `ampa-multi-repo-setup` | Multi-repo workspace setup, cross-repo dependencies | `multi-repo-conventions.md` |

### AMIA (Integrator)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `amia-project-context` | Dynamic project context resolution per integration request | `amp-project-info.sh`, `amp-team-members.sh` |

### AMAA (Architect)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `amaa-project-context` | Project discovery for architecture scope | `amp-project-info.sh`, `amp-team-members.sh` |
| `amaa-multi-repo-architecture` | Multi-repo architecture patterns and decisions | `multi-repo-conventions.md`, ADR templates |

### AMCOS (Chief of Staff)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `amcos-project-setup` | Project-aware team formation and workspace setup | `amp-project-info.sh`, workspace templates |
| `amcos-multi-repo-workspace` | Multi-repo workspace provisioning for agents | `multi-repo-conventions.md`, clone strategies |

### AMAMA (Assistant Manager)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `amama-project-creation` | End-to-end new project workflow entry point | `amp-project-info.sh`, project registration API |
| `amama-multi-repo-orchestration` | Multi-repo project configuration and team structure | `multi-repo-conventions.md` |

### AMOA (Orchestrator)
| Skill Name | Purpose | Reference Files |
|------------|---------|----------------|
| `amoa-project-context` | Project configuration discovery for task distribution | `amp-project-info.sh`, `amp-team-members.sh` |
| `amoa-multi-repo-task-distribution` | Cross-repo task breakdown and dependency ordering | `multi-repo-conventions.md` |

---

## Priority Order for Implementation

1. **Create AI Maestro project scripts** (`amp-project-info.sh`, `amp-team-members.sh`, `amp-project-repos.sh`) and corresponding API endpoints
2. **Create shared `multi-repo-conventions.md`** reference document
3. **AMAMA `amama-project-creation`** — entry point for the entire workflow
4. **AMCOS `amcos-project-setup`** — COS needs to know how to set up workspaces with repos
5. **AMOA `amoa-project-context`** + **`amoa-multi-repo-task-distribution`** — orchestrator needs to distribute work across repos
6. **AMPA `ampa-project-context`** + **`ampa-multi-repo-setup`** — programmers need to self-orient in multi-repo projects
7. **AMIA `amia-project-context`** — integrator needs project context for cross-repo reviews
8. **AMAA `amaa-project-context`** + **`amaa-multi-repo-architecture`** — architect needs project scope

**Total new skills: 11** (2 each for AMPA, AMAA, AMCOS, AMAMA, AMOA + 1 for AMIA)
**Total new scripts: 3** (`amp-project-info.sh`, `amp-team-members.sh`, `amp-project-repos.sh`)
**Total new shared docs: 1** (`multi-repo-conventions.md`)
