# GitHub Projects v2 — Complete Investigation Report

**Date:** 2026-03-28
**gh CLI version:** 2.88.1
**Auth status:** Logged in as Emasoft (active) + emasoft-agent (inactive)
**Token scopes:** gist, read:org, repo, workflow
**MISSING scope:** `project` (required for all `gh project` commands)

> **ACTION REQUIRED:** Run `gh auth refresh -s project` to add the `project` scope before any `gh project` commands will work.

---

## 1. Every `gh project` Subcommand with Parameters

### 1.1 Project Lifecycle

#### `gh project create`
Create a new GitHub Projects v2 board.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner. `"@me"` for current user. |
| `--title` | string | Title for the project |
| `--format` | string | Output format: `json` |
| `-q, --jq` | expression | Filter JSON output |
| `-t, --template` | string | Go template for output |

```bash
gh project create --owner "@me" --title "AI Maestro Sprint 1"
```

#### `gh project edit [<number>]`
Edit project metadata (title, description, visibility, readme).

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--title` | string | New title |
| `-d, --description` | string | New description |
| `--readme` | string | New readme content |
| `--visibility` | string | `PUBLIC` or `PRIVATE` |
| `--format` | string | Output format: `json` |

```bash
gh project edit 1 --owner Emasoft --title "New Title" --visibility PRIVATE
```

#### `gh project close [<number>]`
Close (or reopen) a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--undo` | bool | Reopen a closed project |
| `--format` | string | Output format: `json` |

```bash
gh project close 1 --owner Emasoft
gh project close 1 --owner Emasoft --undo  # reopen
```

#### `gh project delete [<number>]`
Permanently delete a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--format` | string | Output format: `json` |

```bash
gh project delete 1 --owner "@me"
```

#### `gh project copy [<number>]`
Copy a project (useful for templates).

| Flag | Type | Description |
|------|------|-------------|
| `--source-owner` | string | Login of the source owner |
| `--target-owner` | string | Login of the target owner |
| `--title` | string | Title for the new project |
| `--drafts` | bool | Include draft issues when copying |
| `--format` | string | Output format: `json` |

```bash
gh project copy 1 --source-owner Emasoft --target-owner IpaziaSoftware --title "Sprint Template"
```

### 1.2 Project Viewing & Listing

#### `gh project view [<number>]`
View project details.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `-w, --web` | bool | Open in browser |
| `--format` | string | Output format: `json` |

```bash
gh project view 1 --owner Emasoft --format json
```

#### `gh project list`
List projects for an owner.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--closed` | bool | Include closed projects |
| `-L, --limit` | int | Max projects (default 30) |
| `-w, --web` | bool | Open in browser |
| `--format` | string | Output format: `json` |

```bash
gh project list --owner Emasoft --format json
```

### 1.3 Field Management

#### `gh project field-list [<number>]`
List all fields in a project (Status, Priority, custom fields).

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `-L, --limit` | int | Max fields (default 30) |
| `--format` | string | Output format: `json` |

```bash
gh project field-list 1 --owner Emasoft --format json
```

#### `gh project field-create [<number>]`
Create a custom field in a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--name` | string | Field name |
| `--data-type` | string | `TEXT`, `SINGLE_SELECT`, `DATE`, `NUMBER` |
| `--single-select-options` | strings | Comma-separated options (for SINGLE_SELECT) |
| `--format` | string | Output format: `json` |

```bash
# Create a text field
gh project field-create 1 --owner "@me" --name "Agent" --data-type TEXT

# Create a single-select with options
gh project field-create 1 --owner "@me" --name "Priority" --data-type SINGLE_SELECT --single-select-options "Critical,High,Medium,Low"
```

#### `gh project field-delete`
Delete a field from a project.

| Flag | Type | Description |
|------|------|-------------|
| `--id` | string | **Required.** ID of the field to delete (node ID from field-list) |
| `--format` | string | Output format: `json` |

```bash
gh project field-delete --id PVTF_xxx
```

### 1.4 Item (Card) Management

#### `gh project item-list [<number>]`
List all items (cards) in a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `-L, --limit` | int | Max items (default 30) |
| `--query` | string | Filter using Projects filter syntax (github.com/GHES 3.20+) |
| `--format` | string | Output format: `json` |

```bash
# List all items
gh project item-list 1 --owner "@me" --format json --limit 100

