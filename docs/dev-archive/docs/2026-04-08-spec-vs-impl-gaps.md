# Spec vs Implementation Gap Analysis

**Date:** 2026-04-08
**Files analyzed:**
- `lib/converter/universal-ir.ts` (UniversalPluginIR types + converters)
- `lib/converter/types.ts:80-320` (IR types: SkillIR, AgentIR, HookIR, PluginMeta, ProjectIR)
- `services/plugin-storage-service.ts:276-407` (writeProviderNeutralFiles)
- `lib/converter/emitters/shared.ts:155-315` (PLATFORM_PATHS, transformPluginRootPaths)
- `lib/converter/emitters/claude.ts` (Claude emitter)
- `lib/converter/emitters/codex.ts` (Codex emitter)
- `lib/converter/parsers/claude.ts` (Claude parser)
- `lib/converter/parsers/codex.ts` (Codex parser)
- `lib/converter/parsers/shared.ts:187-237` (parseMarkdownAgentsDir)

---

## 1. CLAUDE CODE — plugin.json MANIFEST GAPS

### 1.1 MISSING: No parser or emitter handles plugin.json at all

**What's missing:** Neither `parsers/claude.ts` nor `emitters/claude.ts` reads or writes `plugin.json`. The `pluginMeta` field on `ProjectIR` is never populated by the Claude parser, and never emitted by the Claude emitter. Only `writeProviderNeutralFiles()` in `plugin-storage-service.ts` writes a `.claude-plugin/plugin.json` but only from a pre-existing `pluginMeta`.

**Which files need fixes:**
- `lib/converter/parsers/claude.ts` — add `scanPluginJson()` that reads `.claude-plugin/plugin.json` and populates `ProjectIR.pluginMeta`
- `lib/converter/emitters/claude.ts` — emit `.claude-plugin/plugin.json` from `project.pluginMeta`

**Exact change (parser — add before line 200):**
```typescript
/** Scan .claude-plugin/plugin.json for plugin metadata */
async function scanPluginMeta(rootDir: string): Promise<PluginMeta | undefined> {
  const metaPath = path.join(rootDir, '.claude-plugin', 'plugin.json')
  const content = await readFileOr(metaPath)
  if (!content) return undefined
  try {
    const data = JSON.parse(content)
    return {
      name: data.name,
      description: data.description,
      version: data.version,
      author: data.author,
      homepage: data.homepage,
      repository: data.repository,
      license: data.license,
      keywords: data.keywords,
    }
  } catch { return undefined }
}
```

**Exact change (emitter — add after line 126 in claude.ts):**
```typescript
// Plugin manifest
if (project.pluginMeta) {
  const manifest: Record<string, unknown> = {
    name: project.pluginMeta.name,
    version: project.pluginMeta.version ?? '1.0.0',
  }
  if (project.pluginMeta.description) manifest.description = project.pluginMeta.description
  if (project.pluginMeta.author) manifest.author = project.pluginMeta.author
  if (project.pluginMeta.homepage) manifest.homepage = project.pluginMeta.homepage
  if (project.pluginMeta.repository) manifest.repository = project.pluginMeta.repository
  if (project.pluginMeta.license) manifest.license = project.pluginMeta.license
  if (project.pluginMeta.keywords) manifest.keywords = project.pluginMeta.keywords
  files.push({
    path: '.claude-plugin/plugin.json',
    content: JSON.stringify(manifest, null, 2),
    type: 'manifest',
    warnings: [],
  })
}
```

### 1.2 MISSING: Claude plugin.json glob fields (commands, agents, skills, hooks, etc.)

**What's missing:** Claude Code `plugin.json` supports glob/path references to plugin components:
- `commands` (string | string[]) — glob patterns to command .md files
- `agents` (string | string[]) — glob patterns to agent .md files
- `skills` (string | string[]) — glob patterns to skill directories
- `hooks` (string | string[] | object) — glob patterns or inline hooks.json
- `mcpServers` (string | string[] | object) — glob pattern or inline .mcp.json config
- `outputStyles` (string | string[]) — glob patterns to output style files
- `lspServers` (string | string[] | object) — glob or inline .lsp.json config

