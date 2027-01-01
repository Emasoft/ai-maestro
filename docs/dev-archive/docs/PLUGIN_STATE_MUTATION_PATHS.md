# AI Maestro: Comprehensive Plugin/Element State Mutation Analysis

**Generated:** 2026-04-03  
**Scope:** Complete codebase analysis for plugin/skill/element installation, uninstallation, enabling, and disabling paths  
**Thoroughness Level:** VERY THOROUGH  

---

## Executive Summary

The AI Maestro codebase has **multiple decentralized paths** that install, uninstall, enable, and disable Claude Code plugins and skills. These include:

1. **Direct CLI invocations** in shell scripts (install.sh, install-messaging.sh, agent-plugin.sh)
2. **Service functions** that wrap Claude plugin CLI (role-plugin-service.ts)
3. **API routes** that expose plugin management endpoints to the UI
4. **UI components** that trigger API calls
5. **Role-plugin auto-assignment** during governance changes (MANAGER, CHIEF-OF-STAFF titles)
6. **Cross-client skill conversion** for non-Claude agents

**Total Direct Mutation Points: 23 locations** across code paths that modify plugin state.

---

## Part 1: Direct CLI Invocations (Claude Plugin Management)

These locations directly invoke `claude plugin` commands via shell execution.

### 1.1 **install.sh**
**Path:** `~/ai-maestro/install.sh` (line 1011+)  
**Context:** Master installation script  
**CLI Commands Invoked:**
```bash
# Add marketplaces
claude plugin marketplace add "${MARKETPLACE_REPO:-Emasoft/ai-maestro-plugins}"
claude plugin marketplace add Emasoft/emasoft-plugins
claude plugin marketplace add anthropic/claude-plugins-official
claude plugin marketplace add agentika-labs/agentika-plugins-marketplace

# Install plugins (--scope user)
claude plugin install ai-maestro-plugin --scope user
claude plugin install claude-plugins-validation --scope user
claude plugin install perfect-skill-suggester --scope user
claude plugin install code-auditor-agent --scope user
claude plugin install llm-externalizer-plugin --scope user
claude plugin install serena --scope user
claude plugin install agentika --scope user
```

**State Mutations:**
- Modifies `~/.claude/settings.json` → `marketplaces[]` (adds new marketplace sources)
- Modifies `~/.claude/settings.json` → `enabledPlugins[key]` (enables plugins)
- Writes plugin cache to `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`

---

### 1.2 **install-messaging.sh**
**Path:** `~/ai-maestro/install-messaging.sh`  
**Context:** Specialized messaging plugin installation  
**CLI Commands Invoked:**
```bash
claude plugin marketplace add "${MARKETPLACE_REPO}"
claude plugin install "${MAIN_PLUGIN_NAME}" --scope user
```

**State Mutations:**
- Adds marketplace to `~/.claude/settings.json`
- Installs ai-maestro-plugin with all bundled skills

---

### 1.3 **scripts/agent-plugin.sh**
**Path:** `~/ai-maestro/scripts/agent-plugin.sh` (lines 30-265+)  
**Context:** Agent-specific plugin management dispatcher  
**Functions Defined:**

#### `cmd_plugin_install()`
```bash
# Installs plugin into agent's working directory with --scope local
claude plugin install "<plugin>" --scope local
# Modifies: <agentDir>/.claude/settings.local.json → enabledPlugins[key]
```

#### `cmd_plugin_uninstall()`
```bash
# Uninstalls plugin from agent's working directory
# Modifies: <agentDir>/.claude/settings.local.json → removes enabledPlugins[key]
```

#### `cmd_plugin_enable()`
```bash
# Enables a previously disabled plugin
# Modifies: <agentDir>/.claude/settings.local.json → enabledPlugins[key] = true
```

#### `cmd_plugin_disable()`
```bash
# Disables plugin without uninstalling
# Modifies: <agentDir>/.claude/settings.local.json → enabledPlugins[key] = false
```

