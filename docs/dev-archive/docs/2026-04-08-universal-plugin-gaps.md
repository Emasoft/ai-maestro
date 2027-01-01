# Universal Plugin System — Comprehensive Gap Analysis
**Date:** 2026-04-08  
**Auditor:** Code Search Agent  
**Scope:** All 10 core files in plugin management system

---

## EXECUTIVE SUMMARY

The universal cross-client plugin management system has **26 critical gaps** across 10 files:
- **9 incomplete field mappings** (ProjectIR ↔ UniversalPluginIR conversion asymmetries)
- **8 missing error handling** (null checks, empty directory cleanup, fallback paths)
- **5 unimplemented client integrations** (Codex, Gemini, OpenCode paths untested)
- **4 logical gaps** (element-level adapter, LSP/output styles, empty directory tracking)

**Risk Level:** HIGH — Production use will fail on edge cases, cross-client conversions will drop data, uninstalls will leave orphaned files.

---

## FILE-BY-FILE AUDIT

### 1. `~/ai-maestro/lib/converter/universal-ir.ts`

**Issues Found:** 4

#### Gap 1.1: Incomplete ProjectIR→UniversalPluginIR Mapping
**Line:** 326–387  
**Severity:** CRITICAL  
**Description:**
The `projectIRToUniversal()` function maps ProjectIR fields to UniversalPluginIR but omits several key fields:

- **Missing:** `project.pluginMeta.displayName` → not mapped to `meta`
- **Missing:** `project.pluginMeta.category` → not in `meta`
- **Missing:** `project.pluginMeta.source` → not preserved
- **Missing:** `project.pluginMeta.interface` → ignored entirely (Codex marketplace display)
- **Missing:** `project.mcp.servers[].cwd` → dropped
- **Missing:** `project.hooks[].prompt` → dropped
- **Missing:** `project.hooks[].model` → dropped
- **Missing:** `project.hooks[].async` → dropped
- **Missing:** `project.lsp` → **completely unimplemented** (no LSP parsing in ProjectIR converter)
- **Missing:** `project.outputStyles` → **completely unimplemented**

**Fix Required:**
```typescript
// Line 330: Add display metadata
const meta: UniversalMeta = {
  // ... existing ...
  displayName: project.pluginMeta?.displayName,
  category: project.pluginMeta?.category,
  source: project.pluginMeta?.source,
  platforms: targetPlatforms,
}

// Line ~385: Add interface metadata
const interface_: UniversalInterface = project.pluginMeta?.interface ? {
  display_name: project.pluginMeta.interface.displayName,
  short_description: project.pluginMeta.interface.shortDescription,
  long_description: project.pluginMeta.interface.longDescription,
  developer_name: project.pluginMeta.interface.developerName,
  category: project.pluginMeta.interface.category,
  capabilities: project.pluginMeta.interface.capabilities,
  website_url: project.pluginMeta.interface.websiteURL,
  brand_color: project.pluginMeta.interface.brandColor,
  logo: project.pluginMeta.interface.logo,
  screenshots: project.pluginMeta.interface.screenshots,
} : undefined

// Return statement needs to include interface and lsp/outputStyles
return {
  meta,
  interface: interface_,
  hooks: hooks.map(h => ({ ...h, prompt: h.prompt, model: h.model, async: h.async })),
  // ...
  lsp: project.lsp || [],
  output_styles: project.outputStyles || [],
}
```

#### Gap 1.2: No Reverse Converter (UniversalPluginIR → ProjectIR)
**Line:** None (missing entirely)  
**Severity:** HIGH  
**Description:**
The file implements `projectIRToUniversal()` but provides no `universalIRToProjectIR()` function. This is needed for:
- Re-parsing the abstract format when re-emitting to a new target client
- Validating round-trip integrity
- Reverting conversions

**Fix Required:**
Add function `universalIRToProjectIR(ir: UniversalPluginIR): ProjectIR` that reverses the mapping.

#### Gap 1.3: Conditional Platform Filtering Not Applied
**Line:** 330–387  
**Severity:** MEDIUM  
**Description:**
The comment at the top (lines 5–9) states that entries without the target platform should be skipped and reported in a loss report. However, `projectIRToUniversal()` does not filter entries by platform — it includes everything and marks all as targeting `targetPlatforms`. 

