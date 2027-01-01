# Orchestrator Agent Assignment Investigation

**Date:** 2026-03-31
**Source:** `/tmp/check-orchestrator/` (ai-maestro-orchestrator-agent plugin)

---

## 1. How the Orchestrator Currently Assigns Agents

The orchestrator uses a **dual-track assignment system**: GitHub Issue labels as the primary mechanism, plus GitHub issue assignees as a secondary/redundant mechanism.

### Primary Mechanism: `assign:` Labels on GitHub Issues

The canonical assignment mechanism is **GitHub Issue labels** with the `assign:` prefix. This is documented in the label taxonomy skill (`amoa-label-taxonomy`) and enforced across all scripts.

**Assignment flow:**
1. Orchestrator decides which agent gets a task (via `amoa-task-distribution` skill, considering priority, load balancing, agent specialization).
2. Any existing `assign:*` label is removed from the issue.
3. A new `assign:<agent-name>` label is added (e.g., `assign:implementer-1`).
4. A `status:in-progress` label is also added.
5. An AMP message is sent to the agent via AI Maestro's messaging system.
6. The orchestrator waits for ACK.

**Key scripts that perform assignment:**
- `scripts/amoa_kanban_manager.py` — `create_task_issue()` (line 175: `labels = [f"assign:{assigned_agent}", ...]`) and `assign_task_to_agent()` (line 253)
- `scripts/amoa_assign_module.py` — `module["assigned_to"] = args.agent_id` (line 231, writes to state file)
- `scripts/amoa_reassign_kanban_tasks.py` — `update_issue_labels()` (line 153, uses `assigned:` prefix — **NOTE: inconsistency**, see section 6)

**Key skill procedures:**
- `skills/amoa-task-distribution/references/op-assign-task.md` — Canonical assignment procedure: remove `assign:*`, add `assign:<agent>`, update status, send AMP message
- `skills/amoa-label-taxonomy/references/label-categories-detailed.md` — Defines `assign:` cardinality (0-1 per issue), authority (AMOA primary, AMCOS override)

### Secondary Mechanism: GitHub Assignees

Some scripts **also** update the GitHub issue `--assignee` field (the native GitHub user assignment), primarily for:
- Compatibility with GitHub's built-in filtering (`--assignee` flag on `gh issue list`)
- The `check-github-projects.py` script reads **GitHub assignees** (not labels) from the Projects V2 GraphQL API

**Scripts using GitHub assignees:**
- `scripts/amoa_reassign_kanban_tasks.py` — `update_issue_assignee()` uses `--remove-assignee` / `--add-assignee`
- `scripts/amoa_compile_replacement_context.py` — `find_github_issues_for_agent()` searches by `--assignee`
- `scripts/check-github-projects.py` — `get_assignee()` reads `assignees.nodes[0].login` from GraphQL

### Tertiary Mechanism: State File `assigned_to` Field

Modules in the orchestration state file (`.claude/orchestrator-exec-phase.local.md`) track assignment in YAML frontmatter:
```yaml
modules_status:
  - id: auth-core
    assigned_to: implementer-1
    status: assigned
```
- Written by `amoa_assign_module.py` (line 231)
- Read by `amoa_orchestration_status.py` (line 179), `amoa_generate_replacement_handoff.py`, `amoa_reassign_module.py`

---

## 2. GitHub Projects V2 Field Usage

### Fields Created/Used

The `PROJECT_SETUP.md` template (`skills/amoa-remote-agent-coordinator/templates/github/`) defines these custom fields:

| Field Name | Data Type | Purpose |
|------------|-----------|---------|
| Status | SINGLE_SELECT | 8-column kanban (Backlog, Todo, In Progress, AI Review, Human Review, Merge/Release, Done, Blocked) |
| Priority | SINGLE_SELECT | critical, high, medium, low |
| Platform | SINGLE_SELECT | macos, linux, docker, cloud, windows |
| Component | TEXT | Which component/module is affected |
| Toolchain | TEXT | Link to toolchain template |
| **Agent** | **TEXT** | **Which remote agent is assigned** |
| Complexity | SINGLE_SELECT | Simple, Medium, Complex, Epic |

**The "Agent" TEXT field exists in the project setup template** (line 91-98 of PROJECT_SETUP.md):
```bash
# Which remote agent is assigned
gh project field-create {{PROJECT_NUMBER}} \
  --owner {{GITHUB_OWNER}} \
  --name "Agent" \
  --data-type "TEXT"
```

### How Fields Are Actually Used in Code

**Status and Priority fields**: Actively read and written by `amoa_sync_kanban.py` via `updateProjectV2ItemFieldValue` GraphQL mutation (for SINGLE_SELECT fields only).