# Filter by assignee
gh project item-list 1 --owner "@me" --query "assignee:monalisa"

# Filter by status and label
gh project item-list 1 --owner "@me" --query "label:bug -status:Done"

# Open issues assigned to self
gh project item-list 1 --owner "@me" --query "assignee:@me is:issue is:open"
```

**Filter Syntax** (Projects filter syntax):
- `assignee:<login>` or `assignee:@me`
- `label:<name>`
- `status:<column-name>`
- `is:issue`, `is:pr`, `is:draft`
- `is:open`, `is:closed`
- `-status:Done` (negation with dash)
- Full docs: https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/filtering-projects

#### `gh project item-create [<number>]`
Create a **draft issue** directly in the project (no repo issue).

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--title` | string | Title for the draft issue |
| `--body` | string | Body for the draft issue |
| `--format` | string | Output format: `json` |

```bash
gh project item-create 1 --owner "@me" --title "New task" --body "Description"
```

**Note:** This creates a draft issue item, NOT a real GitHub Issue. Draft issues live only in the project and don't have labels, assignees, etc. To create a real issue and add it, use `gh issue create` + `gh project item-add`.

#### `gh project item-add [<number>]`
Add an existing issue or PR to a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--url` | string | **Required.** URL of the issue or PR |
| `--format` | string | Output format: `json` |

```bash
gh project item-add 1 --owner "@me" --url https://github.com/org/repo/issues/42
```

#### `gh project item-edit`
Edit an item's field values or draft issue properties.

| Flag | Type | Description |
|------|------|-------------|
| `--id` | string | **Required.** Item ID (PVTI_...) |
| `--project-id` | string | Project ID (required for non-draft edits) |
| `--field-id` | string | Field ID to update |
| `--single-select-option-id` | string | Option ID for single-select fields |
| `--text` | string | Text value |
| `--number` | float | Number value |
| `--date` | string | Date value (YYYY-MM-DD) |
| `--iteration-id` | string | Iteration value ID |
| `--clear` | bool | Remove field value |
| `--title` | string | Title (draft issues only) |
| `--body` | string | Body (draft issues only) |
| `--format` | string | Output format: `json` |

```bash
# Set a single-select field (e.g., Status)
gh project item-edit --id PVTI_xxx --project-id PVT_xxx --field-id PVTF_xxx --single-select-option-id PVTSSFO_xxx

# Set a text field
gh project item-edit --id PVTI_xxx --project-id PVT_xxx --field-id PVTF_xxx --text "some value"

# Clear a field
gh project item-edit --id PVTI_xxx --project-id PVT_xxx --field-id PVTF_xxx --clear

# Edit draft issue title/body
gh project item-edit --id PVTI_xxx --title "Updated title" --body "Updated body"
```

**CRITICAL:** For non-draft item field edits, you need THREE IDs:
1. `--id` = item ID (PVTI_...)
2. `--project-id` = project ID (PVT_...)
3. `--field-id` = field ID (PVTF_...)

Plus the value to set (option ID, text, number, date).

#### `gh project item-archive [<number>]`
Archive/unarchive an item (hides from board, keeps in project).

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--id` | string | **Required.** Item ID |
| `--undo` | bool | Unarchive an item |
| `--format` | string | Output format: `json` |

```bash
gh project item-archive 1 --owner "@me" --id PVTI_xxx
gh project item-archive 1 --owner "@me" --id PVTI_xxx --undo
```

#### `gh project item-delete [<number>]`
Permanently delete an item from a project.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `--id` | string | **Required.** Item ID |
| `--format` | string | Output format: `json` |

```bash
gh project item-delete 1 --owner "@me" --id PVTI_xxx
```

### 1.5 Linking & Templates

#### `gh project link [<number>]`
Link a project to a repository or team.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `-R, --repo` | string | Repository to link |
| `-T, --team` | string | Team to link |

```bash
gh project link 1 --owner Emasoft --repo ai-maestro
gh project link 1 --owner my_org --team my_team
gh project link 1  # links to repo in current directory
```

#### `gh project unlink [<number>]`
Unlink a project from a repository or team.

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the owner |
| `-R, --repo` | string | Repository to unlink |
| `-T, --team` | string | Team to unlink |

```bash
gh project unlink 1 --owner Emasoft --repo ai-maestro
```

