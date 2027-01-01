# Quick Reference: Plugin State Mutation Locations

## Direct File Paths for All Mutation Points

### CLI Invocations (Direct `claude plugin` Commands)
```
~/ai-maestro/install.sh                           (lines ~1000-1050)
~/ai-maestro/install-messaging.sh                 (lines ~150-170)
~/ai-maestro/scripts/agent-plugin.sh              (lines ~30-265)
```

### Service Functions (TypeScript Wrappers)
```
~/ai-maestro/services/role-plugin-service.ts
  ├─ installPluginLocally()              (lines 1110-1165)
  ├─ uninstallPluginLocally()            (lines 1153-1174)
  ├─ autoAssignRolePluginForTitle()      (lines 1176-1216)
  ├─ syncRolePluginForTitle()            (lines 1245-1274)
  ├─ uninstallAllRolePlugins()           (lines 1223-1227)
  ├─ createPersona()                     (lines 1295-1355)
  └─ generatePluginFromToml()            (lines 1363-1430)

~/ai-maestro/services/governance-service.ts
  └─ setManagerRole()                    (lines 60-130)

~/ai-maestro/services/cross-client-skill-service.ts
  └─ convertSkill()

~/ai-maestro/services/headless-router.ts
  ├─ routes/handler[224] (install)       (lines 2511-2521)
  └─ routes/handler[225] (uninstall)     (lines 2522-2530)
```

### API Routes (HTTP Endpoints)
```
~/ai-maestro/app/api/agents/role-plugins/install/route.ts
  ├─ POST   installPluginLocally()       (lines 16-49)
  └─ DELETE uninstallPluginLocally()     (lines 51-81)

~/ai-maestro/app/api/agents/[id]/local-plugins/route.ts
  └─ POST   toggle enabled state         (entire file)

~/ai-maestro/app/api/settings/global-plugins/route.ts
  ├─ GET    list enabled plugins
  └─ POST   toggle enabled state

~/ai-maestro/app/api/settings/marketplaces/route.ts
  └─ POST   install/uninstall/enable/disable/add-marketplace

~/ai-maestro/app/api/settings/global-elements/route.ts
  └─ GET    list elements from enabled plugins (read-only)

~/ai-maestro/app/api/agents/[id]/install-skills/route.ts
  └─ POST   convertSkill() for non-Claude clients

~/ai-maestro/app/api/teams/[id]/chief-of-staff/route.ts
  └─ POST   syncRolePluginForTitle() (cascading)

~/ai-maestro/app/api/governance/manager/route.ts
  └─ POST   setManagerRole() (cascading)

~/ai-maestro/app/api/agents/create-persona/route.ts
  └─ POST   createPersona() + generatePluginFromToml() (cascading)
```

### UI Components (Client-Side Triggers)
```
~/ai-maestro/components/agent-profile/PluginsTab.tsx
  ├─ Install button
  ├─ Uninstall button
  └─ Toggle enable/disable

~/ai-maestro/components/settings/MarketplaceManager.tsx
  ├─ Install plugin
  ├─ Uninstall plugin
  └─ Toggle enabled

~/ai-maestro/components/settings/GlobalElementsSection.tsx
  └─ Read-only display

~/ai-maestro/components/plugin-builder/BuildAction.tsx
  └─ Build & Install button

~/ai-maestro/components/governance/TitleAssignmentDialog.tsx
  ├─ Assign MANAGER
  └─ Assign CHIEF-OF-STAFF
```

### Settings Files (Direct State Storage)
```
~/.claude/settings.json                          (user-scope plugins)
~/.claude/settings.local.json                    (project-scope marketplace registration)
<agentDir>/.claude/settings.local.json           (agent-local enabled plugins)
~/agents/role-plugins/                           (local plugin marketplace directory)
~/.claude/plugins/cache/                         (plugin cache - auto-managed by Claude CLI)
```

---

## Critical Mutation Points by Category

### Category 1: Role-Plugin Installation (Most Critical)
1. **POST /api/agents/role-plugins/install** → `installPluginLocally()`
2. **auto-install on MANAGER assignment** → `setManagerRole()` → `syncRolePluginForTitle()`
3. **auto-install on CHIEF-OF-STAFF assignment** → `POST /api/teams/[id]/chief-of-staff`
4. **persona auto-install** → `POST /api/agents/create-persona`

