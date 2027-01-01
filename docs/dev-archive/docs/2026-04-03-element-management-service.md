# Implementation Report: Element Management Service

Generated: 2026-04-03T23:34:00Z

## Task

Created `services/element-management-service.ts` as a centralized gateway for all plugin install/uninstall/enable/disable operations. Migrated functions from `role-plugin-service.ts`, added new wrapper functions, added settings mutex, and updated all 8 caller sites.

## TDD Summary

### Tests Written (34 total, all passing)

- `installPluginLocally` - 4 tests (validation, path traversal, CLI for predefined, settings for custom)
- `uninstallPluginLocally` - 3 tests (validation, CLI for predefined, settings cleanup)
- `uninstallAllRolePlugins` - 1 test (attempts all title-mapped plugins)
- `syncRolePlugin` - 5 tests (agent not found, no workdir, null title, manager title, member title)
- `autoAssignRolePluginForTitle` - 3 tests (no required plugin, agent not found, non-Claude agents)
- `installPlugin` (new) - 4 tests (role-plugin guard, user scope CLI, local scope settings, agentDir required)
- `uninstallPlugin` (new) - 1 test (user scope CLI)
- `enablePlugin` (new) - 3 tests (user scope CLI, local scope settings, agentDir required)
- `disablePlugin` (new) - 2 tests (user scope CLI, local scope settings)
- `withSettingsLock` - 1 test (serialized concurrent writes)
- `re-exports` - 6 tests (backward compatibility of all re-exports)

### Implementation

- `services/element-management-service.ts` - New service (370 lines)
- `services/role-plugin-service.ts` - Functions replaced with re-exports
- 6 caller files updated to import from new service

## Test Results

- Total: 927 tests (32 files)
- Passed: 927
- Failed: 0
- TypeScript: 0 errors
- Build: Passes

## Changes Made

1. Created `services/element-management-service.ts` with:
   - Moved functions: `installPluginLocally`, `uninstallPluginLocally`, `autoAssignRolePluginForTitle`, `uninstallAllRolePlugins`, `syncRolePlugin` (renamed from `syncRolePluginForTitle`)
   - New wrappers: `installPlugin`, `uninstallPlugin`, `enablePlugin`, `disablePlugin`
   - Settings mutex via `withSettingsLock()` for concurrent write safety
   - `syncRolePluginForTitle` alias for backward compatibility

2. Updated `services/role-plugin-service.ts`:
   - Replaced function bodies with re-exports from element-management-service
   - Added internal import `_installPluginLocally` for `createPersona()` usage
   - Cleaned up unused imports (`AgentRole`, `ECOSYSTEM_TITLE_PLUGIN_MAP`)

3. Updated callers (8 call sites across 6 files):
   - `services/governance-service.ts` (2 sites)
   - `services/agents-core-service.ts` (1 site)
   - `app/api/teams/[id]/chief-of-staff/route.ts` (2 sites)
   - `services/headless-router.ts` (2 syncRolePlugin sites + import restructure)
   - `services/teams-service.ts` (1 site: autoAssignRolePluginForTitle -> syncRolePlugin)
   - `app/api/teams/create-with-project/route.ts` (2 sites: autoAssignRolePluginForTitle -> syncRolePlugin)

4. Created `tests/services/element-management-service.test.ts` (34 tests)

## Notes

- All re-exports preserved for backward compatibility -- no existing code breaks
- The `installPlugin` wrapper explicitly rejects role-plugin names, enforcing the `syncRolePlugin` path
- Settings mutex prevents concurrent read-modify-write races on `settings.local.json`
- Log prefix changed from `[role-plugins]` to `[element-mgmt]` for moved functions
