# LLM Externalizer Response

- **Tool**: `chat`
- **Model**: `ensemble: google/gemini-2.5-flash + x-ai/grok-4.1-fast`
- **Timestamp**: 2026-03-28T04:51:10.198Z
- **Input file**: `~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-27-48-360_d49aa1.md`
- **Task**: Consolidate these 6 audit reports into ONE actionable summary. For each plugin, extract:
1. Total violations found (by category: CRITICAL/HIGH/MEDIUM/LOW)
2. The TOP 3 most impactful violations with file path and suggested fix
3. Common patterns across all 6 plugins

Group the consolidated findings by VIOLATION CATEGORY (not by plugin):
- REPO TARGETING: scripts that assume single git repo
- WRITES OUTSIDE FOLDER: any write to /tmp or outside agent folder
- SUBAGENT CONTEXT: missing repo path in subagent prompts
- CI/CD: single-repo CI assumptions
- GOVERNANCE: outdated title model or missing ORCHESTRATOR
- AMP SCRIPTS: missing new script references

End with a PRIORITIZED FIX LIST: numbered items sorted by impact, with the exact file to fix and what to change. Maximum 30 items.

---

SKIPPED (exceeds 800 KB payload budget): 4 file(s)
  - ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-32-46-076_fb01c7.md
  - ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-37-30-953_c71244.md
  - ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-42-02-170_8af8a0.md
  - ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-47-11-299_e1e036.md

---

## Batch 1/2

Files: ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-49-35-103_e9d291.md

## Model: google/gemini-2.5-flash

## Consolidated Audit Summary for AI Maestro Assistant Manager Agent

This summary consolidates findings from 6 audit reports for the `ai-maestro-assistant-manager-agent` plugin, focusing on multi-repo compliance.

### Total Violations by Category:

*   **CRITICAL**: 15
*   **HIGH**: 7
*   **MEDIUM**: 20
*   **LOW**: 10

### Common Patterns Across All Plugins:

1.  **Outdated Governance Model**: A pervasive issue is the reference to an old 3-title governance model (Manager, Chief-of-Staff, Member) and "open/closed" team types, consistently omitting or misrepresenting the `ORCHESTRATOR` role as a primary governance title.
2.  **Lack of Explicit Repo Targeting**: Many `gh` CLI commands and internal references to project files assume a single repository context or fail to explicitly specify the target repository path, leading to potential issues in multi-repo environments.
3.  **Writes Outside Agent Folder**: Several instances of writing to global paths like `~/.aimaestro/teams/` or `/tmp/` are identified, violating the principle of agent folder confinement.
4.  **Direct API Calls Instead of AMP Scripts**: There's a recurring pattern of using direct API calls (e.g., `POST /api/teams`, `gh project item-list`) where abstraction layer `amp-` scripts should ideally be used for consistency and maintainability.
5.  **Missing Subagent Repo Context**: When delegating tasks to subagents, the prompts often lack explicit instructions for the target repository path or where subagents should output reports within the agent's folder.

### Consolidated Findings by VIOLATION CATEGORY:

#### REPO TARGETING (CRITICAL)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`
    *   **Violation**: `gh project item-list <project-number>` and `gh pr view <number>` lack `--repo <owner/repo>` or `-R` flag. Local file paths like `docs_dev/TODO.md` assume single repo structure.
    *   **Suggested Fix**: Update all `gh` commands to include `--repo <specific-repo>` with dynamic repo path from context; prefix local paths with repo dir (e.g., `$REPO_PATH/docs_dev/TODO.md`).
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`
    *   **Violation**: Examples reference "issue #42" and modules like "authentication module" without specifying repo for `gh` commands.
    *   **Suggested Fix**: Append `--repo <target-repo>` to all example `gh` commands and clarify repo targeting in prompt.
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Violation**: "Kanban-to-Task Sync Procedure" step 1 assumes single GitHub issue/repo context via "GitHub Project ID" without verifying/targeting specific repo directory.
    *   **Suggested Fix**: Update all diagrams/matrices to use `git -C $REPO_DIR` patterns and specify repo from labels/Project ID before operations.
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/handoff-templates-and-uuid.md`
    *   **Violation**: "UUID Tracking Across GitHub Operations" bash code snippets use `gh` CLI without `--repo` flag or `cd` to specific repo directory.
    *   **Suggested Fix**: Add `--repo "${REPO_PATH}"` to all `gh` commands, e.g., `gh issue list --repo owner/repo --search "AMAMA-LINK: design-uuid=abc123"`.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/routing-examples.md`
    *   **Violation**: In "Example 1: Routing a Bug Report Issue to AMIA with Team Label" handoff section, "Target: main repo" assumes single repo without specifying repo directory path.
    *   **Suggested Fix**: Replace "main repo" with explicit repo path like `$AGENT_DIR/repos/<repo-name>` using `git -C` pattern.
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/team-boundaries-and-labels.md`
    *   **Violation**: Bash examples in "Team Label Application" section use `gh` commands without `--repo <owner>/<repo>` flag or `gh repo` context.
    *   **Suggested Fix**: Append `--repo <owner>/<repo>` (e.g., `--repo org/project`) to all `gh issue` commands in bash examples, and note multi-repo targeting in prose.
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/SKILL.md`
    *   **Violation**: All `gh issue create`, `gh issue edit`, `gh issue list` commands in "Key commands" and "Examples" sections do not specify `--repo $TARGET_REPO`.
    *   **Suggested Fix**: Append `--repo $TARGET_REPO` to all `gh` commands, where `$TARGET_REPO` is dynamically determined from agent context or user-specified repo path.
8.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/references/commands-and-patterns.md`
    *   **Violation**: All `gh` commands in "Label Commands", "When Generating Status Report", and "Full Examples" sections assume default repo context without `--repo` flag.
    *   **Suggested Fix**: Prefix all `gh` commands with `--repo $TARGET_REPO` (e.g., `gh --repo $TARGET_REPO issue create ...`), defining `$TARGET_REPO` from project-specific config or kanban context.
9.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/record-keeping-formats.md`
    *   **Violation**: "1. Project Registry" table assumes fixed single-repo paths like `~/Code/inventory-system` without verifying or specifying multi-repo targeting inside agent folder.
    *   **Suggested Fix**: Add instruction to scan `~/agents/<persona>/` for git repos and list relative paths dynamically.
10. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/SKILL.md`
    *   **Violation**: "Instructions" section bullet 3 ("Query GitHub for issue/PR status via `gh` CLI") and "Checklist" bullet 3: Uses `gh` CLI without specifying target repo/org via `--repo` flag.
    *   **Suggested Fix**: Update instructions/checklist to specify `gh --repo <org/repo>` or use `amp-project-info.sh` to list/target multiple repos.
11. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/checklist.md`
    *   **Violation**: "Query GitHub for issue and PR status" assumes GitHub CLI context without specifying repo path.
    *   **Suggested Fix**: Update to specify target repo, e.g., "gh issue list --repo $TARGET_REPO" with $TARGET_REPO verified first.
12. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/report-formats.md`
    *   **Violation**: "Progress Report Format" section references "GitHub Status" from `gh` CLI without specifying repo path.
    *   **Suggested Fix**: Update to "GitHub Status per repo: Issues/PRs from `gh -R $REPO_PATH` for each active repo".
13. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/report-formats.md`
    *   **Violation**: "Quick Status Format" and "Progress Report Format" imply GitHub data via `gh` CLI without multi-repo targeting.
    *   **Suggested Fix**: Add note: "Use `gh` with `--repo $REPO_PATH` for each cloned repo in ~/agents/<persona>/repos/".

#### NO WRITES OUTSIDE FOLDER (CRITICAL)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`
    *   **Violation**: "## Storage" table defines "Global registry" at `~/.aimaestro/teams/registry.json` (in $HOME, outside agent folder).
    *   **Suggested Fix**: Relocate global registry to inside agent persona folder, e.g., `<agent-folder>/.aimaestro/teams/registry.json`; ensure all paths are relative to agent folder.
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-procedure.md`
    *   **Violation**: "Key Principles" section states "Teams are stored in `~/.aimaestro/teams/registry.json`" (global path outside agent folder).
    *   **Suggested Fix**: Replace global paths with agent-specific paths like `$WORK_DIR/teams/registry.json` and `$WORK_DIR/sessions/active-teams.md`; add checks ensuring writes are within `$WORK_DIR`.
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`
    *   **Violation**: Prerequisites section references task files at `~/.aimaestro/teams/tasks-{teamId}.json`; Instructions point 7 requires syncing status to these files, which are outside agent folder.
    *   **Suggested Fix**: Change paths to `~/agents/<persona-name>/teams/tasks-{teamId}.json` and ensure all writes use agent-specific folder.
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Violation**: In "Issue Operations Decision Tree" diagram and "Kanban/Projects Operations Decision Tree" notes, instructs syncing to `~/.aimaestro/teams/tasks-{teamId}.json`.
    *   **Suggested Fix**: Replace all `~/.aimaestro/teams/tasks-{teamId}.json` paths with `$AGENT_DIR/teams/tasks-{teamId}.json` or per-repo subpaths like `$AGENT_DIR/repos/{repo-name}/tasks-{teamId}.json`.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/handoff-templates-and-uuid.md`
    *   **Violation**: All three handoff templates reference "Task file: ~/.aimaestro/teams/tasks-{teamId}.json", directing writes outside the agent persona folder.
    *   **Suggested Fix**: Change task file path to relative agent folder like "${AGENT_DIR}/tasks/tasks-${teamId}.json".
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/proactive-kanban-monitoring.md`
    *   **Violation**: "Monitoring Procedure" > "Step 1: Capture Snapshot" bash code block uses `> /tmp/kanban-snapshot-$(date +%s).json` to write outside agent folder.
    *   **Suggested Fix**: Replace all `/tmp/` paths with agent-local dir like `$WORK_DIR/tmp/` or `./kanban-snapshots/`; prepend `mkdir -p ./kanban-snapshots/` before writes; verify `docs_dev/` with `[[ $PWD =~ $AGENT_DIR ]] || { echo "Wrong dir"; exit 1; }`.
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/routing-examples.md`
    *   **Violation**: In "Example 1", "Example 2", and "Example 3" task sync sections, references `~/.aimaestro/teams/tasks-backend.json` and similar, which is outside `~/agents/<persona>/`.
    *   **Suggested Fix**: Change paths to `$AGENT_DIR/teams/tasks-backend.json` to keep writes inside agent folder.
8.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/task-system-sync.md`
    *   **Violation**: Bash example in "Sync Operations" section defines `TASK_FILE="$HOME/.aimaestro/teams/tasks-${TEAM_ID}.json"` and performs atomic write, targeting path outside agent folder.
    *   **Suggested Fix**: Relocate all paths to `${AGENT_DIR}/teams/tasks-${TEAM_ID}.json` and `${AGENT_DIR}/teams/kanban-column-map-${TEAM_ID}.json`, using `AGENT_DIR=$(dirname "$0")` or equivalent to ensure agent folder confinement.
9.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/memory-triggers.md`
    *   **Violation**: References CozoDB connectivity, queries, and writes at absolute path `~/.aimaestro/agents/<agent-id>/`, outside `~/agents/<persona>/`.
    *   **Suggested Fix**: Replace all `~/.aimaestro/agents/<agent-id>/` CozoDB references with relative paths inside `$AGENT_DIR` or `~/agents/<persona-name>/db/` and add `cd $AGENT_DIR` verification before operations.
10. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/record-keeping-formats.md`
    *   **Violation**: In "1. Project Registry" format table and "## Project: inventory-system" section, hardcoded absolute paths like `~/Code/inventory-system` point outside `~/agents/<persona>/`.
    *   **Suggested Fix**: Replace hardcoded `~/Code/<project>` with relative paths like `$AGENT_DIR/<project-name>` or dynamically discover repos inside agent folder.
11. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/SKILL.md`
    *   **Violation**: "Resources" section ("Task storage -- `~/.aimaestro/teams/tasks-{teamId}.json`"): References global path outside `~/agents/<persona>/` for task data access.
    *   **Suggested Fix**: Replace with API-only access or agent-folder-local paths like `$AGENT_DIR/teams/tasks-{teamId}.json`.
12. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/task-system.md`
    *   **Violation**: "Task Storage" section documents task storage in `~/.aimaestro/teams/tasks-{teamId}.json`, a global path outside the agent persona folder.
    *   **Suggested Fix**: Change path to `${AGENT_DIR}/teams/tasks-{teamId}.json` or equivalent inside agent folder.

#### SUBAGENT CONTEXT (HIGH)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`
    *   **Violation**: "Sub-Agent Output Rules (Token Conservation)" section's mandatory reporting suffix instructs sub-agents to write to "design/reports/" without specifying target repo path or context.
    *   **Suggested Fix**: Append target repo path (e.g., "$PROJECT_REPO_PATH/design/reports/") to suffix and require subagents to confirm repo via amp-project-info.sh before writing.
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/ai-maestro-message-templates.md`
    *   **Violation**: Sections 4.1-4.4 "Delegating Work to AMCOS" (work_request content fields): Delegating tasks to project-specific AMCOS via `agent-messaging` skill without including explicit target repo path or report output directory.
    *   **Suggested Fix**: Add required content field `target_repo: "<full-path-to-project-repo>"` to all `work_request` templates and instruct subagents to output reports to `~/agents/<persona>/reports/`.
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`
    *   **Violation**: Instructions points 5-6 prepare/route handoffs to AMIA/AMAA/AMOA (via COS) without specifying target git repo path for subagents.
    *   **Suggested Fix**: Add to handoff instructions: "Specify target repo as ~/agents/<persona-name>/<repo-name> for subagent operations."
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Violation**: All "Route To" entries in routing matrices lack target repo path in "Handoff Content".
    *   **Suggested Fix**: Append target repo path (e.g., `$AGENT_DIR/repos/{repo-name}`) to all "Handoff Content" columns and decision tree route instructions.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/routing-examples.md`
    *   **Violation**: In handoff sections of "Example 1", "Example 2", and "Example 3", routing to AMIA/AMAA lacks target repo path specification for subagents.
    *   **Suggested Fix**: Add "**Repo Path**: $AGENT_DIR/repos/<repo-name>" to all handoff contents for subagent context.
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/handoff-protocol.md`
    *   **Violation**: Handoff protocol under "Steps" > "Step 3: Create Handoff Document" and "Handoff Validation Checklist" > "Task description is actionable" does not require or enforce inclusion of specific git repo path.
    *   **Suggested Fix**: Update "Handoff Validation Checklist" to add checkboxes for "Task specifies target repo path (e.g., ~/agents/<persona>/<repo-name>/)" and "Subagent outputs/reports directed to agent folder path (e.g., docs_dev/reports/)".
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/memory-triggers.md`
    *   **Violation**: Role routing handoff to "target role" (subagent delegation) includes memory context but omits specification of target git repo path or report output location.
    *   **Suggested Fix**: In Role Routing Request actions, append handoff prompt template: "Target repo: <specific-repo-path>; Output reports to $AGENT_DIR/reports/".

#### CI/CD MULTI-REPO AWARENESS (MEDIUM)

*No violations found in this category.*

#### GOVERNANCE RULES (MEDIUM)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/README.md`
    *   **Violation**: "## Governance Model (v2)" section explicitly states "exactly 3 governance roles" (manager, chief-of-staff, member), referencing old 3-title model and missing ORCHESTRATOR.
    *   **Suggested Fix**: Rewrite "## Governance Model (v2)" to describe 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) with ORCHESTRATOR as primary kanban manager and COS/MANAGER secondary.
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`
    *   **Violation**: "Governance Role Model (C8)" section defines exactly 3 governance roles; references old "open/closed" teams.
    *   **Suggested Fix**: Update to 4-title model with ORCHESTRATOR as governance role; replace open/closed teams with new kanban-managed teams where ORCHESTRATOR handles primary kanban.
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/AGENT_OPERATIONS.md`
    *   **Violation**: "## Core Operations" table references old "open/closed" team types in "Create team" API notes.
    *   **Suggested Fix**: Replace "open/closed" with current 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) team structures.
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/AGENT_OPERATIONS.md`
    *   **Violation**: "## Communication Flow" diagram and "## Responsibilities" list describe 3-title model, omitting ORCHESTRATOR.
    *   **Suggested Fix**: Update flow to include ORCHESTRATOR as primary kanban manager with COS/MANAGER secondary.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`
    *   **Violation**: Workflow tables reference 3-title model omitting ORCHESTRATOR; kanban task creation assigned to COS without noting ORCHESTRATOR as primary manager.
    *   **Suggested Fix**: Update all actor columns and descriptions to include ORCHESTRATOR role per 4-title model (e.g., COS delegates kanban to ORCHESTRATOR).
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/ROLE_BOUNDARIES.md`
    *   **Violation**: "## 3-Role System" table and "## Role Hierarchy" describe 3-title model instead of required 4-title.
    *   **Suggested Fix**: Update to 4-title model, add ORCHESTRATOR as intermediary between COS and members for kanban/project orchestration.
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/ROLE_BOUNDARIES.md`
    *   **Violation**: "## Team Types" table references old "open" teams.
    *   **Suggested Fix**: Remove "open" team type; all teams require COS or ORCHESTRATOR per updated governance.
