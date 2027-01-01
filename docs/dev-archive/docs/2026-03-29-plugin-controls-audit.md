# Plugin Card Interactive Controls Audit
**Date:** 2026-03-29  
**Scope:** Three plugin management components  
**Search Level:** Very thorough - all buttons, toggles, links, and API calls identified

---

## FILE 1: `components/settings/GlobalElementsSection.tsx`
**Purpose:** User-scoped plugins list (global settings view)  
**Lines:** 1071 total

### Plugin Cards Section (Plugins Tab)

#### 1. **Expand/Collapse Control**
- **Label:** Chevron icon (ChevronDown/ChevronRight)
- **onClick Handler:** `() => setExpandedPlugin(isExpPl ? null : plugin.key)`
- **Type:** State toggle (no API call)
- **Icon:** ChevronDown (expanded) / ChevronRight (collapsed)
- **Line:** ~555

#### 2. **Enable/Disable Toggle Button**
- **Label:** ToggleRight (enabled) / ToggleLeft (disabled) icon
- **onClick Handler:** `togglePlugin(plugin.key, plugin.enabled)`
- **API Called:** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'enable' | 'disable', pluginKey: key }`
- **State Updated:** `setToggling(key)`, UI optimistically updates `setGroups()`, `setEnabledCount()`
- **Disabled State:** Shows `Loader2` spinner during API call
- **Note:** Excluded for 'ai-maestro' (core plugin) - shows "core" badge instead
- **Line:** ~566
- **Undo/Redo:** Calls `settingsUndoRedo?.refreshStatus()` after success

#### 3. **Marketplace Navigation Link**
- **Label:** Clickable marketplace name (text)
- **onClick Handler:** `goToMarketplace(plugin.marketplace)`
- **Navigation:** `router.push(/settings?tab=global-elements&subtab=plugins&marketplace=${mktName})`
- **State:** `setExpandedMarketplaces(new Set)` toggle
- **Line:** ~594

#### 4. **External Marketplace Link**
- **Label:** ExternalLink icon
- **Link:** `plugin.marketplaceSourceUrl` (file:// protocol or https://)
- **Target:** `_blank`, `noopener noreferrer`
- **Triggering:** URL direct nav, not onClick handler
- **Line:** ~598

#### 5. **External URLs (Metadata)**
- **Homepage Link:** `<a href={plugin.homepage}>`
- **Repository Link:** `<a href={plugin.repository}>`
- **Target:** `_blank`, `noopener noreferrer`
- **Line:** ~603-604

#### 6. **Element Type Filter Buttons** (Chips in expanded section)
- **Labels:** Skills, Agents, Hooks, Rules, Commands, MCP, Styles
- **onClick Handler:** Cross-section navigation via `onSwitchTab(tabId)`
- **Function Called:** `() => onSwitchTab(tabId)` where tabId = 'skills' | 'agents' | 'hooks' | 'rules' | 'commands' | 'mcps' | 'outputStyles'
- **Type:** Internal accordion section switch
- **No API Call**
- **Line:** ~632

---

### Elements Tab (Active Elements)

#### 7. **Element Expand/Collapse**
- **Label:** Chevron icon
- **onClick Handler:** `() => setElementTypeFilter(...)` or `setElementTypeFilter('all')`
- **Type:** State toggle
- **No API Call**
- **Line:** ~769

#### 8. **Go To Plugin Link** (from element)
- **Label:** Clickable plugin name (text)
- **onClick Handler:** `goToPlugin(el.pluginKey)`
- **Navigation:** Scrolls to plugin in plugins list or navigation logic
- **Line:** ~804

#### 9. **Go To Marketplace Link** (from element)
- **Label:** Clickable marketplace name (text)
- **onClick Handler:** `goToMarketplace(el.sourceMarketplace)`
- **Navigation:** Same as plugin marketplace navigation
- **Line:** ~815

#### 10. **External Marketplace Source Link** (from element)
- **Label:** ExternalLink icon
- **Link:** `el.pluginSourceUrl` (file:// or https://)
- **Target:** `_blank`, `noopener noreferrer`
- **Line:** ~820

#### 11. **Remove Element Button** (for standalone elements only)
- **Label:** Trash2 icon
- **onClick Handler:** `() => setConfirmRemove({ ... })`
- **API Called (on confirm):** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'remove', elementName, elementType, sourcePlugin, sourceMarketplace }`
- **Refresh:** Calls `fetchElements()` on success
- **Note:** Hooks and LSP excluded from removal option (too fragile)
- **Line:** ~826-850