**Called By:** `aimaestro-agent.sh` wrapper script  
**State Mutations:** Modifies agent-local `settings.local.json` with `--scope local` semantics

---

## Part 2: Service Functions (TypeScript Wrappers)

These are high-level service functions that orchestrate plugin state changes.

### 2.1 **services/role-plugin-service.ts** (Primary Orchestrator)
**Path:** `~/ai-maestro/services/role-plugin-service.ts`

#### Key Constants & Maps
- `TITLE_PLUGIN_MAP`: Maps governance titles (MANAGER, CHIEF-OF-STAFF) → plugin names
- `GITHUB_MARKETPLACE_NAME`: "ai-maestro-plugins" (registered GitHub marketplace)
- `PREDEFINED_ROLE_PLUGINS`: Plugin → marketplace lookup table
- `LOCAL_MARKETPLACE_NAME`: "ai-maestro-local-roles-marketplace" (local fallback marketplace)

#### `installPluginLocally(pluginName, agentDir, marketplace?)`
**Lines:** 1110–1165  
**Purpose:** Install a plugin into an agent's local working directory  
**Implementation:**
1. Validates marketplace and plugin name
2. Determines marketplace: explicit param → predefined lookup → GitHub marketplace
3. Executes: `claude plugin install <pluginName>@<marketplace> --scope local`
4. **State Mutations:**
   - Writes to `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`
   - Caches plugin in `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`

**Called By:**
- `autoAssignRolePluginForTitle()` (line 1212)
- `createPersona()` (line 1346)
- API route: `POST /api/agents/role-plugins/install` (route.ts line 42)
- Service: `headless-router.ts` (line 2518)

---

#### `uninstallPluginLocally(pluginName, agentDir, marketplace?)`
**Lines:** 1153–1174  
**Purpose:** Uninstall plugin from agent's working directory  
**Implementation:**
1. Reads `<agentDir>/.claude/settings.local.json`
2. Executes: `claude plugin uninstall <pluginName> --scope local`
3. **State Mutations:**
   - Removes `enabledPlugins[key]` from `<agentDir>/.claude/settings.local.json`

**Called By:**
- `autoAssignRolePluginForTitle()` (line 1207) — uninstall conflicting plugins
- `uninstallAllRolePlugins()` (line 1225) — uninstall all role-plugins
- API route: `DELETE /api/agents/role-plugins/install` (route.ts line 74)
- Service: `headless-router.ts` (line 2527)

---

#### `autoAssignRolePluginForTitle(agentId, newTitle)`
**Lines:** 1176–1216  
**Purpose:** Auto-install role-plugin based on governance title  
**Behavior:**
1. Looks up required plugin in `TITLE_PLUGIN_MAP[newTitle]`
2. If AUTONOMOUS/MEMBER/null: uninstalls all role-plugins
3. If MANAGER or CHIEF-OF-STAFF: uninstalls conflicting plugins, installs required plugin
4. **Cascading State Mutations:**
   - Calls `uninstallPluginLocally()` (may be multiple times)
   - Calls `installPluginLocally()` (once per new title)

**Called By:**
- `setManagerRole()` in governance-service.ts (governance/manager route)
- Indirectly via `syncRolePluginForTitle()` (see below)

---

#### `syncRolePluginForTitle(agentId, newTitle)`
**Lines:** 1245–1274  
**Purpose:** Synchronize role-plugins when agent title changes  
**Behavior:**
1. Gets agent working directory
2. Calls `autoAssignRolePluginForTitle(agentId, newTitle)`
3. Logs changes
4. **Cascading State Mutations:** Same as `autoAssignRolePluginForTitle()`

**Called By:**
- `app/api/teams/[id]/chief-of-staff/route.ts` (lines 68, 77) — when assigning/removing COS
- `app/api/governance/manager/route.ts` — when assigning MANAGER role

---