### Category 2: Role-Plugin Uninstallation
1. **DELETE /api/agents/role-plugins/install** → `uninstallPluginLocally()`
2. **auto-uninstall on title removal** → `syncRolePluginForTitle()`
3. **bulk uninstall** → `uninstallAllRolePlugins()`

### Category 3: User-Scope Plugin Management
1. **POST /api/settings/marketplaces** (action: install/uninstall/enable/disable)
2. **POST /api/settings/global-plugins** (enable/disable existing)
3. **claude plugin install ... --scope user** (direct CLI in install.sh)

### Category 4: Agent-Local Plugin Management
1. **POST /api/agents/{id}/local-plugins** (enable/disable)
2. **scripts/agent-plugin.sh** (cmd_plugin_install, cmd_plugin_uninstall, etc.)
3. **claude plugin install/uninstall ... --scope local** (direct CLI)

### Category 5: Non-Claude Skill Conversion
1. **POST /api/agents/{id}/install-skills** → `convertSkill()`

---

## Call Graph: Critical Paths

### Path 1: Governance Title Assignment → Plugin Sync
```
POST /api/governance/manager
  └─ setManagerRole(managerId)
      └─ syncRolePluginForTitle(managerId, "manager")
          └─ autoAssignRolePluginForTitle(managerId, "manager")
              ├─ uninstallPluginLocally() [conflict cleanup]
              └─ installPluginLocally() [install MANAGER plugin]
```

### Path 2: COS Assignment → Plugin Sync
```
POST /api/teams/{id}/chief-of-staff
  └─ syncRolePluginForTitle(agentId, "chief-of-staff")
      └─ autoAssignRolePluginForTitle(agentId, "chief-of-staff")
          ├─ uninstallPluginLocally() [conflict cleanup]
          └─ installPluginLocally() [install COS plugin]
```

### Path 3: Persona Creation → Plugin Auto-Install
```
POST /api/agents/create-persona
  ├─ createPersona(agentId, pluginName, marketplace)
  │   └─ installPluginLocally(pluginName, agentDir, marketplace)
  └─ generatePluginFromToml() [if .agent.toml provided]
      ├─ Writes plugin files to ~/agents/role-plugins/
      ├─ Registers marketplace in settings
      └─ installPluginLocally() [install generated plugin]
```

### Path 4: Bootstrap Installation → Marketplace + Plugins
```
install.sh
  ├─ claude plugin marketplace add [multiple]
  ├─ claude plugin install ai-maestro-plugin --scope user
  └─ claude plugin install [other plugins] --scope user
```

---

## Settings Keys Modified

### ~/.claude/settings.json (User Scope)
```
{
  "enabledPlugins": {
    "pluginName@marketplace": true/false,
    ...
  },
  "marketplaces": [
    { "name": "...", "source": {...}, ... },
    ...
  ],
  "extraKnownMarketplaces": {
    "marketplace-name": { "source": {...}, ... },
    ...
  }
}
```

### ~/.claude/settings.local.json (Project Scope)
```
{
  "enabledPlugins": {
    "pluginName@marketplace": true/false,
    ...
  },
  "extraKnownMarketplaces": {
    "ai-maestro-local-roles-marketplace": {
      "source": { "repo": "file://~/agents/role-plugins" }
    },
    ...
  }
}
```

### <agentDir>/.claude/settings.local.json (Agent Scope)
```
{
  "enabledPlugins": {
    "pluginName@marketplace": true/false,
    ...
  }
}
```

---

## Summary Statistics

- **Total Direct Mutation Locations: 23**
- **Service Functions: 7** (role-plugin-service.ts)
- **API Routes: 9** (dedicated route files)
- **CLI Invocations: 3** (shell scripts)
- **UI Components: 5** (triggering APIs)
- **Internal Service Handlers: 2** (headless-router.ts)
- **Supporting Service Functions: 2** (governance, cross-client)

**Total Lines of Code Involved: ~2,500+ lines**

**Most Critical Mutation Point:** `syncRolePluginForTitle()` (called by 2 major API routes)

---

End of Quick Reference
