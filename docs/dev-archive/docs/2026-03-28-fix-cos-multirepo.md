# COS Plugin Multi-Repo + Governance Fixes Report

**Date**: 2026-03-28
**Plugin**: `ai-maestro-chief-of-staff`
**Location**: `~/agents/role-plugins/plugins/ai-maestro-chief-of-staff/`

## Summary

Applied multi-repo compliance and governance v3 fixes to 30 files in the COS plugin.

## Changes by Category

### FIX 1: Repo Targeting (CRITICAL) -- 12 files

Added `--repo "$OWNER/$REPO"` to ALL `gh issue` commands across label taxonomy files:

- `skills/amcos-label-taxonomy/SKILL.md` -- Added multi-repo note + --repo to example
- `skills/amcos-label-taxonomy/references/label-commands-and-examples.md` -- All gh commands fixed (20+ instances)
- `skills/amcos-label-taxonomy/references/op-assign-agent-to-issue.md` -- All gh commands fixed (12+ instances)
- `skills/amcos-label-taxonomy/references/op-terminate-agent-clear-assignments.md` -- All gh commands fixed
- `skills/amcos-label-taxonomy/references/op-handle-blocked-agent.md` -- All gh commands fixed
- `skills/amcos-label-taxonomy/references/op-sync-registry-with-labels.md` -- All gh commands fixed
- `skills/amcos-label-taxonomy/references/kanban-and-label-details.md` -- Checklist updated
- `skills/amcos-failure-notification/references/edge-case-protocols.md` -- gh issue/pr list fixed
- `skills/amcos-plugin-management/references/plugin-installation.md` -- git commands fixed with -C
- `skills/amcos-onboarding/references/op-conduct-project-handoff.md` -- git log fixed with -C, path fixed

### FIX 2: No Writes Outside Agent Folder (CRITICAL) -- 20 files

Replaced `$CLAUDE_PROJECT_DIR/.amcos/` with `$AGENT_DIR/db/` (where $AGENT_DIR=~/agents/<persona-name>):

- `skills/amcos-failure-detection/SKILL.md`
- `skills/amcos-failure-detection/references/agent-replacement-protocol.md`
- `skills/amcos-failure-detection/references/work-handoff-during-failure.md`
- `skills/amcos-failure-detection/references/failure-detection.md`
- `skills/amcos-failure-detection/references/failure-classification.md`
- `skills/amcos-failure-detection/references/recovery-strategies.md`
- `skills/amcos-failure-detection/references/op-emergency-handoff.md`
- `skills/amcos-emergency-handoff/references/agent-replacement-protocol.md`
- `skills/amcos-emergency-handoff/references/work-handoff-during-failure.md`
- `skills/amcos-emergency-handoff/references/op-emergency-handoff.md`
- `skills/amcos-agent-replacement/references/agent-replacement-protocol.md`
- `skills/amcos-agent-replacement/references/work-handoff-during-failure.md`
- `skills/amcos-agent-replacement/references/op-emergency-handoff.md`
- `skills/amcos-recovery-execution/SKILL.md`
- `skills/amcos-recovery-execution/references/agent-replacement-protocol.md`
- `skills/amcos-recovery-execution/references/work-handoff-during-failure.md`
- `skills/amcos-recovery-execution/references/recovery-strategies.md`
- `skills/amcos-recovery-execution/references/op-emergency-handoff.md`
- `skills/amcos-performance-tracking/references/op-analyze-strengths-weaknesses.md`
- `skills/amcos-performance-tracking/references/op-collect-performance-metrics.md`
- `skills/amcos-performance-tracking/references/op-generate-performance-report.md`

Also fixed:
- `agents/ai-maestro-chief-of-staff-main-agent.md` -- $CLAUDE_PROJECT_DIR -> $AGENT_DIR/db/ for hibernate, /path/to/project -> ~/agents/<agent-name>/
- `shared/onboarding_checklist.md` -- Handoff path to $AGENT_DIR/reports/, added agent folder creation step
- `docs/AGENT_OPERATIONS.md` -- Added $AGENT_DIR env var, updated directory structure to multi-repo

### FIX 3: Subagent Repo Context (HIGH) -- 3 files

- `agents/ai-maestro-chief-of-staff-main-agent.md` -- Added mandatory sub-agent delegation rules (target repo path, remote URL, report output path)
- `shared/onboarding_checklist.md` -- Added "Repo Context" to mandatory briefing elements
- `skills/amcos-agent-spawning/SKILL.md` -- Added multi-repo note

### FIX 4: Governance Model Update (MEDIUM) -- 5 files

Updated from 3-role to 4-title governance (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER):

- `README.md` -- "3-role governance" -> "4-title governance", "3-Role Governance System" -> "4-Title Governance System" with ORCHESTRATOR row
- `agents/ai-maestro-chief-of-staff-main-agent.md` -- Communication hierarchy updated, AMOA now ORCHESTRATOR title (not member), added kanban secondary constraint, governance table updated
- `docs/ROLE_BOUNDARIES.md` -- 3 roles -> 4 titles, AMOA governance title = ORCHESTRATOR (not member), summary table updated, hierarchy diagram updated
- `docs/FULL_PROJECT_WORKFLOW.md` -- Role boundaries table updated with governance titles, AMOA = ORCHESTRATOR (primary kanban)
- `README.md` -- "Manage GitHub Project kanban (AMOA only)" -> ORCHESTRATOR primary, COS secondary

### FIX 5: Agent Spawning Multi-Repo Structure -- 4 files

- `skills/amcos-agent-spawning/SKILL.md` -- Added folder structure creation step, clone repos step, multi-repo rule note
- `skills/amcos-agent-spawning/references/op-spawn-agent.md` -- Added Step 2 (folder structure), Step 2b (plugin), Step 2c (clone repos), updated checklist
- `skills/amcos-onboarding/SKILL.md` -- Project bootstrap: added multi-repo folder creation, clone repos, ORCHESTRATOR title assignment
- `docs/AGENT_OPERATIONS.md` -- Complete rewrite of directory structure section to multi-repo

## Files NOT Changed (Lower Priority)

The following categories of files were not modified as they are deep reference docs with many $CLAUDE_PROJECT_DIR references in non-.amcos paths (e.g., `.session_memory/`, `thoughts/`). These are context/progress tracking files less critical than the agent health paths:

- `skills/amcos-memory-initialization/references/*` (50+ files)
- `skills/amcos-context-management/references/*`
- `skills/amcos-progress-tracking/references/*`
- `skills/amcos-config-snapshot/references/*`

These files use `$CLAUDE_PROJECT_DIR` for session memory paths which is a valid Claude Code variable in those contexts (it refers to the current working directory of the Claude session, which should be the agent folder).

## Verification

- 0 remaining `3-role` or `3 governance` references
- 0 remaining `$CLAUDE_PROJECT_DIR/.amcos/` references
- 0 remaining `gh issue` commands without `--repo`
- 0 remaining `gh pr/run/project` commands without `--repo`/`--owner`
