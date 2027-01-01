# All Undoable Mutations — Consolidated Map

**Date:** 2026-03-27
**Sources:** overview-tab, config-tab, advanced-tab, settings-page mutation maps

## Action Count by Area

| Area | Actions | Undo Coverage |
|------|:-------:|--------------|
| Overview tab (1st) | 22 | PATCH registry.json already wired |
| Config tab (2nd) | 13 | Partial (role-plugin switch, element removal, plugin uninstall) |
| Advanced tab (3rd) | 6 | PATCH registry.json already wired |
| Settings: Plugins | 7 | Plugin enable/disable wired |
| Settings: Skills Explorer | 3 | Not yet wired |
| Settings: Marketplaces | 3 | Marketplace add/remove wired |
| **Total** | **54** | |

---

## All Mutable Files (Deduplicated)

These are the files that can be modified by ANY UI action across all tabs and pages. Each becomes a potential column in the SQLite transaction table.

### Config Files (JSON — small, snapshotted as gzipped blob per column)

| # | File | Path Pattern | Modified By |
|---|------|-------------|-------------|
| C1 | Global settings | `~/.claude/settings.json` | Plugin enable/disable, marketplace add/remove, global skill install |
| C2 | Local settings | `<workDir>/.claude/settings.local.json` | Local plugin install/uninstall/enable/disable, MCP server add/remove, role-plugin switch |
| C3 | MCP config | `<workDir>/.mcp.json` | MCP server add/remove (alternate location) |
| C4 | Agent registry | `~/.aimaestro/agents/registry.json` | ALL agent field edits, title change, team join/leave, delete |
| C5 | Teams registry | `~/.aimaestro/teams/teams.json` | Team create/delete, agent join/leave team |
| C6 | Hosts config | `~/.aimaestro/hosts.json` | Host add/remove (rare, from Settings) |
| C7 | Skill settings | `~/.aimaestro/agents/{id}/skill-settings.json` | Memory/skill config changes |
| C8 | Governance requests | `~/.aimaestro/governance-requests.json` | Transfer requests (if persisted) |

### Element Folders/Files (stored as tar.gz blob — can be large)

| # | Element | Path Pattern | Modified By |
|---|---------|-------------|-------------|
| E1 | Plugin cache dir | `~/.claude/plugins/cache/<marketplace>/<plugin>/<ver>/` | Plugin install/uninstall/update |
| E2 | Marketplace clone dir | `~/.claude/plugins/marketplaces/<name>/` | Marketplace add/remove |
| E3 | Skill dir (global) | `~/.claude/skills/<name>/` | Skill install/remove (user scope) |
| E4 | Skill dir (local) | `<workDir>/.claude/skills/<name>/` | Skill install/remove (local scope) |
| E5 | Rule file (global) | `~/.claude/rules/<name>.md` | Rule remove (user scope) |
| E6 | Rule file (local) | `<workDir>/.claude/rules/<name>.md` | Rule remove (local scope) |
| E7 | Command file | `<workDir>/.claude/commands/<name>.md` | Command remove |
| E8 | Agent def file | `<workDir>/.claude/agents/<name>.md` | Agent def remove |
| E9 | Output style file | `<workDir>/.claude/output-styles/<name>` | Output style remove |
| E10 | Agent data dir | `~/.aimaestro/agents/<id>/` | Hard-delete agent (backup + remove) |

---

## Actions by Tab

### Overview Tab (1st) — 22 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| O1 | Change avatar | | | | X | | | | | | |
| O2 | Edit Agent ID | | | | X | | | | | | |
| O3 | Edit Persona Name | | | | X | | | | | | |
| O4 | Edit Owner | | | | X | | | | | | |
| O5 | Title → MANAGER | | X | | X | | | | | E1 (role-plugin) | Marketplace must exist |
| O6 | Title → COS | | X | | X | | | | | E1 (role-plugin) | Marketplace must exist |
| O7 | Title → MEMBER | | X | | X | | | | | E1 (role-plugin removed) | |
| O8 | Join team | | | | X | X | | | | | |
| O9 | Leave team | | | | X | X | | | | | Team must still exist |
| O10 | Edit Program | | | | X | | | | | | |
| O11 | Edit Model | | | | X | | | | | | |
| O12 | Edit Task Description | | | | X | | | | | | |
| O13 | Edit Program Arguments | | | | X | | | | | | |
| O14 | Add tag | | | | X | | | | | | |
| O15 | Remove tag | | | | X | | | | | | |
| O16-O20 | Edit documentation fields | | | | X | | | | | | |
| O21 | Soft-delete agent | | | | X | | | | | | |
| O22 | Hard-delete agent | | | | X | | | | | E10 (agent dir) | Backup must exist |

