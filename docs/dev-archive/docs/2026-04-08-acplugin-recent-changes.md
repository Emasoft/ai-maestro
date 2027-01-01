# acplugin Recent Changes Analysis (2026-04-03 to 2026-04-08)

Generated: 2026-04-08
Source repo: https://github.com/TokenRollAI/acplugin
Our converter: `~/ai-maestro/lib/converter/`

---

## Summary

8 commits in the last 5 days. The most significant changes are:

1. **New plugin manifest + marketplace converter** (`src/converter/pluginManifest.ts`) — generates `.codex-plugin/plugin.json` and `.cursor-plugin/plugin.json` plus marketplace manifests for both platforms
2. **Plugin scanner overhaul** (`src/scanner/plugin.ts`) — custom resource paths, MCP scanning from plugins, marketplace `pluginRoot` support, source target analysis (auto-detect if a source dir is a plugin root vs. skills dir vs. agents dir)
3. **MCP `${CLAUDE_PLUGIN_ROOT}` path transform** (`src/converter/mcp.ts`) — replaces `${CLAUDE_PLUGIN_ROOT}/...` with `./...` for all target platforms
4. **Plugin resource files** — new `pluginFiles` field on `ScanResult` for scripts referenced by MCP configs
5. **Git clone with submodule support** — replaced tarball download with `git clone --recurse-submodules` (fallback to tarball)
6. **Cursor manifest enabled** — previously behind TODO, now fully active
7. **25 new test cases** for manifest generation, marketplace, scanner, and MCP transforms
8. **Self-referential skills** — acplugin now uses its own plugin system (skills for "add-converter" and "add-platform" workflows)

---

## Commit-by-Commit Analysis

### 1. `f5379d1` — Plugin scanner enhancement (MCP, custom paths, source analysis)

**Files changed:** `src/scanner/claude.ts`, `src/scanner/plugin.ts`, `src/types.ts`

**What changed:**
- `scanPlugin()` now respects custom resource paths from `plugin.json` (`skills`, `agents`, `commands`, `hooks`, `mcpServers` fields)
- Added `readPluginMeta()` (now exported) that extracts resource path overrides and `interface` metadata
- Added `scanMCPReferencedFiles()` — extracts directories referenced by `${CLAUDE_PLUGIN_ROOT}/xxx/` in MCP args/env, recursively scans those dirs, returns as `PluginResourceFile[]`
- Added `analyzeSourceTarget()` — priority-based detection of what a marketplace source directory contains: plugin-root (has `.claude-plugin/plugin.json` or `skills/`/`agents/` subdirs), skills-dir, agents-dir, commands-dir, or unknown
- `scanAllPlugins()` now routes to different scanning strategies based on `analyzeSourceTarget()` result
- Added `scanMarketplaceMeta()` and `scanMarketplaceFull()` for full marketplace metadata extraction
- Marketplace `metadata.pluginRoot` support — when set, source entries resolve relative to `rootDir/pluginRoot/source` instead of `rootDir/source`

**New types added to `src/types.ts`:**
```typescript
PlatformPaths          // pluginJson, marketplaceJson, skills, agents, commands, instructions, mcp, hooks
PluginInterface        // displayName, shortDescription, longDescription, developerName, category, capabilities, websiteURL, privacyPolicyURL, termsOfServiceURL, defaultPrompt, brandColor, composerIcon, logo, screenshots
MarketplaceMeta        // name, version, description, owner, metadata (with pluginRoot), plugins[]
MarketplacePluginEntry // name, source, description, version, category
PluginResourceFile     // relativePath, content
MarketplaceScanResult  // marketplace + plugins[]
```

**Modified types:**
- `PluginMeta.author` now has optional `url` field
- `PluginMeta` gained: `skills`, `agents`, `commands`, `hooks`, `mcpServers`, `apps` (resource path overrides), `interface` (PluginInterface)
- `ScanResult` gained: `pluginFiles: PluginResourceFile[]`
- `ConvertedFile.type` gained: `'manifest'` and `'resource'` values

### 2. `93500f1` — MCP `${CLAUDE_PLUGIN_ROOT}` path transform

**Files changed:** `src/converter/mcp.ts`

**What changed:**
- New `transformPluginRootPaths(value)` function:
  - `"${CLAUDE_PLUGIN_ROOT}/foo/bar"` → `./foo/bar` (quoted paths)
  - `${CLAUDE_PLUGIN_ROOT}/foo` → `./foo` (unquoted paths)
  - `${CLAUDE_PLUGIN_ROOT}` → `.` (bare reference)
