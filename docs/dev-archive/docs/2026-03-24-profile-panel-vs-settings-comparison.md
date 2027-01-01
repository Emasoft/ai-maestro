# Agent Profile Panel vs Settings Claude Plugins — Comparison Analysis

**Date**: 2026-03-24
**Purpose**: Plan enhancements to the Agent Profile Panel's element sections to match the richness of the Settings > Claude Plugins page, adapted for local-scope elements.

---

## 1. Scope Difference (CRITICAL)

| Aspect | Settings > Claude Plugins | Agent Profile Panel |
|--------|--------------------------|---------------------|
| **Scope** | User-level (`~/.claude/`) | Local-level (`.claude/` in agent's project dir) |
| **Elements from** | All marketplace plugins + standalone user elements | Local `.claude/` subfolders + locally-installed plugins |
| **MCP config** | `~/.claude.json` top-level `mcpServers` (user-scoped) | `~/.claude.json` → `projects[workDir].mcpServers` (local-scoped) |
| **LSP config** | Only inside plugins (`.lsp.json`) | Only inside plugins (`.lsp.json`) — no standalone LSP |
| **Settings file** | `~/.claude/settings.json` (user) | `.claude/settings.local.json` (local per-agent) |
| **Plugins** | Installed at user-level, toggled per project | Same plugins, but can be enabled/disabled per project with `--scope local` |

### MCP Scope Clarification (from official docs)

```
--scope local (DEFAULT): Stored in ~/.claude.json (keyed by project path, private to you)
--scope project:         Stored in .mcp.json at project ROOT (shared via VCS)
--scope user:            Stored in ~/.claude.json (global mcpServers section, all projects)
```
Both local and user scopes share the same file (`~/.claude.json`) but use different keys within it.

**FIXED**: Scanner now reads `~/.claude.json` → `projects[workDir].mcpServers` for local-scoped and top-level `mcpServers` for user-scoped.

---

## 2. Element Types Comparison

### A. What Each System Scans

| Element Type | Settings Page Source | Profile Panel Source |
|-------------|---------------------|---------------------|
| Skills | Plugin cache dirs + `~/.claude/skills/` (standalone) | `.claude/skills/` + locally-installed plugin dirs |
| Agents | Plugin cache dirs + `~/.claude/agents/` (standalone) | `.claude/agents/` + locally-installed plugin dirs |
| Commands | Plugin cache dirs | `.claude/commands/` + locally-installed plugin dirs |
| Rules | Plugin cache dirs + `~/.claude/rules/` (standalone) | `.claude/rules/` + locally-installed plugin dirs |
| Hooks | Plugin cache dirs + `~/.claude/settings.json` hooks (standalone) | `.claude/hooks/hooks.json` + locally-installed plugin dirs |
| MCP Servers | Plugin cache dirs + `~/.claude.json` top-level mcpServers (user-scoped standalone) | `~/.claude.json` → projects[workDir].mcpServers (local-scoped) + plugin `.mcp.json` files |
| LSP Servers | Plugin cache dirs + marketplace manifest fallback | Plugin `.lsp.json` files only (no standalone LSP) |
| Output Styles | Plugin cache dirs | `.claude/output-styles/` + locally-installed plugin dirs |
| Plugins | All marketplaces (enable/disable) | Locally-installed plugins (enable/disable/uninstall) |

### B. Data Fields Per Element Type

| Element Type | Settings Page Fields | Profile Panel Fields | Gap |
|-------------|---------------------|---------------------|-----|
| **Skills** | name, path, description, type, sourcePlugin, sourceMarketplace, ALL frontmatter fields, file content preview | name, path, description, sourcePlugin | frontmatter, content preview, marketplace |
| **Agents** | name, path, description, type, sourcePlugin, sourceMarketplace, ALL frontmatter, file content | name, path, description, sourcePlugin | frontmatter, content, marketplace |
| **Commands** | name, path, description, type, sourcePlugin, sourceMarketplace, frontmatter | name, path, trigger (`/name`), sourcePlugin | frontmatter, marketplace |
| **Rules** | name, path, description, type, sourcePlugin, sourceMarketplace, frontmatter | name, path, preview (first line), sourcePlugin | frontmatter, content, marketplace |
| **Hooks** | name, path, description (JSON), type, sourcePlugin, sourceMarketplace | name, path, eventType, sourcePlugin | JSON preview, marketplace |
| **MCP** | name, path, description (JSON config), type, sourcePlugin, sourceMarketplace + tools discovery | name, command, args, sourcePlugin | JSON config view, tools discovery |
| **LSP** | name, path, description (JSON config), type, sourcePlugin, sourceMarketplace | name, command, languages, sourcePlugin | JSON config view |
| **Output Styles** | name, path, sourcePlugin, sourceMarketplace | **NOT DISPLAYED** (data exists but no tab) | Entire section missing |
| **Plugins** | name, key, enabled, version, description, author, license, homepage, repo, keywords | name, description, enabled, isConflictingRolePlugin | version, author, license, homepage, repo, keywords |

---

## 3. UI Feature Comparison

### Settings > Claude Plugins (GlobalElementsSection.tsx)

| Feature | Status | Location |
|---------|--------|----------|
| Expandable element cards | YES | Elements tab — click to expand, shows frontmatter + content |
| Full frontmatter display | YES | All YAML frontmatter fields rendered generically |
| Content preview (.md) | YES | Lazy-loaded from `/api/settings/element-content` |
| MCP tools discovery | YES | "Discover Tools" button, calls `/api/settings/mcp-discover` |
| Copy button on content | YES | Footer of all text preview boxes |
| Remove button + confirm | YES | For all standalone elements (except hooks), with irreversible warning |
| Search bar | YES | Per-tab search with X clear button |
| Type filter dropdown | YES | Elements tab: filter by type (skills, agents, etc.) |
| Active-only toggle | YES | Elements tab: show only enabled-plugin elements |
| Enabled-only toggle | YES | Plugins tab: show only enabled plugins |
| Type icons & colors | YES | 8 distinct icons+colors from ELEMENT_SECTIONS |
| Standalone distinction | YES | Pink background (#FF0090/10), tent icon, non-clickable source |
| Source plugin badge | YES | Clickable, navigates to plugin in Plugins tab |
| Cross-tab navigation | YES | Element click → Elements tab with auto-expand and scroll |
| Chevron expand arrows | YES | On all expandable items |
| Script viewer modal | YES | "View Script Source" for hooks |

### Agent Profile Panel (AgentProfilePanel.tsx)

| Feature | Status | Location |
|---------|--------|----------|
| Expandable element cards | NO | Simple ItemRow: name + detail + badge |
| Full frontmatter display | NO | Only name, description/preview, sourcePlugin |
| Content preview (.md) | NO | Only via generic FolderBrowser (separate mode) |
| MCP tools discovery | NO | Not implemented |
| Copy button on content | NO | Not even in FolderBrowser |
| Remove button + confirm | PARTIAL | Only for plugins (PluginsTab:840), not other elements |
| Search bar | NO | No search or filter |
| Type filter | NO | Tabs serve as type filter (one type per tab) |
| Active-only toggle | NO | Not applicable (all elements are active locally) |
| Enabled-only toggle | NO | Not implemented |
| Type icons & colors | PARTIAL | Tab icons only, not per-element |
| Standalone distinction | NO | sourcePlugin badge present/absent is the only cue |
| Source plugin badge | YES | "plugin: {name}" text badge |
| Cross-tab navigation | NO | No navigate-to-element |
| Chevron expand arrows | NO | Items not expandable |
| Script viewer modal | NO | No script viewing |
| Folder browser | YES | Full `.claude/` directory browser — Settings page lacks this |
| Role plugin management | YES | Full install/uninstall/switch — Settings page lacks this |
| Plugin uninstall | YES | With confirm dialog — Settings page has different uninstall |
| Output Styles tab | NO | Data exists but no tab or rendering |

---

## 4. Recommended Enhancements for Agent Profile Panel

### Priority 1 — Expandable Element Cards (all types)

Replace the simple `ItemRow` with expandable cards matching the Settings page pattern:
- Click to expand (chevron arrow)
- Show all available metadata when expanded
- Lazy-load `.md` content for skills, agents, rules, commands
- Show JSON config for hooks, MCP, LSP

**Files to modify**:
- `components/AgentProfilePanel.tsx` — Replace `ListTab`/`ItemRow` with new expandable pattern
- `app/api/agents/[id]/local-config/route.ts` — May need to add frontmatter extraction
- `services/agent-local-config-service.ts` — Add frontmatter scanning to `scanSkills`, `scanAgents`, etc.

### Priority 2 — Content Preview

Add lazy-loaded content preview for expanded elements:
- Skills: SKILL.md content
- Agents: .md file content
- Rules: .md file content
- Commands: .md file content
- Hooks: JSON from hooks.json or settings
- MCP: JSON config from ~/.claude.json (local/user scoped)
- LSP: JSON config from .lsp.json

**New API needed**: Reuse `/api/settings/element-content` or add a new endpoint `/api/agents/[id]/element-content?path=...`

### Priority 3 — MCP Tools Discovery

Add "Discover Tools" button to MCP servers in the profile panel:
- Reuse `mcp_discovery.py` script and `/api/settings/mcp-discover` endpoint
- Show discovered tools/resources/prompts in expandable section
- Copy button for tool lists

### Priority 4 — Remove/Manage Actions

Add remove buttons for locally-installed standalone elements:
- Skills: delete folder from `.claude/skills/`
- Agents: delete .md from `.claude/agents/`
- Rules: delete .md from `.claude/rules/`
- Commands: delete .md from `.claude/commands/`
- MCP: `claude mcp remove <name> --scope local`
- Hooks: Too complex (skip, same as Settings page decision)
- LSP: Only in plugins, managed via plugin enable/disable

All removals need confirm dialog with irreversible warning.

### Priority 5 — Copy Buttons

Add copy buttons to all content preview boxes (same pattern as Settings page).

### Priority 6 — Visual Distinction

- Add type icons matching ELEMENT_SECTIONS (Wand2 for skills, Bot for agents, etc.)
- Distinguish plugin-sourced vs standalone elements visually
- Add element counts to tab badges (already present)

### Priority 7 — Output Styles Tab

Add the missing Output Styles tab (9th sub-tab becomes 10, or merge into existing grid).
The data is already scanned by the service but never displayed.

### Priority 8 — Search (Lower priority)

The tab-per-type structure already serves as a filter. Search is less critical here because each agent typically has fewer elements than the global user-level view. Consider adding if the element count per tab gets large.

---

## 5. MCP Scanner — FIXED

`scanMcpServers()` now reads `~/.claude.json` → `projects[workDir].mcpServers` for local-scoped MCP.
Settings page global-elements scanner reads `~/.claude.json` top-level `mcpServers` for user-scoped MCP.

**Read vs Write rule**:
- **READ** (scanner/polling): Parse `~/.claude.json` directly — fast, no subprocess, good for 4s polling
  - Local-scoped: `projects[workDir].mcpServers`
  - User-scoped: top-level `mcpServers`
- **WRITE** (add/remove/modify): Always use `claude mcp` CLI commands — never edit the file
  - `claude mcp add --scope local ...` — add a server
  - `claude mcp remove <name>` — remove a server
  - `claude mcp list` / `claude mcp get <name>` — for verification

MCP scope storage (for reference only — never access directly):
- **Local-scope**: `~/.claude.json` (keyed by project path, private to you)
- **User-scope**: `~/.claude.json` (global `mcpServers` section, all projects)
- **Project-scope**: `.mcp.json` at project root (shared via VCS)

---

## 6. Claude CLI Commands Reference (for Profile Panel actions)

### Element Management (for remove/add buttons)

```bash
# MCP servers
claude mcp add --scope local --transport stdio <name> -- <command> [args...]
claude mcp add --scope local --transport http <name> <url>
claude mcp add --scope local --transport sse <name> <url>
claude mcp remove <name>                    # removes from current scope
claude mcp list                              # list all configured servers
claude mcp get <name>                        # get server details

# Plugins (enable/disable per project)
claude plugin disable <plugin>@<marketplace> --scope local
claude plugin enable <plugin>@<marketplace> --scope local
claude plugin install <plugin>@<marketplace> --scope user
claude plugin uninstall <plugin>@<marketplace>

# Skills, Agents, Rules, Commands — no CLI management
# Must be added/removed by file system operations:
#   Skills: create/delete dirs in .claude/skills/<name>/SKILL.md
#   Agents: create/delete .md files in .claude/agents/
#   Rules:  create/delete .md files in .claude/rules/
#   Commands: create/delete .md files in .claude/commands/
```

### MCP Scope Storage

```
--scope local:   ~/.claude.json (keyed by project path) — default
--scope project: .mcp.json at project root (VCS-tracked, shared)
--scope user:    ~/.claude.json (global mcpServers section)
```
Note: local and user scopes share ~/.claude.json with different key structures.

### Environment Variables for MCP

```bash
claude mcp add --transport stdio --env KEY=value <name> -- <command>
# ${CLAUDE_PLUGIN_ROOT} — resolved to plugin's install directory
# ${CLAUDE_PLUGIN_DATA} — persistent data dir surviving updates
# ${VAR:-default} — env var with fallback
```
