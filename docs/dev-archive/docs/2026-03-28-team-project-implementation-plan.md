# Team + Project Creation — Implementation Plan

**Date:** 2026-03-28
**Status:** TODO
**Spec:** docs_dev/2026-03-28-team-project-creation-spec.md

## Phase 1: GitHub CLI Wrapper (`lib/github-cli.ts`)

### 1.1 Create `lib/github-cli.ts`
- [ ] `getAuthStatus()` → current `gh auth status --json` (username, token scopes, org memberships)
- [ ] `switchIdentity(username)` → `gh auth switch --user <username>`
- [ ] `listIdentities()` → parse `gh auth status` for all logged-in accounts
- [ ] `ensureIdentity(username)` → switch if not current, throw if not authenticated
- [ ] `listRepos(owner?)` → `gh repo list [owner] --json name,url,description,isPrivate,isFork --limit 200`
- [ ] `createRepo(name, opts)` → `gh repo create [org/]<name> --public|--private --description "..." --add-readme`
- [ ] `listOrgs()` → `gh api /user/orgs --jq '.[].login'`
- [ ] `listProjects(owner)` → `gh project list --owner <owner> --format json`
- [ ] `createProject(owner, title)` → `gh project create --owner <owner> --title "<title>" --format json`
- [ ] `getProject(owner, number)` → `gh project view <number> --owner <owner> --format json`
- [ ] `validateProjectUrl(url)` → parse URL, extract owner+number, verify ownership via `getProject`
- [ ] `listProjectItems(owner, number)` → `gh project item-list <number> --owner <owner> --format json`
- [ ] `extractReposFromProjectItems(items)` → deduplicate repo URLs from issue references
- [ ] All functions: prefix with `ensureIdentity(configuredUser)` before executing

### 1.2 Add GitHub identity to AI Maestro config
- [ ] Add `githubUsername` field to `~/.aimaestro/config.json` (or `hosts.json` self-host entry)
- [ ] Set during onboarding wizard
- [ ] Editable in Settings page

## Phase 2: API Endpoints

### 2.1 GitHub proxy endpoints
- [ ] `GET /api/github/auth/status` → calls `getAuthStatus()`
- [ ] `POST /api/github/auth/switch` → calls `switchIdentity(username)`
- [ ] `GET /api/github/repos` → calls `listRepos()`, query param `?owner=<org>` optional
- [ ] `POST /api/github/repos` → calls `createRepo(name, opts)`
- [ ] `GET /api/github/orgs` → calls `listOrgs()`
- [ ] `GET /api/github/projects` → calls `listProjects(owner)`
- [ ] `POST /api/github/projects` → calls `createProject(owner, title)`
- [ ] `GET /api/github/projects/validate` → calls `validateProjectUrl(url)`, returns owner info + item count

### 2.2 Team creation endpoint
- [ ] `POST /api/teams/create-with-project` — the big one:
  - Accepts: `{ name, description, repos[], project: { type, url?, name?, owner? }, cos: { personaName, avatar }, password }`
  - Validates password
  - Ensures `gh` identity
  - Creates GitHub repos (if any new)
  - Creates GitHub project (if new) or validates imported
  - Scans imported project for repos → auto-adds
  - Creates team in `teams.json` with `githubProjectUrl`, `githubProjectNumber`, `githubOwner`, `repos[]`
  - Creates COS agent (registry + tmux + role-plugin)
  - Returns team ID + COS agent ID

### 2.3 Team repos management
- [ ] `GET /api/teams/{id}/repos` → list associated repos
- [ ] `POST /api/teams/{id}/repos` → add repo URL
- [ ] `DELETE /api/teams/{id}/repos` → remove repo URL
- [ ] `POST /api/teams/{id}/repos/scan` → scan GitHub Project items, discover new repos, auto-add

## Phase 3: Types + Registry Updates

### 3.1 Update `types/team.ts`
- [ ] Add fields: `repos: string[]`, `githubProjectUrl: string`, `githubProjectNumber: number`, `githubOwner: string`
- [ ] Remove any remaining `type` references (should already be done)

### 3.2 Update `lib/team-registry.ts`
- [ ] `createTeam()` → accept repos + project fields
- [ ] `updateTeamRepos(teamId, repos)` → update repos array
- [ ] `addRepoToTeam(teamId, repoUrl)` → append if not duplicate

### 3.3 Update `services/teams-service.ts`
- [ ] `createTeamWithProject()` — orchestrates the full wizard flow
- [ ] `scanProjectForRepos(teamId)` — discovers repos from project items
- [ ] `getTeamProject(teamId)` — returns project details for team page

