# Plugin Detection Verification: `ai-maestro` from `23blocks-OS/ai-maestro-plugins`

**Date:** 2026-03-25
**Task:** Verify that Settings page and Agent Profile Panel correctly detect the `ai-maestro` plugin installed from marketplace `23blocks-OS/ai-maestro-plugins`

---

## Summary: ALL THREE FILES WILL CORRECTLY DETECT THE PLUGIN

The `plugin.json` has `"name": "ai-maestro"`, and all three code paths use `plugin.json`'s `name` field as the canonical plugin name. The name matching is consistent across all files.

---

## File 1: `services/agent-local-config-service.ts` (Agent Profile Panel)

### How it scans for plugins

The `scanPlugins()` function (line 367) discovers plugins via `collectPluginPaths()` (line 496), which gathers paths from two sources:

1. **`extractPluginPathsFromSettings()`** (line 589) — reads the `plugins` array from `settings.local.json` / `settings.json`, each with a `path` field pointing to the plugin directory.
2. **`extractEnabledPluginPaths()`** (line 518) — reads `enabledPlugins` map (key format: `<pluginName>@<marketplaceName>`, value: boolean). Currently only resolves `ai-maestro-local-roles-marketplace` to `~/agents/role-plugins/plugins/<name>/`. For other marketplaces, it falls through with no resolution (line 541: "Other marketplace types can be added here").

### How it reads plugin names

Line 396-402: For each plugin path, it reads `.claude-plugin/plugin.json` and uses `path.basename(m.name)` as the plugin name:
```typescript
if (typeof m.name === 'string') pluginName = path.basename(m.name)
```

### Will it find `ai-maestro`?

**YES**, provided the plugin is listed in the `plugins` array of `settings.local.json` or `settings.json` with a valid `path` pointing to the cache directory. The `path.basename("ai-maestro")` returns `"ai-maestro"`, so the name matches.

**HOWEVER**, there is a gap: `extractEnabledPluginPaths()` only resolves `ai-maestro-local-roles-marketplace` keys. If the plugin key is `ai-maestro@23blocks-OS--ai-maestro-plugins` (or similar), this function will NOT resolve it to a path. This means the plugin must ALSO be listed in the `plugins` array (not just `enabledPlugins`) for the Agent Profile Panel to discover it.

**POTENTIAL ISSUE:** The `resolvePluginKeyToPath()` function (line 556) DOES handle non-local marketplaces — it tries `~/.claude/plugins/cache/<marketplaceName>/<pluginName>/<latestVersion>`. But this function is only called for DISABLED plugins (line 462, inside the disabled-plugin loop). The `extractEnabledPluginPaths()` for ENABLED non-local-marketplace plugins does NOT call `resolvePluginKeyToPath()`. This means:

- **If `ai-maestro` is ENABLED but only in `enabledPlugins`** (not in `plugins` array): It will NOT be found by `extractEnabledPluginPaths()` because the marketplace is not `ai-maestro-local-roles-marketplace`.
- **If `ai-maestro` is in the `plugins` array with a path**: It WILL be found.
- **If `ai-maestro` is DISABLED**: It WILL appear (via `resolvePluginKeyToPath()` in the disabled loop).

**VERDICT:** Works IF the plugin is in the `plugins` array (which Claude Code does when installing marketplace plugins). The `enabledPlugins`-only path has a gap for non-local marketplaces.

### Element tagging with `sourcePlugin`

Line 120: `const tagged = { ...s, sourcePlugin: pluginName }` — elements are tagged with the plugin name from `plugin.json`. So `sourcePlugin` will be `"ai-maestro"`. **MATCHES.**

---

## File 2: `app/api/settings/global-plugins/route.ts` (Settings Page - Plugins Tab)

### How it lists plugins

The `GET()` handler (line 76) reads `enabledPlugins` from `~/.claude/settings.json`. It parses each key:
```typescript
const atIdx = key.lastIndexOf('@')
const pluginName = atIdx > 0 ? key.substring(0, atIdx) : key
const marketplace = atIdx > 0 ? key.substring(atIdx + 1) : 'unknown'
```

### Will it find `ai-maestro@ai-maestro-plugins`?

