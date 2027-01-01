# Overview Tab — Complete Mutation Map

All non-read-only actions in the Agent Profile Panel first tab (Overview), with every file they modify directly or indirectly.

## Actions and Affected Files

| # | Action | Direct Files | Indirect Files | Undo Guard |
|---|--------|-------------|----------------|------------|
| 1 | Change avatar | `registry.json` | — | — |
| 2 | Edit Agent ID (name) | `registry.json` | tmux session rename (runtime, not file) | — |
| 3 | Edit Persona Name (label) | `registry.json` | — | — |
| 4 | Edit Owner | `registry.json` | — | — |
| 5 | Change Governance Title to MANAGER | `registry.json` (title + programArgs) | `<workDir>/.claude/settings.local.json` (plugin entry), `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-assistant-manager-agent/<ver>/` (cache dir created) | Marketplace `ai-maestro-plugins` must exist |
| 6 | Change Governance Title to COS | `registry.json` (title + programArgs) | `<workDir>/.claude/settings.local.json` (plugin entry), `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/<ver>/` (cache dir created) | Marketplace `ai-maestro-plugins` must exist |
| 7 | Change Governance Title to MEMBER | `registry.json` (title + programArgs) | May uninstall role-plugin → `<workDir>/.claude/settings.local.json`, cache dir removed | — |
| 8 | Join team | `~/.aimaestro/teams/teams.json` (agentIds array), `registry.json` (team field) | — | — |
| 9 | Leave team | `~/.aimaestro/teams/teams.json` (agentIds array), `registry.json` (team field) | — | Team must still exist for undo |
| 10 | Edit Program | `registry.json` | — | — |
| 11 | Edit Model | `registry.json` | — | — |
| 12 | Edit Task Description | `registry.json` | — | — |
| 13 | Edit Program Arguments | `registry.json` | — | — |
| 14 | Add tag | `registry.json` | — | — |
| 15 | Remove tag | `registry.json` | — | — |
| 16 | Edit doc: description | `registry.json` | — | — |
| 17 | Edit doc: runbook | `registry.json` | — | — |
| 18 | Edit doc: wiki | `registry.json` | — | — |
| 19 | Edit doc: notes | `registry.json` | — | — |
| 20 | Add/remove doc links | `registry.json` | — | — |
| 21 | Soft-delete agent | `registry.json` (sets `deletedAt` timestamp) | — | — |
| 22 | Hard-delete agent | `registry.json` (removes entry) | `~/.aimaestro/agents/<id>/` (backup ZIP created, then dir deleted), tmux session killed | Agent dir must be restorable from backup |

## File Reference

| File | Full Path | Modified By Actions |
|------|-----------|-------------------|
| `registry.json` | `~/.aimaestro/agents/registry.json` | 1-22 (all) |
| `teams.json` | `~/.aimaestro/teams/teams.json` | 8, 9 |
| `settings.local.json` | `<workDir>/.claude/settings.local.json` | 5, 6, 7 (via role-plugin auto-install/uninstall) |
| Plugin cache dir (MANAGER) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-assistant-manager-agent/<ver>/` | 5 (created), 7 (removed if downgrading from MANAGER) |
| Plugin cache dir (COS) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/<ver>/` | 6 (created), 7 (removed if downgrading from COS) |
| Agent data dir | `~/.aimaestro/agents/<id>/` | 22 (hard-delete: backup + remove) |

## Team Deletion Cascade

Deleting a closed team removes more than just the team entry. Full cascade:

| File | Path | Content |
|------|------|---------|
| `teams.json` | `~/.aimaestro/teams/teams.json` | Team entry removed from array |
| `tasks-{teamId}.json` | `~/.aimaestro/teams/tasks-{teamId}.json` | Kanban tasks file **deleted** |
| `docs-{teamId}.json` | `~/.aimaestro/teams/docs-{teamId}.json` | Team documents file **deleted** |
| `registry.json` | `~/.aimaestro/agents/registry.json` | Agent `team` fields cleared (agents become teamless) |
| `kanbanConfig` | Inside `teams.json` team entry | Kanban column config, GitHub project link, GitHub kanban link |

**Note:** The GitHub repo, GitHub project, and GitHub kanban are external — they are NOT deleted by AI Maestro. Only the local links/cache to display them are lost. Since the kanban will be a read-only viewer of the GitHub project board (per upcoming PR), the local kanban state is just cached display data — easily reconstructable from the GitHub API if the project link is known.

**Current state: Dual-path (GitHub vs local)**

The code has two paths (teams-service.ts lines 390-404):
- `team.githubProject` set → GitHub Projects v2 is source of truth (via `gh api graphql`). Local files are NOT used.
- `team.githubProject` NOT set → Local `tasks-{teamId}.json` is source of truth (legacy/unlinked teams).

**Target state:** All teams should be linked to GitHub projects. `task-registry.ts` should become a read-only cache of the GitHub project board. `docs-{teamId}.json` should become a cache of GitHub wiki/README.

**For undo of team deletion:**

| Scenario | Files to Snapshot |
|----------|------------------|
| Team WITH `githubProject` | `teams.json` + `registry.json` only. Tasks/docs live on GitHub — no local snapshot needed. Undo restores the link, kanban re-fetches from GitHub. |
| Team WITHOUT `githubProject` (legacy) | `teams.json` + `registry.json` + `tasks-{teamId}.json` + `docs-{teamId}.json`. Local files are source of truth. |

Long-term: migrate all teams to GitHub-linked, deprecate local task storage, make local files pure cache.

## Undo Dependency Guards

| Action to Undo | External Dependency | Validation | User Prompt on Failure |
|----------------|-------------------|------------|----------------------|
| Title change (restore role-plugin) | `ai-maestro-plugins` marketplace | `GET /api/settings/marketplaces` → check exists | "Role-plugin marketplace was removed. Reinstall marketplace or cancel undo?" |
| Team leave (rejoin team) | The team | `GET /api/teams/{id}` → check not deleted | "Team was deleted. Restore team or cancel undo?" |
| Any field edit | The agent | PATCH returns 404 | "Agent no longer exists. Undo history cleared." (already implemented) |
| Hard-delete (restore agent) | Agent backup ZIP | Check `~/.aimaestro/agents/<id>-backup.zip` exists | "Agent backup not found. Cannot undo hard delete." |

## Transaction Column Mapping

Which SQLite columns in `config-undo.db` are needed per action:

| Action | settings_json | settings_local | registry_json | teams_json | element_blob | element_manifest |
|--------|:---:|:---:|:---:|:---:|:---:|:---:|
| 1-4, 10-20 (simple fields) | | | X | | | |
| 5-6 (title → MANAGER/COS) | | X | X | | X (plugin cache) | X (plugin paths) |
| 7 (title → MEMBER) | | X | X | | X (plugin cache) | X (plugin paths) |
| 8 (join team) | | | X | X | | |
| 9 (leave team) | | | X | X | | |
| 21 (soft-delete) | | | X | | | |
| 22 (hard-delete) | | | X | | X (agent dir) | X (agent dir path) |
