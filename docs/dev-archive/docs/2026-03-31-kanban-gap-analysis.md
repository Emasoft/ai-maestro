# Kanban Gap Analysis: AI Maestro vs GitHub Projects V2

**Date:** 2026-03-31
**Reference board:** `IpaziaSoftware/Project1` (9 columns, 15 fields, 9 items)

## Status Columns Comparison

| GitHub Projects V2 | AI Maestro Default | Gap |
|--------------------|--------------------|-----|
| Backlog | `backlog` | Match |
| ToDo | `pending` | Naming difference — maps OK |
| Design | — | **MISSING** |
| In progress | `in_progress` | Match |
| Blocked | (computed via `isBlocked`) | Partial — AI Maestro uses dependency-based blocking, not a column |
| Testing | — | **MISSING** |
| In review | `review` | Match |
| PR-Review | — | **MISSING** (AI Maestro has `prUrl` but no separate PR-Review column) |
| Done | `completed` | Match |

**Action**: AI Maestro already supports custom statuses per team (`TaskStatus = string`). The default 5-column set just needs to be expanded. Teams synced to a GitHub Project should inherit the project's columns.

## Fields Comparison

| GitHub Field | AI Maestro Field | Gap |
|-------------|-----------------|-----|
| Title | `subject` | Match |
| Assignees | `assigneeAgentId` | Single assignee only — GitHub allows multiple |
| Status | `status` | Match (configurable) |
| Labels | `labels` | Match |
| Linked pull requests | `prUrl` | Partial — only URL, no PR status/checks |
| Milestone | — | **MISSING** |
| Repository | — | **MISSING** (implicit from team context) |
| Reviewers | — | **MISSING** |
| Parent issue | — | **MISSING** (has `blockedBy` for deps, not parent/child) |
| Sub-issues progress | — | **MISSING** |
| Priority | `priority` (numeric) | Different format — GitHub uses P0/P1/P2 |
| Size | — | **MISSING** |
| Estimate | — | **MISSING** |
| Start date | `startedAt` | Match (auto-set on move to in_progress) |
| Target date | — | **MISSING** |

## Missing UI Elements

### Must-have for GitHub sync parity

1. **Column sync**: When a team has `externalProjectRef`, fetch the project's status field options and use them as kanban columns instead of DEFAULT_STATUSES.

2. **Priority labels**: Display P0/P1/P2 badges (not just numeric dots). Map: 0→P0 (red), 1→P1 (amber), 2→P2 (blue).

3. **Linked PR status**: Show PR merge status icon (open/merged/closed) next to prUrl, not just the URL text.

4. **Labels as colored pills**: GitHub shows labels as colored chips. KanbanCard currently only shows priority dots.

5. **Assignee avatar**: Show assignee's avatar (from agent registry), not just name text.

### Nice-to-have

6. **Multiple assignees**: Allow array of assignee agent IDs.
7. **Milestone field**: Grouping/filtering by milestone.
8. **Size/Estimate**: T-shirt size and numeric estimate fields.
9. **Target date**: Deadline with overdue highlighting.
10. **Sub-issues progress bar**: Show progress of child tasks.
11. **Reviewers field**: Agent IDs of code reviewers.
12. **Repository field**: Link to the repo this task relates to.

## Chrome Testing Scenarios

### Scenario 1: Board renders with correct columns
- Navigate to team meeting page
- Open kanban board
- Verify all columns appear with correct titles
- Verify card count badges match actual card counts

### Scenario 2: Drag-and-drop status change
- Drag a card from "backlog" to "in_progress"
- Verify status updates in the API
- Verify card appears in new column
- If GitHub sync enabled, verify GitHub project item status updated

### Scenario 3: Task creation from kanban
- Click "+ Add" in a column header
- Fill in subject, description, priority
- Submit
- Verify card appears in the correct column
- Verify task persists after page reload

### Scenario 4: Blocked task behavior
- Create task A and task B
- Make B blocked by A
- Verify B shows lock icon and is not draggable
- Complete A
- Verify B auto-unblocks and becomes draggable

### Scenario 5: Task detail view
- Click a kanban card
- Verify detail panel opens with all fields
- Edit description, priority, assignee
- Verify changes save and reflect on the card

### Scenario 6: Labels display
- Create task with labels
- Verify labels show as colored pills on the kanban card

### Scenario 7: Quick-add from column
- Use inline quick-add (if present) in a column
- Verify task creates in that column's status

### Scenario 8: GitHub sync (if configured)
- Link a team to a GitHub project
- Verify tasks sync bidirectionally
- Change status in AI Maestro → verify GitHub project updates
- Change status in GitHub → verify AI Maestro reflects change