#### 12. **Copy Description Button**
- **Label:** Copy icon + "Copy" text
- **onClick Handler:** `navigator.clipboard.writeText(el.description || '')`
- **No API Call**
- **Line:** ~864

#### 13. **View Script Button** (for hook elements)
- **Label:** FileCode icon + "View Script"
- **onClick Handler:** Fetches script content and opens modal
- **API Called:** `GET /api/settings/element-content?path=${encodedPath}`
- **Modal:** ScriptViewer modal displays content
- **Line:** ~878-892

#### 14. **Copy Script Content Button** (in modal)
- **Label:** Copy icon
- **onClick Handler:** `navigator.clipboard.writeText(scriptViewer.content)`
- **No API Call**
- **Line:** ~1020

#### 15. **Close Script Modal Button**
- **Label:** X icon
- **onClick Handler:** `() => setScriptViewer(null)`
- **No API Call**
- **Line:** ~1026

#### 16. **MCP Tools Discovery Button** (for mcp server elements)
- **Label:** Terminal icon + "Discover Tools"
- **onClick Handler:** Fetches MCP tools list
- **API Called:** `POST /api/settings/mcp-discover`
- **Payload:** MCP server metadata
- **Modal:** Displays tools list
- **Line:** ~901-919

#### 17. **Copy MCP Tools List Button**
- **Label:** Copy icon + "Copy Tools List"
- **onClick Handler:** `navigator.clipboard.writeText(toolsList)`
- **No API Call**
- **Line:** ~937

#### 18. **Show Element Content Button** (code/JSON display)
- **Label:** FileCode icon + "View Content"
- **onClick Handler:** Lazy-fetches element content
- **API Called:** `GET /api/settings/element-content?path=${encodedPath}`
- **Data Stored:** `setElementContent(elKey, contentText)`
- **Line:** ~769-804

#### 19. **Copy Element Content Button**
- **Label:** Copy icon + "Copy"
- **onClick Handler:** `navigator.clipboard.writeText(elementContent[elKey] || '')`
- **No API Call**
- **Line:** ~993

#### 20. **Close Remove Confirmation Dialog**
- **Label:** "Cancel" button
- **onClick Handler:** `() => setConfirmRemove(null)`
- **No API Call**
- **Line:** ~1051