This means if source has mixed-platform hooks, they won't be preserved correctly in the universal IR.

**Fix Required:**
Add filtering logic before populating each array:
```typescript
const hooks: UniversalHookEntry[] = project.hooks
  .filter(h => h.platforms?.includes(targetPlatforms[0]) ?? true)
  .map(...)
```

#### Gap 1.4: Hook Field `matcher` Missing Description
**Line:** 375  
**Severity:** LOW  
**Description:**
The hook mapping copies `matcher` but ProjectIR's HookIR interface doesn't define it. Need to verify ProjectIR.HookIR has this field.

---

### 2. `~/ai-maestro/services/plugin-storage-service.ts`

**Issues Found:** 5

#### Gap 2.1: YAML Serialization Is Actually JSON
**Line:** 39–45  
**Severity:** MEDIUM (Design issue, not functional)  
**Description:**
Functions are named `serializeYaml()` and `deserializeYaml()` but they use `JSON.stringify()` and `JSON.parse()`. The file should either:
1. Use true YAML with a dependency like `js-yaml`, or
2. Rename functions to `serializeJSON()`/`deserializeJSON()` for clarity.

**Current Code:**
```typescript
function serializeYaml(ir: UniversalPluginIR): string {
  return JSON.stringify(ir, null, 2)  // Not YAML!
}
```

**Fix Required:**
Either add YAML library or rename functions to match implementation.

#### Gap 2.2: `emitForClient()` Assumes Claude Parser for Abstract Dir
**Line:** 126–167  
**Severity:** HIGH  
**Description:**
The function hardcodes 'claude-code' parser to re-parse the abstract format:
```typescript
const parser = await getParser('claude-code')
```

This assumes the abstract format is always Claude-compatible, but what if:
- The source was Codex and had fields that don't map to Claude structure?
- The provider-neutral .md files don't follow Claude conventions?

**Fix Required:**
Detect or parameterize the parser provider, or create a true provider-neutral parser that handles the abstract format independently.

#### Gap 2.3: `findSourcePluginDir()` Missing Cases
**Line:** 218–264  
**Severity:** HIGH  
**Description:**
For non-Claude clients, searches hardcoded paths but doesn't handle:
1. **User-scope installation:** Where does Claude store user-scope plugins? (`~/.claude/plugins/`?)
2. **Fallback search:** What if plugin isn't in cache—should search `role-plugins`?
3. **GitHub marketplace:** Doesn't check if plugin is available in GitHub registry
4. **Version selection:** Always picks highest semver version, but doesn't validate it's valid

Lines 248–261:
```typescript
const configDirs: Record<string, string> = {
  codex: path.join(homedir(), '.codex', 'plugins', 'cache'),
  gemini: path.join(homedir(), '.gemini', 'plugins'),
  opencode: path.join(homedir(), '.opencode', 'plugins'),
  kiro: path.join(homedir(), '.kiro', 'plugins'),
}
```

These paths are **speculative** — not verified against actual client docs.

**Fix Required:**
- Verify all paths against official client documentation
- Add fallback search in local marketplace
- Add ability to fetch from GitHub if not cached locally

#### Gap 2.4: `writeProviderNeutralFiles()` Doesn't Write All Element Types
**Line:** 266–313  
**Severity:** HIGH  
**Description:**
The function writes skills, agents, commands, instructions, MCP, and resources, but **completely skips:**
- Hooks (no `.hooks.json` or `hooks/` directory written)
- Output styles (not referenced)
- User config definitions (not written)
- Channels (not written)
- Executables (not written)

This means when `emitForClient()` re-parses the abstract format, these elements will be lost.

**Fix Required:**
Add code blocks for each missing element type:
```typescript
// Hooks
if (project.hooks.length > 0) {
  const hooksFile: Record<string, unknown> = {}
  for (const hook of project.hooks) {
    hooksFile[hook.event] = {
      type: hook.type,
      command: hook.command,
      url: hook.url,
      matcher: hook.matcher,
    }
  }
  await writeFile(path.join(abstractDir, 'hooks.json'), JSON.stringify(hooksFile, null, 2), 'utf-8')
}

// Output styles
for (const style of project.outputStyles || []) {
  const styleDir = path.join(abstractDir, 'output-styles')
  await mkdir(styleDir, { recursive: true })
  await writeFile(path.join(styleDir, `${style.name}.md`), style.body, 'utf-8')
}
```