## Phase 4: Agent Project Query Scripts

### 4.1 Create agent-facing project query scripts
Agents need to query project/team/member details via AI Maestro scripts.

- [ ] `amp-project-info.sh` — returns: team name, project URL, repos list, kanban URL
  - Calls: `GET /api/teams/{teamId}` (agent resolves its own teamId from registry)
  - Output: JSON with project details

- [ ] `amp-team-members.sh` — returns: list of team members with names, roles, status
  - Calls: `GET /api/teams/{teamId}` → `agentIds` → `GET /api/agents/{id}` for each
  - Output: JSON array of `{ name, personaName, title, role, status, workingDirectory }`

- [ ] `amp-project-repos.sh` — returns: list of repos with clone URLs
  - Calls: `GET /api/teams/{teamId}/repos`
  - Output: JSON array of `{ name, url, cloneUrl, description }`

- [ ] Update the `ai-maestro-agents-management` skill to document these scripts
- [ ] Install scripts to `~/.local/bin/` via installer

### 4.2 Agent local repo management
Each agent can clone multiple repos into its working directory.

- [ ] Agent clones repos: `git clone <url> <agentWorkDir>/<repoName>`
- [ ] Multiple repos can coexist in `~/agents/<persona>/`
- [ ] The Orchestrator assigns tasks referencing specific repos
- [ ] Agent decides which repo to clone based on task requirements

### 4.3 Update agent profile: multi-repo detection
- [ ] Update `handleDetectRepos` in `AgentProfile.tsx`:
  - Scan `<workDir>/` for ALL git repos (not just the root)
  - `find <workDir> -maxdepth 2 -name .git -type d`
  - Each found repo: extract remote URL, branch, status
  - Show list in profile panel Repositories section
- [ ] Update `GET /api/agents/{id}/repos` endpoint:
  - Return array of `{ path, remote, branch, status }` for all detected repos
  - Not just the root repo

## Phase 5: Team Creation Wizard UI

### 5.1 Create `app/teams/create/page.tsx`
Multi-step wizard with progress indicator.

- [ ] **Step 1: Team Info**
  - Team name (text input, validated unique)
  - Description (textarea)
  - Next button

- [ ] **Step 2: GitHub Repos**
  - Tab selector: "Select Existing" / "Create New"
  - Existing: searchable list with checkboxes, loaded from `GET /api/github/repos`
  - Org selector dropdown (if user has orgs) via `GET /api/github/orgs`
  - New: inline form (name, public/private, description), "Add" button, accumulates in a list
  - Selected repos shown as chips/tags below
  - Next button

- [ ] **Step 3: GitHub Project**
  - Radio: "Create New Project" / "Import Existing"
  - New: project name input + owner selector (personal or org)
  - Import: URL input + "Validate" button → shows project details if valid
    - On valid import: auto-scan items, show discovered repos, offer to add them
  - Next button

- [ ] **Step 4: Chief-of-Staff**
  - Persona Name (text input, validated unique on host)
  - Avatar picker (same component as agent creation)
  - Info box: "Role-plugin and title are predefined for Chief-of-Staff"
  - Next button

- [ ] **Step 5: Confirm + Create**
  - Summary card showing all selections
  - Password input
  - "Create Team" button (disabled until password entered)
  - Loading state during creation
  - Success → redirect to team page

### 5.2 Link from main Teams page
- [ ] Add "Create Team" button to `/teams` page header
- [ ] Links to `/teams/create`

## Phase 6: Team Page Redesign

### 6.1 Update `app/teams/[id]/page.tsx`
- [ ] **Header section:**
  - Team name, description
  - COS badge + avatar
  - GitHub Project link (external)
  - Repo count

- [ ] **Kanban board section:**
  - Uses existing `lib/github-project.ts` (already a GitHub viewer)
  - Columns from GitHub Project Status field
  - Cards = GitHub issues
  - Drag-and-drop → updates GitHub via `gh project item-edit`
  - Auto-refresh every 30s

- [ ] **Agent list section:**
  - All team members with avatar, name, title, status
  - Click → opens agent profile panel
  - "Add Agent" button (only for COS/MANAGER)

- [ ] **Repos section:**
  - List of associated repos with name, URL, description
  - "Add Repo" button
  - "Scan Project" button (discovers new repos from project items)
  - Each repo: link to GitHub, last commit info

