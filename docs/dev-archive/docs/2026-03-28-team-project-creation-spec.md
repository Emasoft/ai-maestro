# Team + Project Creation Workflow — Full Specification

**Date:** 2026-03-28
**Status:** DESIGN (not implemented)
**Priority:** HIGH — this is the core workflow for AI Maestro

## Overview

Creating a team = creating a project. A team IS a project. The workflow combines:
1. GitHub repository selection/creation
2. GitHub Project (kanban) creation or import
3. COS agent creation
4. All in one wizard, one password prompt

## Prerequisites

### GitHub Identity Management

- Every AI Maestro user MUST have a GitHub identity set during onboarding or in Settings
- `gh` CLI may have multiple authenticated identities
- AI Maestro stores the active identity and switches to it before any `gh` operation
- Command: `gh auth switch --user <username>` (or `gh auth status --active`)
- Projects are identity-scoped: wrong identity = "Please authenticate with `gh` to access this project"
- Different identities cannot access projects created by other identities

### Settings Integration

- Settings page: "GitHub Identity" section
  - Shows current `gh auth status`
  - Username, email, token scope
  - Button to switch between authenticated identities
  - Link to `gh auth login` if not authenticated

## Team Creation Wizard (Step-by-Step)

### Step 1: Team Info
- **Team name** (validated as unique in AI Maestro)
- **Description** (free text)

### Step 2: GitHub Repositories
- **Option A: Select existing repos** — list user's repos via `gh repo list --json name,url,description --limit 100`
  - Multi-select checkboxes
  - Search/filter by name
- **Option B: Create new repo(s)** — inline form:
  - Repo name (validated by GitHub)
  - Public/Private toggle
  - Description (optional)
  - Initialize with README
  - Created via `gh repo create <name> --public/--private --description "..." [--clone]`
  - Default branch rules applied automatically
  - If user has an organization, offer org/personal choice
    - Some GitHub features require organization (Projects, team permissions)
    - `gh repo create <org>/<name>` for org repos
- Can do both: select some existing + create some new

### Step 3: GitHub Project (Kanban)
- **Option A: Create new project**
  - Project name (validated by GitHub for uniqueness within the user/org)
  - Created via `gh project create --owner <user-or-org> --title "<name>"`
  - Default columns: Backlog, To Do, In Progress, Review, Done
  - Link selected repos to project: `gh project field-create <number> ...` or add items
- **Option B: Import existing project**
  - Paste GitHub Project URL (e.g., `https://github.com/orgs/IpaziaSoftware/projects/1`)
  - AI Maestro validates:
    - URL format is valid GitHub Project URL
    - Project belongs to the authenticated user/org
    - `gh project view <number> --owner <owner>` succeeds
  - Auto-scan existing project items for repos:
    - Issues from various repos are already in the project
    - Extract repo URLs from issue references
    - Auto-add those repos to the team's repo list

### Step 4: Chief-of-Staff Creation
- **Persona Name** (e.g., "Sarah-COS") — validated unique on this host
- **Avatar** — picker (same as agent creation)
- Everything else is predefined:
  - Title: CHIEF-OF-STAFF (auto-assigned)
  - Role-plugin: `ai-maestro-chief-of-staff` (auto-installed)
  - Program: `claude` (fixed, COS must be Claude)
  - programArgs: `--agent amcos-main-agent --name <persona> --dangerously-skip-permissions`
  - Working directory: `~/agents/<persona-name>/` (auto-created)

### Step 5: Confirm + Create
- Summary of everything:
  - Team: name, description
  - Repos: list
  - Project: URL (new or imported)
  - COS: name, avatar
- **Single "Create Team" button** — requires password
- On click:
  1. Create GitHub project (if new)
  2. Create GitHub repos (if new)
  3. Link repos to project
  4. Create team in `teams.json`
  5. Create COS agent in registry
  6. Install COS role-plugin (`--scope local`)
  7. Create tmux session for COS
  8. Launch Claude with COS persona

## Post-Creation: Team Page