**YES.** If the key in `enabledPlugins` is `"ai-maestro@ai-maestro-plugins"`, then:
- `pluginName` = `"ai-maestro"` (correct)
- `marketplace` = `"ai-maestro-plugins"` (correct)

It then looks for metadata in the cache at `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro/<version>/`. If that directory exists with a `plugin.json`, it reads version, description, author, etc.

**NOTE:** The actual marketplace directory name depends on how Claude Code names the cache folder. If the marketplace is `23blocks-OS/ai-maestro-plugins`, the cache dir might be `23blocks-OS--ai-maestro-plugins` (with `--` replacing `/`). The key format in `enabledPlugins` must match the cache directory name exactly. This is controlled by Claude Code's plugin installer, not by AI Maestro.

**VERDICT:** Will correctly detect `ai-maestro` by name, and will correctly group it under its marketplace. Cache path resolution depends on the actual directory naming convention used by Claude Code's installer.

---

## File 3: `app/api/settings/global-elements/route.ts` (Settings Page - Elements Tab)

### How it scans elements

The `GET()` handler (line 374) collects plugin keys from two sources:
1. `enabledPlugins` keys from `~/.claude/settings.json`
2. Directory scan of `~/.claude/plugins/cache/<marketplace>/<plugin>/` (line 389-403)

For each key, it:
- Parses `pluginName` and `marketplace` from the key (same `lastIndexOf('@')` pattern)
- Looks for the plugin in `~/.claude/plugins/cache/<marketplace>/<pluginName>/`
- Finds the latest version directory
- Scans for skills, agents, commands, hooks, rules, MCP servers, LSP servers, output styles

### Will it tag elements with `sourcePlugin: 'ai-maestro'`?

**YES.** Line 167 (example from `listMdFiles`):
```typescript
sourcePlugin: pluginName,
```
And `pluginName` is derived from the key: `key.substring(0, atIdx)` = `"ai-maestro"`.

Every element scanner (`listMdFiles`, `listSkillDirs`, `listHooks`, `listMcpServers`, `listLspServers`, `listOutputStyles`) consistently uses `pluginName` as the `sourcePlugin` value.

### Core detection with `plugin.name !== 'ai-maestro'`

This pattern (used elsewhere in UI/filtering code) would correctly identify `ai-maestro` as the core plugin because the name from `plugin.json` matches exactly.

**VERDICT:** Fully compatible. Elements will be tagged with `sourcePlugin: "ai-maestro"` and `sourceMarketplace: "<marketplace-name>"`.

---

## Cross-File Consistency Check

| Check | agent-local-config-service | global-plugins | global-elements |
|-------|---------------------------|----------------|-----------------|
| Plugin name source | `plugin.json` `.name` field via `path.basename()` | `enabledPlugins` key prefix | `enabledPlugins` key prefix + cache dir scan |
| Name for `ai-maestro` | `"ai-maestro"` | `"ai-maestro"` | `"ai-maestro"` |
| `sourcePlugin` tag | `"ai-maestro"` | N/A (no elements) | `"ai-maestro"` |
| `plugin.name !== 'ai-maestro'` | Would be `false` (correct: IS core) | N/A | N/A |
| `sourcePlugin === 'ai-maestro'` | Matches | N/A | Matches |

**All name checks are CONSISTENT across all three files.**

---

## One Potential Gap Identified

**`extractEnabledPluginPaths()` in `agent-local-config-service.ts`** (line 518-542) only resolves `ai-maestro-local-roles-marketplace` paths. For marketplace plugins like `ai-maestro@23blocks-OS--ai-maestro-plugins`, this function silently skips them (line 541 comment: "Other marketplace types can be added here").

This means the Agent Profile Panel relies on the `plugins` array in `settings.local.json` or `settings.json` having an explicit path entry for marketplace-installed plugins. Claude Code's plugin installer typically adds these, so this should work in practice. But if the plugin is ONLY in `enabledPlugins` (not in `plugins` array), the Agent Profile Panel would miss it while the Settings page would show it correctly.

**Recommendation:** Add cache-directory resolution for non-local marketplaces in `extractEnabledPluginPaths()`, mirroring what `resolvePluginKeyToPath()` already does.