**Agent TEXT field**: **DEFINED but NEVER written to or read from by any script.** No script uses `updateProjectV2ItemFieldValue` with a text value to update the "Agent" field on the project board. The field exists in the setup template but is completely unused in the runtime code.

**`amoa_sync_kanban.py`** only reads/writes Status and Priority fields (line 218-226: `if name in ["Status", "Priority"]`). It does NOT handle the Agent, Component, Toolchain, or Complexity fields.

**`check-github-projects.py`** reads item status from `ProjectV2ItemFieldSingleSelectValue` only. It gets assignees from the **issue content** (`assignees.nodes[].login`), NOT from any Project V2 custom field.

---

## 3. GraphQL Mutations Found

### `updateProjectV2ItemFieldValue`
Used in:
- `scripts/amoa_sync_kanban.py` (line 282) — Updates Status and Priority SINGLE_SELECT fields on project items
- `skills/amoa-kanban-management/references/github-projects-v2-graphql.md` — Documented for status column changes
- `skills/amoa-agent-replacement/references/kanban-reassignment-protocol.md` (line 121) — Example for updating assignee via `singleSelectOptionId`
- `skills/amoa-agent-replacement/references/op-reassign-kanban-tasks.md` (line 75) — Same

### `updateProjectV2Field`
Used in:
- `scripts/gh-project-add-columns.py` (line 225) — Modifies field options (adds columns to Status field). **DANGER: replaces ALL options.**
- `skills/amoa-kanban-management/` — Extensively documented with warnings about data loss

### `createProjectV2Field`
**NOT found in any script.** The PROJECT_SETUP.md template uses `gh project field-create` CLI command (which wraps the mutation), but no Python script directly calls `createProjectV2Field`.

---

## 4. Git History Check

**Deleted scripts:**
```
34739fd ci: replace local validators with CPV uvx remote validation
e13906e Remove old bash scripts and bump version to 1.2.8
91e35ce Phase 2: Rename all files and directories eoa→amoa, ecos→amcos
6a13933 chore: sync validation scripts from CPV
```

- No git log entries match "text field", "ProjectV2", or "Agent field"
- The deleted scripts in `e13906e` were old bash versions replaced by Python equivalents (the rename from `eoa→amoa` is the Phase 2 rebrand)
- **No evidence of any deleted script that managed Project V2 text fields**

---

## 5. Full Assignment Flow (End-to-End)

### A. Orchestrator Decides → GitHub Recording

```
Orchestrator (amoa-task-distribution skill)
  │
  ├─ select-agent: Query registry, check load, skill match
  │   └─ op-select-agent.md procedure
  │
  ├─ create-task (new task):
  │   └─ amoa_kanban_manager.py create-task
  │       ├── Creates GitHub issue with `assign:<agent>` + `priority:<p>` labels
  │       ├── Issue body includes "Task Assignment" table (agent, priority, timestamp)
  │       ├── Syncs to AI Maestro via amoa_aimaestro_sync.sync_task()
  │       │     └── Sets task_data["assigneeAgentId"] = agent_id
  │       └── Optionally notifies agent via AMP message
  │
  ├─ assign-task (existing task):
  │   └─ amoa_kanban_manager.py assign-task
  │       ├── Removes existing `assign:*` labels
  │       ├── Adds `assign:<agent>` label
  │       ├── Syncs to AI Maestro
  │       └── Optionally notifies agent via AMP
  │
  └─ assign-module (state file based):
      └─ amoa_assign_module.py
          ├── Updates `assigned_to` in state YAML frontmatter
          ├── Sends AMP message with task UUID + Instruction Verification Protocol
          └── Does NOT touch GitHub labels or assignees
```

### B. GitHub → AI Maestro Sync

```
amoa_aimaestro_sync.py (bulk_sync / sync_task)
  │
  ├─ Reads ALL GitHub issues via `gh issue list --json number,title,labels,state,assignees`
  ├─ extract_agent_from_labels(): Finds `assign:<agent>` label → agent_id
  ├─ extract_status_from_labels(): Finds `status:<status>` label → status
  ├─ extract_priority_from_labels(): Finds `priority:<p>` label → priority
  │
  └─ Calls aimaestro-task.sh upsert with:
      {
        "subject": issue_title,
        "status": mapped_status,
        "externalRef": github_issue_url,
        "priority": numeric_priority,
        "assigneeAgentId": agent_id  ← from assign: label
      }
```

### C. AI Maestro Reads Back

AI Maestro's task API receives the `assigneeAgentId` field, which maps to the agent in the AI Maestro team. The `externalRef` URL links back to the GitHub issue.

**Reading the assignment back from GitHub** is done by:
1. `check-github-projects.py` — Reads GitHub **assignees** (native user field, not labels) from Projects V2 GraphQL API
2. `amoa_aimaestro_sync.py` — Reads `assign:` **labels** to extract agent identity
3. `amoa_orchestration_status.py` — Reads `assigned_to` from **state file**