### Layout
- **Header:** Team name, description, COS badge, repo count
- **Kanban board:** Read-only viewer of GitHub Project board
  - Columns from GitHub Project "Status" field
  - Cards = GitHub issues
  - Click card → opens GitHub issue in browser
  - Drag-and-drop updates GitHub (via `gh project item-edit`)
- **Agent list:** Team members
  - Initially: only COS
  - Shows: name, avatar, title, status (online/offline)
  - Click → opens agent profile panel
- **Repos list:** Associated repositories
  - Auto-updated when GitHub Project imports issues from new repos

### Dynamic Repo Discovery
When the kanban loads items from GitHub:
- Parse each item's `repository` field
- If repo URL not in the team's repo list → add it automatically
- Update `teams.json` with the new repo

## Recommended Workflow (Post-Creation)

1. **User creates MANAGER agent** (separate from team creation, via main dashboard)
   - MANAGER is usually teamless
   - MANAGER has global oversight

2. **User talks to MANAGER** (via terminal)
   - Gives high-level project requirements
   - MANAGER breaks down into actionable tasks

3. **MANAGER messages COS** (via AMP)
   - "Here are the project requirements: ..."
   - COS acknowledges

4. **COS creates Architect agent** (via AI Maestro API)
   - Uses default `ai-maestro-architect-agent` role-plugin
   - Adds to team

5. **Architect writes design document**
   - Pushed to the team's GitHub repo
   - Creates GitHub issues for each component

6. **COS creates remaining agents** based on Architect's design
   - Programmer agents, integrator, etc.
   - Each gets appropriate role-plugin
   - Each added to team

7. **MANAGER approves each step** via AMP messages
   - COS → MANAGER: "Architect proposes these team members: ..."
   - MANAGER → COS: "Approved" or "Change X"

8. **MANAGER notifies user**
   - "Team is configured and ready to start development"

## API Endpoints Needed

```
POST /api/teams/create-with-project  — Full wizard endpoint
  Body: { name, description, repos[], project: { type: 'new'|'import', url?, name? }, cos: { personaName, avatar } }
  Requires: password

GET /api/github/repos                — List user's repos via gh
GET /api/github/orgs                 — List user's orgs via gh
POST /api/github/repos/create        — Create new repo via gh
GET /api/github/projects             — List user's projects via gh
POST /api/github/projects/create     — Create new project via gh
GET /api/github/projects/validate    — Validate project URL ownership
GET /api/github/auth/status          — Current gh auth identity
POST /api/github/auth/switch         — Switch gh auth identity

GET /api/teams/{id}/repos            — List team's repos
POST /api/teams/{id}/repos           — Add repo to team
DELETE /api/teams/{id}/repos/{url}   — Remove repo from team
```

## Files Affected

### New Files
- `app/teams/create/page.tsx` — Team creation wizard (multi-step form)
- `lib/github-cli.ts` — Wrapper around `gh` CLI commands (repos, projects, auth)
- `app/api/github/*/route.ts` — GitHub API proxy endpoints
- `app/api/teams/create-with-project/route.ts` — Combined creation endpoint

### Modified Files
- `types/team.ts` — Add `repos: string[]`, `githubProjectUrl: string`, `githubProjectNumber: number`, `githubOwner: string`
- `lib/team-registry.ts` — Support repos field
- `services/teams-service.ts` — `createTeamWithProject()` combining all steps
- `app/teams/[id]/page.tsx` — Team page with kanban + agent list + repos
- `components/team-meeting/` — Adapt to new project-centric model
- Settings page — GitHub identity section

## Estimated Effort

| Phase | Description | Estimate |
|-------|-------------|----------|
| 1 | `lib/github-cli.ts` + API endpoints | 2-3 hours |
| 2 | Team creation wizard UI (multi-step) | 3-4 hours |
| 3 | GitHub Project creation/import logic | 2-3 hours |
| 4 | Auto-COS creation integration | 1 hour (mostly done) |
| 5 | Team page redesign (kanban viewer + agent list + repos) | 3-4 hours |
| 6 | Dynamic repo discovery | 1 hour |
| 7 | GitHub identity management in Settings | 1-2 hours |
| 8 | Testing | 2 hours |
| **Total** | | **~15-20 hours** |
