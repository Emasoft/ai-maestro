# Team + Project — Final Implementation Plan v3

**Date:** 2026-03-28
**Status:** FINAL PLAN — ready for implementation
**Investigation reports:**
- `2026-03-28-github-projects-v2-investigation.md`
- `2026-03-28-orchestrator-kanban-gaps.md`
- `2026-03-28-role-plugin-project-gaps.md`

---

## PREREQUISITE: Fix `gh` auth scope

```bash
gh auth refresh -s project
```
The `project` scope is required for ALL `gh project` commands. Currently missing.

---

## Phase 0: Governance — ORCHESTRATOR title + Kanban authority

### 0.1 Types update
- [ ] `types/agent.ts` — add `'orchestrator'` to governance title union
- [ ] `types/team.ts` — add `orchestratorId?: string` to Team interface

### 0.2 Governance logic
- [ ] `lib/governance.ts`:
  - Add `isOrchestrator(agentId)` check
  - Update messaging rules: ORCHESTRATOR↔MANAGER direct, ORCHESTRATOR→MEMBERs direct
  - ORCHESTRATOR can manage kanban (create/move/close cards)
  - COS + MANAGER can also manage kanban (not primary responsibility)
  - MEMBERs: kanban view-only (report to Orchestrator)

### 0.3 Role-plugin binding
- [ ] `services/role-plugin-service.ts`:
  - Add `TITLE_PLUGIN_MAP['orchestrator'] = 'ai-maestro-orchestrator-agent'`
  - `autoAssignRolePluginForTitle('orchestrator')` installs orchestrator plugin

### 0.4 AMP message filter
- [ ] Update server-side message routing to allow ORCHESTRATOR↔MANAGER direct messaging

---

## Phase 1: `lib/github-cli.ts` — GitHub CLI Wrapper

### 1.1 Auth management
- [ ] `getAuthStatus(): Promise<{ username, scopes[], orgs[] }>`
  - Uses: `gh auth status --show-token 2>&1` parsed
- [ ] `listIdentities(): Promise<string[]>`
  - Uses: `gh auth status` → parse all logged-in accounts
- [ ] `switchIdentity(username): Promise<void>`
  - Uses: `gh auth switch --user <username>`
- [ ] `ensureIdentity(username): Promise<void>`
  - Checks current, switches if different, throws if not authenticated

### 1.2 Repository operations
- [ ] `listRepos(owner?): Promise<Repo[]>`
  - Uses: `gh repo list [owner] --json name,url,description,isPrivate,defaultBranchRef --limit 200`
- [ ] `createRepo(name, opts: { org?, private?, description?, readme? }): Promise<Repo>`
  - Uses: `gh repo create [org/]<name> --public|--private [--description "..."] [--add-readme] --clone=false`
  - After creation: set branch protection on default branch
- [ ] `listOrgs(): Promise<string[]>`
  - Uses: `gh api /user/orgs --jq '.[].login'`
- [ ] `cloneRepo(url, targetDir): Promise<string>`
  - Uses: `git clone <url> <targetDir>`
  - Returns: local path
- [ ] `setBranchProtection(owner, repo, branch): Promise<void>`
  - Uses: `gh api /repos/{owner}/{repo}/branches/{branch}/protection -X PUT -f ...`
  - Rules: require PR review, require status checks

### 1.3 GitHub Projects v2 operations
- [ ] `listProjects(owner): Promise<Project[]>`
  - Uses: `gh project list --owner <owner> --format json`
- [ ] `createProject(owner, title): Promise<{ number, url }>`
  - Uses: `gh project create --owner <owner> --title "<title>" --format json`
- [ ] `getProject(owner, number): Promise<ProjectDetail>`
  - Uses: `gh project view <number> --owner <owner> --format json`
- [ ] `validateProjectUrl(url): Promise<{ valid, owner, number, title }>`
  - Parses URL: `https://github.com/orgs/<owner>/projects/<number>` or `https://github.com/users/<owner>/projects/<number>`
  - Validates ownership via `getProject()`
- [ ] `listProjectItems(owner, number): Promise<ProjectItem[]>`
  - Uses: `gh project item-list <number> --owner <owner> --format json --limit 500`
- [ ] `extractReposFromItems(items): string[]`
  - Deduplicate repo URLs from item repository references
- [ ] `configureProjectColumns(owner, number, columns: string[]): Promise<void>`
  - Uses: `gh project field-create` for Status field options
  - Default AI Maestro columns: Backlog, To Do, In Progress, Review, Done