8.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`
    *   **Violation**: "## Team Types" section references old "open" team type and "closed" type managed by COS; "## Roles in Registry" table lists only 3-title model missing ORCHESTRATOR title.
    *   **Suggested Fix**: Update to 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); replace "open"/"closed" with ORCHESTRATOR-led governance and note kanban management (ORCHESTRATOR primary, COS/MANAGER secondary).
9.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/ai-maestro-message-templates.md`
    *   **Violation**: Multiple sections reference 5-role model (AMAMA/MANAGER, AMCOS/CHIEF-OF-STAFF, AMAA/Architect, AMOA/Orchestrator, AMIA/Integrator) instead of exact 4-title model.
    *   **Suggested Fix**: Update role descriptions to align with 4-title model, add MEMBER role where applicable, and include kanban governance note: "ORCHESTRATOR manages kanban primarily; COS/MANAGER secondarily."
10. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/cos-definition.md`
    *   **Violation**: "Key Difference from v1" section references outdated v1 governance model; hierarchy lists Architect (AMAA) and Integrator (AMIA) alongside Orchestrator (AMOA) without aligning to exact 4-title model.
    *   **Suggested Fix**: Rewrite "Key Difference from v1" to describe current model only; standardize hierarchy to MANAGER (AMAMA), CHIEF-OF-STAFF (COS), ORCHESTRATOR, MEMBER (grouping specialists under MEMBER).
11. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-instance.md`
    *   **Violation**: Section "3. When to Assign the COS Role" table and "Open teams" mentions throughout reference old governance concepts including "open teams".
    *   **Suggested Fix**: Remove all "open teams" references; state that all teams are closed and managed under the 4-title model.
12. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-instance.md`
    *   **Violation**: Entire document fails to reference the correct 4-title governance model.
    *   **Suggested Fix**: Add explicit reference to full 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) in intro and clarify roles (e.g., ORCHESTRATOR manages kanban primarily).
13. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-procedure.md`
    *   **Violation**: Throughout document references "open teams" and "closed teams" (old governance concepts); only mentions COS, MEMBER roles, missing full 4-title model.
    *   **Suggested Fix**: Update to reference 4-title model explicitly (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); remove/replace "open/closed teams" with current governance; add ORCHESTRATOR as primary kanban manager.
14. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`
    *   **Violation**: Overview/Instructions reference AMIA/AMAA/AMOA/COS but omit full 4-title model.
    *   **Suggested Fix**: Update to explicitly list "MANAGER, CHIEF-OF-STAFF (COS), ORCHESTRATOR (AMOA primary for kanban), MEMBER" and map AMIA/AMAA accordingly.
15. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Violation**: Throughout matrices and trees, references undefined agent acronyms (AMIA, AMAA, AMOA) instead of 4-title model.
    *   **Suggested Fix**: Rewrite agent references to map to governance titles (e.g., AMIA → ORCHESTRATOR/MEMBER) and add ORCHESTRATOR as primary kanban manager.
16. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/handoff-templates-and-uuid.md`
    *   **Violation**: Handoff sections reference non-standard roles AMIA (Integrator), AMAA (Architect), AMOA (Orchestrator) instead of the 4-title model.
    *   **Suggested Fix**: Update role names to match governance: e.g., AMIA→MEMBER, AMAA→CHIEF-OF-STAFF, retain AMOA→ORCHESTRATOR.
17. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/SKILL.md`
    *   **Violation**: In Overview section, states "Only 3 governance roles: `manager`, `chief-of-staff`, `member`." — references old 3-title model and treats ORCHESTRATOR as specialization.
    *   **Suggested Fix**: Update to "4 governance roles: MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER" and describe ORCHESTRATOR as primary title for kanban management with COS/MANAGER secondary.
18. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/governance-and-specializations.md`
    *   **Violation**: "## Governance Roles" section claims "exactly **3 governance roles**" and explicitly states "**Orchestrator**... [is] NOT [a] governance role".
    *   **Suggested Fix**: Rewrite "## Governance Roles" to define 4 governance roles (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); remove denial of ORCHESTRATOR as governance role.
19. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/routing-rules.md`
    *   **Violation**: References "role: member" for ORCHESTRATOR/AMOA specialization and others, but does not use distinct "ORCHESTRATOR" role title.
    *   **Suggested Fix**: Update to explicitly reference 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) and assign `role: 'orchestrator'` to AMOA where appropriate, per governance.
20. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-approval-workflows/references/state-tracking.md`
    *   **Violation**: "legacy_approvals" YAML schema section: References outdated "legacy_approvals" structure with "user_decision" and non-4-title roles, missing ORCHESTRATOR/CHIEF-OF-STAFF/MEMBER model.
    *   **Suggested Fix**: Remove or migrate "legacy_approvals" to align with 4-title governance (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) schema.