#### `uninstallAllRolePlugins(agentDir)`
**Lines:** 1223–1227  
**Purpose:** Remove all role-plugins from an agent  
**Behavior:**
1. Iterates `TITLE_PLUGIN_MAP` (MANAGER plugin, CHIEF-OF-STAFF plugin, others)
2. Calls `uninstallPluginLocally()` for each
3. **State Mutations:**
   - Removes all `enabledPlugins[key]` for role-plugins from `<agentDir>/.claude/settings.local.json`

**Called By:**
- `syncRolePluginForTitle()` (line 1270) when title becomes AUTONOMOUS/MEMBER/null

---

#### `createPersona(agentId, pluginName, marketplaceName?)`
**Lines:** 1295–1355  
**Purpose:** Create a persona agent and auto-install its role-plugin  
**Behavior:**
1. Creates agent directory structure
2. Calls `installPluginLocally(pluginName, agentDir, marketplaceName)`
3. **State Mutations:**
   - Creates `<agentDir>/.claude/settings.local.json` with `enabledPlugins[key]`

**Called By:**
- UI/API (persona creation workflow)

---

#### `generatePluginFromToml(agentToml, agentDir)`
**Lines:** 1363–1430  
**Purpose:** Auto-generate role-plugin from .agent.toml and install locally  
**Implementation:**
1. Parses `.agent.toml` metadata
2. Generates plugin structure in local marketplace `~/agents/role-plugins/`
3. Registers marketplace in `~/.claude/settings.local.json` → `extraKnownMarketplaces`
4. Calls `installPluginLocally(pluginName, agentDir, LOCAL_MARKETPLACE_NAME)`
5. **State Mutations:**
   - Writes plugin files to `~/agents/role-plugins/<pluginName>/`
   - Modifies `~/.claude/settings.local.json` → `extraKnownMarketplaces["ai-maestro-local-roles-marketplace"]`
   - Modifies `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`

**Called By:**
- Role-plugin generation workflow (Haephestos/plugin builder)

---

### 2.2 **services/governance-service.ts**
**Path:** `~/ai-maestro/services/governance-service.ts`

#### `setManagerRole(managerId)`
**Lines:** 60–130  
**Purpose:** Assign MANAGER role to an agent  
**Behavior:**
1. Updates agent registry with `governanceTitle: "manager"`
2. Calls `syncRolePluginForTitle(managerId, "manager")`
3. **Cascading State Mutations:**
   - Agent registry update
   - All plugin state changes from `syncRolePluginForTitle()` cascade

**State Mutations:**
- `~/.claude/settings.local.json` (if agent is Claude)
- `<agentDir>/.claude/settings.local.json` (always)

**Called By:**
- `POST /api/governance/manager` route

---

### 2.3 **services/cross-client-skill-service.ts**
**Path:** `~/ai-maestro/services/cross-client-skill-service.ts`

#### `convertSkill(skillName, sourceClient, targetClient)`
**Purpose:** Copy/convert skills from Claude plugin cache to non-Claude client  
**Behavior:**
1. Reads skill from Claude cache `~/.claude/plugins/cache/`
2. Converts format if needed (e.g., Claude → Aider)
3. Writes to target client skill directory
4. **State Mutations:**
   - `~/.aider/skills/`, `~/.cursor/skills/`, etc. (depending on target client)

**Called By:**
- `POST /api/agents/{id}/install-skills` (for non-Claude agents)

---

## Part 3: API Routes (HTTP Endpoints)

These are REST endpoints that expose plugin management to the UI.

### 3.1 **POST /api/agents/role-plugins/install**
**File:** `app/api/agents/role-plugins/install/route.ts` (lines 16–49)  
**Request Body:**
```json
{
  "pluginName": "string",
  "agentDir": "string",
  "marketplaceName": "string?" // optional
}
```

**Implementation:**
1. Validates request
2. Calls `installPluginLocally(pluginName, agentDir, marketplaceName)`
3. Returns `{ success: true }`