### 1.4 Kanban operations (for Orchestrator scripts)
- [ ] `createProjectItem(owner, number, issueUrl): Promise<string>`
  - Uses: `gh project item-add <number> --owner <owner> --url <issueUrl> --format json`
- [ ] `moveProjectItem(owner, number, itemId, statusValue): Promise<void>`
  - Uses GraphQL: `updateProjectV2ItemFieldValue` mutation (same as in lib/github-project.ts)
- [ ] `archiveProjectItem(owner, number, itemId): Promise<void>`
  - Uses: `gh project item-archive <number> --owner <owner> --id <itemId>`
- [ ] `createIssue(owner, repo, title, body, labels?): Promise<{ number, url }>`
  - Uses: `gh issue create -R <owner>/<repo> --title "..." --body "..." [--label "..."]`
- [ ] `linkIssueToProject(owner, projectNumber, issueUrl): Promise<void>`
  - Uses: `gh project item-add`

### 1.5 PR operations (for agent scripts)
- [ ] `createPR(repoDir, title, body, base?): Promise<{ number, url }>`
  - Uses: `gh pr create --title "..." --body "..." [--base main]` (run from repoDir)
- [ ] `listPRs(owner, repo, state?): Promise<PR[]>`
  - Uses: `gh pr list -R <owner>/<repo> [--state open] --json number,title,author,state,url`
- [ ] `reviewPR(owner, repo, number, action, body?): Promise<void>`
  - Uses: `gh pr review <number> -R <owner>/<repo> --approve|--request-changes [--body "..."]`
- [ ] `mergePR(owner, repo, number, method?): Promise<void>`
  - Uses: `gh pr merge <number> -R <owner>/<repo> --squash|--merge|--rebase`

---

## Phase 2: Agent Scripts (installed to `~/.local/bin/`)

### 2.1 Project info scripts
- [ ] `amp-project-info.sh [--team <teamId>]`
  - Auto-detects teamId from agent's registry entry
  - Calls: `GET /api/teams/{teamId}`
  - Output: team name, description, project URL, repos list, member count

- [ ] `amp-team-members.sh [--team <teamId>]`
  - Calls: `GET /api/teams/{teamId}` + resolves agent details
  - Output: JSON array `[{ name, persona, title, role, status, workDir }]`

- [ ] `amp-project-repos.sh [--team <teamId>]`
  - Calls: `GET /api/teams/{teamId}/repos`
  - Output: JSON array `[{ name, url, cloneUrl, description }]`

### 2.2 Repo management scripts
- [ ] `amp-clone-repo.sh <url> [<localName>]`
  - Clones to `<agentWorkDir>/<localName or repoName>`
  - Registers clone in agent profile (auto-detected by repo scan)
  - Configures git identity from AI Maestro config

- [ ] `amp-list-local-repos.sh`
  - Scans agent workDir: `find <workDir> -maxdepth 2 -name .git -type d`
  - For each: remote URL, current branch, clean/dirty status
  - Output: JSON array

- [ ] `amp-create-repo.sh <name> [--org <org>] [--private] [--description "..."]`
  - Creates repo via `gh repo create`
  - Sets branch protection
  - Adds repo to team's project: `POST /api/teams/{teamId}/repos`
  - Creates `.github/pull_request_template.md` with AI Maestro task reference format

### 2.3 Branch + PR scripts
- [ ] `amp-create-branch.sh <repo-path> <branch-name>`
  - `cd <repo-path> && git checkout -b <branch-name>`
  - Pushes branch to origin: `git push -u origin <branch-name>`

- [ ] `amp-submit-pr.sh <repo-path> <title> [--body "..."] [--base main]`
  - From repo dir: `gh pr create --title "..." --body "..." --base <base>`
  - Auto-includes task reference in PR body if available
  - Reports PR URL

### 2.4 Task reporting scripts
- [ ] `amp-task-done.sh <message>`
  - Sends completion message to Orchestrator via AMP
  - Auto-detects Orchestrator from team config
  - `amp-send.sh <orchestrator-name> "Task Complete" "<message>"`

- [ ] `amp-task-blocked.sh <reason>`
  - Sends blocker to Orchestrator via AMP
  - `amp-send.sh <orchestrator-name> "Task Blocked" "<reason>"`

### 2.5 Kanban scripts (Orchestrator-only)
- [ ] `amp-kanban-create-task.sh <title> [--repo <repo>] [--assignee <agent>] [--labels "..."]`
  - Creates GitHub issue in specified repo
  - Links issue to team's GitHub Project
  - Sets Status to "To Do"
  - Sends assignment message to agent via AMP

