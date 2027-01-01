# Settings Page — Non-Read-Only Action Mutation Map

**Date:** 2026-03-27
**Scope:** All non-read-only actions in the Settings > Claude Plugins & Skills Explorer pages

---

## Pages Audited

| Page / Tab | Component | Source File |
|-----------|-----------|-------------|
| Settings > Claude Plugins > Elements | `GlobalElementsSection` | `~/ai-maestro/components/settings/GlobalElementsSection.tsx` |
| Settings > Claude Plugins > Plugins | `GlobalElementsSection` | (same file, `activeTab === 'plugins'` branch) |
| Settings > Claude Plugins > Marketplaces | `MarketplaceManager` | `~/ai-maestro/components/settings/MarketplaceManager.tsx` |
| Settings > Skills Explorer | `MarketplaceSection` | `~/ai-maestro/components/settings/MarketplaceSection.tsx` |
| Settings > Skills Explorer (modal) | `SkillDetailModal` | `~/ai-maestro/components/marketplace/SkillDetailModal.tsx` |
| Settings (top-level undo/redo) | `SettingsPageInner` | `~/ai-maestro/app/settings/page.tsx` |

---

## API Route Backend

All marketplace/plugin/element mutations go through a single API route:

**`POST /api/settings/marketplaces`** — `~/ai-maestro/app/api/settings/marketplaces/route.ts`

The route dispatches on `body.action`. Each mutating action creates a transactional snapshot via `beginTransaction()` from `@/lib/config-transaction` for undo support.

Key filesystem constants:
- `SETTINGS_PATH` = `~/.claude/settings.json`
- `CACHE_DIR` = `~/.claude/plugins/cache/`
- `MARKETPLACES_DIR` = `~/.claude/plugins/marketplaces/`

---

## Non-Read-Only Actions

### 1. Toggle Plugin (Enable/Disable)

| Field | Value |
|-------|-------|
| **Action name** | Enable plugin / Disable plugin |
| **Component** | `GlobalElementsSection` (Plugins tab toggle switch) + `MarketplaceManager` (per-plugin toggle) |
| **Handler** | `GlobalElementsSection.togglePlugin()` → `POST /api/settings/marketplaces { action: 'enable' \| 'disable', pluginKey }` |
| **Handler** | `MarketplaceManager.handleToggle()` → same endpoint |
| **API handler** | `handleEnable()` / `handleDisable()` in route.ts |
| **Files modified** | `~/.claude/settings.json` (enabledPlugins key) — via `claude plugin enable/disable "<key>" --scope user` |
| **Undo support** | No transactional snapshot (CLI-only, relies on reverse toggle) |
| **Guard: ai-maestro locked** | `GlobalElementsSection`: `plugin.name !== 'ai-maestro'` check hides the toggle for the core plugin. `MarketplaceManager`: no such guard (core plugin CAN be toggled from Marketplaces tab). |
| **Undo dependency guards** | Plugin must exist in `~/.claude/settings.json` `enabledPlugins`. Toggle is a symmetric idempotent operation (enable ↔ disable). |

---

### 2. Install Plugin

| Field | Value |
|-------|-------|
| **Action name** | Install plugin |
| **Component** | `MarketplaceManager` (Install button on uninstalled plugins) |
| **Handler** | `MarketplaceManager.executeAction('install', { pluginKey })` → `POST /api/settings/marketplaces { action: 'install', pluginKey }` |
| **API handler** | `handleInstall()` in route.ts |
| **Files modified** | (1) `~/.claude/plugins/cache/<marketplace>/<plugin>/` — plugin cache dir created by `claude plugin install --scope user` (2) `~/.claude/settings.json` — `enabledPlugins` entry added (3) On stale cleanup retry: deletes old cache dirs + removes old `enabledPlugins` keys before retry |
| **Transactional undo** | Yes — `beginTransaction()` snapshots `settings.json` + cache dir before install. `commitTransaction()` on success, `discardTransaction()` on failure. |
| **Undo dependency guards** | Marketplace must be registered. Plugin must exist in marketplace's `marketplace.json`. Undo restores `settings.json` + removes cache dir. |

---

### 3. Uninstall Plugin

