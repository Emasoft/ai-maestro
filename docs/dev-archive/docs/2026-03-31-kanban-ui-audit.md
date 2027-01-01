# Kanban UI Audit: AI Maestro vs GitHub Projects V2

**Date:** 2026-03-31
**Auditor:** Claude Opus (automated)
**Reference:** `docs_dev/2026-03-31-kanban-gap-analysis.md` (gap analysis)
**Source files audited:**
- `components/team-meeting/KanbanCard.tsx`
- `components/team-meeting/KanbanColumn.tsx`
- `components/team-meeting/TaskKanbanBoard.tsx`
- `components/team-meeting/TaskDetailView.tsx`
- `components/team-meeting/TaskCreateForm.tsx`
- `types/task.ts`

---

## 1. Current UI Inventory

### 1.1 KanbanCard.tsx — The Card Component

**What it shows (top to bottom):**

| Position | Element | Data Field | Format |
|----------|---------|------------|--------|
| Top-left | Priority dot | `task.priority` | Colored circle: red (0), amber (1), blue (2), gray (default) |
| Top row | Subject text | `task.subject` | `text-xs`, line-clamp-2. Strikethrough + gray-500 if completed |
| Below subject | Label pills | `task.labels` | Up to 3 colored pills (hash-based colors from LABEL_COLORS array) + "+N" overflow badge |
| Footer-left | Status icon | `task.status` | Archive/Circle/PlayCircle/Eye/CheckCircle2. Lock icon (amber) if blocked |
| Footer | Assignee | `task.assigneeName` | 4x4 circle avatar (first initial) + truncated name text |
| Footer-right | PR icon | `task.prUrl` | GitPullRequest icon (purple), presence only — no URL text or merge status |
| Footer-right | Deps count | `task.blockedBy.length` | "X dep(s)" text (amber) |
| Footer-right | Task type | `task.taskType` | Small pill (gray bg, gray text) |

**Interactions:**
- Click: opens detail view
- Drag: HTML5 drag (disabled if blocked, sets taskId in dataTransfer)
- Keyboard: Enter/Space triggers select; tabIndex=0, role=button
- Hover: subtle glow, border/bg changes