#### `gh project mark-template [<number>]`
Mark/unmark a project as a template (org-owned only).

| Flag | Type | Description |
|------|------|-------------|
| `--owner` | string | Login of the **org** owner |
| `--undo` | bool | Unmark as template |
| `--format` | string | Output format: `json` |

```bash
gh project mark-template 1 --owner IpaziaSoftware
gh project mark-template 1 --owner IpaziaSoftware --undo
```

---

## 2. GraphQL Mutations Used in `lib/github-project.ts`

The file (`~/ai-maestro/lib/github-project.ts`, 1078 lines) implements a complete GitHub Projects v2 GraphQL client. Here are all the queries and mutations:

### 2.1 Queries

#### Get Project Metadata + Fields
```graphql
query($owner: String!, $number: Int!) {
  user(login: $owner) {
    projectV2(number: $number) {
      id
      fields(first: 30) {
        nodes {
          ... on ProjectV2SingleSelectField { id name options { id name } }
          ... on ProjectV2Field { id name }
        }
      }
    }
  }
  organization(login: $owner) {
    projectV2(number: $number) {
      id
      fields(first: 30) {
        nodes {
          ... on ProjectV2SingleSelectField { id name options { id name } }
          ... on ProjectV2Field { id name }
        }
      }
    }
  }
}
```
Tries both `user` and `organization` to handle both owner types.

#### List Project Items (Paginated)
```graphql
query($projectId: ID!) {
  node(id: $projectId) {
    ... on ProjectV2 {
      items(first: 100, after: "<cursor>") {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          content {
            __typename
            ... on Issue { number title body url state createdAt updatedAt closedAt labels(first:30) {...} assignees(first:5) {...} timelineItems(first:10, itemTypes:[CROSS_REFERENCED_EVENT]) {...} }
            ... on DraftIssue { title body createdAt updatedAt }
            ... on PullRequest { number title body url state createdAt updatedAt closedAt labels(first:30) {...} assignees(first:5) {...} }
          }
          fieldValues(first: 20) {
            nodes {
              __typename
              ... on ProjectV2ItemFieldSingleSelectValue { field { ... on ProjectV2SingleSelectField { name } } name }
              ... on ProjectV2ItemFieldTextValue { field { ... on ProjectV2Field { name } } text }
            }
          }
        }
      }
    }
  }
}
```

#### Get Issue Number for Item
```graphql
query($itemId: ID!) {
  node(id: $itemId) {
    ... on ProjectV2Item {
      content {
        ... on Issue { number }
        ... on PullRequest { number }
      }
    }
  }
}
```

### 2.2 Mutations

#### Add Issue to Project
```graphql
mutation($projectId: ID!, $contentId: ID!) {
  addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
    item { id }
  }
}
```

#### Update Item Field Value (Status, Priority)
```graphql
mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $projectId
    itemId: $itemId
    fieldId: $fieldId
    value: { singleSelectOptionId: $optionId }
  }) {
    projectV2Item { id }
  }
}
```

#### Delete Project Item
```graphql
mutation($projectId: ID!, $itemId: ID!) {
  deleteProjectV2Item(input: { projectId: $projectId, itemId: $itemId }) {
    deletedItemId
  }
}
```

#### Update Single-Select Field Option (Rename Column)
```graphql
mutation($fieldId: ID!, $optionId: ID!, $name: String!) {
  updateProjectV2SingleSelectFieldOption(input: {
    fieldId: $fieldId
    optionId: $optionId
    name: $name
  }) {
    projectV2SingleSelectFieldOption { id name }
  }
}
```

#### Create Single-Select Field Option (Add Column)
```graphql
mutation($fieldId: ID!, $name: String!) {
  createProjectV2SingleSelectFieldOption(input: {
    fieldId: $fieldId
    name: $name
  }) {
    projectV2SingleSelectFieldOption { id name }
  }
}
```

#### Delete Single-Select Field Option (Remove Column)
```graphql
mutation($fieldId: ID!, $optionId: ID!) {
  deleteProjectV2SingleSelectFieldOption(input: {
    fieldId: $fieldId
    optionId: $optionId
  }) {
    deletedOptionId
  }
}
```

### 2.3 CLI Commands Used (Not GraphQL)

The file also shells out to `gh` CLI for issue operations:

```bash
# Create issue
gh issue create -R owner/repo --title "..." --body "..." --label "type:bug" --assignee login --json number,url,nodeId

# Edit issue (title, body)
gh issue edit 42 -R owner/repo --title "..." --body "..."

# Edit issue labels
gh issue edit 42 -R owner/repo --add-label "type:feature" --remove-label "type:bug"

# View issue labels
gh issue view 42 -R owner/repo --json labels --jq '.labels[].name'

# Close issue
gh issue close 42 -R owner/repo --comment "Removed from project kanban"

# Auth check
gh auth status
```

### 2.4 Caching Strategy

| Cache | TTL | Key | Purpose |
|-------|-----|-----|---------|
| `metaCache` | 1 hour | `owner/repo/number` | projectId, statusField, priorityField, extraFields |
| `taskCache` | 10 seconds | `owner/repo/number` | Task[] (full project item list) |

Write operations invalidate `taskCache` immediately. `metaCache` is invalidated on column changes.

---

## 3. Existing AI Maestro Kanban Skills & Architecture

### 3.1 Plugin Status

The `ai-maestro` plugin (marketplace: `23blocks-OS/ai-maestro-plugins`) currently has **7 skills** installed:
- `agent-identity`, `agent-messaging`, `ai-maestro-agents-management`, `docs-search`, `graph-query`, `memory-search`, `planning`

**Missing from plugin cache** (mentioned in CLAUDE.md but NOT installed):
- `team-governance`
- `team-kanban`
- `team-meeting` (mentioned in some contexts)
- `debug-hooks`
- `mcp-discovery`

The `team-kanban` and `team-governance` skills appear in the Claude Code skill list but not as installed plugin SKILL.md files. They may be loaded from legacy skill locations or built-in.

### 3.2 Existing API Routes (from headless-router.ts)

| Method | Endpoint | Handler | Auth |
|--------|----------|---------|------|
| GET | `/api/teams/{id}/tasks` | `listTeamTasks` | Agent auth (closed team ACL) |
| POST | `/api/teams/{id}/tasks` | `createTeamTask` | Agent auth (closed team ACL) |
| GET | `/api/teams/{id}/tasks/{taskId}` | `getTeamTask` | Agent auth |
| PUT | `/api/teams/{id}/tasks/{taskId}` | `updateTeamTask` | Agent auth |
| DELETE | `/api/teams/{id}/tasks/{taskId}` | `deleteTeamTask` | Agent auth |
| GET | `/api/teams/{id}/kanban-config` | `getKanbanConfig` | Agent auth |
| PUT | `/api/teams/{id}/kanban-config` | `setKanbanConfig` | Agent auth |

### 3.3 Task Type (types/task.ts)

```typescript
interface Task {
  id: string                     // GitHub PVTI_... node ID
  teamId: string
  subject: string
  description?: string
  status: string                 // Flexible string (matches kanban column IDs)
  assigneeAgentId?: string | null
  blockedBy: string[]            // Task IDs or #N issue references
  priority?: number              // 0=critical, 1=high, 2=medium, 3=low
  labels?: string[]
  taskType?: string              // feature, bug, chore, epic
  externalRef?: string           // GitHub issue URL
  externalProjectRef?: string    // GitHub Project item node ID
  previousStatus?: string        // For blocked→restore flow
  acceptanceCriteria?: string[]
  handoffDoc?: string
  prUrl?: string
  reviewResult?: string          // pass|fail
  createdAt: string
  updatedAt: string
  startedAt?: string
  completedAt?: string
}
```

### 3.4 Default Kanban Columns (types/team.ts)

```typescript
const DEFAULT_KANBAN_COLUMNS: KanbanColumnConfig[] = [
  { id: 'backlog',     label: 'Backlog',      color: 'bg-gray-500',    icon: 'Archive' },
  { id: 'pending',     label: 'To Do',        color: 'bg-gray-400',    icon: 'Circle' },
  { id: 'in_progress', label: 'In Progress',  color: 'bg-blue-400',    icon: 'PlayCircle' },
  { id: 'review',      label: 'Review',       color: 'bg-amber-400',   icon: 'Eye' },
  { id: 'completed',   label: 'Done',         color: 'bg-emerald-400', icon: 'CheckCircle2' },
]
```

### 3.5 Team-GitHub Project Link (types/team.ts)

