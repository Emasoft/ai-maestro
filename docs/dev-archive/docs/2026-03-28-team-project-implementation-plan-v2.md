# Team + Project Creation — Implementation Plan v2

**Date:** 2026-03-28
**Status:** TODO
**Supersedes:** v1 (2026-03-28-team-project-implementation-plan.md)

---

## GOVERNANCE CHANGE: Orchestrator is now a TITLE

### Before
- MANAGER, CHIEF-OF-STAFF, MEMBER — 3 titles
- Orchestrator was just a role-plugin (MEMBER title)
- All communication routed through COS

### After
- MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER — 4 titles
- ORCHESTRATOR can communicate directly with MANAGER (bypasses COS for task-related messages)
- ORCHESTRATOR can communicate with all team MEMBERS (assigns tasks directly)
- COS focuses on staffing/governance, ORCHESTRATOR focuses on task execution

### Title Hierarchy (updated)
```
USER (human)
  └─ MANAGER (singleton, Claude-only, usually teamless)
       ├─ CHIEF-OF-STAFF (1 per team, Claude-only, staffing authority)
       │    └─ Creates/removes agents, manages team roster
       │    └─ CAN manage kanban (not primary responsibility)
       └─ ORCHESTRATOR (1 per team, Claude-only, task authority)
            └─ Assigns tasks, reviews progress, manages workflow
            └─ PRIMARY kanban manager (creates/moves/closes cards)
                 └─ MEMBER (0+ per team, any client)
                      └─ Executes assigned tasks
```

### Kanban Authority
- **ORCHESTRATOR** is the primary kanban manager: creates tasks, assigns them, moves cards between columns, closes completed tasks.
- **COS** and **MANAGER** can also manage the kanban (they have the authority) but it's not their primary role.
- **MEMBERs** can view the kanban but cannot move cards — they report completion to ORCHESTRATOR who moves the card.

### Communication Rules (updated)
| From | To | Allowed? | Purpose |
|------|----|:--------:|---------|
| MANAGER | Anyone | YES | Unrestricted |
| ORCHESTRATOR | MANAGER | YES (direct) | Report progress, escalate blockers |
| ORCHESTRATOR | Team MEMBERs | YES (direct) | Assign tasks, request status |
| ORCHESTRATOR | COS | YES | Request new agents, staffing changes |
| COS | MANAGER | YES (direct) | Governance approvals |
| COS | Team MEMBERs | YES | Administrative messages |
| MEMBER | ORCHESTRATOR | YES | Report completion, ask questions |
| MEMBER | COS | YES | Administrative requests |
| MEMBER | MANAGER | NO (route via ORCHESTRATOR) | — |
| MEMBER | Other MEMBER | Same team only | Coordination |

### Files to Update for Governance Change
- [ ] `types/agent.ts` — add `'orchestrator'` to `AgentRole` / governance title union
- [ ] `lib/governance.ts` — `isOrchestrator()`, messaging rules for ORCHESTRATOR
- [ ] `services/role-plugin-service.ts` — add `TITLE_PLUGIN_MAP['orchestrator'] = 'ai-maestro-orchestrator-agent'`
- [ ] `services/teams-service.ts` — team can have `orchestratorId` field (like `chiefOfStaffId`)
- [ ] `types/team.ts` — add `orchestratorId?: string`
- [ ] AMP message filter — allow ORCHESTRATOR↔MANAGER direct messaging

### Auto-Assignment
- Creating a team now auto-creates BOTH COS and Orchestrator
- OR: COS creates the Orchestrator as its first action (after team creation)
- ORCHESTRATOR title auto-installs `ai-maestro-orchestrator-agent` role-plugin

---

## Phase 1: GitHub CLI Wrapper

*(Same as v1 — `lib/github-cli.ts`)*