None of these appear in `PluginMeta` (types.ts:232-246). The manifest is treated as metadata-only.

**Which file needs fix:** `lib/converter/types.ts` — extend `PluginMeta`

**Exact change (add to PluginMeta interface, after line 244):**
```typescript
  /** Glob patterns for plugin components (Claude Code plugin.json) */
  commands?: string | string[]
  agents?: string | string[]
  skills?: string | string[]
  hooks?: string | string[] | Record<string, unknown>
  mcpServers?: string | string[] | Record<string, unknown>
  outputStyles?: string | string[]
  lspServers?: string | string[] | Record<string, unknown>
```

### 1.3 MISSING: userConfig in PluginMeta and IR

**What's missing:** Claude plugin.json supports `userConfig`:
```json
{ "userConfig": { "API_KEY": { "description": "Your API key", "sensitive": true } } }
```
This IS modeled in `UniversalPluginIR` as `user_config: UniversalUserConfig[]` (universal-ir.ts:289) but:
- `PluginMeta` has no `userConfig` field
- `ProjectIR` has no `userConfig` field
- `projectIRToUniversal()` always emits `user_config: []` (line 443)
- `universalIRToProjectIR()` drops `user_config` entirely
- Neither parser reads it, neither emitter writes it

**Which files need fixes:**
- `lib/converter/types.ts` — add `userConfig?: Record<string, { description: string; sensitive?: boolean }>` to `PluginMeta`
- `lib/converter/types.ts` — add `userConfig?: Record<string, { description: string; sensitive?: boolean }>` to `ProjectIR`
- `lib/converter/universal-ir.ts:443` — map `project.userConfig` → `ir.user_config` instead of `[]`
- `lib/converter/universal-ir.ts:557` — reverse-map `ir.user_config` → `projectIR.userConfig`

### 1.4 MISSING: channels in PluginMeta and IR

**What's missing:** Claude plugin.json supports `channels`:
```json
{ "channels": [{ "server": "https://...", "userConfig": { ... } }] }
```
This IS modeled in `UniversalPluginIR` as `channels: UniversalChannel[]` (line 290) but:
- `PluginMeta` has no `channels` field
- `ProjectIR` has no `channels` field
- Both converters always emit `channels: []`

**Same pattern as 1.3** — needs fields in PluginMeta, ProjectIR, and converter wiring.

---

## 2. CLAUDE CODE — AGENT FRONTMATTER GAPS

### 2.1 MISSING: `effort` field not round-tripped via universal IR

**What's wrong:** The Claude spec field is `effort` (reasoning effort). The IR uses `reasoningEffort`. The universal IR uses `effort`. The `projectIRToUniversal` converter (line 357-371) does NOT map `reasoningEffort` → `effort` on agents. The `universalIRToProjectIR` (line 481) DOES map `effort` → `reasoningEffort`.

**Problem in `projectIRToUniversal` (line 357-371):** `effort` is never set from `a.reasoningEffort`:
```typescript
const agents: UniversalAgentEntry[] = project.agents.map(a => ({
    name: a.name,
    // ... 
    // MISSING: effort: a.reasoningEffort || undefined,
```

**Which file:** `lib/converter/universal-ir.ts`

**Exact fix (at line 361, add after `temperature` line):**
```typescript
    effort: a.reasoningEffort || undefined,
```

### 2.2 MISSING: `memory` field not written in writeProviderNeutralFiles

**What's missing:** `writeProviderNeutralFiles()` (plugin-storage-service.ts:309-326) writes agent frontmatter but omits:
- `memory` — present in AgentIR but not written to frontmatter
- `background` — present in AgentIR but not written to frontmatter
- `isolation` — present in AgentIR but not written to frontmatter
- `skills` — present in AgentIR but not written to frontmatter
- `temperature` — present in AgentIR but not written to frontmatter
- `reasoningEffort`/`effort` — present in AgentIR but not written to frontmatter

**Which file:** `services/plugin-storage-service.ts`