#### AMP SCRIPTS (LOW)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`
    *   **Violation**: "Data Sources" section shows direct `gh` CLI commands instead of referencing amp-project-info.sh or similar abstraction scripts.
    *   **Suggested Fix**: Replace direct `gh` examples with calls to amp- scripts (e.g., `./amp-project-info.sh --project <number> --repo <repo>`) and note "use amp- scripts per amama-status-reporting skill".
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`
    *   **Violation**: Phase 1 table lists direct API calls (e.g., `POST /api/teams`, `PATCH /api/teams/{id}/chief-of-staff`) instead of abstraction scripts.
    *   **Suggested Fix**: Replace API calls in tables with references to AMP scripts (e.g., `amp-team-create.sh`, `amp-kanban-create-task.sh`).
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/error-handling.md`
    *   **Violation**: In "Common Errors" table, "Agent not in registry" row suggests direct `POST /api/agents/register` instead of amp script.
    *   **Suggested Fix**: Replace with reference to amp-agent-register.sh or equivalent abstraction script.
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/success-criteria.md`
    *   **Violation**: In "Success: AMCOS Agent Created and Ready" **Completion Checklist** bullet "- [ ] COS role assigned via `PATCH /api/teams/{id}/chief-of-staff`", references hardcoded API endpoint.
    *   **Suggested Fix**: Replace direct `PATCH /api/teams/{id}/chief-of-staff` reference with call to `ai-maestro-agents-management` skill or equivalent AMP governance script like `amp-team-assign-cos.sh`.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/workflow-checklists.md`
    *   **Violation**: In "Checklist: Creating New Team" and "Checklist: Assigning COS Role" sections (POST/PATCH/GET $AIMAESTRO_API/api/teams examples), hardcoded API calls shown instead of referencing amp- abstraction scripts.
    *   **Suggested Fix**: Replace example API calls with references to amp-team-create.sh/amp-team-assign-cos.sh or equivalent scripts from team-governance skill.
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/workflow-examples.md`
    *   **Violation**: Under "## Example 1: User Requests New Project" in "**Actions Taken**", describes direct API calls (`POST /api/teams`, `PATCH /api/teams/{id}/chief-of-staff`) instead of using abstraction scripts.
    *   **Suggested Fix**: Replace API call descriptions with calls to AMP scripts (e.g., `amp-team-create.sh inventory-system-team`, `amp-team-assign-cos.sh inventory-system-team <cos-agent>`).
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/proactive-kanban-monitoring.md`
    *   **Violation**: "Monitoring Schedule" and "Step 1" bash code blocks use direct `gh project item-list <PROJECT_NUMBER>` CLI calls instead of abstraction scripts.
    *   **Suggested Fix**: Replace direct `gh project` commands with amp- script wrappers, e.g., `./amp-project-item-list.sh <PROJECT_NUMBER> --owner Emasoft --format json`.
8.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/SKILL.md`
    *   **Violation**: Direct `gh` CLI commands (e.g., `gh issue create`, `gh issue edit`) in "Key commands" and "Examples" bypass abstraction layer.
    *   **Suggested Fix**: Replace direct `gh` calls with amp-github wrapper scripts like `amp-github-issue-create.sh --repo $TARGET_REPO --title "$TITLE" ...`.
9.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/references/commands-and-patterns.md`
    *   **Violation**: Direct `gh` CLI invocations (e.g., `gh issue create`, `gh issue edit`) bypass abstraction layer.
    *   **Suggested Fix**: Replace direct `gh` calls with amp script wrappers (e.g., `./amp-kanban-create-task.sh --title "$TITLE" --labels "status:backlog,priority:$PRIORITY"`).
10. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/SKILL.md`
    *   **Violation**: "Instructions" section bullet 2 (API endpoints like `GET /api/sessions`, `/api/teams/{id}/tasks`): Hardcoded direct API calls/queries instead of abstraction layer scripts.
    *   **Suggested Fix**: Replace API calls with amp scripts (e.g., amp-agent-health.sh, amp-kanban-list.sh) for standardized access.

### PRIORITIZED FIX LIST (Maximum 30 items)

1.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`
    *   **Change**: Relocate global registry path from `~/.aimaestro/teams/registry.json` to inside agent persona folder, e.g., `<agent-folder>/.aimaestro/teams/registry.json`.
2.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/proactive-kanban-monitoring.md`
    *   **Change**: Replace all `/tmp/` paths with agent-local directory like `$WORK_DIR/tmp/` or `./kanban-snapshots/` for temporary files.
3.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/memory-triggers.md`
    *   **Change**: Replace all `~/.aimaestro/agents/<agent-id>/` CozoDB references with relative paths inside `$AGENT_DIR` or `~/agents/<persona-name>/db/`.
4.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/record-keeping-formats.md`
    *   **Change**: Replace hardcoded absolute paths like `~/Code/inventory-system` with relative paths like `$AGENT_DIR/<project-name>`.
5.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`
    *   **Change**: Append target repo path (e.g., "$PROJECT_REPO_PATH/design/reports/") to subagent reporting suffix and require subagents to confirm repo.
6.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/ai-maestro-message-templates.md`
    *   **Change**: Add required content field `target_repo: "<full-path-to-project-repo>"` to all `work_request` templates and instruct subagents to output reports to `~/agents/<persona>/reports/`.
7.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`
    *   **Change**: Add to handoff instructions: "Specify target repo as ~/agents/<persona-name>/<repo-name> for subagent operations."
8.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Change**: Append target repo path (e.g., `$AGENT_DIR/repos/{repo-name}`) to all "Handoff Content" columns and decision tree route instructions.
9.  **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/routing-examples.md`
    *   **Change**: Add "**Repo Path**: $AGENT_DIR/repos/<repo-name>" to all handoff contents for subagent context.
10. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/handoff-protocol.md`
    *   **Change**: Update "Handoff Validation Checklist" to add checkboxes for "Task specifies target repo path (e.g., ~/agents/<persona>/<repo-name>/)" and "Subagent outputs/reports directed to agent folder path (e.g., docs_dev/reports/)".
11. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/README.md`
    *   **Change**: Rewrite "## Governance Model (v2)" to describe 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) with ORCHESTRATOR as primary kanban manager and COS/MANAGER secondary.
12. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`
    *   **Change**: Update "Governance Role Model (C8)" to 4-title model with ORCHESTRATOR as governance role; replace open/closed teams with new kanban-managed teams.
13. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/AGENT_OPERATIONS.md`
    *   **Change**: Replace "open/closed" team types with current 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER) team structures.
14. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`
    *   **Change**: Update all actor columns and descriptions to include ORCHESTRATOR role per 4-title model.
15. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/ROLE_BOUNDARIES.md`
    *   **Change**: Update "## 3-Role System" and "## Role Hierarchy" to 4-title model, add ORCHESTRATOR as intermediary.
16. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`
    *   **Change**: Update to 4-title model; replace "open"/"closed" with ORCHESTRATOR-led governance and note kanban management.
17. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/cos-definition.md`
    *   **Change**: Rewrite "Key Difference from v1" to describe current model only; standardize hierarchy to MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER.
18. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-instance.md`
    *   **Change**: Remove all "open teams" references; state that all teams are closed and managed under the 4-title model.
19. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/creating-amcos-procedure.md`
    *   **Change**: Update to reference 4-title model explicitly; remove/replace "open/closed teams" with current governance; add ORCHESTRATOR as primary kanban manager.
20. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`
    *   **Change**: Update to explicitly list "MANAGER, CHIEF-OF-STAFF (COS), ORCHESTRATOR (AMOA primary for kanban), MEMBER" and map AMIA/AMAA accordingly.
21. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`
    *   **Change**: Rewrite agent references to map to governance titles (e.g., AMIA → ORCHESTRATOR/MEMBER) and add ORCHESTRATOR as primary kanban manager.
22. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/SKILL.md`
    *   **Change**: Update Overview section to "4 governance roles: MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER" and describe ORCHESTRATOR as primary title.
23. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/governance-and-specializations.md`
    *   **Change**: Rewrite "## Governance Roles" to define 4 governance roles (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); remove denial of ORCHESTRATOR as governance role.
24. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/routing-rules.md`
    *   **Change**: Update to explicitly reference 4-title model and assign `role: 'orchestrator'` to AMOA where appropriate.
25. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-approval-workflows/references/state-tracking.md`
    *   **Change**: Remove or migrate "legacy_approvals" to align with 4-title governance schema.
26. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`
    *   **Change**: Replace direct `gh` examples with calls to amp- scripts (e.g., `./amp-project-info.sh --project <number> --repo <repo>`).
27. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`
    *   **Change**: Replace API calls in tables with references to AMP scripts (e.g., `amp-team-create.sh`, `amp-kanban-create-task.sh`).
28. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/success-criteria.md`
    *   **Change**: Replace direct `PATCH /api/teams/{id}/chief-of-staff` reference with call to `ai-maestro-agents-management` skill or `amp-team-assign-cos.sh`.
29. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/proactive-kanban-monitoring.md`
    *   **Change**: Replace direct `gh project` commands with amp- script wrappers, e.g., `./amp-project-item-list.sh <PROJECT_NUMBER> --owner Emasoft --format json`.
30. **File**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/SKILL.md`
    *   **Change**: Replace direct `gh` calls with amp-github wrapper scripts like `amp-github-issue-create.sh --repo $TARGET_REPO --title "$TITLE" ...`.

---

## Model: x-ai/grok-4.1-fast

### Consolidated Multi-Repo Audit Summary: ai-maestro-assistant-manager-agent Plugin

**Totals (across 60+ audited files)**:
- **CRITICAL**: 28 (18 REPO TARGETING, 10 WRITES OUTSIDE FOLDER)
- **HIGH**: 8 (SUBAGENT CONTEXT)
- **MEDIUM**: 42 (2 CI/CD, 40 GOVERNANCE)
- **LOW**: 15 (AMP SCRIPTS)

**TOP 3 Most Impactful Violations**:
1. **REPO TARGETING (CRITICAL)**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md` - `gh project item-list <project-number>` and `gh pr view <number>` lack `--repo <owner/repo>` flag; local paths like `docs_dev/TODO.md` assume single repo. **Fix**: Add `--repo $REPO_PATH` to all `gh` commands; prefix local paths with `$REPO_PATH/`.
2. **WRITES OUTSIDE FOLDER (CRITICAL)**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md` - Global registry at `~/.aimaestro/teams/registry.json`. **Fix**: Relocate to `$AGENT_DIR/.aimaestro/teams/registry.json`.
3. **GOVERNANCE (MEDIUM)**: `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/README.md` - "## Governance Model (v2)" describes 3-title model, missing ORCHESTRATOR. **Fix**: Rewrite to 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); ORCHESTRATOR primary for kanban.

**Common Patterns Across Files**:
- Global paths (`~/.aimaestro/*`, `/tmp`) in 15+ docs/scripts ignore agent isolation.
- `gh` CLI examples (20+ files) omit `--repo` or `-R`, assuming single repo/CWD.
- Subagent handoffs (10+ files) lack repo paths, risking cross-repo confusion.
- Governance docs (25+ files) hardcode 3-title model/open teams, ignoring ORCHESTRATOR/kanban rules.
- Direct `gh`/API calls (12 files) bypass `amp-*` scripts.

#### REPO TARGETING (CRITICAL)
- `gh`/`git` commands in report-generator.md, github-routing refs (decision-trees, handoff-templates, team-boundaries), label-taxonomy refs (commands-and-patterns), status-reporting SKILL.md lack `--repo $REPO_PATH` or `git -C $REPO_PATH`.
- Local paths (e.g., `docs_dev/TODO.md`) assume single-repo structure without `$REPO_PATH/` prefix.

#### WRITES OUTSIDE FOLDER (CRITICAL)
- `~/.aimaestro/teams/*` in TEAM_REGISTRY_SPECIFICATION.md, github-routing SKILL.md/refs (task-system-sync, handoff-templates), status-reporting refs (task-system).
- `/tmp/*` snapshots in proactive-kanban-monitoring.md.
- Relative `docs_dev/*` without agent-folder check in creating-amcos-procedure.md, session-memory refs (memory-triggers).

#### SUBAGENT CONTEXT (HIGH)
- Handoffs to AMCOS/AMOA/AMIA lack repo paths in amama-assistant-manager-main-agent.md, ai-maestro-message-templates.md, github-routing refs (decision-trees), role-routing refs (handoff-protocol), workflow-checklists.md.

#### CI/CD (MEDIUM)
- Rare; single-repo assumptions in implied CI logs (amama-report-generator.md local paths).

#### GOVERNANCE (MEDIUM)
- 3-title model/open teams/missing ORCHESTRATOR in README.md, AGENT_OPERATIONS.md, FULL_PROJECT_WORKFLOW.md, ROLE_BOUNDARIES.md, TEAM_REGISTRY_SPECIFICATION.md, amama-main-agent.md, report-generator.md, role-routing SKILL.md/refs (governance-specializations, routing-rules), approval-workflows refs (governance-request-types, legacy-approval-types).

#### AMP SCRIPTS (LOW)
- Direct `gh` in report-generator.md, label-taxonomy SKILL.md/refs, github-routing refs, status-reporting SKILL.md/checklist; API calls (e.g., `/api/teams`) in FULL_PROJECT_WORKFLOW.md, workflow-checklists.md, error-handling.md.

### PRIORITIZED FIX LIST (Sorted by Impact: CRITICAL > HIGH > MEDIUM > LOW; Max 30)
1. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`: Add `--repo $REPO_PATH` to all `gh` commands; prefix local paths (e.g., `docs_dev/TODO.md`) with `$REPO_PATH/`.
2. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`: Change `~/.aimaestro/teams/registry.json` to `$AGENT_DIR/.aimaestro/teams/registry.json`.
3. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/SKILL.md`: Replace `~/.aimaestro/teams/tasks-{teamId}.json` with `$AGENT_DIR/teams/tasks-{teamId}.json`.
4. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/proactive-kanban-monitoring.md`: Replace `/tmp/kanban-snapshot-*.json` with `./kanban-snapshots/`; add `mkdir -p ./kanban-snapshots/`.
5. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/task-system-sync.md`: Change `$HOME/.aimaestro/teams/tasks-*.json` to `$AGENT_DIR/teams/tasks-*.json`.
6. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`: Append `$PROJECT_REPO_PATH/design/reports/` to subagent reporting suffix.
7. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/ai-maestro-message-templates.md`: Add `target_repo: "$AGENT_DIR/<repo>"` to `work_request` templates.
8. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/decision-trees-and-routing.md`: Add `$REPO_PATH` to handoff "Route To" entries; use `git -C $REPO_PATH`.
9. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/README.md`: Rewrite "## Governance Model (v2)" to 4-title (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER).
10. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/AGENT_OPERATIONS.md`: Replace open/closed teams; add ORCHESTRATOR to flow/responsibilities.
11. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`: Update actors to include ORCHESTRATOR; replace API with amp- scripts.
12. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/ROLE_BOUNDARIES.md`: Change to 4-title model; revise kanban matrix for ORCHESTRATOR primary.
13. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-assistant-manager-main-agent.md`: Update "Governance Role Model" to 4-title; remove open/closed teams.
14. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/SKILL.md`: Change "3 governance roles" to 4-title model.
15. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/governance-and-specializations.md`: Define 4-title roles; ORCHESTRATOR not subordinate to MEMBER.
16. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/agents/amama-report-generator.md`: Replace `gh` examples with `./amp-project-info.sh --repo $REPO_PATH`.
17. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/SKILL.md`: Add `--repo $TARGET_REPO` to all `gh issue` commands.
18. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-label-taxonomy/references/commands-and-patterns.md`: Prefix `gh` with `--repo $TARGET_REPO`.
19. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/SKILL.md`: Use `amp-project-info.sh` for GitHub queries instead of raw `gh`.
20. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/checklist.md`: Replace API queries with amp- scripts (e.g., `amp-kanban-list.sh`).
21. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/FULL_PROJECT_WORKFLOW.md`: Replace `POST /api/teams` with `amp-team-create.sh`.
22. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/error-handling.md`: Replace `POST /api/agents/register` with `amp-agent-register.sh`.
23. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/team-boundaries-and-labels.md`: Add `--repo <owner/repo>` to `gh issue` examples.
24. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-status-reporting/references/report-formats.md`: Specify `gh --repo $REPO_PATH` for GitHub status.
25. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-amcos-coordination/references/workflow-checklists.md`: Replace API with `amp-team-create.sh`; add repo_paths to work_request.
26. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/docs/ROLE_BOUNDARIES.md`: Remove "open" teams; add ORCHESTRATOR to matrix.
27. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-role-routing/references/routing-rules.md`: Assign `role: 'orchestrator'` to AMOA.
28. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-approval-workflows/references/governance-request-types.md`: Add ORCHESTRATOR to approvers.
29. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-github-routing/references/handoff-templates-and-uuid.md`: Add `--repo $REPO_PATH` to `gh` snippets.
30. `~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent/skills/amama-session-memory/references/record-keeping-formats.md`: Replace `~/Code/<project>` with `$AGENT_DIR/<project>`.

---

## Batch 2/2

Files: ~/ai-maestro/llm_externalizer_output/scan_folder_2026-03-28T04-27-48-360_d49aa1.md

## Model: google/gemini-2.5-flash

The audit reports for the `ai-maestro-programmer-agent` plugin have been consolidated and summarized below, grouped by violation category.

## Consolidated Findings by VIOLATION CATEGORY

### REPO TARGETING (CRITICAL)

**Total Violations Found: 40**

**Top 3 Most Impactful Violations:**

1.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/SKILL.md`
    **Violation:** Instructions section steps 2-4 `git checkout -b <type>/<issue-number>-<short-description> main`, `git commit -m "feat(scope): description"`, `git push -u origin <branch-name>` run git commands without `-C <repo-path>` or `cd` to explicit repo dir, assuming single-repo cwd.
    **Suggested Fix:** Prefix all git commands with `git -C "$REPO_DIR"` using predefined `$REPO_DIR` for the target repo.

