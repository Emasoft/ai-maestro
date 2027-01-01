# Ecosystem Constants Migration Audit

**Date:** 2026-03-30
**File:** `lib/ecosystem-constants.ts`
**Status:** ALL 8 issues FIXED — migration now complete

---

## 1. ecosystem-constants.ts — Correctness Verification

All constants verified correct:
- `MARKETPLACE_REPO = 'Emasoft/ai-maestro-plugins'` — correct org/repo
- `MARKETPLACE_NAME = 'ai-maestro-plugins'` — correct directory basename
- `LOCAL_MARKETPLACE_NAME = 'ai-maestro-local-agents-marketplace'` — correct
- `LOCAL_MARKETPLACE_DIR_NAME = 'role-plugins'` — correct
- `MAIN_PLUGIN_NAME = 'ai-maestro'` — correct
- `AMP_PLUGIN_REPO = 'https://github.com/Emasoft/claude-plugin.git'` — correct
- `AID_PLUGIN_REPO = 'https://github.com/Emasoft/agent-identity.git'` — correct
- All 6 role-plugin names correct
- `PREDEFINED_ROLE_PLUGIN_NAMES` array correct
- `ROLE_PLUGIN_MAIN_AGENTS` map correct
- `TITLE_PLUGIN_MAP` map correct (5 entries, no MEMBER/AUTONOMOUS)
- `PLUGIN_COMPATIBLE_TITLES` map correct (6 entries including PROGRAMMER→MEMBER)
- `AI_MAESTRO_REPO = 'https://github.com/23blocks-OS/ai-maestro'` — correct
- `rolePluginRepoUrl()` function — correct pattern
- No typos found in any URL or name

---

## 2. Files Already Migrated (using constants)

| File | What it imports |
|------|----------------|
| `services/role-plugin-service.ts` | MARKETPLACE_NAME, MARKETPLACE_REPO, LOCAL_MARKETPLACE_NAME, LOCAL_MARKETPLACE_DIR_NAME, PREDEFINED_ROLE_PLUGIN_NAMES, ROLE_PLUGIN_MAIN_AGENTS, PLUGIN_COMPATIBLE_TITLES, TITLE_PLUGIN_MAP |
| `services/plugin-builder-service.ts` | MARKETPLACE_NAME |
| `services/agent-local-config-service.ts` | LOCAL_MARKETPLACE_NAME, LOCAL_MARKETPLACE_DIR_NAME |
| `components/agent-profile/RoleTab.tsx` | TITLE_PLUGIN_MAP, LOCAL_MARKETPLACE_NAME |

---

## 3. Issues Found — Hardcoded Strings That Should Use Constants

### ISSUE 1: `components/AgentCreationWizard.tsx` lines 55-59
**Severity:** Medium
**Problem:** Hardcoded role-plugin name strings in `LOCKED_TITLE_PLUGINS` map.
```ts
const LOCKED_TITLE_PLUGINS: Partial<Record<AgentRole, string>> = {
  manager: 'ai-maestro-assistant-manager-agent',
  'chief-of-staff': 'ai-maestro-chief-of-staff',
  architect: 'ai-maestro-architect-agent',
  orchestrator: 'ai-maestro-orchestrator-agent',
  integrator: 'ai-maestro-integrator-agent',
}
```
**Fix:** Import `TITLE_PLUGIN_MAP` from ecosystem-constants, derive via lower-cased keys like RoleTab.tsx does.

### ISSUE 2: `components/governance/TitleAssignmentDialog.tsx` lines 225-231
**Severity:** Medium
**Problem:** Hardcoded `TITLE_PLUGIN_MAP` duplicating ecosystem-constants values.
```ts
const TITLE_PLUGIN_MAP: Record<string, string> = {
    'manager': 'ai-maestro-assistant-manager-agent',
    ...
}
```
**Fix:** Import `TITLE_PLUGIN_MAP` from `@/lib/ecosystem-constants` and derive with lower-cased keys.

### ISSUE 3: `components/AgentProfilePanel.tsx` lines 40-46
**Severity:** Medium
**Problem:** Hardcoded `TITLE_PLUGIN_MAP` duplicating ecosystem-constants values.
```ts
const TITLE_PLUGIN_MAP: Record<string, string> = {
  'manager': 'ai-maestro-assistant-manager-agent',
  ...
}
```
**Fix:** Import from `@/lib/ecosystem-constants` like `RoleTab.tsx` already does.

### ISSUE 4: `components/AgentProfilePanel.tsx` line 323
**Severity:** Low
**Problem:** Hardcoded `'ai-maestro-programmer-agent'` string for "custom" badge check.
```ts
config.rolePlugin.name !== 'ai-maestro-programmer-agent'
```
**Fix:** Import `ROLE_PLUGIN_PROGRAMMER` from `@/lib/ecosystem-constants`.