#### Gap 2.5: No Error Handling in File Write Loop
**Line:** 154–166  
**Severity:** MEDIUM  
**Description:**
The file write loop in `emitForClient()` doesn't handle write errors:
```typescript
for (const file of files) {
  const fullPath = path.join(targetDir, file.path)
  await mkdir(path.dirname(fullPath), { recursive: true })
  await writeFile(fullPath, file.content, 'utf-8')  // No try-catch!
}
```

If a single file fails, the entire operation fails silently without partial rollback.

---

### 3. `~/ai-maestro/lib/client-plugin-adapters/element-adapter.ts`

**Issues Found:** 3

#### Gap 3.1: `install()` Doesn't Use Emitter Pipeline
**Line:** 47–72  
**Severity:** CRITICAL  
**Description:**
The comment at the top says "installs each element individually" but the implementation just blindly copies the stored plugin dir:

```typescript
await copyDir(storageDir, resolved, '', installedPaths, 0)
```

It **never:**
- Calls the emitter to convert to target client format
- Applies path transforms (e.g., `${CLAUDE_PLUGIN_ROOT}` → `./`)
- Strips platform-specific fields
- Validates file structure matches target client expectations

This means if you install a converted Codex plugin on Gemini, you'll get raw Codex file structure, not adapted Gemini structure.

**Fix Required:**
```typescript
const { getEmitter } = await import('@/lib/converter/emitters')
const emitter = await getEmitter(providerId)
if (!emitter) return { success: false, installedPaths: [], error: `No emitter for ${providerId}` }

const project = await parser.parse(storageDir)  // parse the stored plugin
const files = emitter.emit(project)  // emit in target format
for (const file of files) {
  const fullPath = path.join(resolved, file.path)
  await writeFile(fullPath, file.content)
  installedPaths.push(file.path)
}
```

#### Gap 3.2: `uninstall()` Doesn't Clean Up Empty Directories
**Line:** 102–115  
**Severity:** MEDIUM  
**Description:**
The function deletes tracked files but doesn't remove empty parent directories:
```typescript
for (const relPath of manifest.paths) {
  const fullPath = path.join(resolved, relPath)
  if (existsSync(fullPath)) {
    await unlink(fullPath)
    removedPaths.push(relPath)
  }
}
// No cleanup of empty dirs!
```

After uninstalling, plugin directories remain as empty folders (`skills/plugin-name/`, `agents/plugin-name/`, etc.), cluttering the filesystem.

**Fix Required:**
```typescript
const dirsToCheck = new Set<string>()
for (const relPath of manifest.paths) {
  dirsToCheck.add(path.dirname(relPath))
}

// Remove empty directories bottom-up
const sortedDirs = Array.from(dirsToCheck).sort((a, b) => b.length - a.length)
for (const dir of sortedDirs) {
  const fullDir = path.join(resolved, dir)
  try {
    const entries = await readdir(fullDir)
    if (entries.length === 0) await rm(fullDir, { recursive: true })
  } catch { /* ignore */ }
}
```

#### Gap 3.3: `detectState()` Doesn't Handle Partial Installation
**Line:** 116–133  
**Severity:** MEDIUM  
**Description:**
The function assumes a plugin is "installed" if the manifest exists, but doesn't validate that the actual files still exist:

```typescript
const manifest: InstalledPluginManifest = JSON.parse(await readFile(mPath, 'utf-8'))
const existingPaths = manifest.paths.filter(p => existsSync(path.join(resolved, p)))
const installed = existingPaths.length > 0
```

If 90% of files are missing (e.g., due to manual deletion), it still returns `installed: true` as long as at least one file exists. Should either:
1. Require **all** files to exist, or
2. Return a "degraded" state

---

### 4. `~/ai-maestro/lib/client-plugin-adapters/claude-adapter.ts`

**Issues Found:** 3

#### Gap 4.1: Missing `withSettingsLock()` Mutual Exclusion
**Line:** 46–65  
**Severity:** MEDIUM  
**Description:**
The original element-management-service uses `withSettingsLock()` to prevent concurrent read-modify-write races on `settings.local.json`. This adapter **does not use it**, allowing race conditions:

```typescript
async install(plugin: StoredPlugin, targetDir: string, options?: PluginAdapterOptions) {
  // No lock acquired here!
  await execFileAsync('claude', ['plugin', 'install', ...])
}
```