**Exact fix (add after line 320, inside the agent frontmatter block):**
```typescript
    if (agent.temperature !== null) fm.temperature = agent.temperature
    if (agent.reasoningEffort) fm.effort = agent.reasoningEffort
    if (agent.skills) fm.skills = agent.skills
    if (agent.memory) fm.memory = agent.memory
    if (agent.background) fm.background = agent.background
    if (agent.isolation) fm.isolation = agent.isolation
```

---

## 3. CLAUDE CODE — HOOK GAPS

### 3.1 MISSING: `prompt` and `model` fields not written in Claude hook emitter

**What's wrong:** Claude Code hooks support 4 types: `command`, `http`, `prompt`, `agent`. The `prompt` and `agent` types require `prompt` and `model` fields. The claude emitter (claude.ts:96-109) only writes `type`, `command`, and `url`:

```typescript
const hookDef: { type: string; command?: string; url?: string } = { type: hook.type }
if (hook.command) hookDef.command = hook.command
if (hook.url) hookDef.url = hook.url
```

Missing: `prompt`, `model`, `timeout`, `async`.

**Which file:** `lib/converter/emitters/claude.ts`

**Exact fix (replace lines 106-109):**
```typescript
const hookDef: Record<string, unknown> = { type: hook.type }
if (hook.command) hookDef.command = hook.command
if (hook.url) hookDef.url = hook.url
if (hook.prompt) hookDef.prompt = hook.prompt
if (hook.model) hookDef.model = hook.model
if (hook.timeout) hookDef.timeout = hook.timeout
if (hook.async) hookDef.async = hook.async
group.hooks.push(hookDef)
```

### 3.2 MISSING: `prompt` and `model` fields not parsed from Claude hooks

**What's wrong:** The claude parser (parsers/claude.ts:155-161) only reads `type`, `command`, `url`:

```typescript
hooks.push({
  event,
  matcher: matcher.matcher,
  type: hook.type || 'command',
  command: hook.command,
  url: hook.url,
})
```

Missing: `prompt`, `model`, `timeout`, `async`.

**Which file:** `lib/converter/parsers/claude.ts`

**Exact fix (replace the hooks.push block at ~line 156):**
```typescript
hooks.push({
  event,
  matcher: matcher.matcher,
  type: hook.type || 'command',
  command: hook.command,
  url: hook.url,
  prompt: hook.prompt,
  model: hook.model,
  timeout: hook.timeout,
  async: hook.async,
})
```

### 3.3 MISSING: No hook event validation

**What's missing:** The spec defines 26 Claude events: SessionStart, UserPromptSubmit, PreToolUse, PermissionRequest, PermissionDenied, PostToolUse, PostToolUseFailure, Notification, SubagentStart, SubagentStop, TaskCreated, TaskCompleted, Stop, StopFailure, TeammateIdle, InstructionsLoaded, ConfigChange, CwdChanged, FileChanged, WorktreeCreate, WorktreeRemove, PreCompact, PostCompact, Elicitation, ElicitationResult, SessionEnd. And 5 Codex events: SessionStart, PreToolUse, PostToolUse, UserPromptSubmit, Stop.

There is no validation or constant defining valid events. Hooks with invalid event names would silently pass through.

**Which file:** `lib/converter/types.ts` or a new `lib/converter/constants.ts`

**Exact change (add a validation constant):**
```typescript
export const CLAUDE_HOOK_EVENTS = [
  'SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PermissionRequest',
  'PermissionDenied', 'PostToolUse', 'PostToolUseFailure', 'Notification',
  'SubagentStart', 'SubagentStop', 'TaskCreated', 'TaskCompleted',
  'Stop', 'StopFailure', 'TeammateIdle', 'InstructionsLoaded',
  'ConfigChange', 'CwdChanged', 'FileChanged', 'WorktreeCreate',
  'WorktreeRemove', 'PreCompact', 'PostCompact', 'Elicitation',
  'ElicitationResult', 'SessionEnd',
] as const

export const CODEX_HOOK_EVENTS = [
  'SessionStart', 'PreToolUse', 'PostToolUse', 'UserPromptSubmit', 'Stop',
] as const
```

### 3.4 WRONG: Codex hooks only support `command` type, but emitter allows all 4