- `transformArgs()` and `transformEnv()` helper functions apply the transform to all args and env values
- Applied to **all 4 platform converters**: Codex (TOML), OpenCode (JSON), Cursor (JSON), Antigravity (JSON)

**Relevance to us:** Our converter does NOT currently handle `${CLAUDE_PLUGIN_ROOT}` at all. This is critical — when converting Claude Code plugins that reference scripts via this variable, all target platforms need relative paths instead.

### 3. `810e98b` — Plugin manifest and marketplace generation

**Files changed:** `src/converter/pluginManifest.ts` (NEW), `src/index.ts`, all 4 writers

**What changed:**
- New `src/converter/pluginManifest.ts` (232 lines) with:
  - `PLATFORM_PATHS` constant: single source of truth for output paths per platform
  - `convertPluginManifestForCodex()` — generates `.codex-plugin/plugin.json` with skills/mcp/apps path refs, interface metadata
  - `convertPluginManifestForCursor()` — generates `.cursor-plugin/plugin.json` with skills/agents/commands/rules/mcp/hooks paths, logo
  - `convertMarketplaceForCodex()` — generates `.agents/plugins/marketplace.json` with local source paths and policy defaults (`AVAILABLE` / `ON_INSTALL`)
  - `convertMarketplaceForCursor()` — generates `.cursor-plugin/marketplace.json` with `pluginRoot: 'plugins'`
- All 4 writers now output `pluginFiles` (scripts, configs) as `type: 'resource'`
- Codex writer now generates the plugin manifest automatically
- `src/index.ts` updated: marketplace conversion now generates marketplace manifest files for each platform

**Key design patterns:**
- `PLATFORM_PATHS` as single source of truth (pattern we should adopt)
- Manifest generators take `(scan, meta?)` and produce a single `ConvertedFile`
- Marketplace generators take `(marketplace, plugins[])` and produce a single `ConvertedFile`
- OpenCode and Antigravity explicitly skip manifest generation (documented why)

### 4. `4256d97` — Git clone with submodule support + 25 tests

**Files changed:** `src/github.ts`, `src/__tests__/pluginManifest.test.ts` (NEW)

**What changed:**
- `downloadGitHubRepo()` now prefers `git clone --depth 1 --recurse-submodules --shallow-submodules` over tarball download
- Fallback to tarball when git is not available
- 25 test cases covering: `readPluginMeta`, `scanPlugin` with custom paths, `scanMarketplaceMeta`, `convertPluginManifestForCodex/Cursor`, `convertMarketplaceForCodex/Cursor`, `analyzeSourceTarget`, `scanAllPlugins` with flat layout, MCP scanning, `${CLAUDE_PLUGIN_ROOT}` transformation

### 5. `937c1d0` — Auto-convert skills + multi-platform output

**Files changed:** Skills, cursor-plugin, GEMINI.md, cursor rules

**What changed:**
- Added `.agent/skills/add-converter/SKILL.md` — step-by-step guide for adding a new resource type converter
- Added `.agent/skills/add-platform/SKILL.md` — step-by-step guide for adding a new target platform
- Added `.agent/skills/npm-publish/SKILL.md` — npm publish workflow
- Generated `.cursor-plugin/plugin.json`, `GEMINI.md`, `rules/claude-instructions.mdc` — acplugin is now dog-fooding its own converter

### 6. `cef23b7` — NPM release automation

**Files changed:** `.github/workflows/publish-npm.yml`, docs, package.json

**What changed:** GitHub Actions workflow for automated npm publishing (v1.5.3). Package now has `bin` entry and is published to npm registry.

### 7. `24a565d` — Remove stray console.log

**Files changed:** `src/index.ts` (1 line)

### 8. `d56a6f2` — Enable Cursor marketplace manifest

**Files changed:** `src/index.ts`, `src/writer/cursor.ts`

**What changed:** Removed all the `// TODO: re-enable after Cursor marketplace test validation` comments. Cursor plugin manifest and marketplace generation are now fully active.

---

## What's Relevant to Our Converter

### HIGH PRIORITY — Must Adopt

#### 1. `${CLAUDE_PLUGIN_ROOT}` path transformation in MCP conversion

**Our gap:** Our MCP conversion (in `emitters/codex.ts` lines 144-168 and other emitters) does NOT handle `${CLAUDE_PLUGIN_ROOT}` paths. When we convert plugins that use MCP servers with `${CLAUDE_PLUGIN_ROOT}/scripts/...` args, the target platforms get broken paths.