**State Mutations:**
- `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`

---

### 3.2 **DELETE /api/agents/role-plugins/install**
**File:** `app/api/agents/role-plugins/install/route.ts` (lines 51–81)  
**Request Body:**
```json
{
  "pluginName": "string",
  "agentDir": "string",
  "marketplaceName": "string?" // optional
}
```

**Implementation:**
1. Validates request
2. Calls `uninstallPluginLocally(pluginName, agentDir, marketplaceName)`
3. Returns `{ success: true }`

**State Mutations:**
- `<agentDir>/.claude/settings.local.json` → removes `enabledPlugins[key]`

---

### 3.3 **POST /api/agents/{id}/local-plugins**
**File:** `app/api/agents/[id]/local-plugins/route.ts`  
**Request Body:**
```json
{
  "key": "string",        // format: "pluginName@marketplace"
  "enabled": "boolean"
}
```

**Implementation:**
1. Gets agent from registry
2. Reads `<agentDir>/.claude/settings.local.json`
3. Writes `enabledPlugins[key] = enabled`
4. Returns updated settings

**State Mutations:**
- `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`

---

### 3.4 **GET /api/settings/global-plugins**
**File:** `app/api/settings/global-plugins/route.ts`  
**Response:** Lists all user-scope plugins with enabled/disabled state

**No direct state mutations** — read-only endpoint

---

### 3.5 **POST /api/settings/global-plugins**
**File:** `app/api/settings/global-plugins/route.ts` (POST handler)  
**Request Body:**
```json
{
  "key": "string",        // format: "pluginName@marketplace"
  "enabled": "boolean"
}
```

**Implementation:**
1. Reads `~/.claude/settings.json`
2. Updates `enabledPlugins[key] = enabled`
3. Writes back to `~/.claude/settings.json`

**State Mutations:**
- `~/.claude/settings.json` → `enabledPlugins[key]`

---

### 3.6 **POST /api/settings/marketplaces**
**File:** `app/api/settings/marketplaces/route.ts`  
**Request Body:** Action-specific (install, uninstall, update, enable, disable, etc.)

**Major Actions:**

#### `install` action
**Implementation:**
```typescript
execSync(`claude plugin marketplace add "${marketplaceName}"`)
execSync(`claude plugin install "${pluginName}" --scope user`)
```
**State Mutations:**
- `~/.claude/settings.json` → `marketplaces[]`, `enabledPlugins[key]`

#### `uninstall` action
```typescript
execSync(`claude plugin uninstall "${pluginName}" --scope user`)
```
**State Mutations:**
- `~/.claude/settings.json` → removes `enabledPlugins[key]`

#### `enable` action
```typescript
// Direct settings manipulation
settings.enabledPlugins[key] = true
writeSettings(settings)
```
**State Mutations:**
- `~/.claude/settings.json` → `enabledPlugins[key] = true`

#### `disable` action
```typescript
settings.enabledPlugins[key] = false
writeSettings(settings)
```
**State Mutations:**
- `~/.claude/settings.json` → `enabledPlugins[key] = false`

---

### 3.7 **GET /api/settings/global-elements**
**File:** `app/api/settings/global-elements/route.ts`  
**Response:** Lists all elements (skills, agents, commands, hooks, MCP, LSP, output styles) from enabled plugins

**No direct state mutations** — read-only endpoint

---

### 3.8 **POST /api/agents/{id}/install-skills**
**File:** `app/api/agents/[id]/install-skills/route.ts`  
**Purpose:** Install all Claude skills to a non-Claude agent (Aider, Cursor, etc.)

**Implementation:**
1. Gets agent and detects client type
2. Calls `convertSkill()` for each Claude skill
3. Writes skills to agent's client-specific skill directory

**State Mutations:**
- `~/.aider/skills/`, `~/.cursor/skills/`, etc.
- No `.claude/settings.json` mutations (skills are file-based for non-Claude)

---