2.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-create-pull-request.md`
    **Violation:** All `gh pr create`, `gh pr edit`, `gh pr ready`, `gh pr close` commands (in "4.3 Creating PR with gh CLI", "4.4 Setting Reviewers and Labels", "Error Handling", "Recovery Steps", "Examples") assume gh CLI defaults to single repo context without specifying repo path via `--repo` flag or `gh -C $REPO_DIR`.
    **Suggested Fix:** Update all `gh` commands to use `gh -C "$REPO_DIR" ...` or `cd "$REPO_DIR" && gh ...`; define `$REPO_DIR` as agent-provided target repo path.

3.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-setup-development-environment.md`
    **Violation:** `git status` command in "Example 1: Python Project Setup" code block assumes single repo via `cd ~/projects/my-api` without `git -C <path>` or programmatic repo verification (e.g., `git rev-parse --git-dir`); generic `cd /path/to/target/project` in "Step 3.1" lacks multi-repo targeting logic.
    **Suggested Fix:** Replace all `cd` and `git` with `git -C "$PROJECT_PATH"` where `$PROJECT_PATH` is agent-set variable inside `~/agents/<persona>/`; add `git -C "$PROJECT_PATH" rev-parse --git-dir || echo "Not a repo"`.

**Common Patterns:**
*   **Implicit `cd` or current working directory assumption:** Many `git` and `gh` commands, as well as package manager commands (`uv`, `bun`, `cargo`, `dotnet`), assume the agent is already in the correct repository's root directory. This is a fundamental flaw in a multi-repo environment.
*   **Lack of explicit repo path variables:** There's a consistent absence of a `$REPO_PATH` or similar variable being passed to or used within skills to explicitly target operations to a specific repository.
*   **Hardcoded paths outside agent folder:** Some examples suggest cloning or operating on paths like `~/projects/` which are outside the agent's designated persona folder.

### NO WRITES OUTSIDE AGENT FOLDER (CRITICAL)

**Total Violations Found: 5**

**Top 3 Most Impactful Violations:**

1.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-clone-repository.md`
    **Violation:** In "Example 3: Clone to Specific Directory" section, `gh repo clone <owner>/<project> ~/projects/<project>` writes repo outside agent folder (`~/projects/` not under `~/agents/<persona>/`).
    **Suggested Fix:** Replace `~/projects/<project>` with `./<project>` or `$AGENT_DIR/<project>` to ensure cloning inside agent persona folder.

2.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-install-dependencies.md`
    **Violation:** In "C/C++: Manual or Package Manager" > "Step 2: Install system dependencies" section, `sudo apt install <package>` and `brew install <package>` perform system-wide writes outside `~/agents/<persona>/`.
    **Suggested Fix:** Replace with containerized or user-local installs (e.g., `apt install --user` or vendoring deps inside project dir); document avoiding sudo/brew for agent isolation.

3.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-setup-development-environment.md`
    **Violation:** `uv venv`, `uv sync` in "Step 3.2", "Step 3.3", "Example 1", "Example 2" create/write `.venv/` and packages inside `~/projects/<project>` (e.g., `~/projects/my-api`), outside `~/agents/ai-maestro-programmer-agent/` where repos must be cloned.
    **Suggested Fix:** Update all examples/procedures to use `$PROJECT_PATH` inside agent folder (e.g., `~/agents/ai-maestro-programmer-agent/repos/my-api/`); prefix commands with `cd "$PROJECT_PATH" &&`.

**Common Patterns:**
*   **Unspecified output paths for reports/logs:** Many "Token rule" instructions for writing command output do not specify a path within the agent's folder, leading to potential writes to `/tmp` or other unauthorized locations.
*   **System-wide package installations:** Instructions for installing system dependencies (e.g., `apt`, `brew`) violate the isolation principle of agent folders.
*   **Hardcoded project paths outside agent folder:** Examples often use `~/projects/` as a base for cloning or creating project structures, which is outside the agent's designated working area.

### SUBAGENT CONTEXT (HIGH)

**Total Violations Found: 0**

**Common Patterns:**
*   No explicit subagent spawning or delegation was found that would require passing repo context.

### CI/CD MULTI-REPO AWARENESS (MEDIUM)

**Total Violations Found: 0**

**Common Patterns:**
*   No CI/CD specific scripts or assumptions were found.

### GOVERNANCE RULES (MEDIUM)

**Total Violations Found: 7**

**Top 3 Most Impactful Violations:**

1.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`
    **Violation:** "## 3-Role System" section and table reference old 3-title model (manager, chief-of-staff, member) instead of correct 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER).
    **Suggested Fix:** Update to 4-title model, adding ORCHESTRATOR as distinct from CHIEF-OF-STAFF; sync latest upstream version.

2.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`
    **Violation:** Acronym definitions "AMAMA = Assistant Manager" and extra roles (AMIA=Integrator, AMAA=Architect) reference expanded model beyond 4-title (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); "What You Cannot Do" table assigns "Spawn other agents | AMCOS" without MEMBER context.
    **Suggested Fix:** Align to 4-title model: replace AMAMA with MANAGER, remove extras, add MEMBER for task execution; update kanban to "ORCHESTRATOR primary, COS/MANAGER secondary".

3.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Violation:** Throughout document (e.g., sections 4,5,6,7,8), references expanded 5-role model (AMOA/Orchestrator, AMCOS/Chief-of-Staff, AMIA/Integrator, AMAA/Architect, AMAMA/Assistant Manager) instead of canonical 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER); kanban management attributed only to ORCHESTRATOR without noting COS/MANAGER secondary role.
    **Suggested Fix:** Align terminology to 4-title model (e.g., map AMAMA→MANAGER, AMPA→MEMBER) and add "ORCHESTRATOR primary, COS/MANAGER secondary for kanban".

**Common Patterns:**
*   **Outdated 3-title model references:** Several documents still refer to an older 3-role system instead of the current 4-title governance model.
*   **Expanded role definitions:** Introduction of additional roles (e.g., Architect, Integrator) as top-level governance titles rather than specialized MEMBER agents or sub-roles under ORCHESTRATOR.
*   **Incorrect kanban management attribution:** Kanban management is sometimes solely attributed to ORCHESTRATOR, omitting the secondary role of COS/MANAGER.

### AMP SCRIPTS (LOW)

**Total Violations Found: 2**

**Top 3 Most Impactful Violations:**

1.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Violation:** In "Scripts Reference" section, lists plugin-specific scripts (e.g., `validate_plugin.py`, `pre-push-hook.py`) instead of new project abstraction scripts like `amp-project-info.sh`, `amp-kanban-create-task.sh`.
    **Suggested Fix:** Replace or supplement with references to `amp-*.sh` scripts for project/git operations to use abstraction layer.

2.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-receive-task-assignment.md`
    **Violation:** In "Step 1.4: Verify Task in Kanban" section, direct `curl` call to `$AIMAESTRO_API/api/teams/{teamId}/tasks?assignee={agentId}` bypasses abstraction layer.
    **Suggested Fix:** Replace curl command with `amp-kanban-list-tasks.sh --teamId {teamId} --assignee {agentId}` or equivalent AMP kanban script.

