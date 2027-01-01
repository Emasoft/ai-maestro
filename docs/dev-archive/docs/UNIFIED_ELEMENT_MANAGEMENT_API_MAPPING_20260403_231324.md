# AI Maestro: Unified Element Management API Mapping

**Date**: 2026-04-03
**Status**: Very thorough scan of all 180+ API routes and 5 key services
**Scope**: Plugin, skill, hook, command, agent, MCP server, rule, output-style, and role-plugin management

---

## Executive Summary

The codebase has **4 distinct management layers** for elements:

1. **User-Scope (Global)** — `~/.claude/plugins` and `~/.claude/skills`
   - Shared across ALL agents on the user machine
   - Managed via `POST /api/settings/global-plugins` and `/api/settings/global-elements`
   - CLI: `claude plugin install <name>@<marketplace> --scope user`

2. **Local-Scope (Agent Project)** — `<agentDir>/.claude/`
   - Isolated to a single agent's working directory
   - Managed via `POST /api/agents/[id]/local-plugins`, `/api/agents/[id]/local-config`
   - CLI: `claude plugin install <name>@<marketplace> --scope local`

3. **Role-Plugin Scope** — `~/agents/role-plugins/` (custom local marketplace)
   - Generated from `.agent.toml` by Haephestos or AI Maestro API
   - Installed on-demand with `--scope local` per agent
   - Managed via `POST /api/agents/role-plugins/install`, `/api/agents/role-plugins/route`

4. **Cross-Client Conversion** — Plugin → non-Claude clients
   - Converts skills, agents, instructions between Claude/Codex/Gemini/OpenCode
   - Managed via `/api/settings/global-elements/convert-skill` and convert service

---

## Complete API Route Mapping (Summary)

### Global Management Routes
- `GET /api/settings/global-plugins` — List user-scope plugins grouped by marketplace
- `POST /api/settings/global-plugins` — Toggle plugin enabled state
- `GET /api/settings/global-elements` — List all elements (skills, agents, commands, rules, hooks, MCP, LSP, output-styles)
- `POST /api/settings/global-elements/install-skill` — Install skill globally
- `GET /api/settings/global-elements/convert-skill` — Check conversion capabilities
- `POST /api/settings/global-elements/convert-skill` — Convert elements between clients
- `GET /api/settings/global-elements/client-skills?client=codex` — List elements for specific client

### Local Agent Management Routes  
- `GET /api/agents/[id]/local-config` — Scan agent local .claude/ directory
- `POST /api/agents/[id]/local-plugins` — Toggle local plugin enabled state
- `POST /api/agents/[id]/remove-element` — Remove locally-installed element
- `POST /api/agents/[id]/install-skills` — Install Claude skills for non-Claude agent

### Role Plugin Routes
- `GET /api/agents/role-plugins` — List available role plugins
- `POST /api/agents/role-plugins` — Generate role plugin from .agent.toml
- `DELETE /api/agents/role-plugins?name=X` — Delete custom role plugin
- `POST /api/agents/role-plugins/install` — Install role plugin to agent directory
- `DELETE /api/agents/role-plugins/install` — Uninstall role plugin
- `GET /api/agents/role-plugins/required?title=manager` — Get required plugin for governance title
- `POST /api/agents/role-plugins/sync-defaults` — Ensure default marketplace registered
- `POST /api/agents/role-plugins/inject-skill` — Inject AI Maestro skills into plugin

### Element Content & Discovery
- `GET /api/settings/element-content?path=<file>` — Read element file content
- `POST /api/settings/mcp-discover` — Discover MCP server tools, resources, prompts

---

## Key Services

### 1. role-plugin-service.ts
Manages role-plugin generation, installation, governance binding
- Converts `.agent.toml` → Claude Code plugin
- Manages local marketplace at `~/agents/role-plugins/`
- Auto-injects 2 AI Maestro skills (governance-rules, agent-operations)
- Enforces governance: MANAGER/COS titles require specific plugins

### 2. cross-client-skill-service.ts
Converts skills between AI clients (Claude, Codex, Gemini, OpenCode, Kiro)
- Searches plugin cache, user-scope, project-scope for skills
- Copies skill folders between client directories
- Symlink-safe (prevents escapes)