#### 21. **Confirm Remove Element Button**
- **Label:** "Remove" button
- **onClick Handler:** `confirmRemove.onConfirm()`
- **API Called:** `POST /api/settings/marketplaces` (see button #11)
- **Line:** ~1058

---

### Plugin Search & Filter Controls

#### 22. **Plugin Search Clear Button**
- **Label:** X icon
- **onClick Handler:** `() => setPluginSearch('')`
- **Type:** Clear search state
- **No API Call**
- **Line:** ~528

#### 23. **Enable/Disabled-Only Filter Toggle**
- **Label:** ToggleLeft/ToggleRight icon
- **onClick Handler:** `() => setEnabledPluginsOnly(!enabledPluginsOnly)`
- **Type:** State toggle
- **No API Call**
- **Line:** ~530-541

---

### Marketplace Tab (Full marketplace list)

#### 24. **Expand/Collapse Marketplace**
- **Label:** Chevron icon
- **onClick Handler:** `toggleMarketplace(marketplace)`
- **Type:** State toggle - `setExpandedMarketplaces(Set)`
- **No API Call**
- **Line:** ~305

---

### Element Search & Filter Controls

#### 25. **Element Type Filter Button** (Skills, Agents, etc.)
- **Label:** Filter name + count badge
- **onClick Handler:** `() => setElementTypeFilter(elementTypeFilter === key ? 'all' : key)`
- **Type:** State toggle
- **No API Call**
- **Line:** ~671-682

#### 26. **ai-maestro Filter Button**
- **Label:** "ai-maestro" text
- **onClick Handler:** `() => setElementTypeFilter(elementTypeFilter === 'ai-maestro' ? 'all' : 'ai-maestro')`
- **Type:** State toggle
- **No API Call**
- **Line:** ~690-700

#### 27. **Clear All Filters Button**
- **Label:** "All" text
- **onClick Handler:** `() => setElementTypeFilter('all')`
- **Type:** Reset filters
- **No API Call**
- **Line:** ~704

#### 28. **Element Search Clear Button**
- **Label:** X icon
- **onClick Handler:** `() => setElementSearch('')`
- **Type:** Clear search state
- **No API Call**
- **Line:** ~724

#### 29. **Active Elements Filter Toggle**
- **Label:** ToggleLeft/ToggleRight icon
- **onClick Handler:** `() => setActiveOnly(!activeOnly)`
- **Type:** State toggle
- **No API Call**
- **Line:** ~726-737

---

## FILE 2: `components/agent-profile/PluginsTab.tsx`
**Purpose:** Agent config tab - local-scoped plugin list  
**Lines:** 287 total

### Plugin Cards

#### 30. **Expand/Collapse Plugin Header**
- **Label:** Chevron icon (ChevronDown/ChevronRight)
- **onClick Handler:** `() => setExpandedPlugin(isExpanded ? null : p.name)`
- **Type:** State toggle
- **No API Call**
- **Line:** ~121

#### 31. **Uninstall Plugin Button**
- **Label:** XCircle icon (red for conflicting, gray for normal)
- **onClick Handler:** `(e) => { e.stopPropagation(); setConfirmUninstall(p) }`
- **Type:** Opens confirmation dialog
- **No API Call (until confirmation)**
- **Line:** ~149, ~157

#### 32. **Marketplace Navigation Link** (from expanded plugin)
- **Label:** ExternalLink icon + marketplace name
- **onClick Handler:** Navigates to marketplace view in settings
- **API Called:** None (navigation only)
- **Navigation:** `router.push(/settings?tab=global-elements&subtab=plugins&marketplace=${mktName})`
- **State:** `sessionStorage.setItem('profile-panel-return', ...)`
- **Line:** ~204-210

#### 33. **Element Type Chip Buttons** (from expanded plugin)
- **Labels:** Skills, Agents, Hooks, Rules, Cmds, MCP, Styles + count badge
- **onClick Handler:** `(e) => { e.stopPropagation(); onSwitchTab(tabId) }`
- **Type:** Cross-section navigation callback
- **No API Call**
- **Icon + count display**
- **Line:** ~226-240

---

### Confirmation Dialog

#### 34. **Confirm Uninstall Button**
- **Label:** "Yes" button
- **onClick Handler:** `handleUninstall(confirmUninstall)`
- **API Called:** `DELETE /api/agents/role-plugins/install`
- **Payload:** `{ pluginName, agentDir, marketplaceName? }`
- **State:** `setUninstalling(true)` during request
- **Refresh:** Calls `onRefresh?.()` on success
- **Error Handling:** Logs error but does NOT call onRefresh on failure
- **Line:** ~264-272

#### 35. **Cancel Uninstall Button**
- **Label:** "No" button
- **onClick Handler:** `() => setConfirmUninstall(null)`
- **Type:** Close dialog
- **No API Call**
- **Line:** ~275-281

---

## FILE 3: `components/settings/MarketplaceManager.tsx`
**Purpose:** Marketplace management - full plugin listing and controls  
**Lines:** 804 total

### Marketplace Cards Section

#### 36. **Marketplace Header Click (Expand/Collapse)**
- **Label:** Chevron icon + marketplace name
- **onClick Handler:** `handleExpandMkt(mkt.name)`
- **Type:** State toggle - `setExpandedMarketplaces(Set)`
- **Triggers:** `checkUpdates(mkt.name, force=true)` for update checks
- **No Direct API Call** (triggers update check)
- **Line:** ~397

#### 37. **External Marketplace Link**
- **Label:** ExternalLink icon
- **Link:** `mkt.sourceUrl` (file:// or https://)
- **Target:** `_blank`, `noopener noreferrer`
- **onClick:** `e.stopPropagation()`
- **Line:** ~421-422

#### 38. **Update Marketplace Button**
- **Label:** RefreshCw icon + "Update"
- **onClick Handler:** `executeAction('update-marketplace', { marketplaceName: mkt.name })`
- **API Called:** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'update-marketplace', marketplaceName }`
- **State:** `setActionInProgress(key)` during request
- **Cache Invalidation:** Deletes `updateChecks[marketplaceName]` on success
- **Refresh:** Calls `fetchMarketplaces()` on success
- **Line:** ~430-436

#### 39. **Delete Marketplace Button**
- **Label:** Trash2 icon + "Delete"
- **onClick Handler:** Opens confirmation dialog
- **Dialog Label:** `Delete marketplace "X"? This will uninstall all its plugins and remove the marketplace.`
- **On Confirm API:** `POST /api/settings/marketplaces` with `action: 'delete-marketplace'`
- **Line:** ~439-445

#### 40. **Add Marketplace Button**
- **Label:** Plus icon + "Add Marketplace"
- **onClick Handler:** `handleAddMarketplace()`
- **Type:** Opens add dialog (implementation details vary)
- **Line:** ~341-347

#### 41. **Marketplace-wide Refresh Button**
- **Label:** RefreshCw icon
- **onClick Handler:** `async () => { setRefreshingAllMarketplaces(true); await fetchMarketplaces() }`
- **API Called:** Implicitly via `fetchMarketplaces()` to `GET /api/settings/marketplaces`
- **State:** `setRefreshingAllMarketplaces(true)` during request
- **Line:** ~364-378

#### 42. **Marketplace Search Clear Button**
- **Label:** X icon
- **onClick Handler:** `() => setSearchQuery('')`
- **Type:** Clear search state
- **No API Call**
- **Line:** ~362

---

### Plugin Cards (within Marketplace)

#### 43. **Select Plugin Checkbox/Expand**
- **Label:** Click on plugin name/row
- **onClick Handler:** `() => setSelectedPlugin(isSelected ? null : plugin.key)`
- **Type:** State toggle - `setSelectedPlugin(pluginKey | null)`
- **Toggles Detail Expansion:**
- **No API Call**
- **Line:** ~499

#### 44. **Error Popup Button** (if plugin has errors)
- **Label:** AlertTriangle icon + "Errors"
- **onClick Handler:** `(e) => { e.stopPropagation(); setErrorPopup({ name: plugin.name, errors: plugin.errors }) }`
- **Type:** Opens error modal
- **No API Call**
- **Line:** ~315-320, ~537-543

#### 45. **Enable/Disable Toggle** (installed plugins only)
- **Label:** ToggleRight (enabled) / ToggleLeft (disabled) icon
- **onClick Handler:** `handleToggle(plugin.key, plugin.enabled)`
- **API Called:** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'enable' | 'disable', pluginKey: key }`
- **State:** `setActionInProgress(key)` during request
- **Refresh:** Calls `fetchMarketplaces()` on success
- **Disabled During Action:** `isPluginActioning` check
- **Line:** ~553-561

#### 46. **Update Plugin Button** (for outdated plugins)
- **Label:** RefreshCw icon + "Update"
- **onClick Handler:** Opens confirmation dialog
- **Dialog Label:** `Update "X"? This will re-copy from the marketplace.`
- **On Confirm API:** `POST /api/settings/marketplaces` with `action: 'update'`
- **Payload:** `{ action: 'update', pluginKey: plugin.key }`
- **Line:** ~563-569

#### 47. **Uninstall Plugin Button** (for installed plugins)
- **Label:** Trash2 icon + "Uninstall"
- **onClick Handler:** Opens confirmation dialog
- **Dialog Label:** `Uninstall "X"?`
- **On Confirm API:** `POST /api/settings/marketplaces` with `action: 'uninstall'`
- **Payload:** `{ action: 'uninstall', pluginKey: plugin.key }`
- **Line:** ~571-577

#### 48. **Install Plugin Button** (for uninstalled plugins)
- **Label:** Download icon + "Install" text
- **onClick Handler:** `executeAction('install', { pluginKey: plugin.key })`
- **API Called:** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'install', pluginKey }`
- **State:** `setActionInProgress(key)` during request
- **Spinner:** Shows `Loader2` during request
- **Refresh:** Calls `fetchMarketplaces()` on success
- **Line:** ~581-588

#### 49. **Security Check Button** (for installed plugins)
- **Label:** Shield icon + "Security"
- **onClick Handler:** Async function that calls security scan API
- **API Called:** `POST /api/settings/marketplaces`
- **Payload:** `{ action: 'security-check', pluginKey: plugin.key }`
- **Result Modal:** Opens `SecurityReportModal` on completion
- **State:** `setActionInProgress(key + ':sec')` during request
- **Line:** ~593-628

#### 50. **Go To Plugin Button** (if installed)
- **Label:** Clickable plugin name/key
- **onClick Handler:** `(e) => { e.stopPropagation(); onGoToPlugin(plugin.key) }`
- **Type:** Navigation callback
- **Callable:** Only if `plugin.installed && onGoToPlugin` are truthy
- **Line:** ~512

#### 51. **External Plugin Source Link**
- **Label:** URL text (shown in expanded detail)
- **Link:** `plugin.sourceUrl` (file:// or https://)
- **Target:** `_blank`, `noopener noreferrer`
- **Line:** ~663

#### 52. **Homepage Link** (if available)
- **Label:** "Homepage: " + URL text
- **Link:** `hp` variable (plugin.homepage)
- **Target:** `_blank`, `noopener noreferrer`
- **Line:** ~665

#### 53. **Repository Link** (if available)
- **Label:** "Repo: " + URL text
- **Link:** `repo` variable (plugin.repository)
- **Target:** `_blank`, `noopener noreferrer`
- **Line:** ~666

---

### Plugin Search Controls

#### 54. **Plugin Search Clear Button** (per-marketplace)
- **Label:** X icon
- **onClick Handler:** `() => setPluginSearch('')`
- **Type:** Clear search state
- **No API Call**
- **Line:** ~472

---

### Confirmation Dialog

#### 55. **Confirm Action Button** (modal)
- **Label:** "Cancel" / "Yes" / Custom label (depends on action)
- **Cancel Handler:** `() => setConfirmAction(null)`
- **Confirm Handler:** `async () => { await executeAction(...); setConfirmAction(null) }`
- **Actions Supported:** 'update', 'uninstall', 'delete-marketplace'
- **API Called:** Via `executeAction()` → `POST /api/settings/marketplaces`
- **Payload:** Varies by action
- **Line:** ~724-740

#### 56. **Close Error Modal Button**
- **Label:** X icon
- **onClick Handler:** `() => setErrorPopup(null)`
- **Type:** Close dialog
- **No API Call**
- **Line:** ~755

#### 57. **Copy Error Message Button**
- **Label:** Copy icon
- **onClick Handler:** `navigator.clipboard.writeText(errorPopup.errors.join('\n'))`
- **Type:** Copy to clipboard + close modal
- **No API Call**
- **Line:** ~762-767

#### 58. **Close Security Report Modal Button**
- **Label:** X icon
- **onClick Handler:** `() => setSecurityReport(null)`
- **Type:** Close dialog
- **No API Call**
- **Line:** ~781

#### 59. **Copy Security Report Button**
- **Label:** Copy icon
- **onClick Handler:** `navigator.clipboard.writeText(securityReport.report || securityReport.summary)`
- **Type:** Copy to clipboard + close modal
- **No API Call**
- **Line:** ~793-798

---

## API Endpoints Summary

| Endpoint | Method | Actions | Used By |
|----------|--------|---------|---------|
| `/api/settings/marketplaces` | POST | enable, disable, update, uninstall, install, update-marketplace, delete-marketplace, check-updates, security-check | GlobalElementsSection, MarketplaceManager |
| `/api/settings/marketplaces` | GET | Fetch all marketplaces and plugins | MarketplaceManager |
| `/api/settings/element-content` | GET | Fetch hook script or element content | GlobalElementsSection |
| `/api/settings/mcp-discover` | POST | Discover MCP tools | GlobalElementsSection |
| `/api/settings/global-plugins` | GET | Fetch user-scoped plugins | GlobalElementsSection |
| `/api/settings/global-elements` | GET | Fetch global elements | GlobalElementsSection |
| `/api/agents/role-plugins/install` | DELETE | Uninstall local plugin | PluginsTab |

---

## Control Categories Summary

### By Type
- **Toggle Buttons (Enable/Disable):** 5 instances (GlobalElementsSection ×1, MarketplaceManager ×1, PluginsTab ×0 implicit)
- **Expand/Collapse Chevrons:** 6 instances
- **Remove/Uninstall Buttons:** 4 instances
- **Update Buttons:** 3 instances
- **Install Button:** 1 instance
- **Security Scan Button:** 1 instance
- **External Links:** 8+ instances
- **Internal Navigation Links:** 6+ instances
- **Copy to Clipboard:** 5+ instances
- **Search/Filter Controls:** 7+ instances
- **Modal Dialog Buttons:** 10+ instances (confirm, cancel, close)

### By Scope
- **No API Calls:** 25+ controls (state toggles, navigation, clipboard)
- **API Calls:** 15+ controls (plugin/marketplace management, content fetch, security scan)
- **External Navigation:** 8+ links

---

## Notes

1. **Security Check Button** only appears for installed plugins in MarketplaceManager
2. **ai-maestro core plugin** cannot be disabled in GlobalElementsSection (shows "core" badge instead)
3. **Marketplace Source URLs** support both file:// (local directories) and https:// (GitHub repos)
4. **Uninstall in PluginsTab** (DELETE request) is distinct from MarketplaceManager uninstall (POST request)
5. **Update Check** is lazy-loaded with 5-minute server-side cache (can be forced)
6. **Undo/Redo** integration in GlobalElementsSection via `settingsUndoRedo` context
7. **Element removal** excludes hooks and LSP servers (too fragile for removal)
8. **Script viewer** and **MCP tools discovery** use lazy-fetched modal popups
9. **Confirmation dialogs** are inline modals (not separate components)
10. **Error and security report popups** have copy-to-clipboard functionality built-in