**What's wrong:** Codex spec says hooks only support the `command` type. But the codex emitter (codex.ts:196-213) writes whatever type is in the IR without filtering or warning. The `prompt`, `http`, and `agent` hook types should be dropped with a loss warning for Codex target.

**Which file:** `lib/converter/emitters/codex.ts`

**Exact fix (add inside the hooks loop, ~line 205):**
```typescript
// Codex only supports 'command' type hooks
if (hook.type !== 'command') {
  warnings.lossyField(hook.event, `hook type "${hook.type}"`, 'Codex only supports command-type hooks')
  continue
}
```

---

## 4. CLAUDE CODE — MISSING COMPONENT TYPES IN ProjectIR

### 4.1 MISSING: No LSP IR type or ProjectIR field

**What's missing:** Claude Code plugins support `.lsp.json` with LSP server definitions. `UniversalPluginIR` has `lsp: UniversalLSPEntry[]` (line 284), but:
- No `LspIR` type in `types.ts`
- No `lsp` field in `ProjectIR`
- No parser reads `.lsp.json`
- No emitter writes `.lsp.json`
- `projectIRToUniversal()` always emits `lsp: []` (line 432)
- `universalIRToProjectIR()` drops `lsp` entirely

**Which file:** `lib/converter/types.ts`

**Exact change (add new interface):**
```typescript
export interface LspServerDef {
  name: string
  command: string
  args?: string[]
  transport?: 'stdio' | 'socket'
  env?: Record<string, string>
  initializationOptions?: Record<string, unknown>
  settings?: Record<string, unknown>
  extensionToLanguage: Record<string, string>
  workspaceFolder?: string
  startupTimeout?: number
  shutdownTimeout?: number
  restartOnCrash?: boolean
  maxRestarts?: number
}

export interface LSPIR {
  servers: LspServerDef[]
  sourcePath: string
}
```

And add to `ProjectIR`:
```typescript
  lsp: LSPIR | null
```

### 4.2 MISSING: No OutputStyle IR type or ProjectIR field

**What's missing:** Claude plugins support `output-styles/` directory. `UniversalPluginIR` has `output_styles: UniversalOutputStyle[]` (line 285), but:
- No `OutputStyleIR` type in `types.ts`
- No `outputStyles` field in `ProjectIR`
- No parser reads output styles
- No emitter writes output styles
- `projectIRToUniversal()` always emits `output_styles: []` (line 433)

**Which file:** `lib/converter/types.ts`

**Exact change:**
```typescript
export interface OutputStyleIR {
  name: string
  content: string
  sourcePath: string
}
```

And add to `ProjectIR`:
```typescript
  outputStyles: OutputStyleIR[]
```

### 4.3 MISSING: No Executable IR type or ProjectIR field (bin/ directory)

**What's missing:** Claude plugins can ship executables in `bin/`. `UniversalPluginIR` has `executables: UniversalExecutable[]` (line 287), but:
- No `ExecutableIR` type in `types.ts`
- No `executables` field in `ProjectIR`
- No parser scans `bin/`
- `projectIRToUniversal()` always emits `executables: []` (line 441)

**Which file:** `lib/converter/types.ts`

**Exact change:**
```typescript
export interface ExecutableIR {
  name: string
  relativePath: string
  content: string
  sourcePath: string
}
```

And add to `ProjectIR`:
```typescript
  executables: ExecutableIR[]
```

---

## 5. CODEX — GAPS

### 5.1 MISSING: Codex `interface` block fields in PluginInterface

**What's wrong:** `PluginInterface` (types.ts:249-260) is missing 4 Codex `interface` fields:
- `privacyPolicyURL` — present in `UniversalInterface` (universal-ir.ts:55) but not in `PluginInterface`
- `termsOfServiceURL` — present in `UniversalInterface` (universal-ir.ts:56) but not in `PluginInterface`
- `defaultPrompt` (string[]) — present in `UniversalInterface` (universal-ir.ts:57) but not in `PluginInterface`
- `composerIcon` (string) — present in `UniversalInterface` (universal-ir.ts:59) but not in `PluginInterface`

These fields exist in the universal IR but are never populated from the source `PluginInterface` because the type doesn't have them.