### 3. agent-local-config-service.ts
Scans agent .claude/ and reports all local elements
- Skills, agents, hooks, rules, commands, MCP, LSP, plugins
- Real-time polling support

### 4. cross-client-conversion-service.ts
Converts entire element directories between clients
- Handles skills, agents, instructions
- Scope-aware (user, project)

### 5. groups-service.ts
Agent grouping for messaging/notifications
- Pure business logic (no HTTP concepts)

---

## Scope Definition Matrix

| Scope | Path | Access | Example |
|-------|------|--------|----------|
| **user** | `~/.claude/` | All agents (global) | `~/.claude/plugins/`, `~/.claude/skills/` |
| **local** | `<agentDir>/.claude/` | Single agent only | `.claude/settings.local.json` |
| **project** | `./.client/` | Single project | `./.claude/skills/` |
| **plugin** | `~/.claude/plugins/cache/` | Read-only from plugins | Cache for installed plugins |
| **local-marketplace** | `~/agents/role-plugins/` | Custom role-plugins | Directory-based marketplace |

---

## Element Type Coverage

| Type | User | Local | Plugin | Install API | Remove API |
|------|------|-------|--------|---|---|
| **Skill** | ✅ | ✅ | ✅ | `/api/settings/global-elements/install-skill` | `/api/agents/[id]/remove-element` |
| **Agent** | ❌ | ✅ | ✅ | ❌ (via skill) | `/api/agents/[id]/remove-element` |
| **Command** | ❌ | ✅ | ✅ | ❌ (via plugin) | `/api/agents/[id]/remove-element` |
| **Rule** | ❌ | ✅ | ✅ | ❌ (via plugin) | `/api/agents/[id]/remove-element` |
| **Hook** | ❌ | ⚠️ | ❌ | ❌ (edit settings) | ❌ (not supported) |
| **MCP** | ✅ | ✅ | ✅ | ❌ (via plugin/CLI) | `/api/agents/[id]/remove-element` |
| **LSP** | ✅ | ❌ | ✅ | ❌ (plugin-only) | ❌ (not supported) |
| **Output Style** | ❌ | ✅ | ✅ | ❌ (via plugin) | `/api/agents/[id]/remove-element` |
| **Plugin** | ✅ | ✅ | ✅ | `/api/settings/global-plugins` | CLI: `claude plugin uninstall` |
| **Role Plugin** | ❌ | ✅ | ❌ | `/api/agents/role-plugins/install` | CLI or settings |

---

## Implementation Patterns

### Pattern 1: User-Scope Toggle
UI → POST /api/settings/global-plugins {key, enabled} → Read ~/.claude/settings.json → Update enabledPlugins → Write back

### Pattern 2: Local-Scope Toggle
UI → POST /api/agents/[id]/local-plugins {key, enabled} → Get agent working dir → Read .claude/settings.local.json → Update enabledPlugins → Write back

### Pattern 3: Cross-Client Conversion
UI → POST /api/settings/global-elements/convert-skill {source, targetClient} → Find skill source → Copy to ~/.codex/skills/ (or other client)

### Pattern 4: Role Plugin Installation
UI → POST /api/agents/role-plugins/install {pluginName, agentDir} → claude plugin install <name>@marketplace --scope local --cwd <agentDir>

---

## Security Considerations

1. **Path Traversal**: Settings keys validated with `SAFE_PATH_COMPONENT = /^[a-zA-Z0-9._-]+$/`
2. **Symlink Escapes**: `realpathSync()` fully expands chains before prefix check
3. **Element Names**: Only safe chars allowed `[a-zA-Z0-9_\-.@:]`
4. **Scope Isolation**: User-scope never leaks into agent project

---

## Recommended Unified API

```
POST /api/elements/install
Body: {
  elementType: "skill|agent|command|rule|mcp|hook|plugin|role-plugin",
  elementName: string,
  source?: string,
  targetClient?: string,
  scope: "user"|"local",
  agentId?: string
}
```

```
DELETE /api/elements/{type}/{name}?scope=local&agentId=<id>
```

```
GET /api/elements?scope=user&agentId=<id>&type=skill
```

---

**Report Generated**: 2026-04-03 23:13:24 UTC
**Scan Thoroughness**: Very Thorough (180+ API routes, 5 key services)