**Card is NOT showing:**
- `description` (only subject visible)
- `externalRef` / `externalProjectRef` (no GitHub issue # badge)
- `createdAt` / `updatedAt` / `startedAt` / `completedAt` (no date info)
- `acceptanceCriteria` / `handoffDoc` / `reviewResult`
- `blocks` (derived reverse-dependency list)

### 1.2 KanbanColumn.tsx — Column Component

**Header (top to bottom):**

| Element | Description |
|---------|-------------|
| Collapse toggle | ChevronRight/Down button |
| Status dot | Colored circle from `config.dotColor` |
| Status icon | lucide-react icon from config |
| Column label | text-xs font-medium (e.g., "Backlog") |
| Task count badge | "N" in a rounded pill |
| Sort cycle button | ArrowUpAZ/ArrowDownZA (blue if active, gray default) |
| Menu button | MoreVertical icon |

**Menu dropdown items:** Sort A-Z, Sort Z-A, Clear filter, Collapse

**Filter:** Sticky input with Search icon and X clear button. Filters by subject text.

**Card list:** Vertical scroll area rendering KanbanCard components.

**Empty state:** "No matches" or "No tasks" centered text.

**Quick-add button:** Plus icon + "Add task" at bottom.

**Drop zone:** onDragOver highlights with blue ring/shadow; onDrop triggers status change.

### 1.3 TaskKanbanBoard.tsx — The Board

**Board header:**

| Element | Description |
|---------|-------------|
| Title | "Kanban Board" (text-sm, white) |
| Team name | text-xs gray-500 |
| Total tasks badge | "N tasks" pill |
| "Add Issue from GitHub" button | GitBranch icon + text (only if teamId) |
| Close button | X icon + text |

**Board body:** Horizontal scroll of EnhancedColumn components (flex gap-2.5).

**EnhancedColumn (inline sub-component):**
- Adds per-column color customization (8-color palette picker, grid 4x2)
- Adds collapsed state (48px wide, vertical text with writing-mode:vertical-lr)
- Adds selected-card glow (emerald ring/shadow)
- Shows filtered/total count as "X/Y" in badge
- ShieldAlert icon for blocked column

**Modals (all fixed inset-0 z-50, backdrop-blur):**
1. **TaskDetailView** — max-w-lg, max-h-80vh
2. **Quick-add form** — max-w-md, wraps TaskCreateForm with column-specific header
3. **IssueBrowserModal** — max-w-2xl, shows repos + issues from GitHub

**IssueBrowserModal details:**
- Column selector dropdown (target column for new tasks)
- Repo list: buttons with GitBranch icon, name, ExternalLink
- Issues list: #number, title (truncated), up to 2 label pills, hover-reveal "Add" button
- Add creates a task with externalRef set to the issue URL

**Keyboard:** ESC cascade: detail > quick-add > issue-browser > menus > color-picker > close board.

### 1.4 TaskDetailView.tsx — Detail Panel

**Editable fields:**

| Field | Widget | Notes |
|-------|--------|-------|
| Status | Button row (one per column) | Blue highlight on active; disabled+opacity-50 if blocked |
| Subject | text input | text-xs |
| Description | textarea (rows=3) | text-[11px], placeholder "Add description..." |
| Assignee | select dropdown | Lists all agents + "Unassigned" |
| Dependencies | DependencyPicker | Select tasks that block this one |

**Read-only fields (shown conditionally):**

| Field | Widget | When shown |
|-------|--------|------------|
| External Reference | div text | If `externalRef` present |
| PR URL | anchor link (blue) | If `prUrl` present |
| Review Result | Badge ("PASS" emerald / "FAIL" red) | If `reviewResult` present |
| Task Type | Gray pill | If `taskType` present |
| Labels | Gray pills (flex-wrap) | If `labels` present |
| Acceptance Criteria | Bulleted list | If `acceptanceCriteria` present |
| Created/Started/Completed | Timestamps (gray-600) | Always/conditionally |

**Blocked warning:** "Blocked by incomplete dependencies" (amber text).

**Footer:** Delete button (with confirm flow) + Save button (emerald, disabled if no changes).

**NOT editable in detail view:**
- `priority` — visible on card but NOT editable or even shown in detail view
- `labels` — shown read-only, no add/remove
- `taskType` — shown read-only, no edit
- `externalRef` — shown read-only
- `acceptanceCriteria` — shown read-only

### 1.5 TaskCreateForm.tsx — Create Form

**Fields:**

| Field | Widget | Required? | Position |
|-------|--------|-----------|----------|
| Subject | text input (autofocus) | Yes | Always visible |
| Assignee | select dropdown | No | Always visible |
| Description | textarea (rows=2) | No | Expanded section |
| Priority | select (None/P1-P4) | No | Expanded section |
| Dependencies | DependencyPicker | No | Expanded section |

**NOT available on create:**
- Labels
- Task type
- External reference
- Acceptance criteria
- Handoff doc
- PR URL
- Review result
- Target date / milestone / size / estimate

**Submit:** "Add Task" button (emerald). Enter submits if not expanded.

---

## 2. Gap Analysis vs GitHub Projects V2

### 2.1 Column Gaps

| GitHub Projects V2 Column | AI Maestro | Status |
|---------------------------|------------|--------|
| Backlog | `backlog` | MATCH |
| ToDo | `pending` | MATCH (naming differs) |
| Design | -- | MISSING (P1) |
| In progress | `in_progress` | MATCH |
| Blocked | computed via `isBlocked` | PARTIAL — not a column, dependency-driven |
| Testing | -- | MISSING (P1) |
| In review | `review` | MATCH |
| PR-Review | -- | MISSING (P1) — has `prUrl` but no dedicated column |
| Done | `completed` | MATCH |

**Note:** AI Maestro already supports custom statuses (`TaskStatus = string`). The gap is that DEFAULT_STATUSES only defines 5 columns. Teams synced to a GitHub Project should inherit the project's column set.

### 2.2 Card-Level Field Gaps

| GitHub Element | AI Maestro Card | Gap | Priority |
|----------------|----------------|-----|----------|
| Title | `subject` (2-line clamp) | MATCH | -- |
| Priority label (P0/P1/P2) | Colored dot only | **P0**: Dot is ambiguous — no text label, no tooltip. GitHub shows "P0" / "P1" etc. | P0 |
| Assignee avatar | First-initial circle | **P1**: No real avatar image; GitHub shows profile photo | P1 |
| Labels as colored chips | Up to 3 pills + overflow | MATCH (close enough) | -- |
| Linked PR status | GitPullRequest icon (presence) | **P0**: No merge status (open/merged/closed/draft). Just a purple icon. | P0 |
| Issue number (#123) | Not shown | **P0**: `externalRef` exists but is never displayed on the card | P0 |
| Sub-issues progress | Not shown | **P1**: No sub-task progress bar | P1 |
| Due date / target date | Not shown | **P1**: Field doesn't exist in Task type | P1 |
| Milestone | Not shown | **P2**: Field doesn't exist in Task type | P2 |
| Size / Estimate | Not shown | **P2**: Fields don't exist in Task type | P2 |
| Repository badge | Not shown | **P2**: Implicit from team context | P2 |
| Reviewers | Not shown | **P2**: Field doesn't exist in Task type | P2 |

### 2.3 Detail View Field Gaps

| GitHub Element | AI Maestro Detail | Gap | Priority |
|----------------|------------------|-----|----------|
| Editable priority | **NOT editable** — not even shown | **P0**: Priority is visible on card (dot) but completely absent from detail view. Cannot be changed after creation. | P0 |
| Editable labels | Read-only pills | **P0**: Cannot add/remove labels in detail view | P0 |
| Editable task type | Read-only pill | **P1**: Cannot change task type after creation | P1 |
| Multiple assignees | Single select | **P1**: GitHub allows multiple assignees | P1 |
| Editable external ref | Read-only div | **P1**: Cannot link/unlink GitHub issue | P1 |
| Target date picker | Not present | **P1**: No due date field at all | P1 |
| Milestone selector | Not present | **P2**: No milestone concept | P2 |
| Size / Estimate | Not present | **P2**: No estimation fields | P2 |
| Parent issue | Not present | **P2**: Has `blockedBy` for deps but no parent/child hierarchy | P2 |
| Activity log / timeline | Not present | **P2**: No history of status changes | P2 |
| Markdown description | Plain textarea | **P1**: GitHub renders markdown in description | P1 |

### 2.4 Create Form Field Gaps

| GitHub Element | AI Maestro Create | Gap | Priority |
|----------------|------------------|-----|----------|
| Labels on create | Not available | **P0**: Cannot set labels during creation | P0 |
| Task type on create | Not available | **P1**: Cannot set type during creation | P1 |
| External ref on create | Not available (except via IssueBrowserModal) | **P1**: Manual entry not possible | P1 |
| Target date on create | Not available | **P1**: No due date | P1 |
| Template selection | Not available | **P2**: GitHub has issue templates | P2 |

### 2.5 Board-Level UX Gaps

| GitHub Feature | AI Maestro Board | Gap | Priority |
|----------------|-----------------|-----|----------|
| Swimlanes (group by field) | Not present | **P1**: Cannot group by assignee, priority, label, etc. | P1 |
| Column WIP limits | Not present | **P1**: No work-in-progress limits | P1 |
| Bulk actions (multi-select) | Not present | **P1**: Cannot select and move/delete multiple cards | P1 |
| Board view / table view toggle | Board only | **P2**: No table/list alternative view | P2 |
| Saved filter views | Not present | **P2**: Filters are per-column, not board-level saved views | P2 |
| Column sum/count footer | Count in header only | **P2**: No sum of estimates, no bottom aggregation | P2 |
| Iteration / sprint grouping | Not present | **P2**: No sprint concept | P2 |
| Automation rules | Not present | **P2**: GitHub has "when item moves to X, set field Y" automations | P2 |
| Keyboard shortcuts (card nav) | ESC cascade only | **P1**: No arrow-key navigation between cards/columns | P1 |
| Card reorder within column | Not present | **P0**: Drag only moves between columns, not within (no priority reorder by drag) | P0 |

---

## 3. Consolidated Priority List

### P0 — Must-Have for Parity (Critical UX gaps)

| # | Issue | Component | Fix Effort |
|---|-------|-----------|------------|
| P0-1 | **Priority not editable in detail view** — cannot change priority after creation | TaskDetailView.tsx | Small: add select input like create form |
| P0-2 | **Priority shown as dot only** — no text label ("P0"/"P1") on card | KanbanCard.tsx | Small: add text next to dot |
| P0-3 | **Labels not editable** in detail view — read-only pills, no add/remove | TaskDetailView.tsx | Medium: add tag input with autocomplete |
| P0-4 | **Labels not settable on create** | TaskCreateForm.tsx | Medium: add tag input |
| P0-5 | **GitHub issue number not shown on card** — `externalRef` exists but hidden | KanbanCard.tsx | Small: show "#123" badge if externalRef is a GitHub URL |
| P0-6 | **PR merge status missing** — only shows presence icon, not open/merged/closed | KanbanCard.tsx + API | Medium: need to fetch PR status from GitHub API |
| P0-7 | **No within-column reorder** — drag only changes status, cannot reorder by priority inside a column | TaskKanbanBoard.tsx + KanbanColumn.tsx | Medium: need sortable list within column (e.g., @dnd-kit) |

### P1 — Nice-to-Have (Significant improvement)

| # | Issue | Component | Fix Effort |
|---|-------|-----------|------------|
| P1-1 | **Default columns missing Design/Testing/PR-Review** | types/task.ts (DEFAULT_STATUSES) | Small: expand defaults, or sync from GitHub Project |
| P1-2 | **Assignee avatar is just a letter circle** — no real image | KanbanCard.tsx | Small: use agent avatar from registry if available |
| P1-3 | **Task type not settable on create** | TaskCreateForm.tsx | Small: add select (feature/bug/chore/epic) |
| P1-4 | **Task type not editable in detail** | TaskDetailView.tsx | Small: convert read-only pill to select |
| P1-5 | **External ref not editable in detail** | TaskDetailView.tsx | Small: convert to input |
| P1-6 | **No target/due date** | types/task.ts + all UI | Medium: add field to type, date picker in detail + card indicator |
| P1-7 | **Description not rendered as markdown** | TaskDetailView.tsx | Medium: add markdown renderer (react-markdown) |
| P1-8 | **Multiple assignees** | types/task.ts + UI | Medium: change to array, multi-select in UI |
| P1-9 | **No swimlanes** (group by assignee/priority/label) | TaskKanbanBoard.tsx | Large: significant board restructure |
| P1-10 | **No WIP limits** per column | KanbanColumn config | Small: add limit field, warn when exceeded |
| P1-11 | **No bulk actions** (multi-select cards) | TaskKanbanBoard.tsx | Medium: checkbox mode + action bar |
| P1-12 | **No keyboard card navigation** (arrow keys) | TaskKanbanBoard.tsx | Medium: focus management between cards |
| P1-13 | **Sub-issues progress bar** | KanbanCard.tsx | Medium: needs parent/child task relationship |

### P2 — Future (Low priority or large scope)

| # | Issue | Component | Fix Effort |
|---|-------|-----------|------------|
| P2-1 | Milestone field | types/task.ts + UI | Medium |
| P2-2 | Size / Estimate fields | types/task.ts + UI | Medium |
| P2-3 | Reviewers field | types/task.ts + UI | Medium |
| P2-4 | Repository badge on card | KanbanCard.tsx | Small |
| P2-5 | Table/list view toggle | New component | Large |
| P2-6 | Saved filter views | TaskKanbanBoard.tsx | Medium |
| P2-7 | Column sum/aggregation footer | KanbanColumn.tsx | Small |
| P2-8 | Sprint/iteration grouping | New concept | Large |
| P2-9 | Automation rules | New service | Large |
| P2-10 | Activity log / timeline in detail | TaskDetailView.tsx | Medium |
| P2-11 | Issue templates on create | TaskCreateForm.tsx | Medium |
| P2-12 | Parent issue / hierarchy | types/task.ts | Large |

---

## 4. What AI Maestro Does Well (Advantages over GitHub)

| Feature | Notes |
|---------|-------|
| **Column color customization** | 8-color palette per column — GitHub doesn't offer this |
| **Column collapse** | Collapsible columns with vertical text — GitHub doesn't have this |
| **Per-column filter** | Sticky search input per column — GitHub only has board-level filter |
| **Per-column sort** | Cycle through asc/desc/none per column |
| **Dependency chains** | `blockedBy` with auto-unblock on completion — GitHub has no native dep system |
| **Lock icon for blocked tasks** | Visual + functional (non-draggable) — GitHub has no equivalent |
| **GitHub issue import** | IssueBrowserModal fetches repos + issues and creates tasks directly |
| **Keyboard ESC cascade** | Layered modal dismiss — good UX pattern |
| **Dark theme** | Consistent dark UI — GitHub Projects is light-first |
| **Acceptance criteria field** | Read-only bulleted list in detail — GitHub has no structured AC field |
| **Handoff doc field** | Path reference for process documents — unique to agent workflows |
| **Review result badge** | PASS/FAIL in detail view — unique to agent CI workflow |

---

## 5. Recommended Implementation Order

### Phase A (Quick wins, small effort, high impact)

1. **P0-1**: Add priority select to TaskDetailView (copy from TaskCreateForm)
2. **P0-2**: Add "P0"/"P1" text label next to priority dot on KanbanCard
3. **P0-5**: Show `externalRef` as "#123" badge on card when it's a GitHub URL
4. **P1-2**: Use agent avatar image from registry instead of letter circle
5. **P1-3 + P1-4**: Add task type select to create form and detail view

### Phase B (Medium effort, significant parity improvement)

6. **P0-3 + P0-4**: Add label editor (tag input with add/remove) to detail + create
7. **P0-6**: Fetch and display PR merge status (needs GitHub API call)
8. **P1-6**: Add `targetDate` field to Task type, date picker in detail, overdue indicator on card
9. **P1-5**: Make external ref editable in detail view
10. **P1-7**: Render description as markdown in detail view

### Phase C (Larger scope, board-level improvements)

11. **P0-7**: Within-column drag reorder (requires @dnd-kit or similar library)
12. **P1-1**: Expand DEFAULT_STATUSES or auto-sync columns from GitHub Project
13. **P1-10**: Add WIP limits to column config
14. **P1-11**: Bulk card selection + action bar
15. **P1-12**: Arrow-key navigation between cards

### Phase D (Future)

16. P1-9: Swimlanes
17. P2-5: Table/list view
18. P2-8: Sprint iterations
19. P2-9: Automation rules