### 3.9 **POST /api/teams/{id}/chief-of-staff**
**File:** `app/api/teams/[id]/chief-of-staff/route.ts`  
**Request Body:**
```json
{
  "agentId": "string",    // UUID of agent to assign as COS
  "password": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 73a0af4a-8930-4084-b4dc-2091c1936d7e]"    // governance password
}
```

**Implementation:**
1. Validates governance password
2. Updates team registry: `chiefOfStaffId = agentId`
3. Updates agent registry: `governanceTitle = "chief-of-staff"`
4. **Calls `syncRolePluginForTitle(agentId, "chief-of-staff")`**
5. Returns updated team

**State Mutations (Cascading):**
- Team registry
- Agent registry
- **All plugin state changes from `syncRolePluginForTitle()`:**
  - `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`
  - Plugin cache writes

---

### 3.10 **POST /api/governance/manager**
**File:** `app/api/governance/manager/route.ts`  
**Request Body:**
```json
{
  "managerId": "string",  // UUID of agent to assign as MANAGER
  "password": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 73a0af4a-8930-4084-b4dc-2091c1936d7e]"
}
```

**Implementation:**
1. Validates governance password
2. Updates governance config: `manager = managerId`
3. **Calls `setManagerRole(managerId)`**
4. Returns success

**State Mutations (Cascading):**
- Governance config
- Agent registry: `governanceTitle = "manager"`
- **All plugin state changes from `syncRolePluginForTitle()`:**
  - `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`
  - Plugin cache writes

---

### 3.11 **POST /api/agents/create-persona**
**File:** `app/api/agents/create-persona/route.ts`  
**Purpose:** Create a persona agent with auto-assigned role-plugin

**Implementation:**
1. Creates agent directory
2. **Calls `createPersona(agentId, pluginName, marketplace)`**
3. **Calls `generatePluginFromToml()` if .agent.toml provided**

**State Mutations (Cascading):**
- Agent registry
- `<agentDir>/.claude/settings.local.json` → `enabledPlugins[key]`
- Local plugin marketplace files (if .agent.toml)
- `~/.claude/settings.local.json` → `extraKnownMarketplaces` (if .agent.toml)

---

## Part 4: UI Components (Client-Side Triggers)

These React components invoke API routes that cause state mutations.

### 4.1 **components/agent-profile/PluginsTab.tsx**
**Purpose:** UI for managing plugins in agent profile  
**User Actions:**
- Click "Install" → `POST /api/agents/role-plugins/install`
- Click "Uninstall" → `DELETE /api/agents/role-plugins/install`
- Toggle plugin enable/disable → `POST /api/agents/{id}/local-plugins`

---

### 4.2 **components/settings/MarketplaceManager.tsx**
**Purpose:** UI for user-scope plugin management  
**User Actions:**
- Install plugin → `POST /api/settings/marketplaces` (action: install)
- Uninstall plugin → `POST /api/settings/marketplaces` (action: uninstall)
- Enable/disable plugin → `POST /api/settings/global-plugins`

---

### 4.3 **components/settings/GlobalElementsSection.tsx**
**Purpose:** UI displaying all available elements from enabled plugins  
**User Actions:**
- (Read-only, no direct mutations)
- Calls `GET /api/settings/global-elements` to list

---

### 4.4 **components/plugin-builder/BuildAction.tsx**
**Purpose:** UI for building and installing custom plugins  
**User Actions:**
- Click "Build & Install" → generates plugin, writes to `~/agents/role-plugins/`, installs locally

---

### 4.5 **components/governance/TitleAssignmentDialog.tsx**
**Purpose:** UI for assigning governance titles (MANAGER, CHIEF-OF-STAFF)  
**User Actions:**
- Assign MANAGER → `POST /api/governance/manager`
- Assign CHIEF-OF-STAFF → `POST /api/teams/{id}/chief-of-staff`
- Cascading plugin state changes triggered

---

