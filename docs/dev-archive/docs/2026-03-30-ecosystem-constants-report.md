# Ecosystem Constants Centralization Report

**Date:** 2026-03-30
**Task:** Create centralized constants file and update all source files to import from it.

## Files Created

| File | Purpose |
|------|---------|
| `lib/ecosystem-constants.ts` | Single source of truth for all marketplace URLs, plugin names, repo URLs, and ecosystem identifiers (TypeScript) |
| `scripts/ecosystem-config.sh` | Shell equivalent with the same constants as bash variables |

## TypeScript Files Updated

| File | Changes |
|------|---------|
| `services/role-plugin-service.ts` | Imports from ecosystem-constants: `MARKETPLACE_NAME`, `MARKETPLACE_REPO`, `LOCAL_MARKETPLACE_NAME`, `LOCAL_MARKETPLACE_DIR_NAME`, `PREDEFINED_ROLE_PLUGIN_NAMES`, `ROLE_PLUGIN_MAIN_AGENTS`, `PLUGIN_COMPATIBLE_TITLES`, `TITLE_PLUGIN_MAP`. Removed all 4 hardcoded maps (`MARKETPLACE_NAME`, `DEFAULT_ROLE_PLUGIN_NAMES`, `PREDEFINED_COMPATIBLE_TITLES`, `PREDEFINED_ROLE_PLUGINS`, `TITLE_PLUGIN_MAP`), rebuilt from imports. |
| `services/agent-local-config-service.ts` | Imports `LOCAL_MARKETPLACE_NAME`, `LOCAL_MARKETPLACE_DIR_NAME`. Replaced 2 hardcoded `'ai-maestro-local-agents-marketplace'` strings and 1 hardcoded `'role-plugins'` path segment. |
| `services/plugin-builder-service.ts` | Imports `MARKETPLACE_NAME`. Replaced 1 hardcoded `'ai-maestro-plugins'` string. |
| `components/agent-profile/RoleTab.tsx` | Imports `TITLE_PLUGIN_MAP` and `LOCAL_MARKETPLACE_NAME`. Replaced hardcoded 5-entry title-plugin map and 1 marketplace name comparison. |
| `types/agent-local-config.ts` | Updated comment to reference ecosystem-constants instead of hardcoding names. |
| `app/api/agents/role-plugins/sync-defaults/route.ts` | Updated comment to reference ecosystem-constants instead of hardcoded repo path. |

## Shell Scripts Updated

All scripts source `scripts/ecosystem-config.sh` (with fallback defaults via `${VAR:-default}` for robustness):

| Script | Changes |
|--------|---------|
| `install-messaging.sh` | Sources config. Replaced hardcoded `MARKETPLACE_REPO`, `PLUGIN_NAME`, and grep pattern. |
| `update-aimaestro.sh` | Sources config. Replaced 3 hardcoded marketplace/plugin references. |
| `verify-installation.sh` | Sources config. Replaced 1 hardcoded marketplace reference in warning message. |
| `update-messaging.sh` | Sources config. Replaced 3 hardcoded marketplace/plugin references. |
| `install.sh` | Sources config. Replaced 2 hardcoded marketplace/plugin references. |
| `scripts/remote-install.sh` | Inline defaults (runs before repo clone). Replaced 2 hardcoded references. |
| `install-agent-cli.sh` | Updated 1 comment to reference config file. |
| `install-doc-tools.sh` | Updated 1 comment to reference config file. |
| `install-graph-tools.sh` | Updated 1 comment to reference config file. |
| `install-memory-tools.sh` | Updated 1 comment to reference config file. |

## Verification

- `npx tsc --noEmit` passes with 0 new errors (1 pre-existing test error unrelated to this change)
- All shell scripts use `${VAR:-default}` pattern so they work even if ecosystem-config.sh is not available

## Constants Defined

### TypeScript (`lib/ecosystem-constants.ts`)

- `MARKETPLACE_REPO` = `'Emasoft/ai-maestro-plugins'`
- `MARKETPLACE_NAME` = `'ai-maestro-plugins'`
- `LOCAL_MARKETPLACE_NAME` = `'ai-maestro-local-agents-marketplace'`
- `LOCAL_MARKETPLACE_DIR_NAME` = `'role-plugins'`
- `MAIN_PLUGIN_NAME` = `'ai-maestro'`
- `AMP_PLUGIN_NAME` / `AMP_PLUGIN_REPO`
- `AID_PLUGIN_NAME` / `AID_PLUGIN_REPO`
- 6 `ROLE_PLUGIN_*` name constants
- `PREDEFINED_ROLE_PLUGIN_NAMES` (readonly tuple)
- `ROLE_PLUGIN_MAIN_AGENTS` (name -> main agent file map)
- `TITLE_PLUGIN_MAP` (title -> required plugin map)
- `PLUGIN_COMPATIBLE_TITLES` (plugin -> compatible titles map)
- `AI_MAESTRO_REPO` / `MARKETPLACE_REPO_URL`
- `rolePluginRepoUrl()` helper function

### Shell (`scripts/ecosystem-config.sh`)

Same constants as bash variables (sourced at top of each script).