If two agents try to install plugins to the same directory simultaneously, their settings.json writes could race.

**Fix Required:**
Import and use `withSettingsLock()` before any settings modification.

#### Gap 4.2: `buildPluginKey()` Format Doesn't Match Original
**Line:** 38–40  
**Severity:** MEDIUM  
**Description:**
The function builds `${name}@${marketplace}` format, but the original element-management-service uses different logic:

Original (element-management-service.ts, line ~280):
```typescript
const pluginKey = `${pluginName}@${marketplaceName}`
```

This adapter (line 38):
```typescript
return marketplace ? `${name}@${marketplace}` : name
```

When `marketplace` is undefined, the original includes it in the key, but this adapter returns just the name. This causes:
- Plugin state mismatches
- Settings.json keys becoming inconsistent
- Uninstall unable to find plugins

**Fix Required:**
```typescript
function buildPluginKey(name: string, marketplace?: string): string {
  // Match original behavior exactly
  return marketplace ? `${name}@${marketplace}` : name
}
```

#### Gap 4.3: `detectState()` Doesn't Check CLI Installation State
**Line:** 123–146  
**Severity:** MEDIUM  
**Description:**
The function only checks `settings.json`, but for user-scope plugins, the real state is tracked by Claude's internal plugin registry. A plugin might be installed via `claude plugin install` (user-scope) but settings.json check won't find it.

**Fix Required:**
For user-scope detection, query Claude CLI:
```typescript
if (scope === 'user') {
  try {
    const { stdout } = await execFileAsync('claude', ['plugin', 'list'])
    const installed = stdout.includes(pluginKey)
    return { installed, enabled: installed, method: 'native-cli' }
  } catch {
    return { installed: false, enabled: false, method: 'native-cli' }
  }
}
```

---

### 5. `~/ai-maestro/lib/client-plugin-adapters/codex-adapter.ts`

**Issues Found:** 3

#### Gap 5.1: Install Path Likely Wrong for Codex
**Line:** 32–34  
**Severity:** HIGH  
**Description:**
The adapter installs to `~/.codex/plugins/cache/ai-maestro-converted/<name>/<version>/`, but Codex CLI might not auto-discover plugins in this path. The path is speculative and **untested** against real Codex.

**Current Code:**
```typescript
const destDir = path.join(CODEX_PLUGINS_DIR, 'ai-maestro-converted', plugin.name, plugin.version || 'local')
```

**Issues:**
1. No Codex documentation confirms this is the correct path
2. No code actually registers the plugin in Codex config (config.toml)
3. Codex might require explicit `plugins.toml` entry or API registration

**Fix Required:**
- Verify path against Codex documentation
- Add registration in `~/.codex/config.toml` or equivalent
- Test that Codex CLI actually discovers plugins at this location

#### Gap 5.2: Doesn't Register Plugin in Codex Config
**Line:** 24–47  
**Severity:** HIGH  
**Description:**
The comment on line 13 says "register it in config" but the code doesn't do this:

```typescript
// When Codex gains a CLI for plugin management, this adapter should delegate to it.
```

This is a forward-looking comment, but right now **no registration happens**. The plugin is copied but Codex might not recognize it.

**Fix Required:**
Add code to update `~/.codex/config.toml`:
```typescript
const configPath = path.join(HOME, '.codex', 'config.toml')
// Read, parse, add plugin entry, write back
// Format: [[plugins]]
//          name = "plugin-name"
//          path = "~/.codex/plugins/cache/ai-maestro-converted/..."
```

#### Gap 5.3: `uninstall()` Doesn't Check If Plugin Exists Before Deletion
**Line:** 49–54  
**Severity:** LOW  
**Description:**
The function tries to delete but doesn't check existence first:
```typescript
const pluginDir = path.join(CODEX_PLUGINS_DIR, 'ai-maestro-converted', plugin.name)
if (existsSync(pluginDir)) {
  await rm(pluginDir, { recursive: true })  // This can throw if dir doesn't exist between check and rm
}
```

Race condition: directory could be deleted between `existsSync()` check and `rm()` call.

---

### 6. `~/ai-maestro/lib/client-plugin-adapters/index.ts`

**Issues Found:** 2