| Field | Value |
|-------|-------|
| **Action name** | Uninstall plugin |
| **Component** | `MarketplaceManager` (Trash2 icon per installed plugin, with confirmation dialog) |
| **Handler** | `MarketplaceManager` → `setConfirmAction({ action: 'uninstall', ... })` → on confirm: `executeAction('uninstall', { pluginKey })` → `POST /api/settings/marketplaces { action: 'uninstall', pluginKey }` |
| **API handler** | `handleUninstall()` in route.ts |
| **Files modified** | (1) `~/.claude/plugins/cache/<marketplace>/<plugin>/` — deleted via `claude plugin uninstall --scope user` or manual `rm -rf` (2) `~/.claude/settings.json` — `enabledPlugins` entry removed (3) On stale cleanup: also tries alternate key formats for cache/settings removal |
| **Transactional undo** | Yes — snapshots `settings.json` + cache dir before uninstall |
| **Confirmation** | Yes — confirmation dialog: "Uninstall X? This operation is not reversible." |
| **Undo dependency guards** | Plugin cache dir must exist for undo restore. If marketplace is also deleted, undo cannot fully restore (cache dir gone + marketplace clone dir gone). |

---

### 4. Update Plugin

| Field | Value |
|-------|-------|
| **Action name** | Update plugin |
| **Component** | `MarketplaceManager` (RefreshCw icon per installed plugin, with confirmation dialog) |
| **Handler** | `MarketplaceManager` → `setConfirmAction({ action: 'update', ... })` → on confirm: `executeAction('update', { pluginKey })` → `POST /api/settings/marketplaces { action: 'update', pluginKey }` |
| **API handler** | `handleUpdate()` in route.ts |
| **Files modified** | `~/.claude/plugins/cache/<marketplace>/<plugin>/` — re-copied from marketplace via `claude plugin update "<key>" --scope user` |
| **Transactional undo** | No — update has no `beginTransaction()` call |
| **Confirmation** | Yes — "Update X? This will re-copy from the marketplace." |
| **Undo dependency guards** | Marketplace must still be registered. Plugin must exist in marketplace. No transactional rollback available. |

---

### 5. Add Marketplace

| Field | Value |
|-------|-------|
| **Action name** | Add marketplace from GitHub URL |
| **Component** | `MarketplaceManager` (text input + "Add" button at top of Marketplaces tab) |
| **Handler** | `MarketplaceManager.handleAddMarketplace()` → `POST /api/settings/marketplaces { action: 'add-marketplace', url }` |
| **API handler** | `handleAddMarketplace()` in route.ts |
| **Files modified** | (1) `~/.claude/plugins/marketplaces/<repo-name>/` — cloned from GitHub via `claude plugin marketplace add "<owner/repo>" --scope user` (2) `~/.claude/settings.json` — `extraKnownMarketplaces` entry added |
| **Transactional undo** | Yes — snapshots `settings.json` before add |
| **Undo dependency guards** | Undo removes `extraKnownMarketplaces` entry from settings. Does NOT remove the cloned directory (clone dir snapshot not captured in elements array — only settings.json is snapshotted). Partial undo. |

---

### 6. Delete Marketplace

| Field | Value |
|-------|-------|
| **Action name** | Delete marketplace |
| **Component** | `MarketplaceManager` (Trash2 icon per marketplace, with confirmation dialog) |
| **Handler** | `MarketplaceManager` → `setConfirmAction({ action: 'delete-marketplace', target: mkt.name, ... })` → on confirm: `executeAction('delete-marketplace', { marketplaceName })` |
| **API handler** | `handleDeleteMarketplace()` in route.ts |
| **Files modified** | (1) CLI: `claude plugin marketplace remove "<name>"` (2) `~/.claude/plugins/marketplaces/<name>/` — clone dir deleted (3) `~/.claude/plugins/cache/<name>/` — all cached plugins for this marketplace deleted (4) `~/.claude/settings.json` — `extraKnownMarketplaces[name]` removed + all `enabledPlugins` entries with `@<name>` suffix removed |
| **Transactional undo** | Yes — snapshots `settings.json` + clone dir + cache dir before delete |
| **Confirmation** | Yes — "Delete marketplace X? This will uninstall all its plugins and remove the marketplace. This operation is not reversible." |
| **Undo dependency guards** | Full undo available only if transaction snapshot is intact. Restores clone dir + cache dir + settings. If snapshot is corrupted or too old, undo fails. |

---

### 7. Update Marketplace (Git Pull)

| Field | Value |
|-------|-------|
| **Action name** | Update marketplace |
| **Component** | `MarketplaceManager` (RefreshCw icon per marketplace header + "Update All" button at top) |
| **Handler** | Individual: `executeAction('update-marketplace', { marketplaceName })`. All: iterates all marketplaces calling same action. |
| **API handler** | `handleUpdateMarketplace()` in route.ts |
| **Files modified** | `~/.claude/plugins/marketplaces/<name>/` — git pull via `claude plugin marketplace update "<name>"`. Invalidates version check cache. |
| **Transactional undo** | No — git pull is not transactioned |
| **Undo dependency guards** | None. Git reflog is the only recovery mechanism for the marketplace directory. |