- [ ] `getAuthStatus()`, `switchIdentity()`, `listIdentities()`, `ensureIdentity()`
- [ ] `listRepos()`, `createRepo()`, `listOrgs()`
- [ ] `listProjects()`, `createProject()`, `getProject()`, `validateProjectUrl()`
- [ ] `listProjectItems()`, `extractReposFromProjectItems()`
- [ ] `cloneRepo(url, targetDir)` — used by agents to clone repos
- [ ] `createBranch(repoDir, branchName)` — used by agents for feature branches
- [ ] `createPR(repoDir, title, body, base)` — used by agents to submit PRs
- [ ] `listPRs(owner, repo)` — used by integrator to review PRs

---

## Phase 2: Agent-Facing Scripts + Skills

### 2.1 New AI Maestro scripts (installed to `~/.local/bin/`)

Each script wraps an API call. Agents use these in their Claude Code sessions.

| Script | Purpose | API Endpoint |
|--------|---------|-------------|
| `amp-project-info.sh` | Get team/project details | `GET /api/teams/{teamId}` |
| `amp-team-members.sh` | List team members + roles | `GET /api/teams/{teamId}` → agent details |
| `amp-project-repos.sh` | List project repos + clone URLs | `GET /api/teams/{teamId}/repos` |
| `amp-clone-repo.sh <url>` | Clone a project repo to local workDir | `gh clone` + register in agent profile |
| `amp-list-local-repos.sh` | List git repos in agent's workDir | `find <workDir> -maxdepth 2 -name .git` |
| `amp-create-branch.sh <repo> <name>` | Create feature branch in local clone | `git checkout -b <name>` |
| `amp-submit-pr.sh <repo> <title>` | Push branch + create PR | `gh pr create` |
| `amp-task-done.sh <taskId> <message>` | Report task completion to Orchestrator | `amp-send.sh <orchestrator> ...` |
| `amp-task-blocked.sh <taskId> <reason>` | Report blocker to Orchestrator | `amp-send.sh <orchestrator> ...` |
| `amp-create-repo.sh <name> <opts>` | Create new GitHub repo + add to project | `gh repo create` + `POST /api/teams/{id}/repos` |

- [ ] Create all 10 scripts
- [ ] Install via `install-messaging.sh` (or new `install-project-tools.sh`)
- [ ] Add to AI Maestro plugin as slash commands

### 2.2 Update agent skills to document these tools

Each role-plugin's skills must teach the agent HOW and WHEN to use these tools.

#### Programmer Agent (`ai-maestro-programmer-agent`)
- [ ] Add skill: `ampa-project-workflow` — teaches:
  - On receiving task from Orchestrator: read task message, identify repo + branch
  - Clone repo: `amp-clone-repo.sh <url>`
  - Create feature branch: `amp-create-branch.sh <repo> feature/<task-id>`
  - Do the work in the feature branch (NEVER commit to main/default branch)
  - Run tests locally
  - Submit PR: `amp-submit-pr.sh <repo> "feat: <description>"`
  - Report completion: `amp-task-done.sh <taskId> "PR #N submitted"`
  - If blocked: `amp-task-blocked.sh <taskId> "Missing API docs for X"`
- [ ] Add skill: `ampa-local-repo-management` — teaches:
  - `amp-list-local-repos.sh` to see what's already cloned
  - `amp-project-repos.sh` to see what repos the project has
  - `amp-team-members.sh` to see who else is on the team
  - Never clone a repo already cloned (check first)
- [ ] Add checklist template to references:
  ```
  ## Task Execution Checklist
  - [ ] Read task message from Orchestrator
  - [ ] Identify target repo and branch naming
  - [ ] Clone repo if not already local
  - [ ] Create feature branch
  - [ ] Implement changes
  - [ ] Run tests (if test suite exists)
  - [ ] Commit with descriptive message
  - [ ] Push branch to origin
  - [ ] Create PR with task reference in description
  - [ ] Report completion to Orchestrator via amp-task-done.sh
  ```