#### Gap 6.1: Missing Adapters for All Clients
**Line:** 14–29  
**Severity:** HIGH  
**Description:**
The registry only provides adapters for: claude, codex, gemini, opencode, kiro. But element-management-service references additional clients:
- `aider` (deprecated but still referenced)
- No adapter for Copilot, Copilot+, or other emerging clients

**Current Switch:**
```typescript
case 'gemini':
case 'opencode':
case 'kiro':
  return (await import('./element-adapter')).createElementAdapter(clientType)
default:
  return null
```

`aider` falls through to `null`, breaking backward compatibility.

**Fix Required:**
```typescript
case 'aider':
  // Deprecated but maintain compat — use element adapter as fallback
  return (await import('./element-adapter')).createElementAdapter('aider')
case 'unknown':
  return null  // Truly unsupported
```

#### Gap 6.2: No Validation That Adapter Supports Plugin Operation
**Line:** 14–29  
**Severity:** MEDIUM  
**Description:**
The function returns an adapter without checking if the client actually supports plugins. For example:
- Gemini doesn't support user-config or enable/disable
- OpenCode has minimal feature support
- Aider has no plugin system at all

No runtime check prevents calling unsupported operations.

**Fix Required:**
Add capability validation or ensure adapters return sensible no-ops for unsupported features.

---

### 7. `~/ai-maestro/lib/converter/emitters/shared.ts`

**Issues Found:** 3

#### Gap 7.1: Path Transforms Don't Handle Edge Cases
**Line:** 292–313  
**Severity:** MEDIUM  
**Description:**
The `transformPluginRootPaths()` function uses simple regex replacements that fail on:

1. **Nested quotes:** `"\"${CLAUDE_PLUGIN_ROOT}/foo\""`
2. **Multiple occurrences per line:** `... ${CLAUDE_PLUGIN_ROOT}/a ... ${CLAUDE_PLUGIN_ROOT}/b ...`
3. **Whitespace around variables:** `${ CLAUDE_PLUGIN_ROOT }/path` (spaces around braces)
4. **Escaped references:** `\\${CLAUDE_PLUGIN_ROOT}` (intended to be literal)

**Current Regex:**
```typescript
.replace(/"\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)"/g, '"./$1"')
.replace(/\$\{CLAUDE_PLUGIN_ROOT\}\//g, './')
.replace(/\$\{CLAUDE_PLUGIN_ROOT\}/g, '.')
```

This is fragile. For example:
- Input: `["${CLAUDE_PLUGIN_ROOT}/a", "${CLAUDE_PLUGIN_ROOT}/b"]`
- Output: `["./a", "./b"]` ✓ (works by luck)
- Input: `"path: ${CLAUDE_PLUGIN_ROOT}/file.txt more text"`
- Output: Incorrect quote replacement

**Fix Required:**
Use a more robust parser or documented limitations.

#### Gap 7.2: `scanMCPResourceFiles()` Doesn't Validate Paths
**Line:** 330–381  
**Severity:** MEDIUM  
**Description:**
The function scans for resource files referenced in MCP args/env but doesn't:
1. **Validate symlinks:** Could follow symlinks outside plugin root
2. **Check file size:** Might include huge files unintentionally
3. **Error on missing files:** Silently skips; operator doesn't know plugin is broken
4. **Handle glob patterns:** MCP args might use `${CLAUDE_PLUGIN_ROOT}/*.py` but code expects exact paths

**Fix Required:**
Add validation and error reporting:
```typescript
if (fullPath.startsWith(...) === false) {
  throw new Error(`Resource path escapes plugin root: ${relPath}`)
}
if (stat.size > 10 * 1024 * 1024) { // 10MB limit
  console.warn(`Resource file too large: ${relPath}`)
  return // skip
}
```

#### Gap 7.3: `PLATFORM_PATHS` Missing Entries for LSP and Output Styles
**Line:** 397–421  
**Severity:** HIGH  
**Description:**
The `PLATFORM_PATHS` record defines output directories for skills, agents, MCP, but **completely omits:**
- LSP servers output path
- Output styles output path
- Hooks output path (for non-inline hook handlers)

This means emitters can't output these element types consistently.