```typescript
interface Team {
  // ...
  githubProject?: GitHubProjectLink  // When set, kanban browses GitHub Project
  kanbanConfig?: KanbanColumnConfig[] // Per-team columns (else DEFAULT)
}
```

When `githubProject` is set, all task CRUD goes through `lib/github-project.ts` → GraphQL. When unset, the team has no task source (local task storage was removed).

### 3.6 Governance: Kanban Authority (from implementation plan v2)

| Title | Kanban Permissions |
|-------|-------------------|
| MANAGER | Full access (not primary role) |
| ORCHESTRATOR | **Primary kanban manager**: create, assign, move, close |
| CHIEF-OF-STAFF | Full access (not primary role) |
| MEMBER | View only; reports completion to ORCHESTRATOR |

### 3.7 Label Taxonomy (AMOA Convention)

The `mapProjectItemToTask` function parses these label prefixes:

| Prefix | Purpose | Example |
|--------|---------|---------|
| `type:` | Task type | `type:bug`, `type:feature`, `type:epic` |
| `assign:` | Agent assignment (AMOA) | `assign:backend-dev` |
| `blocked-by:` / `depends:` | Dependency reference | `blocked-by:#42` |
| `status:blocked-from:` | Previous column (for restore) | `status:blocked-from:in_progress` |
| `priority:` | Priority fallback (if no field) | `priority:high` |
| `blocked` | Bare label = task is blocked | `blocked` |

Bare labels like `bug`, `feature`, `enhancement`, `chore`, `epic`, `docs` are also recognized as task types.

---

## 4. What's Missing

### 4.1 Auth Scope
**BLOCKER:** Token is missing `project` scope. Must run:
```bash
gh auth refresh -s project
```

### 4.2 Missing `gh project` Operations Not in Current Code

| Operation | `gh` Command | Currently Used? | Needed? |
|-----------|-------------|:---------------:|:-------:|
| Create project | `gh project create` | NO | YES — for team+project wizard |
| List projects | `gh project list` | NO | YES — for project picker |
| View project | `gh project view` | NO | YES — for project details |
| Edit project meta | `gh project edit` | NO | MAYBE — rename/description |
| Close/reopen project | `gh project close` | NO | MAYBE — team lifecycle |
| Delete project | `gh project delete` | NO | NO — too destructive |
| Copy project | `gh project copy` | NO | YES — for template-based creation |
| Link to repo | `gh project link` | NO | YES — for team+project wizard |
| Unlink from repo | `gh project unlink` | NO | MAYBE |
| Mark template | `gh project mark-template` | NO | YES — for standard templates |
| Create field | `gh project field-create` | NO (uses GraphQL) | YES — for initial setup |
| Delete field | `gh project field-delete` | NO | MAYBE |
| List fields | `gh project field-list` | NO (uses GraphQL) | YES — for project inspection |
| Create draft item | `gh project item-create` | NO | MAYBE — quick drafts |
| Add issue/PR to project | `gh project item-add` | NO (uses GraphQL) | YES — for linking existing issues |
| Edit item fields | `gh project item-edit` | NO (uses GraphQL) | Could replace GraphQL for simpler cases |
| Archive item | `gh project item-archive` | NO | YES — for soft-delete workflow |
| List items with filter | `gh project item-list --query` | NO | YES — server-side filtering |

### 4.3 Missing Scripts / Wrappers

These scripts should be created in `~/.local/bin/` or `scripts/`:

1. **`gh-project-setup.sh`** — One-command project creation with AI Maestro standard template
   ```bash
   gh-project-setup.sh --owner Emasoft --repo my-repo --title "Project Name"
   # Creates project, creates Status field with 5 columns, creates Priority field,
   # links to repo, returns project number
   ```

2. **`gh-project-link-team.sh`** — Link an existing project to an AI Maestro team
   ```bash
   gh-project-link-team.sh --team-id <uuid> --project-url "https://github.com/users/Emasoft/projects/1"
   # Parses URL → extracts owner/number, validates project exists, updates team config
   ```

3. **`gh-project-template.sh`** — Create a project from AI Maestro template
   ```bash
   gh-project-template.sh --owner Emasoft --title "Sprint 1" --template ai-maestro-standard
   ```

4. **`gh-project-sync.sh`** — Verify project fields match AI Maestro expectations
   ```bash
   gh-project-sync.sh --owner Emasoft --number 1
   # Checks: Status field exists with correct options, Priority field exists, etc.
   ```

