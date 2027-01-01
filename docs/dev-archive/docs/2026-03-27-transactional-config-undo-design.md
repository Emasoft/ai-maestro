# Transactional Configuration Undo/Redo — Design Plan v4 (FINAL)

**Date:** 2026-03-27
**Status:** PLANNING

## Core Principles

1. Each UI mutation = one transaction row (no batch ops from UI)
2. Each mutable config file = dedicated column pair (path TEXT + blob BLOB)
3. Plugin/skill/rule FOLDERS = opaque blobs (contents not individually tracked)
4. NULL columns = that file was not affected
5. Max 10 undo levels, 10 redo levels

## All Mutable Config Files (dedicated columns)

### Global Scope (user-level)

| File | Purpose | Mutated By |
|------|---------|-----------|
| `~/.claude/settings.json` | Global plugins, marketplaces, permissions, hooks | Plugin enable/disable, marketplace add/remove |
| `~/.claude/CLAUDE.md` | Global instructions | (rare, but possible via settings) |

### Per-Agent Scope (local to working directory)

| File | Purpose | Mutated By |
|------|---------|-----------|
| `<workDir>/.claude/settings.local.json` | Local plugins, MCP servers, hooks | Plugin install/uninstall (local), MCP add/remove |
| `<workDir>/.mcp.json` | MCP server configuration (alternate location) | MCP add/remove |

### AI Maestro Own Config

| File | Purpose | Mutated By |
|------|---------|-----------|
| `~/.aimaestro/agents/registry.json` | Agent metadata, programArgs, preferences | Agent field edits, title change, role-plugin switch |
| `~/.aimaestro/teams/teams.json` | Team definitions, membership | Team create/delete, agent add/remove |
| `~/.aimaestro/hosts.json` | Host configuration | Host add/remove (rare) |
| `~/.aimaestro/skill-settings.json` | Skill configuration/settings | Skill config changes |
| `~/.aimaestro/governance.json` | Governance state (manager, titles) | Title assignments, governance changes |

### Element Folders (opaque blobs)

| Folder Type | Path Pattern | Stored As |
|-------------|-------------|-----------|
| Plugin cache dir | `~/.claude/plugins/cache/<mp>/<plugin>/<ver>/` | tar.gz BLOB |
| Skill dir (global) | `~/.claude/skills/<name>/` | tar.gz BLOB |
| Skill dir (local) | `<workDir>/.claude/skills/<name>/` | tar.gz BLOB |
| Rule file | `<workDir>/.claude/rules/<name>.md` | gzip BLOB (single file) |
| Command file | `<workDir>/.claude/commands/<name>.md` | gzip BLOB (single file) |
| Output-style file | `<workDir>/.claude/output-styles/<name>` | gzip BLOB (single file) |
| Agent definition | `<workDir>/.claude/agents/<name>.md` | gzip BLOB (single file) |

## SQLite Schema

Database: `~/.aimaestro/config-undo.db`