#### Integrator Agent (`ai-maestro-integrator-agent`)
- [ ] Add skill: `amia-pr-review-workflow` — teaches:
  - Monitor for new PRs: `amp-list-prs.sh` or receive notification from Orchestrator
  - Review PR: clone repo, checkout PR branch, review code, run tests
  - Approve/request changes via `gh pr review`
  - Merge approved PRs: `gh pr merge --squash`
  - Report to Orchestrator: `amp-task-done.sh <taskId> "PR #N merged"`
- [ ] Add skill: `amia-repo-creation` — teaches:
  - When a new component needs its own repo: `amp-create-repo.sh <name> --private`
  - This auto-adds the repo to the project
  - Notify Orchestrator of new repo

#### Orchestrator Agent (`ai-maestro-orchestrator-agent`)
- [ ] Add skill: `amoa-task-assignment` — teaches:
  - Receive design doc from Architect (via AMP message)
  - Break down design into parallelizable tasks
  - For each task: identify repo, create task in kanban (`gh project item-create`), assign to agent
  - Send task message to assigned agent with: repo URL, branch naming, design reference, acceptance criteria
  - Template for task assignment message:
    ```
    Subject: "Task: <short description>"
    Priority: high
    Content:
      repo: <github-url>
      branch: feature/<task-id>-<short-name>
      design_ref: <path-to-design-doc>#<section>
      depends_on: [<task-ids>]
      acceptance: "<criteria>"
      notes: "<additional context>"
    ```
  - Track task status: pending → assigned → in_progress → review → done
  - Escalate blockers to MANAGER directly (ORCHESTRATOR title allows this)
- [ ] Add skill: `amoa-progress-reporting` — teaches:
  - Report to MANAGER: weekly summary, blocker escalations, milestone completions
  - Report to COS: staffing requests ("need another backend developer agent")
  - Use `amp-send.sh` with proper addressing
- [ ] Add skill: `amoa-project-inspection` — teaches:
  - `amp-project-info.sh` — project overview
  - `amp-team-members.sh` — who's available
  - `amp-project-repos.sh` — what repos exist
  - `gh project item-list` — current kanban state

#### Architect Agent (`ai-maestro-architect-agent`)
- [ ] Add skill: `amaa-design-to-tasks` — teaches:
  - Write design document → push to repo
  - Create GitHub issues for each component
  - Send design doc to Orchestrator via AMP: "Design complete. <N> components, <M> tasks proposed."
  - Include recommended team composition (what types of agents needed)
- [ ] Add skill: `amaa-repo-structure` — teaches:
  - When to recommend single repo vs multi-repo
  - How to create a new repo: `amp-create-repo.sh`
  - Standard repo structure templates

#### Chief-of-Staff (`ai-maestro-chief-of-staff`)
- [ ] Update existing skills to reflect:
  - COS does NOT assign tasks (that's ORCHESTRATOR's job)
  - COS creates agents when ORCHESTRATOR or MANAGER requests
  - COS manages team roster only
  - COS communicates with MANAGER for governance approvals
  - COS communicates with ORCHESTRATOR for staffing requests
- [ ] Add skill: `amcos-team-setup` — teaches:
  - After team creation: first action is create Architect agent
  - Give Architect the project requirements from MANAGER
  - Wait for design doc
  - Then create Orchestrator (if not auto-created)
  - Then create remaining agents based on Architect's team composition recommendation

#### Manager Agent (`ai-maestro-assistant-manager-agent`)
- [ ] Update existing skills to reflect:
  - MANAGER receives reports from ORCHESTRATOR directly (not via COS)
  - MANAGER approves: design docs, team composition, milestone sign-offs
  - MANAGER does NOT assign tasks (that's ORCHESTRATOR's job)
  - MANAGER communicates project requirements to COS who relays to team

---

## Phase 3: Agent Profile — Multi-Repo Detection

### 3.1 Update repo detection
- [ ] `app/api/agents/[id]/repos/route.ts` — GET handler:
  - Scan `<workDir>/` recursively (maxdepth 2) for `.git` dirs
  - For each: `git -C <path> remote get-url origin`, `git -C <path> branch --show-current`
  - Return array: `{ path, name, remote, branch, status, lastCommit }`