**Which file:** `lib/converter/types.ts`

**Exact fix (add to PluginInterface after line 258):**
```typescript
  privacyPolicyURL?: string
  termsOfServiceURL?: string
  defaultPrompt?: string[]
  composerIcon?: string
```

### 5.2 WRONG: `projectIRToUniversal` drops Codex interface fields

**What's wrong:** `projectIRToUniversal` (universal-ir.ts:374-385) maps `PluginInterface` → `UniversalInterface` but is missing the 4 fields from 5.1 above. Even if they were added to `PluginInterface`, the converter doesn't map them:

```typescript
const iface: UniversalInterface | undefined = project.pluginMeta?.interface ? {
    display_name: project.pluginMeta.interface.displayName,
    // ...
    // MISSING: privacy_policy_url, terms_of_service_url, default_prompt, composer_icon
} : undefined
```

**Which file:** `lib/converter/universal-ir.ts`

**Exact fix (add after line 384 `screenshots`):**
```typescript
    privacy_policy_url: project.pluginMeta.interface.privacyPolicyURL,
    terms_of_service_url: project.pluginMeta.interface.termsOfServiceURL,
    default_prompt: project.pluginMeta.interface.defaultPrompt,
    composer_icon: project.pluginMeta.interface.composerIcon,
```

And the reverse in `universalIRToProjectIR` (add after line 553 `screenshots`):
```typescript
      privacyPolicyURL: ir.interface.privacy_policy_url,
      termsOfServiceURL: ir.interface.terms_of_service_url,
      defaultPrompt: ir.interface.default_prompt,
      composerIcon: ir.interface.composer_icon,
```

### 5.3 MISSING: Codex `apps` field (`.app.json`)

**What's missing:** Codex plugins support `apps` in plugin.json and `.app.json` config files. `UniversalPluginIR` has `apps: UniversalAppEntry[]` (line 288), but:
- No `AppIR` type in `types.ts`
- No `apps` field in `ProjectIR`
- Codex parser does not read `.app.json`
- `projectIRToUniversal()` always emits `apps: []` (line 442)

**Which file:** `lib/converter/types.ts`

**Exact change:**
```typescript
export interface AppIR {
  name: string
  configFile: string
  config: Record<string, unknown>
  sourcePath: string
}
```

And add to `ProjectIR`:
```typescript
  apps: AppIR[]
```

### 5.4 MISSING: No plugin.json parsing in Codex parser

**What's missing:** `parsers/codex.ts` does not read any `plugin.json` manifest, so `pluginMeta` is never populated (same problem as Claude parser, gap 1.1).

**Which file:** `lib/converter/parsers/codex.ts`

### 5.5 WRONG: Codex MCP parser drops `cwd` field

**What's wrong:** The Codex MCP parser (codex.ts:141-148) maps config fields but omits `cwd`:
```typescript
const servers: MCPServerDef[] = Object.entries(mcpSection).map(([name, config]) => ({
  name,
  command: config.command as string | undefined,
  args: config.args as string[] | undefined,
  env: config.env as Record<string, string> | undefined,
  url: config.url as string | undefined,
  headers: config.http_headers as Record<string, string> | undefined,
  // MISSING: cwd
}))
```

**Which file:** `lib/converter/parsers/codex.ts`

**Exact fix (add after `headers` line):**
```typescript
  cwd: config.cwd as string | undefined,
```

---

## 6. CROSS-CUTTING GAPS

### 6.1 WRONG: `settings.json` / `settings.local.json` not in PLATFORM_PATHS

**What's wrong:** `PLATFORM_PATHS` (shared.ts:281-315) defines per-platform output directories but does not include paths for hooks or settings files. Claude hooks go into `.claude/settings.local.json`, Codex hooks into `.codex/hooks.json` — but these paths are hardcoded in the emitters, not centralized.

This is a design smell, not a spec violation. No code change required unless centralization is desired.

### 6.2 MISSING: `CLAUDE_PLUGIN_DATA` env var not in types

**What's missing:** `transformPluginRootPaths()` (shared.ts:166-178) correctly handles both `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}`. However, the documentation in types.ts and universal-ir.ts only mentions `CLAUDE_PLUGIN_ROOT`. This is informational — the code handles both correctly.