**What to add:** A utility function in `lib/converter/utils/` or `lib/converter/emitters/shared.ts`:
```typescript
function transformPluginRootPaths(value: string): string {
  return value
    .replace(/"\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)"/g, './$1')
    .replace(/\$\{CLAUDE_PLUGIN_ROOT\}\//g, './')
    .replace(/\$\{CLAUDE_PLUGIN_ROOT\}/g, '.');
}
```
Apply to all MCP server args and env values in every emitter.

**Files to update:**
- `lib/converter/emitters/codex.ts` (MCP section, ~line 144)
- `lib/converter/emitters/opencode.ts` (MCP section)
- `lib/converter/emitters/gemini.ts` (MCP section)
- `lib/converter/emitters/kiro.ts` (MCP section)
- Consider adding to `lib/converter/emitters/shared.ts` as shared utility

#### 2. Plugin resource files (`pluginFiles`)

**Our gap:** Our `ProjectIR` type has no concept of "plugin-level resource files" (scripts/, configs/ referenced by MCP). When converting a plugin that has `${CLAUDE_PLUGIN_ROOT}/scripts/server/start.js`, we don't copy those script files to the output.

**What to add to `lib/converter/types.ts`:**
```typescript
export interface PluginResourceFile {
  relativePath: string  // relative to plugin root
  content: string
}

// Add to ProjectIR:
pluginResourceFiles: PluginResourceFile[]
```

**What to add to emitters:** Each emitter should output these as `type: 'resource'` (or a new element type we define).

#### 3. `ConvertedFile.type` — add `'manifest'` and `'resource'`

**Our gap:** Our `ElementType` is `'skills' | 'agents' | 'instructions' | 'mcp' | 'commands' | 'hooks'`. We're missing `'manifest'` and `'resource'`.

**What to update in `lib/converter/types.ts`:**
```typescript
export type ElementType = 'skills' | 'agents' | 'instructions' | 'mcp' | 'commands' | 'hooks' | 'manifest' | 'resource'
```

### MEDIUM PRIORITY — Should Adopt

#### 4. `PlatformPaths` single source of truth pattern

**Our gap:** Our emitters hardcode output paths inline. Acplugin now has a central `PLATFORM_PATHS` constant mapping platform → paths for all resources.

**What to add to `lib/converter/types.ts` or `lib/converter/registry.ts`:**
```typescript
export interface PlatformPaths {
  pluginJson: string
  marketplaceJson?: string
  skills?: string
  agents?: string
  commands?: string
  instructions?: string
  mcp?: string
  hooks?: string
}
```
Then define these per-provider in the registry instead of scattering paths across emitters.

#### 5. `PluginInterface` marketplace display metadata

**Our gap:** Our `PluginMeta` is minimal. Acplugin now supports rich display metadata (`displayName`, `shortDescription`, `longDescription`, `developerName`, `category`, `capabilities`, `brandColor`, `logo`, etc.).

**What to update in `lib/converter/types.ts`:**
```typescript
export interface PluginInterface {
  displayName?: string
  shortDescription?: string
  longDescription?: string
  developerName?: string
  category?: string
  capabilities?: string[]
  websiteURL?: string
  brandColor?: string
  logo?: string
  screenshots?: string[]
}

// Update PluginMeta:
export interface PluginMeta {
  // ... existing fields ...
  author?: { name: string; email?: string; url?: string }  // add url
  skills?: string        // resource path overrides
  agents?: string
  commands?: string | string[]
  hooks?: string
  mcpServers?: string
  apps?: string
  interface?: PluginInterface
}
```

#### 6. Plugin manifest generation for Codex and Cursor

**Our gap:** We don't generate `plugin.json` manifest files for target platforms. Acplugin now generates:
- `.codex-plugin/plugin.json` with resource path references and interface metadata
- `.cursor-plugin/plugin.json` with skills/agents/commands/rules/mcp/hooks paths

**What to add:** A new emitter concern or a post-processing step in each emitter that generates the appropriate manifest file. Could be a shared utility in `lib/converter/emitters/shared.ts`.

#### 7. Marketplace metadata types and conversion

**Our gap:** We have no concept of marketplace conversion (our converter works plugin-by-plugin). Acplugin now has `MarketplaceMeta`, `MarketplacePluginEntry`, `MarketplaceScanResult` types and generates marketplace manifests for Codex and Cursor.

**Decision needed:** Do we need marketplace-level conversion? If we're only converting individual plugins for our role-plugins, probably not yet. But the types should be added to our IR for completeness.

### LOW PRIORITY — Nice to Have

#### 8. Custom resource path overrides in plugin scanning