### Config Tab (2nd) — 13 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| K1 | Auto-continue toggle | | | | X | | | | | | |
| K2 | Role-plugin switch | | X | | X | | | | | E1 (old+new plugin) | Marketplace must exist |
| K3 | Plugin uninstall (local) | | X | | | | | | | E1 (plugin cache) | Marketplace must exist |
| K4 | Plugin enable/disable (local) | | X | | | | | | | | |
| K5 | Remove skill (local) | | | | | | | | | E4 | |
| K6 | Remove rule (local) | | | | | | | | | E6 | |
| K7 | Remove command | | | | | | | | | E7 | |
| K8 | Remove agent def | | | | | | | | | E8 | |
| K9 | Remove output style | | | | | | | | | E9 | |
| K10 | Remove MCP server | | X | X | | | | | | | |
| K11 | Remove hook | | X | | | | | | | | |
| K12 | Browse + edit file | | | | | | | | | (varies) | |
| K13 | Edit skill settings | | | | | | | C7 | | | |

### Advanced Tab (3rd) — 6 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| A1 | Edit doc: description | | | | X | | | | | | |
| A2 | Edit doc: runbook | | | | X | | | | | | |
| A3 | Edit doc: wiki | | | | X | | | | | | |
| A4 | Edit doc: notes | | | | X | | | | | | |
| A5 | Memory settings | | | | | | | X | | | |
| A6 | Delete agent | | | | X | | | | | E10 | Backup must exist |

### Settings: Plugins — 7 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| S1 | Enable plugin (global) | X | | | | | | | | | |
| S2 | Disable plugin (global) | X | | | | | | | | | |
| S3 | Install plugin (global) | X | | | | | | | | E1 (cache dir) | |
| S4 | Uninstall plugin (global) | X | | | | | | | | E1 (cache dir) | Marketplace must exist |
| S5 | Update plugin | X | | | | | | | | E1 (old version lost) | Cannot downgrade |
| S6 | Enable plugin (core) | X | | | | | | | | | |
| S7 | Disable plugin (core) | X | | | | | | | | | Core plugin warning |

### Settings: Skills Explorer — 3 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| SK1 | Install skill (global) | | | | | | | | | E3 (skill dir) | |
| SK2 | Remove skill (global) | | | | | | | | | E3 (skill dir) | |
| SK3 | Remove rule (global) | | | | | | | | | E5 (rule file) | |

### Settings: Marketplaces — 3 actions

| # | Action | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | Element | Undo Guard |
|---|--------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---------|-----------|
| M1 | Add marketplace | X | | | | | | | | E2 (clone dir) | |
| M2 | Remove marketplace | X | | | | | | | | E2 + all E1 in it | |
| M3 | Update marketplace | X | | | | | | | | E2 (old version lost) | Cannot downgrade |

---

## Undo Dependency Guards Summary

| Guard | Trigger | Validation | User Prompt |
|-------|---------|-----------|-------------|
| Marketplace exists | Plugin restore, role-plugin restore | Check marketplace in settings.json | "Marketplace removed. Reinstall or cancel?" |
| Team exists | Rejoin team | Check team in teams.json | "Team deleted. Restore or cancel?" |
| Agent exists | Any field edit undo | PATCH returns 404 | "Agent deleted. History cleared." |
| Backup exists | Hard-delete undo | Check backup dir | "Backup not found. Cannot restore." |
| Cannot downgrade | Plugin/marketplace update undo | Old version blob in SQLite | Restore from snapshot (no external dep) |

---

## Final SQLite Column Set

Based on all 54 actions, the transaction table needs these columns:

### Config file columns (path TEXT + blob BLOB per file)
- `settings_json` — C1: `~/.claude/settings.json`
- `settings_local` — C2: `<workDir>/.claude/settings.local.json`
- `mcp_json` — C3: `<workDir>/.mcp.json`
- `registry_json` — C4: `~/.aimaestro/agents/registry.json`
- `teams_json` — C5: `~/.aimaestro/teams/teams.json`
- `hosts_json` — C6: `~/.aimaestro/hosts.json`
- `skill_settings_json` — C7: `~/.aimaestro/agents/{id}/skill-settings.json`
- `governance_json` — C8: `~/.aimaestro/governance-requests.json`

### Element columns
- `element_blob` — BLOB: tar.gz of affected folder(s)/file(s)
- `element_existed` — INTEGER: 0 if created by the action, 1 if existed before
- `element_manifest` — TEXT: JSON array of all artifact paths

### Metadata columns
- `id` — INTEGER PRIMARY KEY
- `created_at` — TEXT
- `description` — TEXT
- `operation` — TEXT
- `scope` — TEXT ('global' | 'local')
- `agent_id` — TEXT (nullable)