- [ ] `amp-kanban-move.sh <item-id> <status>`
  - Moves kanban card to new status column
  - Status values: backlog, todo, in_progress, review, done

- [ ] `amp-kanban-list.sh [--status <status>] [--assignee <agent>]`
  - Lists project items filtered by status/assignee
  - Output: JSON array with task details

- [ ] `amp-kanban-archive.sh <item-id>`
  - Archives completed/cancelled card

### 2.6 Install all scripts
- [ ] New installer: `install-project-tools.sh`
  - Installs all `amp-project-*.sh`, `amp-clone-*.sh`, `amp-kanban-*.sh` to `~/.local/bin/`
  - Called by main `install.sh`

---

## Phase 3: Standard AI Maestro Kanban Template

When a new project is created, the GitHub Project gets configured with:

### 3.1 Status field columns (5 columns)
```
Backlog → To Do → In Progress → Review → Done
```
- Created via `gh project field-create` if Status field doesn't have all columns
- Or configured via GraphQL `updateProjectV2` mutation

### 3.2 Custom fields
- [ ] **Priority** (single-select): Critical, High, Medium, Low
  - `gh project field-create <number> --owner <owner> --name Priority --data-type SINGLE_SELECT`
- [ ] **Assignee** (text): Agent persona name
  - `gh project field-create <number> --owner <owner> --name Assignee --data-type TEXT`
- [ ] **Repository** (text): Which repo this task lives in
  - `gh project field-create <number> --owner <owner> --name Repository --data-type TEXT`
- [ ] **Task Type** (single-select): Feature, Bug, Refactor, Docs, Test, Infra
  - `gh project field-create <number> --owner <owner> --name "Task Type" --data-type SINGLE_SELECT`

### 3.3 PR template (`.github/pull_request_template.md`)
```markdown
## Task Reference
- Issue: #
- Project Card:

## Changes
-

## Testing
- [ ] Tests pass locally
- [ ] No new warnings/errors

## Checklist
- [ ] Branch is up to date with main
- [ ] Code follows project conventions
- [ ] Commit messages follow conventional commits
```

### 3.4 Issue templates (`.github/ISSUE_TEMPLATE/task.md`)
```markdown
---
name: Task
about: Development task from AI Maestro kanban
labels: ai-maestro-task
---

## Description

## Acceptance Criteria
- [ ]

## Design Reference

## Assigned To
Agent:
Priority:
```

### 3.5 Implementation
- [ ] `lib/github-cli.ts` → `configureProjectTemplate(owner, number)`:
  - Creates all 5 Status field options
  - Creates 4 custom fields
  - Returns field IDs for use in card operations
- [ ] Store field IDs in team config: `teams.json` → `team.kanbanConfig.fieldIds`

---

## Phase 4: API Endpoints

### 4.1 GitHub proxy endpoints
*(Same as v2)*
- [ ] `GET /api/github/auth/status`
- [ ] `POST /api/github/auth/switch`
- [ ] `GET /api/github/repos`
- [ ] `POST /api/github/repos`
- [ ] `GET /api/github/orgs`
- [ ] `GET /api/github/projects`
- [ ] `POST /api/github/projects`
- [ ] `GET /api/github/projects/validate`

### 4.2 Team endpoints (updated)
- [ ] `POST /api/teams/create-with-project` — full wizard endpoint
- [ ] `GET /api/teams/{id}/repos`
- [ ] `POST /api/teams/{id}/repos`
- [ ] `DELETE /api/teams/{id}/repos`
- [ ] `POST /api/teams/{id}/repos/scan` — discover repos from project items

### 4.3 Kanban proxy endpoints (for agent scripts)
- [ ] `POST /api/teams/{id}/kanban/items` — create item (wraps `gh project item-add`)
- [ ] `PATCH /api/teams/{id}/kanban/items/{itemId}` — move item (wraps GraphQL mutation)
- [ ] `DELETE /api/teams/{id}/kanban/items/{itemId}` — archive item
- [ ] `GET /api/teams/{id}/kanban/items` — list items (wraps `gh project item-list`)

---

## Phase 5: Role-Plugin Skill Updates

### 5.1 Programmer (`ai-maestro-programmer-agent`) — 2 new skills

**Skill: `ampa-project-workflow`**
- [ ] SKILL.md: task execution checklist
- [ ] references/task-execution-checklist.md:
  ```
  1. Read task message from Orchestrator
  2. amp-project-repos.sh → identify target repo
  3. amp-list-local-repos.sh → check if already cloned
  4. amp-clone-repo.sh <url> → clone if needed
  5. amp-create-branch.sh <repo> feature/<task-description>
  6. Implement changes (NEVER on main branch)
  7. Run tests
  8. Commit with conventional commit message
  9. amp-submit-pr.sh <repo> "<title>" --body "Closes #<issue>"
  10. amp-task-done.sh "PR #N submitted for <repo>"
  ```