### 6.3 MISSING: `settings` field in universal IR is never populated

**What's wrong:** `UniversalPluginIR` has `settings?: Record<string, unknown>` (line 297) for settings.json content. But:
- `projectIRToUniversal()` does not set it
- `universalIRToProjectIR()` does not read it
- No parser extracts settings.json
- The Claude emitter writes hooks to settings.local.json but doesn't handle other settings

This means any `settings.json` customizations (tool allowlist, model preferences, permission overrides) are lost in conversion.

**Which file:** `lib/converter/types.ts` — add `settings?: Record<string, unknown>` to `ProjectIR`

### 6.4 WRONG: `universalIRToProjectIR` drops multiple fields

**What's wrong:** The reverse converter (`universalIRToProjectIR`, lines 457-569) drops these universal IR fields entirely:
- `lsp` → not mapped (no `lsp` in ProjectIR)
- `output_styles` → not mapped (no `outputStyles` in ProjectIR)
- `executables` → not mapped (no `executables` in ProjectIR)
- `apps` → not mapped (no `apps` in ProjectIR)
- `user_config` → not mapped (no `userConfig` in ProjectIR)
- `channels` → not mapped (no `channels` in ProjectIR)
- `settings` → not mapped
- `extensions` → not mapped

All of these would silently disappear when round-tripping through the universal IR.

**Which file:** `lib/converter/universal-ir.ts` — fix after ProjectIR types are extended per gaps above.

---

## SUMMARY TABLE

| # | Gap | Severity | File(s) |
|---|-----|----------|---------|
| 1.1 | No plugin.json parser/emitter (Claude or Codex) | HIGH | parsers/claude.ts, emitters/claude.ts |
| 1.2 | plugin.json component globs not in PluginMeta | MEDIUM | types.ts |
| 1.3 | userConfig missing from PluginMeta + ProjectIR | MEDIUM | types.ts, universal-ir.ts |
| 1.4 | channels missing from PluginMeta + ProjectIR | LOW | types.ts, universal-ir.ts |
| 2.1 | `effort` not set in projectIRToUniversal for agents | HIGH | universal-ir.ts:361 |
| 2.2 | Agent fields lost in writeProviderNeutralFiles | MEDIUM | plugin-storage-service.ts:313 |
| 3.1 | prompt/model/timeout/async missing from Claude hook emitter | HIGH | emitters/claude.ts:106 |
| 3.2 | prompt/model/timeout/async missing from Claude hook parser | HIGH | parsers/claude.ts:156 |
| 3.3 | No hook event name validation constant | LOW | types.ts or new constants.ts |
| 3.4 | Codex emitter allows non-command hook types silently | MEDIUM | emitters/codex.ts:205 |
| 4.1 | No LSP IR type or field in ProjectIR | MEDIUM | types.ts |
| 4.2 | No OutputStyle IR type or field in ProjectIR | MEDIUM | types.ts |
| 4.3 | No Executable IR type or bin/ scanning | LOW | types.ts |
| 5.1 | 4 Codex interface fields missing from PluginInterface | MEDIUM | types.ts:249 |
| 5.2 | projectIRToUniversal drops 4 Codex interface fields | MEDIUM | universal-ir.ts:374 |
| 5.3 | No App IR type or .app.json handling | LOW | types.ts |
| 5.4 | No plugin.json parsing in Codex parser | HIGH | parsers/codex.ts |
| 5.5 | Codex MCP parser drops `cwd` | LOW | parsers/codex.ts:141 |
| 6.3 | `settings` field never populated in universal IR | MEDIUM | types.ts, universal-ir.ts |
| 6.4 | universalIRToProjectIR drops 8 universal fields | HIGH | universal-ir.ts:457 |

**Critical (fix first):** 1.1, 2.1, 3.1, 3.2, 6.4
**Important:** 1.3, 2.2, 3.4, 4.1, 4.2, 5.1, 5.2, 5.4, 6.3
**Nice-to-have:** 1.2, 1.4, 3.3, 4.3, 5.3, 5.5