### 4.4 Missing in `lib/github-project.ts`

1. **`createProject()`** — Create a new GitHub Project v2 via `gh project create`
2. **`linkProjectToRepo()`** — Link project to repo via `gh project link`
3. **`listProjects()`** — List user/org projects for the picker UI
4. **`getProjectDetails()`** — Get project title, description, URL
5. **`archiveItem()`** — Soft-delete (archive) instead of hard delete
6. **`listItemsWithQuery()`** — Use `gh project item-list --query` for server-side filtering
7. **`ensureStandardFields()`** — Check/create required fields (Status, Priority, Agent, etc.)

### 4.5 Missing UI Components

1. **Project picker** — Dropdown to select/create a GitHub Project when creating a team
2. **Project setup wizard** — Step-by-step: choose repo → create/select project → configure columns
3. **Column editor** — Rename/add/remove columns (currently uses `updateKanbanColumns` but no UI for it)
4. **Archive view** — Show archived items (instead of only delete)

---

## 5. Standard AI Maestro Kanban Template

### 5.1 Status Field (Columns)

| Order | Option Name | AI Maestro ID | Color | Description |
|:-----:|------------|:-------------:|-------|-------------|
| 1 | Backlog | `backlog` | Gray | Unscheduled work |
| 2 | To Do | `to_do` | Gray-light | Scheduled, not started |
| 3 | In Progress | `in_progress` | Blue | Active development |
| 4 | Review | `review` | Amber | PR review / testing |
| 5 | Done | `done` | Emerald | Completed |

### 5.2 Required Custom Fields

| Field Name | Type | Options | Purpose |
|-----------|------|---------|---------|
| Priority | SINGLE_SELECT | Critical, High, Medium, Low | Task urgency |

### 5.3 Optional Custom Fields

| Field Name | Type | Options | Purpose |
|-----------|------|---------|---------|
| Agent | TEXT | — | Assigned AI agent name |
| Effort | SINGLE_SELECT | XS, S, M, L, XL | Size estimate |
| Sprint | ITERATION | — | Sprint tracking |

### 5.4 Required Labels (on the linked repo)

| Label | Color | Purpose |
|-------|-------|---------|
| `type:feature` | `#0075ca` | Feature request |
| `type:bug` | `#d73a4a` | Bug report |
| `type:chore` | `#e4e669` | Maintenance task |
| `type:epic` | `#7057ff` | Multi-task epic |
| `type:docs` | `#0e8a16` | Documentation |
| `priority:critical` | `#b60205` | P0 |
| `priority:high` | `#d93f0b` | P1 |
| `priority:medium` | `#fbca04` | P2 |
| `priority:low` | `#0e8a16` | P3 |
| `blocked` | `#c5def5` | Task is blocked |

### 5.5 Template Setup Script (Proposed)

```bash
#!/bin/bash
# gh-project-template-create.sh
# Creates a standard AI Maestro kanban project

OWNER="${1:?Usage: $0 <owner> <repo> <title>}"
REPO="${2:?}"
TITLE="${3:-AI Maestro Kanban}"

# 1. Create the project
PROJECT_JSON=$(gh project create --owner "$OWNER" --title "$TITLE" --format json)
PROJECT_NUMBER=$(echo "$PROJECT_JSON" | jq -r '.number')
echo "Created project #$PROJECT_NUMBER"

# 2. Link to repo
gh project link "$PROJECT_NUMBER" --owner "$OWNER" --repo "$REPO"
echo "Linked to $OWNER/$REPO"

# 3. Get Status field ID (auto-created with every project)
STATUS_FIELD_ID=$(gh project field-list "$PROJECT_NUMBER" --owner "$OWNER" --format json | \
  jq -r '.fields[] | select(.name == "Status") | .id')

# 4. Create Priority field
gh project field-create "$PROJECT_NUMBER" --owner "$OWNER" \
  --name "Priority" --data-type SINGLE_SELECT \
  --single-select-options "Critical,High,Medium,Low"

# 5. Ensure repo labels exist
for label in "type:feature" "type:bug" "type:chore" "type:epic" "type:docs" \
             "priority:critical" "priority:high" "priority:medium" "priority:low" "blocked"; do
  gh label create "$label" -R "$OWNER/$REPO" --force 2>/dev/null || true
done
echo "Labels ensured"

# NOTE: Status field options (Backlog, To Do, In Progress, Review, Done)
# must be configured via the GitHub Projects UI or GraphQL mutations.
# The `gh project field-create` cannot modify the default Status field options.
# Use `gh api graphql` with createProjectV2SingleSelectFieldOption mutation.

echo "Project #$PROJECT_NUMBER ready. Link to AI Maestro team with:"
echo "  PUT /api/teams/{id} { githubProject: { owner: '$OWNER', repo: '$REPO', number: $PROJECT_NUMBER } }"
```