- [ ] references/task-message-format.md: how to parse Orchestrator's task assignment
- [ ] references/when-to-escalate.md: blocked? → amp-task-blocked.sh. Need clarification? → amp-send.sh to Orchestrator

**Skill: `ampa-multi-repo-management`**
- [ ] SKILL.md: managing multiple cloned repos
- [ ] references/repo-workspace.md: workDir layout, how repos coexist
- [ ] references/cross-repo-tasks.md: when a task spans multiple repos

### 5.2 Integrator (`ai-maestro-integrator-agent`) — 1 new skill

**Skill: `amia-project-integration`**
- [ ] SKILL.md: PR review + merge + repo creation workflow
- [ ] references/pr-review-checklist.md:
  ```
  1. Receive PR notification from Orchestrator
  2. Clone repo (if not local): amp-clone-repo.sh
  3. Fetch PR branch: git fetch origin pull/<N>/head:pr-<N>
  4. Review code changes
  5. Run tests on PR branch
  6. gh pr review <N> --approve | --request-changes --body "..."
  7. If approved: gh pr merge <N> --squash
  8. amp-task-done.sh "PR #N merged in <repo>"
  ```
- [ ] references/repo-creation.md: when and how to create new repos (amp-create-repo.sh)

### 5.3 Orchestrator (`ai-maestro-orchestrator-agent`) — 2 new skills

**Skill: `amoa-kanban-management`**
- [ ] SKILL.md: primary kanban manager duties
- [ ] references/kanban-operations.md:
  ```
  Create task: amp-kanban-create-task.sh "<title>" --repo <repo> --assignee <agent>
  Move card:   amp-kanban-move.sh <itemId> in_progress
  List tasks:  amp-kanban-list.sh --status todo
  Archive:     amp-kanban-archive.sh <itemId>
  ```
- [ ] references/kanban-template.md: standard column config, custom fields
- [ ] references/task-assignment-protocol.md:
  ```
  1. Break design into tasks (one per issue)
  2. For each task:
     a. amp-kanban-create-task.sh → creates issue + project card
     b. Identify best agent based on skills/role
     c. amp-send.sh <agent> "Task Assignment" with: repo, branch, design ref, acceptance criteria
     d. amp-kanban-move.sh <itemId> todo
  3. When agent reports done:
     a. amp-kanban-move.sh <itemId> review
     b. Notify Integrator to review PR
  4. When Integrator confirms merge:
     a. amp-kanban-move.sh <itemId> done
  ```

**Skill: `amoa-project-setup`**
- [ ] SKILL.md: how to initialize a project after team creation
- [ ] references/project-init-checklist.md:
  ```
  1. amp-project-info.sh → verify project config
  2. amp-kanban-list.sh → check if imported project has existing items
  3. If imported: scan items, identify repos, categorize tasks
  4. If new: wait for Architect's design doc before creating tasks
  5. Report project status to MANAGER: amp-send.sh <manager> "Project Status" ...
  ```

### 5.4 Architect (`ai-maestro-architect-agent`) — 2 new skills

**Skill: `amaa-project-design`**
- [ ] SKILL.md: design doc → tasks → Orchestrator handoff
- [ ] references/design-to-tasks.md:
  ```
  1. Receive project requirements from COS/MANAGER
  2. amp-project-repos.sh → understand existing repos
  3. Clone main repo: amp-clone-repo.sh
  4. Write design document (architecture, components, interfaces)
  5. Push design doc to repo
  6. Create GitHub issues for each component
  7. amp-send.sh <orchestrator> "Design Complete" with: repo, doc path, N components, M tasks
  8. Include recommended team composition
  ```
- [ ] references/team-composition-template.md: how to recommend agent types/count

**Skill: `amaa-repo-architecture`**
- [ ] SKILL.md: when/how to create repos, structure templates
- [ ] references/monorepo-vs-multirepo.md: decision framework
- [ ] references/repo-setup.md: amp-create-repo.sh usage + standard file structure

### 5.5 Chief-of-Staff (`ai-maestro-chief-of-staff`) — 2 new skills