**Common Patterns:**
*   **Direct API calls instead of abstraction scripts:** Some operations still use direct `curl` commands to the AI Maestro API instead of leveraging the `amp-*.sh` abstraction layer scripts.
*   **References to old/plugin-specific scripts:** Documentation refers to internal plugin scripts rather than the standardized `amp-*.sh` scripts.

## PRIORITIZED FIX LIST

1.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/SKILL.md`
    **Change:** In `Instructions` section, prefix all `git` commands (`git checkout`, `git commit`, `git push`) with `git -C "$REPO_DIR"` and define `$REPO_DIR` from task context.
2.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-create-pull-request.md`
    **Change:** Update all `gh pr` commands (`gh pr create`, `gh pr edit`, `gh pr ready`, `gh pr close`) to use `gh -C "$REPO_DIR" ...` or `cd "$REPO_DIR" && gh ...`, defining `$REPO_DIR` from task context.
3.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-setup-development-environment.md`
    **Change:** Replace all `cd` and `git` commands with `git -C "$PROJECT_PATH"` where `$PROJECT_PATH` is an agent-set variable inside `~/agents/<persona>/`; add `git -C "$PROJECT_PATH" rev-parse --git-dir || echo "Not a repo"` for verification.
4.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-clone-repository.md`
    **Change:** In `Example 3: Clone to Specific Directory`, replace `~/projects/<project>` with `./<project>` or `$AGENT_DIR/<project>` to ensure cloning inside agent persona folder.
5.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-install-dependencies.md`
    **Change:** In `C/C++: Manual or Package Manager` > `Step 2: Install system dependencies`, replace `sudo apt install <package>` and `brew install <package>` with containerized or user-local installs; document avoiding system-wide installs.
6.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-setup-development-environment.md`
    **Change:** Update all examples/procedures for `uv venv`, `uv sync` to use `$PROJECT_PATH` inside agent folder (e.g., `~/agents/ai-maestro-programmer-agent/repos/my-api/`); prefix commands with `cd "$PROJECT_PATH" &&`.
7.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`
    **Change:** Update "## 3-Role System" section and table to reflect the 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER), explicitly adding ORCHESTRATOR.
8.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`
    **Change:** Align acronym definitions and role assignments in "Token Budget" and "What You Cannot Do" to the 4-title model, replacing AMAMA with MANAGER, removing extras, and adding MEMBER context.
9.  **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Change:** Align terminology throughout the document to the 4-title model (e.g., map AMAMA→MANAGER, AMPA→MEMBER) and add "ORCHESTRATOR primary, COS/MANAGER secondary for kanban".
10. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-commit-changes.md`
    **Change:** Prefix all `git` commands with `git -C "$REPO_DIR"`, defining `$REPO_DIR` upfront as the target repo path.
11. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-create-feature-branch.md`
    **Change:** Update all git commands to use `git -C "$REPO_DIR" ...` and add a "Prerequisites" step to set `REPO_DIR` from agent context.
12. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-respond-to-review.md`
    **Change:** Prefix all `gh pr` commands with `--repo $REPO_OWNER/$REPO_NAME` where `$REPO_OWNER` and `$REPO_NAME` are set from task context.
13. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-update-pr-with-fixes.md`
    **Change:** Prefix all `git`/`gh` commands with `cd "$REPO_PATH" &&` where `$REPO_PATH` is the specific repo directory passed to the skill.
14. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-handoff-management/references/op-document-work-state.md`
    **Change:** Replace git commands with `git -C "$REPO_DIR" diff --name-only` (define $REPO_DIR as task-specific repo path).
15. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-orchestrator-communication/references/op-notify-completion.md`
    **Change:** Prefix all `git` commands (`git branch`, `git rev-list`, `git diff`) with `git -C "$REPO_PATH"`, where `$REPO_PATH` is the full path to the target repo.
16. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/SKILL.md`
    **Change:** Update step 2 to "Navigate to the specific project repo directory (e.g., `$WORK_DIR/<repo-name>`) and confirm it's a git repo with `git rev-parse --show-toplevel`."
17. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-install-dependencies.md`
    **Change:** Prefix all package manager commands (`uv sync`, `bun install`, `cargo build`, etc.) with `cd $REPO_DIR &&` where $REPO_DIR is explicitly set to target repo path.
18. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-validate-acceptance-criteria.md`
    **Change:** Instruct to prefix commands with `cd $TASK_REPO_DIR &&` or `git -C $TASK_REPO_DIR`, defining $TASK_REPO_DIR as the specific repo path from task assignment.
19. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-write-tests.md`
    **Change:** Prefix all test commands with `cd $REPO_DIR &&` where `$REPO_DIR` is the target repo path, and add prerequisite step: "Ensure `REPO_DIR` environment variable points to the specific repo."
20. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Change:** In "Scripts Reference" section, replace or supplement plugin-specific scripts with references to `amp-*.sh` scripts for project/git operations.
21. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-receive-task-assignment.md`
    **Change:** Replace direct `curl` call to `$AIMAESTRO_API/api/teams/{teamId}/tasks?assignee={agentId}` with `amp-kanban-list-tasks.sh --teamId {teamId} --assignee {agentId}`.
22. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`
    **Change:** In "Token Budget" table rule, change to "repo-specific `docs_dev/` (e.g., $AGENT_DIR/$REPO_NAME/docs_dev/)" and reference $REPO_PATH env var.
23. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`
    **Change:** In "GitHub Operations" responsibilities list, update to "Clone/fork target repository at $REPO_PATH; use `git -C $REPO_PATH` for all git ops".
24. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`
    **Change:** In "Session Naming" section, change pattern to "<repo-slug>-programmer-<number>" using repo name from task context.
25. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Change:** In "Issue: Cannot commit to repository" troubleshooting, replace `git config --local` with `git -C ${CLAUDE_PROJECT_DIR}/work/<repo-name> config --local`.
26. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`
    **Change:** In "Pre-Spawn Setup" section point 5, update to "Clone specific repo (e.g., ${REPO_NAME}) into `${CLAUDE_PROJECT_DIR}/work/${REPO_NAME}/`" and reference repo paths in all git instructions.
27. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`
    **Change:** Remove "## Team Types" section references to "open" teams.
28. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`
    **Change:** Revise "Permission Matrix" table to assign kanban management to ORCHESTRATOR (primary), COS/MANAGER (secondary).
29. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`
    **Change:** Update "Agent-to-Role Mapping" table to map "ai-maestro-orchestrator-agent (AMOA)" to ORCHESTRATOR role, distinct from CHIEF-OF-STAFF.
30. **File:** `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-clone-repository.md`
    **Change:** In "Recovery Steps", change `rm -rf <repo-name>` to `rm -rf $AGENT_DIR/<repo-name>` to guarantee deletion inside agent folder.

---

## Model: x-ai/grok-4.1-fast

### ai-maestro-programmer-agent Audit Summary

#### Total Violations (across 40+ files audited by 2 models each)
- **CRITICAL**: 85 (primarily REPO TARGETING: 72; WRITES OUTSIDE FOLDER: 13)
- **HIGH**: 0 (no SUBAGENT CONTEXT violations)
- **MEDIUM**: 22 (GOVERNANCE: 20; CI/CD: 2)
- **LOW**: 4 (AMP SCRIPTS: 4)

