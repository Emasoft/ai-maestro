# Config Tab — Complete Mutation Map

All non-read-only actions in the Agent Profile Panel second tab (Config), with every file they modify directly or indirectly.

## Actions and Affected Files

| # | Action | Component / Handler | Direct Files | Indirect Files | Undo Guard |
|---|--------|-------------------|-------------|----------------|------------|
| 1 | Toggle Auto-Continue | `AgentProfilePanel.tsx` / `toggleAutoContinue` | `~/.aimaestro/agents/registry.json` (sets `preferences.autoContinue`) | — | — |
| 2 | Switch Role Plugin (Config > Role tab) | `RoleTab.tsx` / `handleSwitch` | `<workDir>/.claude/settings.local.json` (plugin entry removed + added) | `<workDir>/.claude/plugins/cache/<marketplace>/<oldPlugin>/` (cache dir removed), `<workDir>/.claude/plugins/cache/<marketplace>/<newPlugin>/` (cache dir created) | Title-locked for MANAGER/COS |
| 3 | Switch Role Plugin (Overview tab dropdown — also visible from Config context) | `AgentProfilePanel.tsx` / `handleSwitchPlugin` | `<workDir>/.claude/settings.local.json` (plugin entry removed + added), `~/.aimaestro/agents/registry.json` (programArgs updated) | `<workDir>/.claude/plugins/cache/<marketplace>/<oldPlugin>/` (cache dir removed), `<workDir>/.claude/plugins/cache/<marketplace>/<newPlugin>/` (cache dir created), tmux session restart (`/exit` + `claude --agent ...`) | Title-locked for MANAGER/COS; clears undo stacks |
| 4 | Uninstall plugin (non-Role) | `PluginsTab.tsx` / `handleUninstall` | `<workDir>/.claude/settings.local.json` (plugin entry removed) | `<workDir>/.claude/plugins/cache/<marketplace>/<pluginName>/` (cache dir removed) | Role-plugin cannot be uninstalled from Plugins tab |
| 5 | Remove standalone skill | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx` (skills tab) | `<workDir>/.claude/skills/<skillName>/` (directory deleted) | `~/.aimaestro/config-undo.db` (undo transaction recorded) | Only standalone elements (no sourcePlugin) |
| 6 | Remove standalone agent | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx` (agents tab) | `<workDir>/.claude/agents/<agentName>.md` (file deleted) | `~/.aimaestro/config-undo.db` (undo transaction recorded) | Only standalone elements |
| 7 | Remove standalone rule | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx` (rules tab) | `<workDir>/.claude/rules/<ruleName>.md` (file deleted) | `~/.aimaestro/config-undo.db` (undo transaction recorded) | Only standalone elements |
| 8 | Remove standalone command | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx` (commands tab) | `<workDir>/.claude/commands/<commandName>.md` (file deleted) | `~/.aimaestro/config-undo.db` (undo transaction recorded) | Only standalone elements |
| 9 | Remove standalone MCP server | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx > McpTab.tsx` (mcps tab) | Depends on `claude mcp remove "<name>"` — modifies `.claude/settings.local.json` or `.mcp.json` | `~/.aimaestro/config-undo.db` (undo transaction recorded, but no pre-snapshot for MCP path) | Only standalone elements |
| 10 | Remove standalone output style | `shared.tsx` / `ExpandableElementCard.handleRemove` via `TabContent.tsx` (outputStyles tab) | `<workDir>/.claude/output-styles/<fileName>` (file deleted) | `~/.aimaestro/config-undo.db` (undo transaction recorded) | Only standalone elements |
| 11 | Discover MCP tools | `McpTab.tsx` / `discoverTools` | — (read-only POST to `/api/settings/mcp-discover`) | Spawns a temporary MCP server process (runtime only, no files written) | — |
| 12 | Undo (header button, all tabs) | `AgentProfilePanel.tsx` header / `undoRedo.undo` → `useConfigUndoRedo.ts` | Restores files from `~/.aimaestro/config-undo.db` snapshot: any of `settings.local.json`, `registry.json`, `teams.json`, element files/dirs | Depends on transaction type — may restore deleted skill dirs, agent .md files, plugin cache dirs, etc. | Validates external deps (marketplace exists, team exists, agent exists) |
| 13 | Redo (header button, all tabs) | `AgentProfilePanel.tsx` header / `undoRedo.redo` → `useConfigUndoRedo.ts` | Re-applies the undone operation by restoring from `~/.aimaestro/config-undo.db` redo snapshot | Same as undo but in reverse direction | Same as undo |

## File Reference

| File | Full Path Pattern | Modified By Actions |
|------|-------------------|-------------------|
| `registry.json` | `~/.aimaestro/agents/registry.json` | 1, 3, 12, 13 |
| `settings.local.json` | `<workDir>/.claude/settings.local.json` | 2, 3, 4, 9, 12, 13 |
| Plugin cache dir | `<workDir>/.claude/plugins/cache/<marketplace>/<pluginName>/` | 2, 3, 4, 12, 13 |
| Skills dir | `<workDir>/.claude/skills/<skillName>/` | 5, 12, 13 |
| Agent .md | `<workDir>/.claude/agents/<agentName>.md` | 6, 12, 13 |
| Rule .md | `<workDir>/.claude/rules/<ruleName>.md` | 7, 12, 13 |
| Command .md | `<workDir>/.claude/commands/<commandName>.md` | 8, 12, 13 |
| MCP config | `.claude/settings.local.json` or `.mcp.json` (via `claude mcp remove`) | 9, 12, 13 |
| Output style file | `<workDir>/.claude/output-styles/<fileName>` | 10, 12, 13 |
| Undo DB | `~/.aimaestro/config-undo.db` | 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13 |

## API Endpoints Used

| Action | Method | Endpoint | Handler File |
|--------|--------|----------|-------------|
| 1 | `PATCH` | `/api/agents/{id}` | `app/api/agents/[id]/route.ts` |
| 2 | `DELETE` + `POST` | `/api/agents/role-plugins/install` | `app/api/agents/role-plugins/install/route.ts` |
| 3 | `DELETE` + `POST` | `/api/agents/role-plugins/install`, `PATCH /api/agents/{id}`, `POST /api/sessions/{name}/command` | `app/api/agents/role-plugins/install/route.ts`, `app/api/agents/[id]/route.ts`, `app/api/sessions/[name]/command/route.ts` |
| 4 | `DELETE` | `/api/agents/role-plugins/install` | `app/api/agents/role-plugins/install/route.ts` |
| 5-10 | `POST` | `/api/agents/{id}/remove-element` | `app/api/agents/[id]/remove-element/route.ts` |
| 11 | `POST` | `/api/settings/mcp-discover` | `app/api/settings/mcp-discover/route.ts` |
| 12 | `POST` | `/api/config/undo` | `app/api/config/undo/route.ts` → `lib/config-transaction.ts` |
| 13 | `POST` | `/api/config/redo` | `app/api/config/redo/route.ts` → `lib/config-transaction.ts` |

## Element Removal Matrix

Which element types support the "Remove" button in `ExpandableElementCard`:

| Element Type | Removable? | Condition | Deletion Method |
|-------------|:----------:|-----------|-----------------|
| Skill | Yes | Standalone only (no sourcePlugin) | `rm -rf <workDir>/.claude/skills/<name>/` |
| Agent | Yes | Standalone only | `rm <workDir>/.claude/agents/<name>.md` |
| Rule | Yes | Standalone only | `rm <workDir>/.claude/rules/<name>.md` |
| Command | Yes | Standalone only | `rm <workDir>/.claude/commands/<name>.md` |
| MCP Server | Yes | Standalone only | `claude mcp remove "<name>"` (CLI) |
| Output Style | Yes | Standalone only | `rm <workDir>/.claude/output-styles/<path>` |
| Hook | No | — | "Too fragile" — edit settings directly |
| LSP | No | — | Plugin-only, managed through parent plugin |

## Undo Transaction Recording

All destructive Config tab actions create a transaction in `~/.aimaestro/config-undo.db` (SQLite) before executing. The transaction snapshots:

| What is Snapshotted | When |
|---------------------|------|
| `settings.local.json` content | Plugin install/uninstall (actions 2, 3, 4) |
| Element file/directory (tar archive) | Element removal (actions 5-10) |
| Element manifest (type + path + existed_before) | All destructive actions |

The undo/redo system restores these snapshots to their original filesystem locations.

## Notes

- **Action 3 vs Action 2**: Action 3 (Overview tab dropdown `handleSwitchPlugin`) is a superset of Action 2 (RoleTab dropdown `handleSwitch`). Action 3 additionally updates `registry.json` programArgs and restarts the tmux session. Action 2 only swaps the plugin files.
- **MCP Discovery (Action 11)** is the only read-only POST in this tab. It spawns a temporary server process to list tools but writes nothing to disk.
- **Hook removal** is intentionally blocked — hooks are defined in `settings.json` and editing them incorrectly can break the agent. Users must edit settings directly.
- **Plugin-sourced elements** never show the Remove button. They can only be removed by uninstalling the parent plugin (Action 4).
- **Role plugins** cannot be uninstalled from the Plugins tab — they show a "role" badge instead of the uninstall button. Role plugins are managed exclusively from the Role tab selector.