---

### 8. Remove Standalone Element

| Field | Value |
|-------|-------|
| **Action name** | Remove standalone element (skill, rule, agent, MCP, output style) |
| **Component** | `GlobalElementsSection` (Elements tab — Trash2 icon on standalone elements only) |
| **Handler** | Click Trash2 → `setConfirmRemove(...)` → on confirm: `POST /api/settings/marketplaces { action: 'remove-element', elementName, elementType, elementPath }` |
| **API handler** | Inline in POST handler, route.ts lines 559-648 |
| **Files modified per type** | |
| - `mcp` | `claude mcp remove "<name>" --scope user` → removes from `~/.claude/settings.json` MCP section |
| - `skill` | `rm -rf ~/.claude/skills/<name>/` |
| - `rule` | `rm ~/.claude/rules/<name>.md` (or custom path) |
| - `agent` | `rm ~/.claude/agents/<name>.md` (or custom path) |
| - `outputStyle` | `rm <elementPath>` |
| - `lsp` | **Blocked** — returns 400 "LSP servers can only be managed through their parent plugin" |
| - `hook` | **Excluded from UI** — Trash2 button not shown for hooks |
| **Transactional undo** | Yes — snapshots the element file/dir before deletion |
| **Confirmation** | Yes — modal: "Remove X? This operation is not reversible. The element will be permanently deleted." |
| **Undo dependency guards** | Element must exist on disk. For MCP: undo re-adds the entry to settings.json. For files: undo restores from tar archive. |

---

### 9. Install Skill Globally (Skills Explorer)

| Field | Value |
|-------|-------|
| **Action name** | Install skill globally at user scope |
| **Component** | `MarketplaceSection` (Skills Explorer — "Add" button per skill via `SkillBrowser` callback) + `SkillDetailModal` ("Add Globally" button) |
| **Handler** | `MarketplaceSection.handleInstall()` → `POST /api/settings/global-elements/install-skill { id, name, source }` |
| **API endpoint** | **Does not exist!** The endpoint `/api/settings/global-elements/install-skill` has no route file (Glob search returned no results). Only `/api/agents/[id]/install-skills/route.ts` exists (per-agent scope, not global). |
| **Files modified** | Intended: `~/.claude/skills/<name>/` — skill directory copied to user scope. **Currently broken** — API returns 404. |
| **Transactional undo** | Unknown — endpoint does not exist |
| **Undo dependency guards** | N/A |

---

### 10. Undo / Redo (Global)

| Field | Value |
|-------|-------|
| **Action name** | Undo / Redo configuration changes |
| **Component** | `SettingsPageInner` (top-right Undo2/Redo2 buttons) |
| **Handler** | `useConfigUndoRedo()` hook → `POST /api/config/undo` or `POST /api/config/redo` |
| **API endpoints** | `~/ai-maestro/app/api/config/undo/route.ts` + `.../undo-status/route.ts` |
| **Files modified** | Restores/replays transactional snapshots. Can modify: `~/.claude/settings.json`, `~/.claude/plugins/cache/*/`, `~/.claude/skills/*/`, `~/.claude/rules/*.md`, `~/.claude/agents/*.md`, `~/.claude/plugins/marketplaces/*/` — any path captured by `beginTransaction()`. |
| **Undo dependency guards** | Snapshot SQLite database must be intact (`@/lib/config-transaction`). Stale snapshots may reference paths that no longer exist. |

---

### 11. Check Updates (Read + Cache Write)

| Field | Value |
|-------|-------|
| **Action name** | Check for marketplace/plugin updates |
| **Component** | `MarketplaceManager` (auto-triggered on marketplace expand) |
| **Handler** | `MarketplaceManager.checkUpdates()` → `POST /api/settings/marketplaces { action: 'check-updates', marketplaceName, force }` |
| **API handler** | `handleCheckUpdates()` in route.ts |
| **Files modified** | None on disk — uses in-memory 5-minute cache (`UPDATE_CHECK_CACHE`). Reads from GitHub raw URL. |
| **Side effects** | Updates `marketplaces` state in UI (syncs `plugin.outdated` flags from remote). |

---

### 12. Security Check

| Field | Value |
|-------|-------|
| **Action name** | Security check on plugin |
| **Component** | `MarketplaceManager` (Shield icon per installed plugin) |
| **Handler** | Inline async onClick → `POST /api/settings/marketplaces { action: 'security-check', pluginKey }` |
| **API handler** | `handleSecurityCheck()` in route.ts (calls CPV audit) |
| **Files modified** | None — read-only analysis. Results displayed in modal. |