- [ ] `components/AgentProfile.tsx` — `handleDetectRepos`:
  - Call updated API
  - Display as list of repo cards (not single repo)
  - Each card: repo name, remote URL, current branch, last commit
  - "Clone Another" button → opens dialog to pick from project repos

### 3.2 Update agent registration
- [ ] When agent clones a repo → auto-detected by next poll
- [ ] No explicit "register repo" needed — detection is automatic

---

## Phase 4: PR Workflow (Feature Branch → PR → Review → Merge)

### 4.1 The flow
```
Orchestrator assigns task to Programmer
  → Programmer clones repo (if needed)
  → Programmer creates feature branch: feature/<taskId>-<name>
  → Programmer implements changes
  → Programmer runs tests
  → Programmer creates PR: gh pr create --base main --head feature/<taskId>-<name>
  → Programmer reports: amp-task-done.sh <taskId> "PR #42 created"
  → Orchestrator notifies Integrator: "Review PR #42 in <repo>"
  → Integrator reviews: gh pr review <number> --approve | --request-changes
  → Integrator merges: gh pr merge <number> --squash
  → Integrator reports: amp-task-done.sh <taskId> "PR #42 merged"
  → Orchestrator updates kanban: moves task to Done
```

### 4.2 Branch protection
- [ ] When creating repo via `amp-create-repo.sh`, set default branch protection:
  - Require PR reviews before merging
  - Require status checks (CI) to pass
  - `gh api /repos/{owner}/{repo}/branches/main/protection -X PUT ...`
  - Or use `gh repo edit --default-branch main` + protection rules

### 4.3 PR templates
- [ ] Create `.github/pull_request_template.md` in each new repo:
  ```markdown
  ## Task Reference
  - Task ID:
  - Kanban Card:

  ## Changes
  -

  ## Testing
  - [ ] Tests pass locally
  - [ ] No new warnings

  ## Reviewer
  Assigned integrator: @<integrator-agent-name>
  ```

---

## Phase 5: Team Creation Wizard

*(Same as v1 but with Orchestrator auto-creation)*

### Step 1: Team Info
- [ ] Team name + description

### Step 2: GitHub Repos
- [ ] Select existing / create new (with org support)

### Step 3: GitHub Project
- [ ] Create new / import existing
- [ ] Auto-scan imported project for repos

### Step 4: Chief-of-Staff + Orchestrator
- [ ] COS: Persona Name + avatar (rest predefined)
- [ ] Orchestrator: Persona Name + avatar (rest predefined)
- [ ] Both created in one step, one password
- [ ] COS gets `chief-of-staff` title + role-plugin
- [ ] Orchestrator gets `orchestrator` title + role-plugin

### Step 5: Confirm + Create
- [ ] Password prompt
- [ ] Creates: team + project + COS agent + Orchestrator agent
- [ ] Both agents launched in tmux

---

## Phase 6: Team Page Redesign

*(Same as v1 but with Orchestrator visible)*

- [ ] Kanban board (GitHub Project viewer)
- [ ] Agent list showing: COS, Orchestrator, Members
- [ ] Repos list with auto-discovery
- [ ] GitHub identity gate

---

## Phase 7: Settings — GitHub Identity

- [ ] GitHub Identity section in Settings
- [ ] Identity in onboarding wizard
- [ ] `gh auth` status + switch

---

## Phase 8: Role-Plugin Repo Updates

All 6 role-plugin repos need skill updates for the project workflow.

### 8.1 Programmer (`/tmp/ai-maestro-programmer-agent`)
- [ ] New skill: `ampa-project-workflow` (task execution checklist)
- [ ] New skill: `ampa-local-repo-management` (multi-repo awareness)
- [ ] Update main agent: reference new scripts in quick-reference
- [ ] CPV validate + bump version + push

### 8.2 Integrator (`/tmp/ai-maestro-integrator-agent`)
- [ ] New skill: `amia-pr-review-workflow` (PR review + merge)
- [ ] New skill: `amia-repo-creation` (create repos for project)
- [ ] CPV validate + bump version + push