### ISSUE 5: `components/agent-profile/RolePluginModal.tsx` lines 20-31
**Severity:** Medium
**Problem:** Hardcoded `DEFAULT_PROGRAMMER_PLUGIN` and `TITLE_LOCKED_PLUGINS` set with literal strings.
```ts
const DEFAULT_PROGRAMMER_PLUGIN = 'ai-maestro-programmer-agent'
const TITLE_LOCKED_PLUGINS = new Set([
  'ai-maestro-assistant-manager-agent',
  'ai-maestro-chief-of-staff',
  ...
])
```
**Fix:** Import `ROLE_PLUGIN_PROGRAMMER` and `PREDEFINED_ROLE_PLUGIN_NAMES` from ecosystem-constants.

### ISSUE 6: `hooks/useGovernance.ts` line 323
**Severity:** Low
**Problem:** Hardcoded `'ai-maestro-programmer-agent'` as default plugin on team join.
```ts
body: JSON.stringify({ pluginName: 'ai-maestro-programmer-agent', agentDir: workDir }),
```
**Fix:** Import `ROLE_PLUGIN_PROGRAMMER` from `@/lib/ecosystem-constants`.

### ISSUE 7: `services/cross-client-skill-service.ts` line 21
**Severity:** Low
**Problem:** Hardcoded skill repo URL that should be in ecosystem-constants.
```ts
const SKILL_REPO = 'https://github.com/Emasoft/ai-maestro-plugin.git'
```
**Fix:** Add `SKILL_PLUGIN_REPO` to ecosystem-constants and import it here.

### ISSUE 8: `app/api/settings/marketplaces/route.ts` line 38
**Severity:** Low
**Problem:** Hardcoded old marketplace name `'ai-maestro-local-roles-marketplace'` in exclusion list.
```ts
const EXCLUDED_MARKETPLACES = ['ai-maestro-local-roles-marketplace']
```
**Fix:** This is a legacy name (different from `LOCAL_MARKETPLACE_NAME` which is `ai-maestro-local-agents-marketplace`). If this is intentional for backward compat, add it as a constant to ecosystem-constants. If it's stale, it should be `LOCAL_MARKETPLACE_NAME` instead.

---

## 4. Files NOT Needing Constants (Verified OK)

| File | Why it's fine |
|------|---------------|
| `services/groups-service.ts` | No marketplace/plugin strings — pure group CRUD logic |
| `services/headless-router.ts` | No hardcoded marketplace/plugin strings — just service imports and routing |
| `components/settings/GlobalElementsSection.tsx` | Uses `'ai-maestro'` as a plugin filter string matching the `MAIN_PLUGIN_NAME` constant but this is UI filtering logic referencing the `sourcePlugin` field — acceptable since it matches `MAIN_PLUGIN_NAME` |
| `components/settings/HelpSection.tsx`, `AboutSection.tsx`, `VersionChecker.tsx`, onboarding guides | Use `23blocks-OS/ai-maestro` in UI links/URLs — these are display-only href strings. Could use `AI_MAESTRO_REPO` but the benefit is marginal for JSX href attributes |
| `services/role-plugin-service.ts` lines 868-873 | Hardcoded description strings in `predefinedDescriptions` map — these are display text keyed by plugin name, not identifiers. The keys match `PREDEFINED_ROLE_PLUGIN_NAMES` values at runtime already |

---

## 5. Circular Dependency Check

No circular dependencies detected. The import graph is:
```
lib/ecosystem-constants.ts (leaf — imports nothing from project)
  ← services/role-plugin-service.ts
  ← services/plugin-builder-service.ts
  ← services/agent-local-config-service.ts
  ← components/agent-profile/RoleTab.tsx
```
All imports are one-directional from consumers to the constants file.

---

## Summary

- **Constants file:** Correct, complete, no typos. Added `SKILL_PLUGIN_REPO` constant for cross-client skill repo.
- **Originally migrated files:** 4 (role-plugin-service, plugin-builder-service, agent-local-config-service, RoleTab)
- **Newly migrated files:** 6 files, all 8 issues fixed:
  1. `components/AgentCreationWizard.tsx` — now derives `LOCKED_TITLE_PLUGINS` from `ECOSYSTEM_TITLE_MAP`
  2. `components/governance/TitleAssignmentDialog.tsx` — now derives `TITLE_PLUGIN_MAP` from `ECOSYSTEM_TITLE_MAP`
  3. `components/AgentProfilePanel.tsx` — now derives `TITLE_PLUGIN_MAP` from `ECOSYSTEM_TITLE_MAP`, uses `ROLE_PLUGIN_PROGRAMMER`
  4. `components/agent-profile/RolePluginModal.tsx` — now uses `ROLE_PLUGIN_PROGRAMMER` and `PREDEFINED_ROLE_PLUGIN_NAMES`
  5. `hooks/useGovernance.ts` — now uses `ROLE_PLUGIN_PROGRAMMER` for default plugin on team join
  6. `services/cross-client-skill-service.ts` — now uses `SKILL_PLUGIN_REPO` from ecosystem-constants
  7. `app/api/settings/marketplaces/route.ts` — now uses `LOCAL_MARKETPLACE_NAME` + legacy name in exclusion list
- **Circular deps:** None
- **groups-service.ts:** No constants needed
- **headless-router.ts:** No constants needed
- **TypeScript:** All edits pass `tsc --noEmit` (only pre-existing test error unrelated to changes)