---

### 13. MCP Tools Discovery

| Field | Value |
|-------|-------|
| **Action name** | Discover MCP server tools |
| **Component** | `GlobalElementsSection` (Elements tab — "Discover Tools" button on MCP elements) |
| **Handler** | `POST /api/settings/mcp-discover { configPath, serverName }` |
| **API endpoint** | `~/ai-maestro/app/api/settings/mcp-discover/route.ts` |
| **Files modified** | None — spawns the MCP server temporarily, queries its tool list, then shuts down. Results cached in React state. |

---

## Summary Table

| # | Action | Component | API Action | Destructive | Confirmation | Transactional Undo |
|---|--------|-----------|------------|:-----------:|:------------:|:------------------:|
| 1 | Toggle plugin | GlobalElementsSection + MarketplaceManager | `enable` / `disable` | No | No | No |
| 2 | Install plugin | MarketplaceManager | `install` | No | No | Yes |
| 3 | Uninstall plugin | MarketplaceManager | `uninstall` | **Yes** | **Yes** | Yes |
| 4 | Update plugin | MarketplaceManager | `update` | Partial | **Yes** | **No** |
| 5 | Add marketplace | MarketplaceManager | `add-marketplace` | No | No | Partial (settings only) |
| 6 | Delete marketplace | MarketplaceManager | `delete-marketplace` | **Yes** | **Yes** | Yes |
| 7 | Update marketplace | MarketplaceManager | `update-marketplace` | Partial | No | **No** |
| 8 | Remove element | GlobalElementsSection | `remove-element` | **Yes** | **Yes** | Yes |
| 9 | Install skill globally | MarketplaceSection + SkillDetailModal | `install-skill` | No | No | **BROKEN (404)** |
| 10 | Undo / Redo | SettingsPageInner | `undo` / `redo` | Varies | No | N/A (is the undo) |
| 11 | Check updates | MarketplaceManager | `check-updates` | No | No | N/A (read-only) |
| 12 | Security check | MarketplaceManager | `security-check` | No | No | N/A (read-only) |
| 13 | MCP discover | GlobalElementsSection | `mcp-discover` | No | No | N/A (read-only) |

---

## Issues Found

1. **BROKEN ENDPOINT**: `POST /api/settings/global-elements/install-skill` does not exist. The Skills Explorer page (`MarketplaceSection.tsx`) calls it, but there is no route file. All global skill installs from the Skills Explorer page will fail with 404.

2. **Missing undo for Update Plugin**: `handleUpdate()` does not create a transactional snapshot. Updates are irreversible unless the marketplace still has the old version cached locally.

3. **Missing undo for Update Marketplace**: `handleUpdateMarketplace()` does not create a transactional snapshot. Git pull is irreversible (only git reflog recovers).

4. **Partial undo for Add Marketplace**: The `beginTransaction()` for add-marketplace only snapshots `settings.json`, but does NOT include the clone directory in the `elements` array. Undo will remove the settings entry but leave the cloned directory on disk.

5. **Core plugin toggle inconsistency**: `GlobalElementsSection` (Plugins tab) guards against toggling `ai-maestro` (the core plugin) by hiding the toggle switch. But `MarketplaceManager` (Marketplaces tab) shows the toggle for ALL installed plugins including `ai-maestro`, with no such guard. The core plugin CAN be disabled from the Marketplaces tab.

---

## File Modification Paths (All Actions Combined)

| Path Pattern | Modified By Actions |
|-------------|-------------------|
| `~/.claude/settings.json` | 1 (toggle), 2 (install), 3 (uninstall), 5 (add mkt), 6 (delete mkt), 8 (remove MCP), 10 (undo/redo) |
| `~/.claude/plugins/cache/<mkt>/<plugin>/` | 2 (install), 3 (uninstall), 4 (update), 6 (delete mkt), 10 (undo/redo) |
| `~/.claude/plugins/marketplaces/<name>/` | 5 (add mkt), 6 (delete mkt), 7 (update mkt), 10 (undo/redo) |
| `~/.claude/skills/<name>/` | 8 (remove skill), 9 (install skill — broken), 10 (undo/redo) |
| `~/.claude/rules/<name>.md` | 8 (remove rule), 10 (undo/redo) |
| `~/.claude/agents/<name>.md` | 8 (remove agent), 10 (undo/redo) |
| `~/.claude/output-styles/<name>` | 8 (remove output style), 10 (undo/redo) |