## Part 5: Headless Router (Internal API)

### 5.1 **services/headless-router.ts**
**Purpose:** Provides HTTP interface for programmatic agent management (used by scripts, external tools)

**Relevant Routes:**

#### POST /agents/role-plugins/install
**Handler Lines:** 2511–2521  
**Implementation:** Calls `installPluginLocally()`  
**State Mutations:** Same as API route above

#### DELETE /agents/role-plugins/install
**Handler Lines:** 2522–2530  
**Implementation:** Calls `uninstallPluginLocally()`  
**State Mutations:** Same as API route above

#### GET /settings/global-plugins
**Handler:** Calls `listEnabledPlugins()`, returns enabled plugin list

#### POST /settings/global-plugins
**Handler:** Direct settings manipulation (enable/disable)

---

## Part 6: Shell Scripts (Setup & Installation)

### 6.1 **install.sh** (Already detailed in 1.1)
**Final Plugin Installation Section (lines 1000–1050):**
```bash
if [ "$CLAUDE_INSTALLED" = true ]; then
    print_step "Installing Claude Code plugins..."
    claude plugin marketplace add ...
    claude plugin install ... --scope user
fi
```

### 6.2 **install-messaging.sh**
**Lines:** 150–170  
```bash
if [ "$CLAUDE_INSTALLED" = true ]; then
    claude plugin marketplace add "$MARKETPLACE_REPO"
    claude plugin install "$MAIN_PLUGIN_NAME" --scope user
fi
```

### 6.3 **install-agent-cli.sh**
**Lines:** 100–120  
```bash
# Installs aimaestro-agent.sh wrapper to ~/.local/bin
# Wrapper dispatches to scripts/agent-plugin.sh
```

---

## Part 7: Settings Files (Direct State Storage)

### 7.1 **~/.claude/settings.json** (User-Scope Plugins)
**Controlled By:**
- `POST /api/settings/global-plugins` (enable/disable)
- `POST /api/settings/marketplaces` (install/uninstall)
- `install.sh` and `install-messaging.sh` (direct CLI invocations)

**Keys Modified:**
- `enabledPlugins[key]` = boolean (enabled state)
- `marketplaces[]` (registered marketplace sources)
- `extraKnownMarketplaces[name]` (local/custom marketplaces)

---

### 7.2 **~/.claude/settings.local.json** (Project-Scope Plugins)
**Controlled By:**
- `POST /api/agents/{id}/local-plugins` (enable/disable agent-specific)
- `installPluginLocally()` (installs and enables)
- `uninstallPluginLocally()` (disables and removes)
- `generatePluginFromToml()` (registers local marketplace)
- Shell scripts via `--scope local` flag

**Keys Modified:**
- `enabledPlugins[key]` = boolean (enabled state)
- `extraKnownMarketplaces[name]` (local role-plugin marketplace)

---

### 7.3 **<agentDir>/.claude/settings.local.json** (Agent-Local Settings)
**Controlled By:**
- `POST /api/agents/{id}/local-plugins` (UI toggle)
- Shell commands via `claude plugin ... --scope local`
- `installPluginLocally()` (service function)

**Keys Modified:**
- `enabledPlugins[key]` = boolean

---

### 7.4 **~/agents/role-plugins/** (Local Plugin Marketplace)
**Directory Structure:**
```
~/agents/role-plugins/
  ai-maestro-chief-of-staff/
    plugin.json
    skills/
    ...
  ai-maestro-assistant-manager-agent/
    plugin.json
    skills/
    ...
  [custom-persona-plugin]/
    plugin.json
    ...
```

**Created/Modified By:**
- `generatePluginFromToml()` (Haephestos persona generation)
- Plugin builder UI (BuildAction.tsx)

---

## Summary Table: All Mutation Paths

