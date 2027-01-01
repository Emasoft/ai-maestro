# AI Maestro Reference Standard v3

## 1. Governance Model

### 1.1 Titles (4-level hierarchy)
- MANAGER: singleton, full authority, usually teamless
- CHIEF-OF-STAFF: per-team leader, manages roster, routes external messages
- ORCHESTRATOR: per-team primary kanban manager, direct MANAGER communication
- MEMBER: default, reports to orchestrator

### 1.2 Team Rules
- All teams are closed (no open teams)
- Each agent belongs to at most one team
- Every team must have a COS
- Team creation requires governance password
- Team creation auto-creates COS

### 1.3 Messaging Matrix
- MANAGER -> anyone: direct
- COS -> team + MANAGER: direct
- ORCHESTRATOR -> team + MANAGER: direct (no COS relay)
- MEMBER -> teammates + COS + ORCHESTRATOR: direct; MANAGER: via COS

### 1.4 Kanban Authority
- ORCHESTRATOR: primary (create/move/close cards)
- COS + MANAGER: secondary
- MEMBER: view-only, reports via amp-task-done.sh

## 2. Agent Folder Isolation

### 2.1 Write Restrictions
- Agents MUST NOT write outside ~/agents/<persona-name>/
- No writes to /tmp/, ~/.aimaestro/, $HOME/ or any absolute path outside agent folder
- Temp files: $AGENT_DIR/tmp/ (not /tmp/)
- Reports: $AGENT_DIR/reports/

### 2.2 Multi-Repo Structure
```
~/agents/<persona>/
  repos/<repo-1>/
  repos/<repo-2>/
  reports/
  tmp/
```

### 2.3 Git/GitHub CLI Targeting
- Every `git` command MUST use `git -C "$REPO_PATH"`
- Every `gh` command MUST use `--repo "$OWNER/$REPO"` or `-R`
- Every `gh project` command MUST use `--owner "$OWNER"`
- Determine target repo BEFORE any operation

## 3. Shell Security

### 3.1 Input Sanitization
- All user-provided strings passed to execSync MUST be validated via shellSafe()
- shellSafe() rejects: ; & | ` $ ( ) { } ! # ' " \ < > * ? [ ] \n \r ~
- shellSafe() enforces max 2000 char length
- GraphQL variables passed via stdin (execSync input option), never via echo piping

### 3.2 API Route Security
- Phase 1: localhost-only, no authentication required
- All API routes bind to 127.0.0.1 only
- No CORS, no origin validation (Phase 1)
- Path parameters must be validated (UUID format, no traversal)

## 4. Role-Plugin System

### 4.1 Sources
- GitHub marketplace: ai-maestro-plugins (6 default role-plugins)
- Local marketplace: ~/agents/role-plugins/ (user-created only)
- Default plugins NOT stored locally (installed on-demand from marketplace)

### 4.2 Quad-Match Validation
1. plugin.json name == directory name
2. <name>.agent.toml exists at plugin root
3. [agent].name in TOML == plugin name
4. agents/<name>-main-agent.md exists with matching frontmatter

### 4.3 Title-Plugin Binding
- MANAGER -> ai-maestro-assistant-manager-agent (locked)
- CHIEF-OF-STAFF -> ai-maestro-chief-of-staff (locked)
- ORCHESTRATOR -> ai-maestro-orchestrator-agent (locked)
- MEMBER -> any (user choice)

### 4.4 Skill Injection
- All Haephestos-generated plugins auto-include aim-governance-rules + aim-agent-operations skills
- POST /api/agents/role-plugins/inject-skill for manual injection

## 5. AMP Scripts

### 5.1 Required Scripts (installed at ~/.local/bin/)
- amp-project-info.sh, amp-team-members.sh, amp-project-repos.sh
- amp-clone-repo.sh, amp-list-local-repos.sh, amp-create-repo.sh
- amp-create-branch.sh, amp-submit-pr.sh
- amp-task-done.sh, amp-task-blocked.sh
- amp-kanban-create-task.sh, amp-kanban-move.sh, amp-kanban-list.sh, amp-kanban-archive.sh

### 5.2 Script Requirements
- set -e at top
- Source amp-helper.sh
- Support --help flag
- Support --id flag for agent identity
- Support --team flag for team override
- Validate required arguments
- Check curl/jq/gh exist before use
- Handle empty API responses
- Exit non-zero on failure

## 6. API Contracts

### 6.1 GitHub Proxy
- GET /api/github/auth — returns { accounts[], hasProjectScope }
- POST /api/github/auth — { username } -> switch identity
- GET /api/github/repos — { repos[] }
- POST /api/github/repos — { name, org?, isPrivate?, description? } -> { repo }
- GET /api/github/orgs — { orgs[] }
- GET /api/github/projects — { projects[] } or validate?url=X -> { valid, owner, number }
- POST /api/github/projects — { owner, title } -> { project }

### 6.2 Team Kanban
- GET /api/teams/{id}/kanban/items — list items (filters: status, assignee)
- POST /api/teams/{id}/kanban/items — { title, repo?, assignee?, labels? } -> { issue, itemId }
- PATCH /api/teams/{id}/kanban/items/{itemId} — { status } -> move card
- DELETE /api/teams/{id}/kanban/items/{itemId} — archive

### 6.3 Team Creation
- POST /api/teams/create-with-project — full wizard endpoint with GitHub project, COS, orchestrator

## 7. UI Patterns

### 7.1 Terminal Tabs
- Use visibility:hidden NOT display:none for hidden terminals
- Never add session.id to terminal useEffect dependencies

### 7.2 Kanban Board
- Drag-and-drop via HTML5 API
- Blocked tasks: not draggable, amber lock icon
- Column filtering: sticky text input above cards
- Column sorting: ascending/descending by subject
- Column color: customizable palette, persisted in localStorage
- Blocked column: always red, not customizable

### 7.3 Accessibility
- All interactive elements need title or aria-label
- Clickable divs need role="button" tabIndex={0} onKeyDown
- Form inputs need associated labels (htmlFor/id)