### 6.2 GitHub identity gate
- [ ] On team page load: check `~/.aimaestro/config.json` → `githubUsername`
- [ ] Compare with `gh auth status` → currently active identity
- [ ] If mismatch: show banner "This project was created with identity X. Switch identity?"
- [ ] If not authenticated: show banner "Please authenticate with `gh auth login`"

## Phase 7: Orchestrator Task Assignment Flow

### 7.1 Document the workflow in COS + Orchestrator skills
- [ ] Orchestrator receives design doc from Architect (via AMP message)
- [ ] Orchestrator breaks down into parallelizable tasks
- [ ] For each task: identifies which repo it affects, which agent should do it
- [ ] Orchestrator sends task assignment via AMP to the agent:
  ```
  Subject: "Task: Implement user auth module"
  Body: {
    repo: "https://github.com/org/backend-api",
    branch: "feature/user-auth",
    designRef: "docs/design.md#section-3",
    dependencies: ["task-42"],
    acceptance: "All tests pass, PR created"
  }
  ```
- [ ] Agent receives message → clones repo (if not already) → creates branch → works → creates PR
- [ ] Agent sends completion message back to Orchestrator

### 7.2 Agent repo clone automation
- [ ] When agent receives task with `repo` field:
  - Check if repo already cloned in workDir: `ls <workDir>/<repoName>/.git`
  - If not: `git clone <url> <workDir>/<repoName>`
  - cd into repo, create feature branch
- [ ] This is handled by the agent's own Claude Code session (not AI Maestro server)
- [ ] The agent skill files (from role-plugin) document how to handle task messages

## Phase 8: Settings Page — GitHub Identity

### 8.1 Add GitHub section to Settings
- [ ] New section: "GitHub Identity"
  - Shows current `gh auth status` (username, scopes)
  - Dropdown to switch between authenticated identities
  - "Login" button → instructs user to run `gh auth login`
  - "Set as AI Maestro default" button → saves to config

### 8.2 Onboarding integration
- [ ] Add GitHub identity step to onboarding wizard
- [ ] Check `gh auth status` on startup
- [ ] If not authenticated: show setup prompt

## Phase 9: Testing

### 9.1 Unit tests
- [ ] `lib/github-cli.ts` — mock `execSync` calls, verify command construction
- [ ] `services/teams-service.ts` — test `createTeamWithProject` flow

### 9.2 Integration tests
- [ ] `tests/test-team-creation.sh`:
  - Create team with existing repo + new project
  - Verify team in `teams.json`
  - Verify COS agent created
  - Verify GitHub project accessible
  - Delete team, verify cleanup
- [ ] `tests/test-github-identity.sh`:
  - Check auth status
  - Validate project URL

### 9.3 Manual testing
- [ ] Create team via wizard with IpaziaSoftware org
- [ ] Import existing project: `https://github.com/orgs/IpaziaSoftware/projects/1`
- [ ] Verify kanban shows project items
- [ ] Verify COS agent is online and responsive

## Implementation Order (Dependencies)

```
Phase 1 (github-cli.ts)
  ↓
Phase 2.1 (API endpoints)
  ↓
Phase 3 (types + registry)     ← parallel with Phase 4
  ↓                               ↓
Phase 2.2 (team creation API)   Phase 4 (agent scripts)
  ↓
Phase 5 (wizard UI)
  ↓
Phase 6 (team page redesign)   ← parallel with Phase 8
  ↓                               ↓
Phase 7 (orchestrator flow)    Phase 8 (settings)
  ↓
Phase 9 (testing)
```

## Critical Path

1. `lib/github-cli.ts` — everything depends on this
2. Team creation API — the wizard calls this
3. Wizard UI — user-facing entry point
4. Team page — where users go after creation

## Additional Notes

- **Agent working directories:** Each agent persona gets `~/agents/<persona-name>/`. Multiple git repos can be cloned inside this directory. The Orchestrator tells agents which repo to clone via AMP messages.
- **Multi-repo detection:** The agent profile panel's "Detect Repositories" must scan `<workDir>` recursively (maxdepth 2) for `.git` directories, not just check the root.
- **GitHub organizations:** Some features (team permissions, Projects v2 with custom fields) require a GitHub organization. The wizard should detect this and suggest creating an org if needed.
- **The MANAGER is NOT part of any team** by default. It oversees all teams. It can temporarily join a team to inspect/participate, then leave.
- **Sub-agents are invisible** to the Orchestrator. The Orchestrator messages the main agent persona. What sub-agents that persona spawns internally is its own business.
