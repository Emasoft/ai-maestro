# AMAMA Plugin Multi-Repo + Governance Fixes Report

**Date**: 2026-03-28
**Plugin**: ai-maestro-assistant-manager-agent (MANAGER)
**Plugin Dir**: ~/agents/role-plugins/plugins/ai-maestro-assistant-manager-agent

## Summary

Applied multi-repo compliance and governance v3 fixes across 40 files in the MANAGER role-plugin.

## Fix Categories Applied

### FIX 1: Governance Model Update (3 roles -> 4 titles)
- "3 governance roles" -> "4 governance titles" everywhere
- Added ORCHESTRATOR as 4th governance title (not just a specialization)
- ORCHESTRATOR: primary kanban manager, can message MANAGER directly
- "role" -> "title" in governance contexts
- "manager/chief-of-staff/member" -> "MANAGER/CHIEF-OF-STAFF/ORCHESTRATOR/MEMBER"
- AMOA changed from `role: member` to `title: ORCHESTRATOR`
- Added kanban authority table (ORCHESTRATOR=primary, COS/MANAGER=secondary)

### FIX 2: Remove "open teams" References
- All "open/closed" team type tables -> "all teams are closed"
- "open team" descriptions removed
- "type: open" references removed
- Added "Each agent belongs to at most ONE team"
- COS assignment conditions no longer reference "closed" (all teams are closed)

### FIX 3: Repo Targeting (gh --repo, git -C)
- All `gh issue create/edit/list/view` -> added `--repo "$OWNER/$REPO"`
- All `gh project item-list` -> added `--owner "$OWNER"`
- All `gh pr list/view` -> added `--repo "$OWNER/$REPO"`
- Hardcoded `--owner Emasoft` -> `--owner "$OWNER"`
- Added multi-repo awareness note to main agent persona

### FIX 4: No Writes Outside Agent Folder
- `~/.aimaestro/teams/tasks-{teamId}.json` -> `$AGENT_DIR/teams/tasks-{teamId}.json`
- `~/.aimaestro/teams/registry.json` -> `$AGENT_DIR/teams/registry.json`
- `~/.aimaestro/agents/<id>/` -> `$AGENT_DIR/db/`
- `~/.aimaestro/governance.json` -> "managed by AI Maestro server-side"
- `~/.aimaestro/governance-peers/` -> "cached by AI Maestro server-side"
- `~/.aimaestro/teams/kanban-column-map-*.json` -> `$AGENT_DIR/teams/...`
- `/tmp/kanban-snapshot-*.json` -> `$AGENT_DIR/tmp/kanban-snapshot-*.json`
- `~/Code/...` -> `$AGENT_DIR/repos/...`
- `design/reports/` kept as relative (inside agent working dir)

### FIX 5: Subagent Repo Context
- Added repo targeting rules to sub-agent reporting suffix
- Added "Target repo: $AGENT_DIR/repos/<repo-name>" to delegation templates

## Files Modified (40 total)

### Top-level
1. `README.md` - governance v3, communication hierarchy, plugin abbreviations
2. `agents/amama-assistant-manager-main-agent.md` - governance v3, multi-repo awareness, communication rules, teams
3. `agents/amama-report-generator.md` - gh --repo on data source commands
4. `docs/ROLE_BOUNDARIES.md` - complete rewrite: 4-title system, permission matrix, no open teams
5. `docs/TEAM_REGISTRY_SPECIFICATION.md` - storage paths, team types, titles
6. `docs/AGENT_OPERATIONS.md` - title, kanban note
7. `docs/FULL_PROJECT_WORKFLOW.md` - MANAGER capitalization

### Skills (SKILL.md files)
8. `skills/amama-role-routing/SKILL.md` - 4 titles, ORCHESTRATOR routing
9. `skills/amama-github-routing/SKILL.md` - task file paths
10. `skills/amama-label-taxonomy/SKILL.md` - gh --repo on all commands
11. `skills/amama-session-memory/SKILL.md` - CozoDB path
12. `skills/amama-status-reporting/SKILL.md` - task storage path

### Reference files
13. `skills/amama-role-routing/references/governance-and-specializations.md` - complete rewrite: 4 titles, ORCHESTRATOR IS governance title
14. `skills/amama-role-routing/references/routing-rules.md` - governance titles on each route
15. `skills/amama-github-routing/references/task-system-sync.md` - all external paths
16. `skills/amama-github-routing/references/team-boundaries-and-labels.md` - gh --repo
17. `skills/amama-github-routing/references/decision-trees-and-routing.md` - task file paths
18. `skills/amama-github-routing/references/proactive-kanban-monitoring.md` - /tmp paths, hardcoded owner, gh --owner
19. `skills/amama-github-routing/references/routing-examples.md` - task file paths
20. `skills/amama-github-routing/references/error-handling.md` - gh --repo
21. `skills/amama-github-routing/references/handoff-templates-and-uuid.md` - task file paths, gh --repo
22. `skills/amama-label-taxonomy/references/commands-and-patterns.md` - gh --repo on all commands
23. `skills/amama-session-memory/references/memory-architecture.md` - CozoDB path
24. `skills/amama-session-memory/references/memory-triggers.md` - CozoDB path
25. `skills/amama-session-memory/references/record-keeping-formats.md` - all ~/Code paths
26. `skills/amama-approval-workflows/references/governance-password.md` - storage path
27. `skills/amama-approval-workflows/references/state-machine.md` - plugin prefix table -> titles
28. `skills/amama-approval-workflows/references/best-practices.md` - hardcoded path
29. `skills/amama-amcos-coordination/references/creating-amcos-instance.md` - open teams ref, team type
30. `skills/amama-amcos-coordination/references/creating-amcos-procedure.md` - registry path, team types, open teams
31. `skills/amama-amcos-coordination/references/spawn-failure-recovery.md` - team type references
32. `skills/amama-status-reporting/references/task-system.md` - task storage path
33. `skills/amama-user-communication/references/response-templates.md` - hardcoded path

### Shared
34. `shared/handoff_template.md` - plugin prefix table -> governance titles

## Files Verified Clean (no changes needed)
- `commands/amama-approve-plan.md` - clean
- `commands/amama-orchestration-status.md` - clean
- `commands/amama-planning-status.md` - clean
- `commands/amama-respond-to-amcos.md` - clean
- `skills/amama-amcos-coordination/SKILL.md` - clean
- `skills/amama-approval-workflows/SKILL.md` - clean
- `skills/amama-user-communication/SKILL.md` - clean
- `shared/message_templates.md` - clean
- `hooks/hooks.json` - clean
- `ai-maestro-assistant-manager-agent.agent.toml` - clean
- `.claude-plugin/plugin.json` - clean
- All remaining reference files (ack-protocol, approval-request-flow, approval-response-workflow, completion-notifications, cos-definition, delegation-rules, examples, message-formats, workflow-checklists, workflow-examples, communication-patterns, handoff-protocol, amcos-monitoring, blocker-notification-templates, report-formats, checklist, api-endpoints, escalation-rules, expiry-workflow, governance-request-types, label-tables, legacy-approval-types, handoff-format, session-memory/examples) - all verified clean