| **Location** | **Type** | **Function** | **State Modified** | **Scope** |
|---|---|---|---|---|
| install.sh (L1011+) | Shell | Direct CLI | `~/.claude/settings.json` | User |
| install-messaging.sh | Shell | Direct CLI | `~/.claude/settings.json` | User |
| scripts/agent-plugin.sh | Shell | cmd_plugin_* | `<agentDir>/.claude/settings.local.json` | Agent |
| role-plugin-service.ts (L1110) | Service | installPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |
| role-plugin-service.ts (L1153) | Service | uninstallPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |
| role-plugin-service.ts (L1176) | Service | autoAssignRolePluginForTitle() | Cascading | Agent |
| role-plugin-service.ts (L1245) | Service | syncRolePluginForTitle() | Cascading | Agent |
| role-plugin-service.ts (L1223) | Service | uninstallAllRolePlugins() | Cascading | Agent |
| role-plugin-service.ts (L1295) | Service | createPersona() | Agent dir + local marketplace | Agent + Local |
| role-plugin-service.ts (L1363) | Service | generatePluginFromToml() | Local marketplace + settings | Agent + Local |
| governance-service.ts (L60) | Service | setManagerRole() | Cascading via syncRolePluginForTitle() | Agent |
| cross-client-skill-service.ts | Service | convertSkill() | Non-Claude skill dirs | Agent |
| POST /api/agents/role-plugins/install | API | installPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |
| DELETE /api/agents/role-plugins/install | API | uninstallPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |
| POST /api/agents/{id}/local-plugins | API | Direct settings write | `<agentDir>/.claude/settings.local.json` | Agent |
| POST /api/settings/global-plugins | API | Direct settings write | `~/.claude/settings.json` | User |
| POST /api/settings/marketplaces | API | Direct CLI or settings write | `~/.claude/settings.json` | User |
| POST /api/agents/{id}/install-skills | API | convertSkill() | Non-Claude skill dirs | Agent |
| POST /api/teams/{id}/chief-of-staff | API | syncRolePluginForTitle() | Cascading | Agent |
| POST /api/governance/manager | API | setManagerRole() | Cascading | Agent |
| POST /api/agents/create-persona | API | createPersona() + generatePluginFromToml() | Cascading | Agent + Local |
| headless-router.ts (L2511) | Service | installPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |
| headless-router.ts (L2522) | Service | uninstallPluginLocally() | `<agentDir>/.claude/settings.local.json` | Agent |

---

## Centralization Recommendations

To centralize plugin state mutations, consider:

1. **Create a unified `PluginStateManager` service** that all paths route through:
   - Replace direct CLI execution with wrapper
   - Replace direct JSON writes with serialized setter functions
   - Implement audit logging

2. **Implement a single mutation queue**:
   - All `installPluginLocally()` calls → queue
   - All `uninstallPluginLocally()` calls → queue
   - All direct `settings.json` writes → queue
   - Process queue atomically with transactions

3. **Add hooks at critical points**:
   - Post-mutation validation
   - Conflict detection (e.g., MANAGER + CHIEF-OF-STAFF on same agent)
   - Cascading updates (role plugins → workspace reload)

4. **Consolidate CLI execution**:
   - Single `execPluginCommand()` function in `role-plugin-service.ts`
   - All shell scripts call through this function
   - All API routes call through this function

---

## Files to Monitor for Centralization

- `/services/role-plugin-service.ts` — Main orchestrator
- `/services/governance-service.ts` — Role assignment trigger
- `/app/api/agents/role-plugins/install/route.ts` — Primary API endpoint
- `/app/api/settings/marketplaces/route.ts` — User-scope marketplace management
- `/scripts/agent-plugin.sh` — CLI dispatcher
- `/install.sh` — Bootstrap installation

---

## Test Coverage Gaps

Currently **no automated tests** exist for:
- Plugin conflict resolution (MANAGER + COS auto-cleanup)
- Cascading uninstall from role changes
- Settings.json atomicity (concurrent requests)
- Local vs. user scope priority
- Marketplace registration and resolution

---

**End of Report**