```sql
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  description TEXT NOT NULL,
  operation TEXT NOT NULL,
  scope TEXT NOT NULL,                         -- "global" | "local"
  agent_id TEXT,                               -- NULL for global ops

  -- ═══════════════════════════════════════════
  -- CONFIG FILE COLUMNS (path + gzipped content BEFORE the change)
  -- Each file has a pair: _path (where it lives) + _blob (content before)
  -- NULL pair = file not affected by this transaction
  -- ═══════════════════════════════════════════

  -- Global: ~/.claude/settings.json
  settings_json_path TEXT,
  settings_json_blob BLOB,

  -- Local: <workDir>/.claude/settings.local.json
  settings_local_path TEXT,
  settings_local_blob BLOB,

  -- Local: <workDir>/.mcp.json (alternate MCP config location)
  mcp_json_path TEXT,
  mcp_json_blob BLOB,

  -- AI Maestro: ~/.aimaestro/agents/registry.json
  registry_json_path TEXT,
  registry_json_blob BLOB,

  -- AI Maestro: ~/.aimaestro/teams/teams.json
  teams_json_path TEXT,
  teams_json_blob BLOB,

  -- AI Maestro: ~/.aimaestro/hosts.json
  hosts_json_path TEXT,
  hosts_json_blob BLOB,

  -- Global: ~/.claude/CLAUDE.md
  claude_md_path TEXT,
  claude_md_blob BLOB,

  -- AI Maestro: ~/.aimaestro/skill-settings.json
  skill_settings_json_path TEXT,
  skill_settings_json_blob BLOB,

  -- AI Maestro: ~/.aimaestro/governance.json
  governance_json_path TEXT,
  governance_json_blob BLOB,

  -- ═══════════════════════════════════════════
  -- ELEMENT FOLDER/FILE COLUMNS (opaque blobs)
  -- For folders: tar.gz of entire directory
  -- For single files: gzipped content
  -- ═══════════════════════════════════════════

  -- ═══════════════════════════════════════════
  -- ELEMENT COLUMNS
  -- The element(s) being installed/removed/changed
  -- element_blob = tar.gz of ALL element folders/files packed together
  -- element_manifest = JSON listing EVERY path that was created/affected,
  --   including cache dirs, copied scripts, and any other artifacts.
  --   This is the roadmap for undo: it knows exactly what to restore/delete.
  -- ═══════════════════════════════════════════

  element_blob BLOB,                           -- tar.gz of all element dirs/files packed together
  element_existed INTEGER DEFAULT 1,           -- 0 = element(s) did NOT exist before (created by this op)

  -- Manifest: JSON array of every artifact path with its type and restore info.
  -- This is NOT opaque — it's the precise inventory of what was touched.
  -- Example for a plugin install:
  -- [
  --   { "type": "cache_dir",  "path": "~/.claude/plugins/cache/agentika/grepika/1.2.0/",
  --     "tar_member": "cache/grepika/",  "existed_before": false },
  --   { "type": "script",     "path": "~/.local/bin/grepika-index.sh",
  --     "tar_member": "scripts/grepika-index.sh",  "existed_before": false },
  --   { "type": "hook_entry", "path": null,
  --     "settings_key": "grepika@agentika-marketplace",  "existed_before": false }
  -- ]
  -- Example for a marketplace removal (multi-plugin):
  -- [
  --   { "type": "plugin", "name": "grepika",
  --     "cache_dir": "~/.claude/plugins/cache/agentika/grepika/1.2.0/",
  --     "tar_member": "plugins/grepika/",
  --     "scripts": ["~/.local/bin/grepika-index.sh"],
  --     "settings_key": "grepika@agentika-marketplace",
  --     "was_enabled": true },
  --   { "type": "plugin", "name": "change-journal",
  --     "cache_dir": "~/.claude/plugins/cache/agentika/change-journal/2.0.1/",
  --     "tar_member": "plugins/change-journal/",
  --     "scripts": [],
  --     "settings_key": "change-journal@agentika-marketplace",
  --     "was_enabled": false }
  -- ]
  -- Example for a skill install:
  -- [
  --   { "type": "skill_dir",  "path": "~/.claude/skills/my-skill/",
  --     "tar_member": "skills/my-skill/",  "existed_before": false },
  -- ]
  element_manifest TEXT NOT NULL DEFAULT '[]'  -- JSON array of artifact paths + metadata
);

-- Mirror table for redo (identical schema)
CREATE TABLE redo_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  description TEXT NOT NULL,
  operation TEXT NOT NULL,
  scope TEXT NOT NULL,
  agent_id TEXT,
  settings_json_path TEXT,
  settings_json_blob BLOB,
  settings_local_path TEXT,
  settings_local_blob BLOB,
  mcp_json_path TEXT,
  mcp_json_blob BLOB,
  registry_json_path TEXT,
  registry_json_blob BLOB,
  teams_json_path TEXT,
  teams_json_blob BLOB,
  hosts_json_path TEXT,
  hosts_json_blob BLOB,
  claude_md_path TEXT,
  claude_md_blob BLOB,
  skill_settings_json_path TEXT,
  skill_settings_json_blob BLOB,
  governance_json_path TEXT,
  governance_json_blob BLOB,
  element_blob BLOB,
  element_existed INTEGER DEFAULT 1,
  element_manifest TEXT NOT NULL DEFAULT '[]'
);

-- Enforce max 10 rows per table
CREATE TRIGGER limit_transactions AFTER INSERT ON transactions
BEGIN
  DELETE FROM transactions WHERE id IN (
    SELECT id FROM transactions ORDER BY id ASC LIMIT MAX(0, (SELECT COUNT(*) FROM transactions) - 10)
  );
END;

CREATE TRIGGER limit_redo AFTER INSERT ON redo_transactions
BEGIN
  DELETE FROM redo_transactions WHERE id IN (
    SELECT id FROM redo_transactions ORDER BY id ASC LIMIT MAX(0, (SELECT COUNT(*) FROM redo_transactions) - 10)
  );
END;
```