Acplugin's `scanPlugin()` now respects custom resource paths from `plugin.json` (e.g., `skills: './custom/skills/'` instead of the default `skills/`). Our parser may need this if we scan plugins with non-standard layouts.

#### 9. Source target analysis (`analyzeSourceTarget()`)

Smart detection of what a marketplace source directory contains (plugin root vs. skills dir vs. agents dir). Useful if our parser needs to handle marketplace repos where plugins are stored in non-standard ways.

#### 10. Git clone with submodule support

Acplugin now uses `git clone --recurse-submodules` instead of tarball download. Not directly relevant to our converter (we scan local dirs), but good pattern if we add remote plugin fetching.

---

## Code Patterns We Should Adopt

### 1. PLATFORM_PATHS constant pattern

```typescript
// acplugin: src/converter/pluginManifest.ts
const PLATFORM_PATHS: Record<ManifestPlatform, PlatformPaths> = {
  codex: {
    pluginJson: '.codex-plugin/plugin.json',
    marketplaceJson: '.agents/plugins/marketplace.json',
    skills: './.agents/skills/',
    agents: './.codex/agents/',
    mcp: './.codex/config.toml',
  },
  cursor: {
    pluginJson: '.cursor-plugin/plugin.json',
    marketplaceJson: '.cursor-plugin/marketplace.json',
    skills: './skills/',
    agents: './agents/',
    commands: './commands/',
    instructions: './rules/',
    mcp: './mcp.json',
    hooks: './hooks/hooks-cursor.json',
  },
};
```

**Our equivalent:** Extend our `Provider` interface in `lib/converter/registry.ts` with these manifest/output paths, or add a separate `PlatformPaths` map.

### 2. Transform function pattern for env variables

The `transformPluginRootPaths` + `transformArgs` + `transformEnv` pattern is clean and reusable. We should create similar utility functions.

### 3. Type-safe manifest generation

Each manifest generator in acplugin takes typed inputs (`ScanResult`, `PluginMeta`) and returns a `ConvertedFile`. This avoids stringly-typed JSON construction.

### 4. Explicit platform skip pattern

```typescript
// OpenCode and Antigravity are intentionally not handled here.
// OpenCode's plugin system is fundamentally different (npm packages / .ts modules).
// Antigravity does not support plugins.
```

We should document similar explicit skips in our emitters (e.g., "Gemini does not support plugin manifests").

---

## Files/Functions to Update in Our Converter

| Our file | What to update | Priority |
|----------|---------------|----------|
| `lib/converter/types.ts` | Add `PluginResourceFile`, `PluginInterface`, `PlatformPaths`, `MarketplaceMeta` types; extend `PluginMeta`; extend `ElementType` with `'manifest'` and `'resource'`; add `pluginResourceFiles` to `ProjectIR` | HIGH |
| `lib/converter/emitters/shared.ts` | Add `transformPluginRootPaths()`, `transformMCPArgs()`, `transformMCPEnv()` utilities | HIGH |
| `lib/converter/emitters/codex.ts` | Apply MCP path transforms in MCP section (~line 144); add plugin resource file output; optionally add `.codex-plugin/plugin.json` manifest generation | HIGH |
| `lib/converter/emitters/opencode.ts` | Apply MCP path transforms | HIGH |
| `lib/converter/emitters/gemini.ts` | Apply MCP path transforms | HIGH |
| `lib/converter/emitters/kiro.ts` | Apply MCP path transforms | HIGH |
| `lib/converter/parsers/claude.ts` | Add `pluginResourceFiles` scanning when parsing plugin directories; handle `${CLAUDE_PLUGIN_ROOT}` in source MCP configs | MEDIUM |
| `lib/converter/registry.ts` | Consider adding `PlatformPaths` data per provider | MEDIUM |
| `lib/converter/emitters/claude.ts` | Add plugin resource file output when roundtripping | LOW |

---

## Appendix: acplugin Full Current Types (for reference)

See `/tmp/acplugin-research/src/types.ts` (217 lines) for the complete type definitions as of commit `d56a6f2`.

Key differences from our types:
- They use flat types (no IR suffix) — `Skill` vs our `SkillIR`
- They have `PluginResourceFile` (we don't)
- They have `PluginInterface` (we don't)
- They have `MarketplaceMeta` / `MarketplacePluginEntry` / `MarketplaceScanResult` (we don't)
- Their `ConvertedFile.type` includes `'manifest'` and `'resource'` (ours doesn't)
- Their `PluginMeta` is much richer (resource paths, interface metadata)
- Their `ScanResult` has `pluginFiles` (ours has no equivalent field)