---

## 6. Key Constraints & Gotchas

### 6.1 Token Scopes
The `project` scope is NOT included in the default `gh auth login`. Must explicitly add:
```bash
gh auth refresh -s project       # read:project for read-only
gh auth refresh -s project       # project for full access (read + write)
```

### 6.2 ID Formats

| Entity | Prefix | Example |
|--------|--------|---------|
| Project | `PVT_` | `PVT_kwDOBx...` |
| Project Item | `PVTI_` | `PVTI_lADOBx...` |
| Field | `PVTF_` | `PVTF_lADOBx...` |
| Select Option | `PVTSSFO_` | - |
| Issue | `I_` | `I_kwDOBx...` |

### 6.3 Status Field Limitations
- The Status field is auto-created with every new project (cannot be deleted)
- Default options are "Todo", "In Progress", "Done"
- Options can be added/renamed/deleted via GraphQL mutations
- The `gh project field-create` CLI CANNOT modify the built-in Status field

### 6.4 Draft Issues vs Real Issues
- `gh project item-create` creates **draft issues** (project-only, no repo link)
- AI Maestro uses **real issues** (`gh issue create` + `addProjectV2ItemById`)
- Draft issues don't support labels, assignees, or cross-references

### 6.5 Rate Limits
- GitHub API: 5000 requests/hour (authenticated)
- With 10s cache + 5s polling: ~360 requests/hour per open tab
- Multiple tabs share server-side cache

### 6.6 User vs Organization
GraphQL queries must try BOTH `user(login:)` and `organization(login:)` since the same owner string could be either. The existing code handles this correctly.

---

## 7. Comparison: `gh` CLI vs GraphQL

| Operation | `gh` CLI | GraphQL | AI Maestro Uses |
|-----------|----------|---------|:---------------:|
| Create project | `gh project create` | `createProjectV2` | Neither (TODO) |
| List projects | `gh project list` | `user.projectsV2` | Neither (TODO) |
| View project | `gh project view` | `user.projectV2(number:)` | GraphQL |
| List fields | `gh project field-list` | `projectV2.fields` | GraphQL |
| Create field | `gh project field-create` | `createProjectV2Field` | Neither (TODO) |
| List items | `gh project item-list` | `projectV2.items` | GraphQL |
| Add item | `gh project item-add` | `addProjectV2ItemById` | GraphQL |
| Edit item field | `gh project item-edit` | `updateProjectV2ItemFieldValue` | GraphQL |
| Delete item | `gh project item-delete` | `deleteProjectV2Item` | GraphQL |
| Archive item | `gh project item-archive` | `archiveProjectV2Item` | Neither (TODO) |
| Link repo | `gh project link` | N/A (CLI only) | Neither (TODO) |
| Create issue | `gh issue create` | `createIssue` | CLI |
| Edit issue | `gh issue edit` | `updateIssue` | CLI |
| Close issue | `gh issue close` | `closeIssue` | CLI |

**Recommendation:** Use `gh` CLI for simple operations (create project, link repo, create fields) and GraphQL for complex queries (list items with field values, batch mutations).

---

## 8. Next Steps

1. **Fix auth:** `gh auth refresh -s project`
2. **Add `lib/github-cli.ts`** — Wrapper for non-GraphQL `gh` CLI operations (create project, list projects, link repo)
3. **Implement team+project wizard** — UI flow: choose/create repo → create/select project → configure columns
4. **Add `team-kanban` and `team-governance` skills** to the plugin (they're listed but not installed)
5. **Create setup script** — `gh-project-template-create.sh` for standard kanban template
6. **Add archive support** — Use `item-archive` instead of hard delete for soft-delete UX
7. **Add server-side filtering** — Use `gh project item-list --query` for efficient filtering