### 8.3 Orchestrator (`/tmp/ai-maestro-orchestrator-agent`)
- [ ] New skill: `amoa-task-assignment` (break down + assign)
- [ ] New skill: `amoa-progress-reporting` (report to MANAGER)
- [ ] New skill: `amoa-project-inspection` (query project state)
- [ ] CPV validate + bump version + push

### 8.4 Architect (`/tmp/ai-maestro-architect-agent`)
- [ ] New skill: `amaa-design-to-tasks` (design doc → issues → Orchestrator)
- [ ] New skill: `amaa-repo-structure` (repo creation + structure templates)
- [ ] CPV validate + bump version + push

### 8.5 Chief-of-Staff (`/tmp/ai-maestro-chief-of-staff`)
- [ ] New skill: `amcos-team-setup` (initial team bootstrapping)
- [ ] Update existing skills: COS doesn't assign tasks (Orchestrator does)
- [ ] CPV validate + bump version + push

### 8.6 Manager (`/tmp/ai-maestro-assistant-manager-agent`)
- [ ] Update skills: receives reports from Orchestrator directly
- [ ] Update skills: doesn't assign tasks (Orchestrator does)
- [ ] CPV validate + bump version + push

---

## Phase 9: AI Maestro Core Plugin Update

The `ai-maestro` plugin (marketplace: `Emasoft/ai-maestro-plugins`) needs:

- [ ] New slash commands for project scripts: `/amp-project-info`, `/amp-team-members`, `/amp-clone-repo`, etc.
- [ ] Update `agent-messaging` skill: document Orchestrator title messaging rules
- [ ] Update `team-governance` skill: document 4 titles (MANAGER, COS, ORCHESTRATOR, MEMBER)
- [ ] Update `team-kanban` skill: document GitHub-only kanban (no local storage)
- [ ] New skill: `project-management` — teaches agents about project structure, repos, PRs

---

## Phase 10: Testing

### 10.1 Unit tests
- [ ] `lib/github-cli.ts` — mock `gh` commands
- [ ] Governance: ORCHESTRATOR messaging rules

### 10.2 Integration tests
- [ ] Create team with IpaziaSoftware org project
- [ ] Verify COS + Orchestrator created
- [ ] Agent clones repo, creates branch, submits PR
- [ ] Integrator reviews + merges PR
- [ ] Orchestrator tracks task completion

### 10.3 End-to-end workflow test
- [ ] Full cycle: User → MANAGER → COS → Architect → Orchestrator → Programmer → Integrator → Done

---

## Implementation Order

```
Phase 1: lib/github-cli.ts
  ↓
Phase 2.1: Agent scripts (amp-project-*.sh)
  ↓                          ↓ (parallel)
Phase 3: Multi-repo detection    Phase 7: Settings GitHub identity
  ↓
Phase 4: PR workflow definitions
  ↓
Phase 5: Team creation wizard
  ↓
Phase 6: Team page redesign
  ↓
Phase 8: Role-plugin skill updates (6 repos, parallel)
  ↓
Phase 9: AI Maestro core plugin update
  ↓
Phase 10: Testing
```

**Governance change (ORCHESTRATOR title)** should be done FIRST as Phase 0 since it affects everything.

---

## Estimated Effort

| Phase | Estimate |
|-------|----------|
| 0: Governance (ORCHESTRATOR title) | 2 hours |
| 1: github-cli.ts | 3 hours |
| 2: Agent scripts + skills mapping | 3 hours |
| 3: Multi-repo detection | 1 hour |
| 4: PR workflow definitions | 1 hour |
| 5: Team creation wizard | 4 hours |
| 6: Team page redesign | 3 hours |
| 7: Settings GitHub identity | 1 hour |
| 8: Role-plugin skill updates (6 repos) | 4 hours |
| 9: Core plugin update | 2 hours |
| 10: Testing | 3 hours |
| **Total** | **~27 hours** |