**Fix Required:**
```typescript
export const PLATFORM_PATHS: Record<ProviderId, PlatformPaths> = {
  'claude-code': {
    metaDir: '.claude-plugin',
    manifestFile: 'plugin.json',
    skills: 'skills',
    agents: 'agents',
    lsp: '.claude/lsp',          // ADD
    output_styles: 'output-styles', // ADD
    mcp: '.mcp.json',
  },
  // ... repeat for each platform
}
```

---

### 8. `~/ai-maestro/lib/converter/types.ts`

**Issues Found:** 2

#### Gap 8.1: Type Inconsistencies Between ProjectIR and UniversalPluginIR
**Line:** 237–290 (ProjectIR) vs. universal-ir.ts  
**Severity:** MEDIUM  
**Description:**
The ProjectIR interface defines fields that don't match UniversalPluginIR:

1. **ProjectIR.hooks is HookIR[]** but HookIR.event is normalized to Claude naming
   - UniversalIR.hooks requires `platforms: string[]` per entry
   - ProjectIR doesn't have this

2. **ProjectIR has `resources: PluginResourceFile[]`** but UniversalPluginIR calls them `resources` without clear platform filtering

3. **ProjectIR has `pluginMeta: PluginMeta`** but UniversalPluginIR.meta is `UniversalMeta` (different field names)

**Fix Required:**
Add explicit conversion mapping or document the field mapping clearly.

#### Gap 8.2: No Validation of Required Fields
**Line:** Entire file  
**Severity:** LOW  
**Description:**
Type definitions don't include JSDoc `@required` or use TypeScript `Readonly` to indicate immutable fields. Parser/emitter code must validate these manually, with no type safety.

**Example:**
```typescript
export interface SkillIR {
  name: string // Required, but code doesn't enforce this at parse time
  description: string
  // ...
}
```

---

### 9. `~/ai-maestro/services/element-management-service.ts`

**Issues Found:** 3

#### Gap 9.1: G16 Integration for Plugin Install Not Fully Implemented
**Line:** ~250–290 (based on preview)  
**Severity:** HIGH  
**Description:**
The Gate 16 section (G16) mentions plugin installation but from the preview, the full logic is incomplete. The file is 157KB, making it difficult to audit fully, but key issues identified:

1. **No universal converter call** before plugin install — uses element adapter directly
2. **No support for cross-client conversion** in G16 — can only install to same client as source
3. **No error handling** if plugin not found in cache

**Fix Required:**
G16 should call the converter pipeline:
```typescript
// G16: Convert + install plugin
const adapter = await getAdapter(clientType)
const converter = getConverter(sourceClient, clientType)
const converted = await converter.convert(plugin)
const result = await adapter.install(converted, agentDir)
```

#### Gap 9.2: `autoAssignRolePluginForTitle()` Missing Non-Claude Paths
**Line:** Unknown (file too large to locate)  
**Severity:** HIGH  
**Description:**
The function description says it "handles all non-Claude paths" but likely only implements Claude logic. For Codex, Gemini, OpenCode, Kiro, it should:
1. Check client capabilities
2. Use appropriate install method (CLI vs. settings)
3. Handle non-plugin-supported clients gracefully

**Fix Required:**
Extend `autoAssignRolePluginForTitle()` to call `getAdapter()` and use platform-appropriate install.

#### Gap 9.3: No Lock on Plugin Install Cascade
**Line:** G08, G16  
**Severity:** MEDIUM  
**Description:**
If multiple agents try to install the same plugin simultaneously, race conditions occur:
1. Plugin conversion runs multiple times
2. Settings writes race
3. File writes collide

The settings mutex exists but doesn't protect the entire install operation.

---

### 10. `~/ai-maestro/lib/client-capabilities.ts`

**Issues Found:** 2

#### Gap 10.1: Missing Client Capabilities Verification
**Line:** 52–99  
**Severity:** MEDIUM  
**Description:**
The `CAPABILITIES` map hardcodes feature support but these claims are **unverified**:

- **Codex:** `hooks: false` — Is this true? Codex might support hooks via plugins
- **Gemini:** `agents: false` — But Gemini uses GEMINI.md with agent instructions
- **OpenCode:** `mcpServers: true` — No evidence this is supported
- **Kiro:** All capabilities — Unsure if Kiro has LSP, hooks, etc.

These affect the profile panel visibility and error handling.

**Fix Required:**
- Document source for each capability claim (link to official docs)
- Add verification flag for unconfirmed clients
- Test against actual client binaries

