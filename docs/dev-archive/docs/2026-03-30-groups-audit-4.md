# CLAUDE.md Groups Feature & Documentation Audit

**Date:** 2026-03-30
**Scope:** CLAUDE.md, SettingsSidebar, skill files, removed features

## Issues Found: 7 | Fixed: 6 | Cannot Fix: 1

### Fixed in CLAUDE.md

1. **Groups feature not documented** -- Added full "Groups Feature (v0.25+)" section with types, storage, API endpoints (8 routes), key files, and migration note from open teams.

2. **Install syntax outdated** -- Line 716 said `claude plugin install <name> --scope local`. Fixed to `claude plugin install <name> ai-maestro-plugins --scope local` to match the actual CLI syntax used in `role-plugin-service.ts`.

3. **Install mechanism not documented** -- Added explanation of CLI-based install for predefined plugins and settings.local.json-based install for local/custom plugins.

4. **Settings sidebar labels not documented** -- Added "Settings Page" subsection under UI Enhancement Patterns listing all 9 sidebar items, with notes on Skills Explorer and Plugins Explorer.

5. **File structure incomplete** -- Added: `lib/group-registry.ts`, `types/group.ts`, `types/governance.ts`, `hooks/useGovernance.ts`, and `services/` directory (groups-service, role-plugin-service, governance-service, headless-router).

6. **Roadmap outdated** -- Updated Phase 2 description (removed "grouping" since Groups is implemented) and added note about features already implemented beyond Phase 1.

### Cannot Fix (outside repo scope)

7. **Legacy team-governance skill outdated** -- The skill at `~/.claude/skills/team-governance.legacy-20260325221352/SKILL.md` still references open teams, open-to-closed conversion, and does not mention Groups. The current plugin installation (`~/.claude/plugins/marketplaces/ai-maestro-plugins/`) does NOT contain a team-governance skill at all (only 6 skills: agent-messaging, agents-management, docs-search, graph-query, memory-search, planning). Per instructions, plugin files in `~/.claude/` were not modified.

### Verified Clean (No Issues)

- No references to `beginTransaction`/`commitTransaction` in CLAUDE.md
- No references to `useConfigUndoRedo`, `useSettingsUndoRedo`, `useAgentUndoRedo`, `useUndoRedo` in CLAUDE.md
- No references to `config-transaction.ts` in CLAUDE.md
- No references to "Claude Plugins" (old label) in CLAUDE.md
- Governance title table correctly lists 7 titles: MANAGER, CHIEF-OF-STAFF, ARCHITECT, ORCHESTRATOR, INTEGRATOR, MEMBER, AUTONOMOUS -- matches `AgentRole` type in `types/agent.ts`
- SettingsSidebar.tsx label is "Plugins Explorer" (confirmed at line 38)
- No Codex tab bar exists in the codebase (nothing to document)
- Open teams properly marked as removed in `types/team.ts` (TeamType = 'closed' only)
