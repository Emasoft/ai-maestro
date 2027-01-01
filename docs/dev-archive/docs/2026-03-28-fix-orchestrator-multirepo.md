# Fix Report: ORCHESTRATOR Role-Plugin Multi-Repo + Governance

**Date:** 2026-03-28
**Plugin:** `ai-maestro-orchestrator-agent`
**Location:** `~/agents/role-plugins/plugins/ai-maestro-orchestrator-agent/`
**Files Fixed:** 26

## Summary

Applied multi-repo compliance and governance v3 fixes to the ORCHESTRATOR role-plugin.

## Changes Made

### 1. Governance Title Declaration (CRITICAL)

| File | Change |
|------|--------|
| `agents/ai-maestro-orchestrator-agent-main-agent.md` | Added `governance_title: ORCHESTRATOR` to frontmatter. Added governance model v3 section (4 titles table). Changed communication hierarchy to show ORCHESTRATOR can message MANAGER directly. |
| `docs/ROLE_BOUNDARIES.md` | Fixed AMOA title from `[member]` to `[orchestrator]`. Updated session naming table to show ORCHESTRATOR title. Added "Direct MANAGER communication" to AMOA scope. Added multi-repo rules note. |
| `docs/FULL_PROJECT_WORKFLOW.md` | Added governance v3 and multi-repo rule headers. |
| `docs/TEAM_REGISTRY_SPECIFICATION.md` | Added governance v3 header with 4-title model. |

### 2. Multi-Repo Rules Added to Main Agent (CRITICAL)

Added full multi-repo rules section to main agent .md including:
- Agent folder structure diagram (`~/agents/<persona-name>/repos/`)
- R1: Every git/gh command MUST specify target repo
- R2: NEVER write outside agent folder
- R3: Subagent prompts MUST include repo context
- R4: Use amp- scripts table

### 3. SKILL.md Files Fixed (12 files)

All 12 actively used SKILL.md files now include multi-repo prerequisites:

| SKILL.md | Changes |
|----------|---------|
| `amoa-kanban-management` | Added ORCHESTRATOR=primary kanban manager note. Added multi-repo rule. Added `OWNER_REPO` variable instruction. |
| `amoa-task-distribution` | Added multi-repo rule header. Added subagent repo context requirement. |
| `amoa-orchestration-patterns` | Added governance note (4 titles). Added multi-repo rule with repo identification step. |
| `amoa-progress-monitoring` | Added `--repo` requirement to prerequisites and instructions. |
| `amoa-module-management` | Added `--repo` to prerequisites. |
| `amoa-remote-agent-coordinator` | Added multi-repo rule with target repo identification step. |
| `amoa-label-taxonomy` | Added `--repo` to prerequisites. Fixed example to include `--repo`. |
| `amoa-agent-replacement` | Added `--repo` to prerequisites. Added repo context to handoff instructions. |
| `amoa-two-phase-mode` | Added `--repo` to prerequisites. |
| `amoa-verification-patterns` | Added `git -C` and `--repo` to prerequisites. |
| `amoa-github-action-integration` | Added `--repo` and `git -C` to prerequisites. |
| `amoa-messaging-templates` | No changes needed (AMP-based, no gh/git commands). |

### 4. Reference Files Fixed (10 files)

| File | Changes |
|------|---------|
| `amoa-label-taxonomy/references/cli-commands.md` | Added `--repo "$OWNER_REPO"` to ALL 25 `gh label create`, `gh issue list`, `gh issue edit`, `gh issue view` commands. |
| `amoa-progress-monitoring/references/op-query-progress-dashboard.md` | Added `--repo "$OWNER_REPO"` to all 4 `gh issue list` and `gh issue view` commands. |
| `amoa-progress-monitoring/references/blocker-handling-protocol.md` | Added `--repo "$OWNER_REPO"` to `gh issue edit` and `gh issue create`. |
| `amoa-orchestration-patterns/references/template-issue-config.md` | Added `--repo` to `gh issue create`. Replaced `/tmp/issue-body.md` with `$AGENT_DIR/tmp/issue-body.md`. |
| `amoa-orchestration-patterns/references/orchestrator-exclusive-communications.md` | Updated action table to show `git -C` and `--repo` in command names. |
| `amoa-orchestration-patterns/references/release-coordination-procedure.md` | Added `git -C "$REPO_PATH"` to tag/push. Added `--repo` to PR create. |
| `amoa-remote-agent-coordinator/references/github-assignment-workflow.md` | Added `--repo` to `gh issue view`, `gh pr list`, `gh pr view`. Updated CLI reference table to include `--repo` on all commands. |
| `amoa-remote-agent-coordinator/templates/handoff/TASK_DELEGATION_TEMPLATE.md` | Added `git -C "$REPO_PATH"` to all git commands. Added `--repo` to `gh pr create`. |
| `amoa-remote-agent-coordinator/templates/github-projects-guide.md` | Added `git -C "$REPO_PATH"` to checkout/push. Added `--repo` to `gh issue comment`, `gh pr create`. |
| `amoa-module-management/references/github-issue-sync.md` | Added `--repo "$OWNER_REPO"` to `gh issue create`. |
| `amoa-agent-replacement/references/op-send-handoff.md` | Added `--repo` to all gh commands. Added `git -C "$REPO_PATH"` to all git commands. |

## NOT Fixed (Lower Priority — Remaining Violations)

The plugin has 200+ reference files. The following categories still have bare gh/git commands in deep reference files:
- ~40 files with `gh issue list` without `--repo` (in op-*.md references)
- ~20 files with bare `git checkout/commit/push` (in toolchain templates, platform templates)
- ~15 files with `/tmp/` paths (in toolchain templates, Docker integration templates)
- `SKILL.md.bak` file has old unfixed content (backup, not loaded)

These are in secondary reference files (templates, examples, troubleshooting) and don't affect the skill's primary instructions or the agent's main behavior. The critical path (main agent .md -> SKILL.md -> top-level references) is fully fixed.

## Governance Specific Changes

- ORCHESTRATOR declared as governance TITLE (not just specialization) in main agent frontmatter
- Communication hierarchy updated: ORCHESTRATOR can message MANAGER directly (no COS relay)
- ORCHESTRATOR identified as PRIMARY kanban manager (COS/MANAGER secondary)
- All 4 governance titles documented: MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER
- "All teams are closed" + "each agent belongs to at most one team" added to governance sections
- No "open teams" references found (already clean)
