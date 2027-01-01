# Settings Plugins Explorer — Test Report

**Date:** 2026-03-29
**Tester:** Automated (Claude Code orchestrator)
**Server:** http://localhost:23000

---

## 1. Settings Page Section Rename

### SettingsSidebar.tsx (line 38)
- **Expected:** `Plugins Explorer`
- **Actual:** `Plugins Explorer` (line 38: `label: 'Plugins Explorer'`)
- **Result:** PASS

### GlobalElementsSection.tsx heading (line 428)
- **Expected:** `Plugins Explorer`
- **Actual:** `Plugins Explorer` (line 428: `<h2 ...>Plugins Explorer</h2>`)
- **Result:** PASS

---

## 2. Client Tab Bar (Claude / Codex)

### Tab bar exists (line 414-453)
- **Expected:** Claude / Codex tab bar above sub-tabs
- **Actual:** Found at line 414-453. State `clientTab` with values `'claude' | 'codex'`. Claude tab uses `<Terminal>` icon, Codex tab uses `<Bot>` icon.
- **Result:** PASS

### Codex WIP placeholder (line 456-462)
- **Expected:** Construction icon + "Work in Progress" text
- **Actual:** Found at lines 459-461:
  - `<Construction className="w-12 h-12 ..."/>` (line 459)
  - `<p ...>Work in Progress</p>` (line 460)
  - `<p ...>Codex plugin support coming in a future update.</p>` (line 461)
- **Result:** PASS

---

## 3. Plugins API Endpoints

### GET /api/settings/global-elements
- **Status:** 200 OK
- **Response:** JSON with `plugins` array, each containing `pluginName`, `pluginKey`, `marketplace`, `enabled`, `version`, `skills`, `agents`, etc.
- **Sample:** `agents-data-ai@buildwithclaude` (disabled), multiple plugins from various marketplaces
- **Result:** PASS

### GET /api/settings/global-plugins
- **Status:** 200 OK
- **Response:** JSON with `groups` array, each group containing `marketplace` name and `plugins` array with `name`, `key`, `enabled`, `version`, `description`
- **Sample:** agentika-marketplace (3 plugins), ai-maestro-plugins (1 plugin), awesome-claude-code-plugins, buildwithclaude, etc.
- **Result:** PASS

### GET /api/settings/marketplaces
- **Status:** 200 OK
- **Response:** JSON with `marketplaces` array, each with `name`, `version`, `description`, `author`, `sourceUrl`, `pluginCount`, `enabledCount`, `installedCount`, and nested `plugins` array with `installed`, `enabled`, `outdated`, `elementCounts`
- **Sample:** agentika-marketplace (10 plugins, 1 enabled, 3 installed), ai-maestro-plugins, etc.
- **Result:** PASS

---

## 4. Role Plugins API

### GET /api/agents/role-plugins
- **Status:** 200 OK
- **Response:** JSON with `plugins` array containing 6 predefined marketplace plugins + custom local plugins
- **Predefined (6):**
  1. `ai-maestro-assistant-manager-agent` — MANAGER
  2. `ai-maestro-chief-of-staff` — CHIEF-OF-STAFF
  3. `ai-maestro-architect-agent` — ARCHITECT
  4. `ai-maestro-integrator-agent` — INTEGRATOR
  5. `ai-maestro-orchestrator-agent` — ORCHESTRATOR
  6. `ai-maestro-programmer-agent` — MEMBER
- **Custom (local):** `backend-infra-engineer`, `backend-infrastructure-engineer`, etc. (from `ai-maestro-local-agents-marketplace`)
- **Result:** PASS

### GET /api/agents/role-plugins?title=ARCHITECT
- **Status:** 200 OK
- **Response:** Filtered to 1 plugin: `ai-maestro-architect-agent` with `compatibleTitles: ["ARCHITECT"]`
- **Result:** PASS

---

## 5. Plugin Install/Uninstall CLI Usage

### Install (role-plugin-service.ts lines 729-745)
- **Expected:** Uses `execFileAsync('claude', ['plugin', 'install', pluginName, marketplace, '--scope', 'local'])` for predefined plugins
- **Actual:** Line 737-738: `await execFileAsync('claude', ['plugin', 'install', pluginName, GITHUB_MARKETPLACE_NAME, '--scope', 'local'], { timeout: 120000, cwd: resolvedDir })`
- **Marketplace as separate arg:** YES — `pluginName` and `GITHUB_MARKETPLACE_NAME` are separate array elements (not joined with `@`)
- **Result:** PASS

### Uninstall (role-plugin-service.ts lines 803-808)
- **Expected:** Uses `execFileAsync('claude', ['plugin', 'uninstall', pluginName, marketplace, '--scope', 'local'])`
- **Actual:** Lines 806-808: `await execFileAsync('claude', ['plugin', 'uninstall', pluginName, GITHUB_MARKETPLACE_NAME, '--scope', 'local'], { timeout: 30000, cwd: resolvedDir })`
- **Marketplace as separate arg:** YES
- **Error handling:** Gracefully ignores "not found"/"not installed" errors (lines 813-816)
- **Result:** PASS

### Local plugin install (non-predefined)
- Lines 748-777: For local/custom plugins, writes directly to `settings.local.json` (no CLI call needed since plugins are already on disk)
- **Result:** PASS (correct dual-path approach)

---

## 6. Undo/Redo Transaction Support

### POST (install) — route.ts lines 48-60
- **beginTransaction:** Called at line 49 with description `Install role plugin ${body.pluginName}`, operation `plugin:install`, scope `local`, snapshots `settings_local` and `cache_dir`
- **commitTransaction:** Called at line 60 on success
- **discardTransaction:** Called at line 63 on failure (catch block)
- **Result:** PASS

### DELETE (uninstall) — route.ts lines 99-112
- **beginTransaction:** Called at line 100 with description `Uninstall role plugin ${body.pluginName}`, operation `plugin:uninstall`, scope `local`
- **commitTransaction:** Called at line 112 on success
- **discardTransaction:** Called at line 115 on failure (catch block)
- **Result:** PASS

---

## Summary

| # | Test | Result |
|---|------|--------|
| 1a | Sidebar label "Plugins Explorer" | PASS |
| 1b | Section heading "Plugins Explorer" | PASS |
| 2a | Claude/Codex tab bar exists | PASS |
| 2b | Codex WIP placeholder with Construction icon | PASS |
| 3a | GET /api/settings/global-elements | PASS |
| 3b | GET /api/settings/global-plugins | PASS |
| 3c | GET /api/settings/marketplaces | PASS |
| 4a | GET /api/agents/role-plugins (6 predefined + custom) | PASS |
| 4b | GET /api/agents/role-plugins?title=ARCHITECT (filtered) | PASS |
| 5a | Install uses `claude plugin install` CLI | PASS |
| 5b | Uninstall uses `claude plugin uninstall` CLI | PASS |
| 5c | Marketplace passed as separate argument (not @-joined) | PASS |
| 6a | Install route: beginTransaction before, commitTransaction after | PASS |
| 6b | Uninstall route: beginTransaction before, commitTransaction after | PASS |

**All 14 tests PASSED.**