### D. Reassignment Flow

```
amoa_reassign_kanban_tasks.py
  │
  ├─ find_issues_by_label("assigned:<old_agent>")  ← NOTE: uses "assigned:" not "assign:"
  ├─ find_issues_by_assignee(old_agent)             ← GitHub native assignee
  ├─ Deduplicates by issue number
  │
  ├─ For each issue:
  │   ├── update_issue_assignee(): --remove-assignee old --add-assignee new
  │   ├── update_issue_labels(): --remove-label "assigned:<old>" --add-label "assigned:<new>,reassigned"
  │   └── add_audit_comment(): Structured reassignment notice
  │
  └─ Does NOT sync to AI Maestro (no sync_task call)
```

---

## 6. Inconsistencies and Gaps Found

### Gap 1: `assign:` vs `assigned:` Prefix Inconsistency

| Script/Skill | Prefix Used | Notes |
|--------------|-------------|-------|
| `amoa_kanban_manager.py` | `assign:` | Primary assignment |
| `amoa_aimaestro_sync.py` | `assign:` | Reads labels for sync |
| `amoa-label-taxonomy` skill | `assign:` | Canonical taxonomy |
| `amoa-task-distribution` skill | `assign:` | Assignment procedure |
| `amoa-messaging-templates` | `assign:` | Cross-plugin protocol |
| **`amoa_reassign_kanban_tasks.py`** | **`assigned:`** | **DIFFERENT PREFIX** |
| **`kanban-reassignment-protocol.md`** | **`assigned:`** | **DIFFERENT PREFIX** |

**Impact:** Reassignment script searches for `assigned:` labels but the assignment script creates `assign:` labels. The reassignment search by label will NEVER find issues assigned by the kanban manager. The reassignment script partially compensates by also searching GitHub assignees (`find_issues_by_assignee()`), but the label update will create orphan `assigned:` labels.

### Gap 2: Agent TEXT Field on Projects V2 is Defined but Never Used

The `PROJECT_SETUP.md` template creates an "Agent" TEXT field on the GitHub Project board, but:
- `amoa_sync_kanban.py` only handles Status and Priority fields
- No script reads or writes the Agent TEXT field
- `check-github-projects.py` reads assignees from issue content, not from project fields

**Impact:** The Agent column on the GitHub Project board will always be empty, making visual project management harder.

### Gap 3: Reassignment Does NOT Sync to AI Maestro

`amoa_reassign_kanban_tasks.py` updates GitHub labels and assignees but does NOT call `sync_task()` or `aimaestro-task.sh` to propagate the reassignment to AI Maestro's task API. This means AI Maestro's kanban view will show stale agent assignments until the next `full-sync`.

### Gap 4: `check-github-projects.py` Uses GitHub Assignees, Not Labels

The stop-hook script reads the native GitHub `assignees` field via GraphQL but does NOT read `assign:` labels. In single-account mode where all agents share one GitHub account, the native assignee is always the same user — making the assignee field useless for distinguishing which AI agent is working on what.

### Gap 5: No Two-Way Sync for Project V2 Fields

`amoa_sync_kanban.py` syncs modules → GitHub Project (Status, Priority only). There is no reverse sync (GitHub Project → state file or AI Maestro). Manual column drags on the GitHub Project board are not picked up.

---

## 7. Summary Table: Where Assignment Data Lives

| Storage | Format | Written By | Read By |
|---------|--------|------------|---------|
| GitHub Issue labels | `assign:<agent>` | kanban_manager, assign_module scripts | aimaestro_sync, kanban_manager (ready tasks) |
| GitHub Issue assignees | Native assignee field | reassign_kanban_tasks | check-github-projects, compile_replacement_context |
| State file YAML | `assigned_to: <agent>` | assign_module, modify_module | orchestration_status, replacement scripts |
| AI Maestro Task API | `assigneeAgentId` | aimaestro_sync | AI Maestro dashboard UI |
| GitHub Project V2 "Agent" field | TEXT (empty) | **NOTHING** | **NOTHING** |
| Issue body | Markdown table | kanban_manager (create-task) | Humans reading the issue |

---

## 8. Recommendations

1. **Fix `assigned:` → `assign:` prefix** in `amoa_reassign_kanban_tasks.py` and `kanban-reassignment-protocol.md` to match the canonical taxonomy.
2. **Populate the Agent TEXT field** on GitHub Projects V2 via `updateProjectV2ItemFieldValue` with `value: { text: "<agent-name>" }` when assigning tasks.
3. **Add AI Maestro sync** to the reassignment script.
4. **Use `assign:` labels** in `check-github-projects.py` instead of (or in addition to) GitHub assignees for single-account mode.
5. **Consider reverse sync** from GitHub Project V2 → AI Maestro for manual board changes.