## Column Usage Per Operation

| Operation | settings_json | settings_local | mcp_json | registry_json | teams_json | element |
|-----------|:---:|:---:|:---:|:---:|:---:|:---:|
| Plugin enable/disable | X | | | | | |
| Plugin install (user) | X | | | | | X (cache dir) |
| Plugin install (local) | | X | | | | X (cache dir) |
| Plugin uninstall | X or local | | | | | X (cache dir) |
| Marketplace add | X | | | | | |
| Marketplace remove | X | | | | | X (all plugin dirs) |
| Skill install (global) | | | | | | X (skill dir) |
| Skill install (local) | | | | | | X (skill dir) |
| Skill remove | | | | | | X (skill dir) |
| Rule/command remove | | | | | | X (single file) |
| MCP server remove | | X | X | | | |
| Agent field edit | | | | X | | |
| Title change | | | | X | | X (role-plugin) |
| Role-plugin switch | | X | | X | | X (both plugins) |
| Team create/delete | | | | | X | |
| Agent add/remove team | | | | X | X | |

## Undo Algorithm

```
1. tx = SELECT * FROM transactions ORDER BY id DESC LIMIT 1
2. If NULL → nothing to undo

3. Snapshot CURRENT state into redo_transactions:
   - For each non-NULL config _blob column: read current file at _path, gzip, store
   - For element: read current state of ALL paths in element_manifest,
     pack into tar.gz for redo

4. Restore config files (BEFORE state):
   - For each non-NULL config _blob column: decompress → write to _path

5. Restore element artifacts using element_manifest:
   - Parse element_manifest JSON array
   - Untar element_blob
   - For each manifest entry:
     if entry.existed_before == true:
       Extract entry.tar_member → restore to entry.path
     if entry.existed_before == false:
       DELETE entry.path (it was created by the op, undo removes it)
     if entry.type == "script":
       Restore or delete the script at entry.path
     if entry.type == "hook_entry":
       The config file restoration (step 4) handles this since hooks
       are stored in settings.json / settings.local.json

6. DELETE FROM transactions WHERE id = tx.id
```

### Critical: Script Artifacts

When a plugin installs scripts to `~/.local/bin/`, the manifest records each script path.
On undo (plugin uninstall → reinstall), the scripts are restored from the tar.
On undo (plugin install → remove), the scripts are DELETED because `existed_before=false`.

### Critical: Cache Copies

Some plugins may have copies in multiple locations (e.g., user-scope cache + local-scope symlink).
The manifest records ALL paths. Each is restored/deleted independently.

## Size Estimates (10 levels)

| Scenario | Per-tx | 10 levels |
|----------|--------|-----------|
| Plugin toggle (settings.json only) | ~20 KB | ~200 KB |
| Skill install/remove | ~50 KB | ~500 KB |
| Small plugin install | ~500 KB | ~5 MB |
| Large plugin install (100MB) | ~30 MB (compressed) | ~300 MB |
| Marketplace removal (10 plugins) | ~50 MB | ~500 MB |
| **Typical mixed usage** | ~2 MB avg | **~20 MB** |

## Implementation Files

```
lib/config-transaction.ts           — Core SQLite operations
app/api/config/undo/route.ts        — POST /api/config/undo
app/api/config/redo/route.ts        — POST /api/config/redo
app/api/config/undo-status/route.ts — GET /api/config/undo-status
hooks/useConfigUndoRedo.ts          — React hook calling API
```

## NOT in Scope

- Chat transcripts
- Terminal state / scrollback
- Log files
- Git operations
- Build artifacts
- Agent memory / CozoDB conversation data
- Tmux session state
- Security warning state files
- Stats cache