#### TOP 3 Most Impactful Violations
1. **REPO TARGETING (CRITICAL)** - `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/SKILL.md`: Git commands (checkout, commit, push) and gh pr commands assume single-repo cwd without `git -C $REPO_DIR`. **Fix**: Prefix all with `git -C "$REPO_DIR"`; define `$REPO_DIR="$AGENT_DIR/repos/$REPO_NAME"`.
2. **REPO TARGETING (CRITICAL)** - `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`: Assumes singular "project/repo" in GitHub ops, SERENA activation, reporting without $REPO_PATH. **Fix**: Replace "project/repo" with "$REPO_PATH"; use `git -C $REPO_PATH`.
3. **GOVERNANCE RULES (MEDIUM)** - `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`: References 3-role model, open teams, incorrect kanban perms/mappings (e.g., AMOA as chief-of-staff). **Fix**: Update to 4-title (add ORCHESTRATOR); kanban: "ORCHESTRATOR primary, COS/MANAGER secondary"; remove open teams.

#### Common Patterns (across plugin files)
- Git/gh commands in skills/docs assume cwd/single repo (no `git -C` or repo vars); affects 20+ files.
- Docs use old governance (AMAMA/AMCOS/AMOA/AMIA/AMAA vs. 4-title); kanban perms wrong.
- Report writes unspecified (risk /tmp); cloning to ~/projects (outside agent folder).
- No subagent/CI issues; AMP refs minor (direct calls rare).

### Consolidated Findings by Category

#### REPO TARGETING (CRITICAL)
- 72 instances: Git/gh commands (status, checkout, commit, push, pr view/create) without `-C $REPO_PATH` in 15+ skills/docs (e.g., ampa-github-operations refs like op-clone-repository.md, op-commit-changes.md, op-create-feature-branch.md).
- Assumes singular "project/repo" (main-agent.md, AGENT_OPERATIONS.md).
- Test/lint/package cmds (pytest, uv sync, cargo) assume cwd (op-write-tests.md, op-setup-dev-env.md).
- Pattern: No $REPO_DIR var; manual `cd <project>` vague.

#### WRITES OUTSIDE FOLDER (CRITICAL)
- 13 instances: Cloning to ~/projects (op-clone-repository.md); unspecified reports (op-commit-changes.md, op-create-branch.md); sudo apt/brew (op-install-deps.md).
- Token rules lack agent-path (many skills).
- Pattern: Relative writes assume cwd inside agent; system installs global.

#### SUBAGENT CONTEXT (HIGH)
- 0 violations: No subagent prompts/delegations lacking repo path.

#### CI/CD (MEDIUM)
- 2 instances: Minor single-remote assumptions in troubleshooting (AGENT_OPERATIONS.md).
- Pattern: Rare; no dedicated CI scripts.

#### GOVERNANCE (MEDIUM)
- 20 instances: Old 3-role/open teams (ROLE_BOUNDARIES.md x5, FULL_PROJECT_WORKFLOW.md x4); missing ORCHESTRATOR/kanban perms (main-agent.md, AGENT_OPERATIONS.md).
- Extra roles (AMIA/AMAA/AMAMA).
- Pattern: Docs outdated vs. upstream 4-title model.

#### AMP SCRIPTS (LOW)
- 4 instances: Lists old scripts (AGENT_OPERATIONS.md); direct curl (op-receive-task-assignment.md).
- Pattern: Prefers plugin scripts over amp-*.sh.

### PRIORITIZED FIX LIST (sorted by impact: CRITICAL > MEDIUM > LOW; by file centrality)
1. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/SKILL.md`: Prefix all git/gh cmds with `git -C "$REPO_DIR"`; add `$REPO_DIR="$AGENT_DIR/repos/$TASK_REPO"`.
2. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-clone-repository.md`: Change `gh repo clone ... ~/projects/` to `gh repo clone ... "$REPO_DIR/"`; prefix git with `git -C "$REPO_DIR"`.
3. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-commit-changes.md`: Prefix git cmds with `git -C "$REPO_DIR"`; reports to `"$AGENT_DIR/reports/commit-$(date +%Y%m%d-%H%M%S).txt"`.
4. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-create-feature-branch.md`: Prefix git cmds with `git -C "$REPO_DIR"`; add `$REPO_DIR` prereq.
5. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-create-pull-request.md`: Prefix git/gh with `git -C "$REPO_DIR"` or `gh -R $OWNER/$REPO`.
6. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-respond-to-review.md`: Add `--repo $OWNER/$REPO` to gh pr cmds; git with `-C "$REPO_DIR"`.
7. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-github-operations/references/op-update-pr-with-fixes.md`: Prefix all git/gh with `cd "$REPO_DIR" &&`.
8. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`: Replace "project/repo" with "$REPO_PATH"; git with `-C $REPO_PATH`; session "<repo-slug>-programmer-<number>".
9. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`: Git config/push/clone with `git -C $REPO_DIR/work/$REPO_NAME`.
10. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-configure-linting.md`: Prefix package/lint cmds (uv add, ruff check) with `cd "$REPO_DIR" &&`.
11. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-setup-development-environment.md`: Replace `cd ~/projects/` with `cd "$REPO_DIR"`; git status with `git -C "$REPO_DIR" status`.
12. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-initialize-package-manager.md`: Prefix all (uv init, bun init) with `cd "$REPO_DIR" &&`.
13. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-install-dependencies.md`: Replace sudo apt/brew with user-local; prefix with `cd "$REPO_DIR" &&`; reports to "$AGENT_DIR/reports/".
14. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-write-tests.md`: Prefix pytest/uv run with `cd "$REPO_DIR" &&`; reports to "$AGENT_DIR/reports/".
15. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-validate-acceptance-criteria.md`: Prefix test cmds with `cd "$REPO_DIR" &&`; git commit with `-C "$REPO_DIR"`.
16. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md`: Update to 4-title model; kanban "ORCHESTRATOR primary, COS/MANAGER secondary"; map AMOA→ORCHESTRATOR.
17. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/FULL_PROJECT_WORKFLOW.md`: Clarify AMAA/AMIA as MEMBER sub-roles under ORCHESTRATOR.
18. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`: Map AM* to 4-title; add kanban secondary roles; ref amp-*.sh.
19. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md`: Align acronyms to 4-title; remove extras.
20. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/AGENT_OPERATIONS.md`: Ref amp-*.sh in Scripts section.
21. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-task-execution/references/op-receive-task-assignment.md`: Replace curl with `amp-kanban-list-tasks.sh`.
22. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/SKILL.md`: "Project dir" → "$AGENT_DIR/repos/$REPO_NAME"; logs to "$AGENT_DIR/logs/".
23. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-handoff-management/references/op-document-work-state.md`: `git diff` → `git -C "$REPO_DIR" diff`.
24. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-orchestrator-communication/references/op-notify-completion.md`: Git cmds → `git -C "$REPO_DIR"`.
25. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/skills/ampa-project-setup/references/op-detect-project-language.md`: `find .` → `find "$REPO_DIR"`.
26. `~/agents/role-plugins/plugins/ai-maestro-programmer-agent/docs/TEAM_REGISTRY_SPECIFICATION.md`: PASS, no changes.
27. All SKILL.md Token rules: Append "to $AGENT_DIR/reports/<skill>-$(date +%Y%m%d-%H%M%S).txt".
28. All docs_dev refs: "$REPO_DIR/docs_dev/".
29. Global: Define $AGENT_DIR=`pwd | sed 's|/[^/]*$||'`; $REPO_DIR=`amp-project-repos.sh | grep $TASK_REPO`.
30. Sync CHANGELOG.md/README.md: No changes (PASS).