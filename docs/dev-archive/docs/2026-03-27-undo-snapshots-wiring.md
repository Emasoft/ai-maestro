# Transactional Undo Snapshots — 4 Endpoint Wiring

**Date:** 2026-03-27

## Summary

Added `beginTransaction`/`commitTransaction`/`discardTransaction` wrappers to 4 mutation endpoints, following the existing pattern from `global-plugins/route.ts` and `agents/[id]/route.ts`.

## Files Modified

### 1. `app/api/agents/[id]/local-plugins/route.ts` — POST handler
- Wraps settings.local.json mutation with `configFiles: { settings_local: settingsPath }`
- Operation: `plugin:enable` / `plugin:disable`, scope: `local`

### 2. `app/api/agents/[id]/remove-element/route.ts` — POST handler
- Refactored: validation/path-resolution extracted into first switch (pre-snapshot), actual deletion in second switch (post-snapshot)
- Wraps file/dir deletions with `elements` + `elementManifest`
- Maps elementType to ManifestEntry type: skill→skill_dir, agent→agent_file, rule→rule_file, command→command_file, outputStyle→output_style
- MCP removal (CLI-based) gets a transaction but no element snapshot (no filesystem path to capture)
- Operation: `element:remove`, scope: `local`

### 3. `app/api/agents/role-plugins/install/route.ts` — POST and DELETE handlers
- POST: Snapshots settings.local.json + plugin cache dir before install. Operation: `plugin:install`
- DELETE: Snapshots settings.local.json + plugin cache dir before uninstall. Operation: `plugin:uninstall`
- Both use scope: `local`, `existed_before` reflects actual existence check

### 4. `app/api/settings/marketplaces/route.ts` — 5 mutating actions
- **handleInstall**: Snapshots settings.json + plugin cache dir. Discard on remote/unknown errors, commit on success (including stale-cleanup retry path). Operation: `plugin:install`
- **handleUninstall**: Snapshots settings.json + plugin cache dir. Wraps entire CLI+fallback logic. Operation: `plugin:uninstall`
- **handleDeleteMarketplace**: Snapshots settings.json + clone dir + cache dir (if they exist). Both use ManifestEntry type `cache_dir`. Operation: `marketplace:delete`
- **handleAddMarketplace**: Snapshots settings.json (no element dirs — they're created by CLI). Discard on CLI failure/409. Operation: `marketplace:add`
- **remove-element action**: Snapshots target file/dir before deletion. Maps elementType→ManifestEntry type. MCP (CLI-based) gets transaction but no element snapshot. Operation: `element:remove`

## Build Result
`yarn build` passes cleanly with zero errors.