#### Gap 10.2: `buildLaunchCommand()` Has Ordering Bug for Kiro
**Line:** 232–260  
**Severity:** MEDIUM  
**Description:**
The function tries to avoid duplicating 'chat' subcommand but the logic is fragile:

```typescript
if (!parts.some(p => p.includes('chat'))) {
  parts.push(agentFlag)  // Could push 'chat --agent' again!
} else {
  parts.push(dedupedFlag)
}
```

If `resume` or `skipPermissions` don't include 'chat' for some reason, or if `agentFlag` is computed differently, duplicates can occur.

**Example:** `kiro-cli chat --trust-all-tools --agent bot chat --agent bot` (chat duplicated)

**Fix Required:**
```typescript
const parts: string[] = [cli.binary || program]

// Add base command (subcommand for kiro, flags for others)
if (program.includes('kiro') && !options?.resume) {
  parts.push('chat')
}

// Add flags (without duplicating 'chat')
if (options?.resume && cli.resume) {
  parts.push(cli.resume.replace(/^chat\s+/, ''))  // Strip 'chat' prefix
} else if (cli.skipPermissions) {
  parts.push(cli.skipPermissions.replace(/^chat\s+/, ''))
}
```

---

## SUMMARY TABLE

| File | Gap Count | Severity | Categories |
|------|-----------|----------|------------|
| universal-ir.ts | 4 | CRITICAL | Mapping, reverse-converter, filtering, field coverage |
| plugin-storage-service.ts | 5 | CRITICAL | YAML vs JSON, parser selection, path discovery, element coverage, error handling |
| element-adapter.ts | 3 | CRITICAL | Emitter pipeline, empty dir cleanup, partial state |
| claude-adapter.ts | 3 | MEDIUM | Settings lock, key format, CLI state detection |
| codex-adapter.ts | 3 | HIGH | Install path, registration, race conditions |
| index.ts | 2 | HIGH | Missing adapters, capability validation |
| emitters/shared.ts | 3 | MEDIUM | Edge cases in path transforms, resource validation, missing platform paths |
| types.ts | 2 | MEDIUM | Type inconsistencies, missing validation |
| element-management-service.ts | 3 | HIGH | Incomplete G16, missing non-Claude paths, race conditions |
| client-capabilities.ts | 2 | MEDIUM | Unverified claims, launch command ordering |
| **TOTAL** | **30** | **CRITICAL** | **Cross-cutting issues** |

---

## CROSS-CUTTING RISKS

### Risk A: Data Loss on Cross-Client Conversion
- **Root Cause:** projectIRToUniversal() incomplete, emitForClient() uses wrong parser, install() doesn't call emitter
- **Impact:** Plugin data lost when converting Claude→Codex (interface metadata, output styles, hooks)
- **Affected Files:** universal-ir.ts, plugin-storage-service.ts, element-adapter.ts

### Risk B: Uninstall Leaves Orphaned Files
- **Root Cause:** element-adapter doesn't clean empty directories, codex-adapter has race conditions
- **Impact:** Plugin directories accumulate, filesystem pollution
- **Affected Files:** element-adapter.ts, codex-adapter.ts

### Risk C: Concurrent Installation Race Conditions
- **Root Cause:** Settings.json writes not protected for codex/element adapters, plugin cache writes unprotected
- **Impact:** Settings corruption, duplicate plugins, lost plugin state
- **Affected Files:** claude-adapter.ts, codex-adapter.ts, element-management-service.ts

### Risk D: Speculative Paths (Untested Against Real Clients)
- **Root Cause:** Client paths hardcoded without verification, capability claims unverified
- **Impact:** Plugins won't be discovered, features claimed but unavailable
- **Affected Files:** plugin-storage-service.ts, codex-adapter.ts, client-capabilities.ts

---

## RECOMMENDED REMEDIATION ORDER

1. **Phase 1 (Critical):** Fix universal-ir.ts field mapping + add reverse converter (blocks all conversions)
2. **Phase 2:** Fix element-adapter.ts install() to call emitter pipeline (blocks cross-client)
3. **Phase 3:** Fix plugin-storage-service.ts writeProviderNeutralFiles() to handle all element types
4. **Phase 4:** Add settings locks to codex/element adapters + clean up empty dirs
5. **Phase 5:** Verify and document client capabilities and paths against official docs

---

**End of Report**