**Skill: `amcos-project-bootstrap`**
- [ ] SKILL.md: what to do immediately after team creation
- [ ] references/bootstrap-checklist.md:
  ```
  1. amp-project-info.sh → verify team/project config
  2. Create Architect agent (if not auto-created)
  3. Give Architect the project requirements from MANAGER
  4. Wait for design doc
  5. Create Orchestrator (if not auto-created)
  6. Hand Orchestrator the design doc
  7. Create remaining agents as Orchestrator requests via amp-send.sh
  8. Report to MANAGER: "Team of N agents ready"
  ```

**Skill: `amcos-agent-creation`**
- [ ] SKILL.md: how to create agents for the team
- [ ] references/agent-creation-checklist.md: use aimaestro-agent.sh, install role-plugin, verify
- [ ] references/staffing-request-protocol.md: how Orchestrator requests new agents

### 5.6 Manager (`ai-maestro-assistant-manager-agent`) — 2 new skills

**Skill: `amama-project-oversight`**
- [ ] SKILL.md: how to oversee projects via Orchestrator reports
- [ ] references/report-review-checklist.md: what to check in progress reports
- [ ] references/escalation-handling.md: blocker resolution, priority conflicts

**Skill: `amama-project-creation`**
- [ ] SKILL.md: how to initiate new projects
- [ ] references/project-request-template.md: what info to give COS when creating a project
  ```
  Project: <name>
  Description: <what it does>
  GitHub org: <org-name>
  Repos needed: <list or "Architect will decide">
  Key requirements: <bullet points>
  Timeline: <milestone dates>
  ```

---

## Phase 6: Team Creation Wizard UI

*(Same as v2 but with Orchestrator creation in Step 4)*

- [ ] Step 1: Team name + description
- [ ] Step 2: GitHub repos (select/create, org support)
- [ ] Step 3: GitHub Project (create/import, validate, auto-scan)
- [ ] Step 4: COS persona + Orchestrator persona (both in one step)
- [ ] Step 5: Confirm + password → creates everything

---

## Phase 7: Team Page Redesign

- [ ] Kanban board (GitHub Project viewer with drag-and-drop)
- [ ] Agent list (COS, Orchestrator, Members)
- [ ] Repos list with auto-discovery
- [ ] GitHub identity gate
- [ ] Project info header

---

## Phase 8: Multi-Repo Detection in Agent Profile

- [ ] Update `GET /api/agents/{id}/repos` — recursive `.git` scan
- [ ] Update `AgentProfile.tsx` — display multiple repos
- [ ] "Clone From Project" button — picks from team's repo list

---

## Phase 9: Settings — GitHub Identity

- [ ] GitHub Identity section in Settings
- [ ] Onboarding wizard step
- [ ] Identity switching

---

## Phase 10: AI Maestro Core Plugin Update

- [ ] 12 new slash commands for project scripts
- [ ] Update `team-governance` skill: 4 titles
- [ ] Update `team-kanban` skill: Orchestrator is primary manager
- [ ] New skill: `project-management`
- [ ] Update `agent-messaging` skill: Orchestrator messaging rules

---

## Phase 11: Testing

- [ ] Auth scope: `gh auth refresh -s project`
- [ ] Create team with IpaziaSoftware org project
- [ ] Verify kanban template applied
- [ ] Agent clone + branch + PR cycle
- [ ] Integrator review + merge
- [ ] Orchestrator kanban card movement
- [ ] Full e2e: User → MANAGER → COS → Architect → Orchestrator → Programmer → Integrator → Done

---

## Implementation Order (Critical Path)

```
Phase 0: ORCHESTRATOR title governance change
  ↓
Phase 1: lib/github-cli.ts (all gh operations)
  ↓
Phase 2: Agent scripts (12 scripts)          Phase 3: Kanban template
  ↓                                             ↓
Phase 4: API endpoints                       Phase 9: Settings GitHub identity
  ↓
Phase 5: Role-plugin skill updates (6 repos, 11 new skills, parallel)
  ↓
Phase 6: Team creation wizard UI
  ↓
Phase 7: Team page redesign                  Phase 8: Multi-repo detection
  ↓
Phase 10: Core plugin update
  ↓
Phase 11: Testing
```

## Summary

| Deliverable | Count |
|-------------|:-----:|
| New governance title | 1 (ORCHESTRATOR) |
| New TypeScript modules | 1 (lib/github-cli.ts) |
| New agent scripts | 12 |
| New API endpoints | 16 |
| New role-plugin skills | 11 (across 6 repos) |
| New reference docs | ~25 |
| New UI pages | 1 (team creation wizard) |
| Redesigned UI pages | 1 (team page) |
| Updated UI components | 3 (settings, agent profile, governance) |
| Kanban template | 1 (5 columns, 4 custom fields, PR + issue templates) |
| **Total estimated effort** | **~30 hours** |
