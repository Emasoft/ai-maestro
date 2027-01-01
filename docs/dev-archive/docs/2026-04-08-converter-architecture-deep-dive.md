# Cross-Client Converter System Architecture — Complete Deep Dive
**Date:** 2026-04-08  
**Scope:** Full inventory of types, registry, emitters, parsers, and conversion flow  
**Project:** ai-maestro / lib/converter/

---

## 1. TYPE DEFINITIONS (types.ts)

### Core Provider Types

```typescript
type ProviderId = 'claude-code' | 'codex' | 'gemini' | 'opencode' | 'kiro'
type ArgSyntax = 'mustache' | 'dollar' | 'collapsed' | 'none'
type AgentFormat = 'markdown-yaml' | 'toml' | 'json'
type ElementType = 'skills' | 'agents' | 'instructions' | 'mcp' | 'commands' | 'hooks'
```

### Provider Registry Type

**Provider** (18 fields defining all metadata for a single AI coding client):
- `id`: ProviderId (unique identifier)
- `displayName`: Human-readable name (e.g., "Claude Code", "Codex")
- `configDir`: Project config dir (e.g., ".claude", ".codex")
- `skillsPath`: Relative path to skills directory
- `userSkillsPath`: User-scope skills path with ~ (e.g., "~/.claude/skills")
- `agentsPath`: Agents directory (e.g., ".claude/agents")
- `agentsFormat`: Agent file format (markdown-yaml, toml, or json)
- `agentsExtension`: File extension (e.g., ".md", ".toml", ".json")
- `modelName`: Display name for body rewriting (Claude, GPT, Gemini)
- `configFile`: Primary instruction file (CLAUDE.md, AGENTS.md, etc.)
- `askInstruction`: Text for body rewriting when asking users
- `argSyntax`: Argument placeholder syntax (mustache, dollar, collapsed, none)
- `mcpConfigPath`: MCP config file location (or null if unsupported)
- `commandsPath`: Commands directory (or null if unsupported)
- `hooksPath`: Hooks config file/dir (or null if unsupported)
- `supportsPlugins`: Boolean flag for plugin system support
- `userConfigDir`: Absolute user config directory with ~

### Skill IR

**SkillIR** (complete skill definition):
- `name`: Skill display name
- `description`: One-line description
- `userInvokable`: Boolean (true if user can invoke via slash command)
- `args`: SkillArg[] (argument definitions with name, description, required flag)
- `license`: Optional license string
- `compatibility`: Optional compatibility note
- `metadata`: Optional Record<string, string>
- `allowedTools`: Optional tool whitelist string
- `paths`: Optional glob patterns restricting skill activation (v2.1.86+)
- `body`: Full skill body text
- `references`: SkillReference[] (bundled reference files from references/)
- `auxFiles`: AuxFile[] (auxiliary files: scripts, assets, etc.)
- `dirName`: Source directory name (e.g., "my-skill")
- `sourcePath`: Original full path on disk

**SkillArg**:
- `name`: Argument name
- `description`: Argument help text
- `required`: Boolean

**SkillReference**:
- `path`: Relative path within skill dir (e.g., "references/api.md")
- `content`: File content

**AuxFile**:
- `relativePath`: Relative path within skill dir (e.g., "scripts/helper.py")
- `content`: File content

### Agent IR

**AgentIR** (18 fields + extras bag):
- `name`, `description`, `body`: Core agent text
- `model`: Model identifier (optional, e.g., "claude-3-opus")
- `temperature`: Float or null
- `reasoningEffort`: String (e.g., "high", "low", null)
- `tools`: String[] or null (whitelisted tools)
- `disallowedTools`: String[] or null
- `permissionMode`: String (plan, dontAsk, bypassPermissions)
- `maxTurns`: Number or null
- `timeoutMins`: Number or null
- `background`: Boolean (background execution)
- `isolation`: String (sandboxing level)
- `mcpServers`: Record<string, unknown> or null (inline MCP config)
- `skills`: String[] or null (skill references)
- `hooks`: Record<string, unknown> or null (inline hooks)
- `memory`: String or null (memory field)
- `extras`: Record<string, unknown> (provider-specific fields keyed by provider ID, e.g., extras.kiro)
- `fileName`: Source filename (for output paths)
- `sourcePath`: Original full path on disk

### Instruction IR

**InstructionIR**:
- `fileName`: File name (e.g., "CLAUDE.md", "no-console-log.md")
- `content`: Full markdown content
- `isRule`: Boolean (true if from rules/ directory)
- `sourcePath`: Original full path on disk

### MCP IR

**MCPServerDef**:
- `name`: Server name (e.g., "tools-server")
- `command`: Optional shell command (for stdio)
- `args`: Optional string[] (command arguments)
- `env`: Optional Record<string, string> (environment variables)
- `type`: Optional ('stdio' or 'http', inferred if not explicit)
- `url`: Optional (for http transport)
- `headers`: Optional Record<string, string> (http headers)

**MCPIR**:
- `servers`: MCPServerDef[]
- `sourcePath`: Original full path on disk

### Command IR

**CommandIR**:
- `name`: Command name (e.g., "review", "test")
- `content`: Full command body (markdown or TOML depending on source)
- `frontmatter`: Optional frontmatter fields (if parsed)
- `sourcePath`: Original full path on disk

### Hook IR

**HookIR** (single hook definition):
- `event`: Lifecycle event name (normalized to Claude naming: PreToolUse, PostToolUse, etc.)
- `matcher`: Optional tool/event matcher pattern
- `type`: Hook type ('command' shell, 'prompt', 'http')
- `command`: Optional shell command (for type=command)
- `url`: Optional URL (for type=http)

### Plugin Metadata

**PluginMeta**:
- `name`: Plugin name
- `description`, `version`, `author`: Standard metadata
- `displayName`, `homepage`, `repository`, `license`, `keywords`, `category`, `source`: Optional fields

### Project IR (Complete Scan Result)

**ProjectIR**:
- `skills`: SkillIR[]
- `agents`: AgentIR[]
- `instructions`: InstructionIR[]
- `mcp`: MCPIR | null
- `commands`: CommandIR[]
- `hooks`: HookIR[]
- `pluginMeta`: Optional PluginMeta
- `sourceProvider`: Detected ProviderId
- `rootDir`: Root directory that was scanned

### Conversion Output Types

**ConvertedFile** (single output file):
- `path`: Output path relative to target root
- `content`: File content (text)
- `type`: ElementType (which category this file belongs to)
- `warnings`: string[] (lossy conversions, unsupported features)

**ConvertOptions**:
- `from`: Optional source ProviderId (auto-detected if not specified)
- `to`: Target ProviderId (required)
- `dir`: Source directory to scan
- `elements`: Optional ElementType[] (filter to specific types)
- `scope`: 'user' or 'project' (where to write output; default: project)
- `projectDir`: Project root for project-scope output (defaults to cwd)
- `dryRun`: Boolean (preview without writing)
- `force`: Boolean (overwrite existing files)

**ConvertResult**:
- `ok`: Boolean success flag
- `error`: Optional error message
- `files`: ConvertedFile[]
- `warnings`: string[] (global warnings)
- `elements`: Record<ElementType, number> (count of each type)
- `sourceProvider`, `targetProvider`: Detected/target ProviderId

**ConversionProvenance** (stored in frontmatter as _converted):
- `from`: Source ProviderId
- `date`: ISO date string
- `warnings`: Optional string[] (lossy conversion warnings)

### Parser and Emitter Interfaces

```typescript
interface Parser {
  providerId: ProviderId
  parse(dir: string): Promise<ProjectIR>
}

interface Emitter {
  providerId: ProviderId
  emit(project: ProjectIR, options?: { scope?: 'user' | 'project'; projectDir?: string }): ConvertedFile[]
}
```

---

## 2. PROVIDER REGISTRY (registry.ts)

### Registry Contents

Five providers are registered:

**1. claude-code**
- Config: `.claude`
- Skills: `.claude/skills` (user: `~/.claude/skills`)
- Agents: `.claude/agents` (markdown-yaml)
- Format: `.md` files with YAML frontmatter
- Model: "Claude"
- Config file: `CLAUDE.md`
- Ask instruction: "STOP and call the AskUserQuestionTool to clarify."
- Args: mustache syntax (`{{argname}}`)
- MCP: `.mcp.json`
- Commands: `.claude/commands` (supported)
- Hooks: `.claude/settings.json` (supported)
- Plugins: Yes

**2. codex**
- Config: `.codex`
- Skills: `.agents/skills` (user: `~/.agents/skills`)
- Agents: `.codex/agents` (TOML format)
- Format: `.toml` files
- Model: "GPT"
- Config file: `AGENTS.md`
- Ask instruction: "ask the user directly to clarify what you cannot infer."
- Args: dollar syntax (`$ARGNAME`)
- MCP: `.codex/config.toml`
- Commands: null (not supported)
- Hooks: `.codex/hooks.json` (supported)
- Plugins: Yes

**3. gemini**
- Config: `.gemini`
- Skills: `.gemini/skills` (also reads `.agents/skills/` as alias with higher precedence)
- Agents: `.gemini/agents` (markdown-yaml)
- Format: `.md` files
- Model: "Gemini"
- Config file: `GEMINI.md`
- Ask instruction: "ask the user directly to clarify what you cannot infer."
- Args: collapsed syntax (`{{args}}` — lossy)
- MCP: `.gemini/settings.json`
- Commands: `.gemini/commands` (supported)
- Hooks: `.gemini/settings.json` (supported)
- Plugins: No

**4. opencode**
- Config: `.opencode`
- Skills: `.opencode/skills` (user: `~/.config/opencode/skills`)
- Agents: `.opencode/agents` (markdown-yaml)
- Format: `.md` files
- Model: "Claude" (similar to Claude Code)
- Config file: `AGENTS.md`
- Ask instruction: "STOP and call the AskUserQuestionTool to clarify."
- Args: mustache syntax (`{{argname}}`)
- MCP: `opencode.json` (root level)
- Commands: `.opencode/commands` (supported)
- Hooks: null (not supported)
- Plugins: No

**5. kiro**
- Config: `.kiro`
- Skills: `.kiro/skills` (user: `~/.kiro/skills`)
- Agents: `.kiro/agents` (JSON format)
- Format: `.json` files
- Model: "Claude"
- Config file: `.kiro/settings.json`
- Ask instruction: "ask the user directly to clarify what you cannot infer."
- Args: none (no placeholder syntax)
- MCP: `.kiro/settings/mcp.json`
- Commands: null (not supported, converted to skills)
- Hooks: `.kiro/hooks` (per-hook `.kiro.hook` JSON files)
- Plugins: No

### Registry Functions

- `getProvider(id: ProviderId | string): Provider | null` — Look up by ID
- `getAllProviders(): Provider[]` — Return all registered providers
- `getProvidersSupporting(element: ElementType): Provider[]` — Filter by capability
- `resolveHomePath(pathWithTilde: string): string` — Expand ~ to home directory

---

## 3. ALL EMITTERS

Location: `lib/converter/emitters/`

### Emitter Registry (index.ts)

Maps ProviderId → lazy-loaded emitter. Supports dynamic imports to avoid circular deps.

---

### 3.1 Claude Code Emitter (claude.ts)

**Provided Target:** 'claude-code' (richest target — lossless)

**Output Structure:**
- Skills: `.claude/skills/{dirName}/SKILL.md` (full frontmatter + body)
- Agents: `.claude/agents/{fileName}.md` (YAML frontmatter + body)
- Instructions: `.claude/{fileName}` or `.claude/rules/{fileName}` (depending on isRule flag)
- MCP: `.mcp.json` (JSON with `{ mcpServers: {...} }`)
- Commands: `.claude/commands/{name}.md` (markdown)
- Hooks: `.claude/settings.local.json` (JSON, grouped by event/matcher)

**Frontmatter Fields (Full):**
Skills: name, description, user-invocable, args, license, compatibility, metadata, allowed-tools, paths
Agents: name, description, model, temperature, effort, tools, disallowedTools, permissionMode, maxTurns, timeoutMins, background, isolation, mcpServers, skills, hooks, memory

**MCP Handling:**
- Direct JSON serialization of MCPServerDef to mcpServers object
- Preserves all fields: command, args, env, type, url, headers
- File path: `.mcp.json` (root level)

**Hooks Handling:**
- Grouped by event with sub-groups for matchers
- Schema: `{ hooks: { [event]: [{ matcher?, hooks: [{ type, command?, url? }] }] } }`
- Writes to `.claude/settings.local.json` with merge warning

**Provenance:**
- Injects `_converted` field in frontmatter if source ≠ claude-code
- Records source provider ID and ISO date

---

### 3.2 Codex Emitter (codex.ts)

**Provided Target:** 'codex' (lossy: drops most skill fields, agents to TOML)

**Output Structure:**
- Skills: `.agents/skills/{safeDirName}/SKILL.md` (minimal frontmatter, body syntax: `$ARGNAME`)
- Agents: `.codex/agents/{safeAgentFileName}.toml` (TOML format)
- Instructions: `AGENTS.md` (merged, with rule headers)
- MCP: `.codex/config.toml` (`[mcp_servers.X]` sections)
- Commands: `.agents/skills/{name}/SKILL.md` (converted to skills — lossy)
- Hooks: `.codex/hooks.json` (JSON grouped by event)

**Skill Frontmatter (Minimal):**
- name, description (required)
- license (if present), compatibility (if present)
- argument-hint (computed from args, e.g., `<arg1> [arg2]`)
- Strips: allowed-tools, metadata, paths, user-invocable (full args not supported)

**Skill Body Transform:**
- `{{argname}}` → `$ARGNAME` (mustache to dollar)
- Only if userInvokable=true

**Agent Fields (TOML):**
- name, description
- developer_instructions (from body)
- model, model_reasoning_effort
- sandbox_mode (mapped from permissionMode: plan→read-only, dontAsk→workspace-write, bypassPermissions→danger-full-access)
- Drops: temperature, tools, maxTurns, hooks, mcpServers (inline), background, isolation

**MCP Output:**
- TOML section: `[mcp_servers.{name}]` with command, args, env, url, http_headers
- Merge warning included

**Lossy Warnings:**
- Skills: allowed-tools, compatibility, metadata, paths
- Agents: temperature, tools, maxTurns, hooks, mcpServers (inline only, use config.toml)
- Commands → Skills conversion noted

---

### 3.3 Gemini Emitter (gemini.ts)

**Provided Target:** 'gemini' (lossy: args collapse to {{args}}, minimal skill fields)

**Output Structure:**
- Skills: `.gemini/skills/{dirName}/SKILL.md` (minimal frontmatter, collapsed args)
- Agents: `.gemini/agents/{fileName}.md` (YAML, limited fields)
- Instructions: `GEMINI.md` (merged)
- MCP: `.gemini/settings.json` (JSON under `{ mcpServers: {...} }`)
- Commands: `.gemini/commands/{safeCmdName}.toml` (TOML with prompt field)
- Hooks: Not explicitly output (recommendations to use settings.json)

**Skill Frontmatter (Minimal):**
- name, description, user-invocable (if true)
- Strips: allowed-tools, license, metadata, paths, args (individual names lost)

**Skill Body Transform:**
- All `{{argname}}` or `$ARGNAME` → `{{args}}`
- Deduplicates consecutive `{{args}}`
- Warning: individual arg names not recoverable

**Agent Fields (YAML):**
- name, description, model, temperature (dropped!), tools, disallowedTools, permissionMode (dropped!), maxTurns→max_turns, timeoutMins→timeout_mins, background, isolation, mcpServers, skills, hooks, memory

**Lossy Warnings:**
- Skills: args collapse, no allowed-tools, license, metadata, paths
- Agents: permissionMode not supported
- Hooks: recommendations to use settings.json instead

---

### 3.4 Kiro Emitter (kiro.ts)

**Provided Target:** 'kiro' (lossy: agents to JSON with file:// URIs, args not supported)

**Output Structure:**
- Skills: `.kiro/skills/{dirName}/SKILL.md` (minimal frontmatter)
- Agents: `.kiro/agents/{fileName}.json` (JSON) + `.kiro/agents/{fileName}-prompt.md` (body file)
- Instructions: `.kiro/steering/{fileName}` (rules) or `.kiro/steering/AGENTS.md` (merged non-rules)
- MCP: `.kiro/settings/mcp.json` (JSON under `{ mcpServers: {...} }`)
- Commands: `.kiro/skills/{name}/SKILL.md` (converted to skills — lossy)
- Hooks: `.kiro/hooks/{hookName}.kiro.hook` (per-hook JSON files)

**Skill Frontmatter (Minimal):**
- name, description
- Strips: allowed-tools, args (named args not supported), user-invocable, paths

**Agent Fields (JSON):**
- name, description
- prompt: `file://{fileName}-prompt.md` (body written to separate file)
- model, tools, mcpServers, hooks
- resources: [skill://{skillName}, ...] or custom from extras.kiro
- Kiro extras (from agent.extras.kiro) spread to top level
- Drops: temperature, reasoningEffort, permissionMode, maxTurns, background, isolation, memory

**Hook Format (Per-Kiro Spec):**
```json
{
  "name": "eventName-matcher",
  "description": "Hook for event (matcher)",
  "version": "1.0",
  "when": { "event": "PreToolUse", "matcher": "..." },
  "then": { "type": "shell|http", "command": "..." }
}
```

**MCP Output:**
- JSON under `.kiro/settings/mcp.json`
- Keys: command, args, env, url

---

### 3.5 OpenCode Emitter (opencode.ts)

**Provided Target:** 'opencode' (near-full parity with Claude, field name mappings)

**Output Structure:**
- Skills: `.opencode/skills/{dirName}/SKILL.md` (same frontmatter as Claude, except paths)
- Agents: `.opencode/agents/{fileName}.md` (YAML with field name mapping)
- Instructions: `AGENTS.md` (merged)
- MCP: `opencode.json` (JSON under `{ mcp: {...} }`)
- Commands: `.opencode/commands/{name}.md` (markdown)
- Hooks: Not supported (warning notes plugin system for hooks)

**Skill Frontmatter:**
- Same as Claude EXCEPT paths field stripped (not supported)

**Agent Field Mapping:**
- effort → variant (reasoningEffort → variant)
- maxTurns → steps
- All other fields preserved

**MCP Output:**
- JSON at `opencode.json` (root level, not nested under `.opencode/`)
- Structure: `{ mcp: { [name]: { command?, args?, env?, url?, type: 'local'|'remote' } } }`

**Lossy Warnings:**
- Skills: paths not supported
- Agents: background, isolation, hooks not supported (use plugin system for hooks)

---

### 3.6 Shared Emitter Utilities (shared.ts)

**emitSkill()**:
- Builds full SKILL.md from SkillIR
- Frontmatter: name, description, user-invocable, args, license, compatibility, metadata, allowed-tools, paths
- Guards: warns if name/description empty
- Applies fieldsToStrip, extraFrontmatter, provenance
- Returns ConvertedFile

**emitSkillAuxFiles()**:
- Walks references/ and auxiliary files
- Returns ConvertedFile[] for each auxiliary

**emitMarkdownAgent()**:
- Builds agent markdown with YAML frontmatter
- Fields: name, description, model, temperature, effort, tools, disallowedTools, permissionMode, maxTurns, timeoutMins, background, isolation, mcpServers, skills, hooks, memory
- Optional fieldMapping (e.g., effort → variant)
- Returns ConvertedFile

**buildArgumentHint()**:
- Converts SkillArg[] to hint string
- Required: `<name>`, Optional: `[name]` or `[name=default]`

---

## 4. ALL PARSERS

Location: `lib/converter/parsers/`

### Parser Registry (index.ts)

Maps ProviderId → lazy-loaded parser. Same pattern as emitters.

---

### 4.1 Claude Code Parser (claude.ts)

**Source Provider:** 'claude-code' (richest source — captures all IR fields)

**Layout Detection:**
- Plugin layout: `skills/` at root + no `.claude/skills/`
- Project layout: `.claude/skills/` exists
- Scans accordingly

**Skills Scanning:**
- Directory: `.claude/skills/` (or `skills/` for plugins)
- Per skill: `{skillDir}/SKILL.md` parsed by shared parser
- Auxiliary: references/, scripts, assets all captured

**Agents Scanning:**
- Directory: `.claude/agents/` (or `agents/` for plugins)
- Files: `{agentName}.md` parsed as YAML+body

**Instructions Scanning:**
- `CLAUDE.md` at root
- `.claude/CLAUDE.md` (fallback)
- `.claude/rules/*.md` (marked as isRule=true)

**MCP Scanning:**
- `.mcp.json` parsed as JSON
- Keys: { mcpServers: { [name]: { command?, args?, env?, type?, url?, headers? } } }

**Commands Scanning:**
- `.claude/commands/*.md` (project)
- `commands/*.md` (plugin)
- Full content stored (markdown)

**Hooks Scanning:**
- `.claude/settings.json`
- Schema: { hooks: { [event]: [{ matcher?, hooks: [{ type, command?, url? }] }] } }
- Unpacks to HookIR[]

---

### 4.2 Codex Parser (codex.ts)

**Source Provider:** 'codex' (lossy: TOML agents, dollar-syntax args, config.toml MCP)

**Skills Scanning:**
- Directory: `.agents/skills/`
- SKILL.md with argument-hint frontmatter
- recoverDollarArgs() for `$ARGNAME` patterns in body

**Agents Scanning:**
- Directory: `.codex/agents/`
- Files: `{name}.toml` (parsed via toml lib)
- Reconstructs: name, description, developer_instructions→body, model, sandbox_mode→permissionMode mapping, etc.

**Instructions Scanning:**
- `AGENTS.md` at root (split into sections)

**MCP Scanning:**
- `.codex/config.toml`
- Section: `[mcp_servers.{name}]` with command, args, env, url, http_headers→headers

**Commands, Hooks:**
- Not supported (null)

---

### 4.3 Gemini Parser (gemini.ts)

**Source Provider:** 'gemini' (lossy: collapsed args, minimal fields)

**Skills Scanning:**
- Primary: `.gemini/skills/`
- Alias: `.agents/skills/` (higher precedence if both exist)
- detectMustacheArgs() for `{{args}}`

**Agents Scanning:**
- Directory: `.gemini/agents/`
- Files: `.md` (YAML+body)
- Field mappings: max_turns→maxTurns, timeout_mins→timeoutMins

**Instructions Scanning:**
- `GEMINI.md` at root

**MCP Scanning:**
- `.gemini/settings.json` → mcpServers key

**Commands Scanning:**
- `.gemini/commands/`
- Files: `.toml` parsed (name, description, prompt)

**Hooks:**
- Not supported (null)

---

### 4.4 OpenCode Parser (opencode.ts)

**Source Provider:** 'opencode' (similar to Claude, near-full parity)

**Skills Scanning:**
- Directory: `.opencode/skills/`
- SKILL.md (same format as Claude)

**Agents Scanning:**
- Directory: `.opencode/agents/`
- Files: `.md` (YAML+body)
- Field mappings: variant→effort, steps→maxTurns

**Instructions Scanning:**
- `AGENTS.md` at root

**MCP Scanning:**
- `opencode.json` → mcp key (structure: { mcp: { [name]: {...} } })

**Commands Scanning:**
- `.opencode/commands/`
- Files: `.md` (markdown)

**Hooks:**
- Not supported (null)

---

### 4.5 Kiro Parser (kiro.ts)

**Source Provider:** 'kiro' (lossy: JSON agents, no named args, per-hook files)

**Skills Scanning:**
- Directory: `.kiro/skills/`
- SKILL.md (minimal frontmatter)
- Body may be inline or external reference

**Agents Scanning:**
- Directory: `.kiro/agents/`
- Files: `.json` (parsed as JSON)
- prompt field: can be inline string or file:// URI (reads external file if needed)
- resources: converted to skills[] (skill://) + kiro extras

**Instructions Scanning:**
- `.kiro/steering/`
- Rule files: `{name}.md` (isRule=true)
- Non-rule: `AGENTS.md` (merged)

**MCP Scanning:**
- `.kiro/settings/mcp.json` → mcpServers key

**Hooks Scanning:**
- `.kiro/hooks/*.kiro.hook`
- Per-file: { when: { event, matcher? }, then: { type, command? } }
- Reconstructs event, matcher, type, command

**Commands:**
- Not supported (null)

---

### 4.6 Shared Parser Logic (shared.ts)

**Type Coercion Helpers:**
- `asStringOrNull()`: Converts frontmatter values to string or null
- `asRecordOrNull()`: Coerces to Record<string, string> or null
- `asPathsOrNull()`: Accepts string or string[] for paths

**Skill Parsing:**
- `parseSkillsDir()`: Scans directory for {dirName}/SKILL.md patterns
- `readReferences()`: Collects reference/ and references/ files
- `scanAuxFiles()`: Collects auxiliary files (excluding SKILL.md, reference files)

**Argument Parsing:**
- `normalizeArgs()`: Converts frontmatter args to SkillArg[] canonical form
- `parseArgumentHint()`: Parses `<required> [optional] [opt=default]` syntax
- `recoverDollarArgs()`: Extracts `$ARGNAME` patterns from body
- `detectMustacheArgs()`: Extracts `{{argname}}` patterns (skips `{{args}}`)

**Agent Parsing:**
- `parseMarkdownAgentsDir()`: Scans `.md` files with YAML frontmatter
- Generic YAML→AgentIR mapping (source-specific variants in provider parsers)

---

## 5. MAIN ENTRY POINTS

### 5.1 convert.ts — Main Orchestrator

**convert(options: ConvertOptions): Promise<ConvertResult>**

**Pipeline:**
1. Resolve source directory (expand ~)
2. Auto-detect source provider if not specified (detectProvider)
3. Validate both source and target providers exist
4. Parse source directory with getParser(fromId)
5. Filter to requested element types (if specified)
6. Apply rewriters:
   - Skills: rewriteSkillBodies (args + body text)
   - Agents: rewriteBody (text), rewriteAgentModels, rewriteAgentTools
   - Instructions: rewriteBody (text only)
7. Emit to target format with getEmitter(toId)
8. Check for intra-plugin conflicts (duplicate names within output)
9. Check for standalone conflicts (unless --force)
10. Write to disk (unless --dryRun)
11. Return ConvertResult with file list, warnings, counts

**Conflict Guards:**
- Path traversal blocked: emitted path must not escape output root
- Intra-plugin: no duplicate element names within generated output
- Standalone: no conflicts with existing standalone elements at target scope

**Output Root Determination:**
- User scope: `process.env.HOME` (emitted paths include client dir prefix like `.claude/`)
- Project scope: `options.projectDir || cwd()`

**scan(dir, sourceProvider?): Promise<ProjectIR | null>**
- Convenience function: parse a directory without converting
- Returns ProjectIR or null if provider not detected

---

### 5.2 detect.ts — Auto-Detection

**detectProvider(inputPath): Promise<DetectResult>**

**Detection Strategy (priority order):**
1. Directory pattern matching (`.claude/`, `.codex/`, etc.) — high confidence
2. Check if path is a project root with client config dirs — high/medium confidence
3. Single file detection (extension, content analysis) — medium confidence

**Directory Patterns:**
- `/\.claude/` → claude-code
- `/\.codex/` → codex
- `/\.gemini/` → gemini
- `/\.opencode/` → opencode
- `/\.kiro/` → kiro

**Project Root Detection:**
- Checks for provider.configDir in directory
- If multiple detected, prefers claude-code (richest)
- Falls back to detecting SKILL.md (standalone skill)

**Single File Detection:**
- `.toml` → codex agent (medium confidence)
- `.json` → kiro agent if has prompt/resources fields (medium confidence)
- `SKILL.md` → detect from parent directory

**Security:**
- validateResolvedPath(): rejects non-normalized paths (prevents traversal)
- Path must not contain ".." after normalization

---

**detectElements(dir, providerId): Promise<ElementType[]>**
- Checks which element types exist in a directory for a given provider
- Tests directory/file existence for: skills, agents, instructions, mcp, commands, hooks

---

**parseGitHubUrl(input): { isGitHub, owner?, repo?, branch?, subPath? }**
- Parses shorthand: `github:owner/repo#branch`
- Parses full URLs: `https://github.com/owner/repo/tree/branch/subpath`
- Returns parsed components or isGitHub=false

---

## 6. REWRITING SYSTEM (lib/converter/rewrite/)

### 6.1 Argument Placeholder Rewriting (args.ts)

**rewriteArgs(text, source, target, args, warnings): string**

**Syntax Categories:**
- MUSTACHE: `{{argname}}` (Claude, OpenCode)
- DOLLAR: `$ARGNAME` (Codex)
- COLLAPSED: `{{args}}` (Gemini) — lossy
- NONE: no syntax (Kiro)

**Transformation Rules:**
- Mustache ↔ Dollar: Direct substitution
- Any → Collapsed: All named args → `{{args}}` (lossy, warns)
- Collapsed → Any: Cannot recover names (warns)

**rewriteSkillBodies(skills, source, target, warnings): SkillIR[]**
- Applies body + args rewriting to all skills
- Rewrites references and auxiliary files too
- Returns new array (no mutation)

---

### 6.2 Body Text Rewriting (body.ts)

**rewriteBody(text, source, target): string**
- Rewrites instruction/ask phrases to match target model name
- Example: "STOP and call the AskUserQuestionTool" (Claude) → "ask the user directly to clarify" (others)
- Provider-specific ask instructions from registry

---

### 6.3 Agent Model Mapping (model.ts)

**rewriteAgentModels(agents, source, target, warnings): AgentIR[]**
- Maps model names between providers
- Claude: claude-3-5-sonnet-*
- Codex: gpt-4, gpt-4-turbo, o1, etc.
- Gemini: gemini-2.0-flash, gemini-1.5-pro, etc.
- Kiro: claude-3-5-sonnet-*, gpt-4, etc.

---

### 6.4 Agent Tool Mapping (tools.ts)

**rewriteAgentTools(agents, source, target, warnings): AgentIR[]**
- Maps tool format between providers
- Claude: array of tool names
- Codex: optional (some contexts don't support it)
- Gemini: array
- Kiro: optional
- OpenCode: array

---

## 7. UTILITY MODULES

### 7.1 Frontmatter Utils (utils/frontmatter.ts)

**parseFrontmatter(content): { data, body }**
- Uses gray-matter library
- Returns YAML data object and markdown body

**stringifyFrontmatter(data, body, provenance?): string**
- Injects `_converted` field if provenance provided
- Serializes with gray-matter

**stripClientSpecificFields(data, fieldsToStrip): Record<string, unknown>**
- Returns cleaned object (non-mutating)
- Always removes `_converted` from source

---

### 7.2 File System Utils (utils/fs.ts)

- `readFileOr(filePath, defaultContent?)`: Read file or return default/null
- `writeFile(filePath, content)`: Write file with directory creation
- `fileExists(filePath)`: Check if file exists
- `listDirs(dirPath)`: List subdirectories
- `listFilesRecursive(dirPath, basePath)`: Recursive file listing

---

### 7.3 TOML Utils (utils/toml.ts)

- `stringifyToml(obj)`: Serialize object to TOML
- Handles nested objects, arrays, dates

---

### 7.4 Warning Collector (utils/warnings.ts)

```typescript
class WarningCollector {
  add(message: string): void
  lossyField(elementName: string, fieldName: string, reason: string): void
  lossyElement(elementType: string, elementName: string, reason: string): void
  hasWarnings(): boolean
  getWarnings(): string[]
}
```

---

### 7.5 Plugin Utils (utils/plugin.ts)

- Plugin metadata detection
- Version checking
- Manifest parsing

---

### 7.6 GitHub Utils (utils/github.ts)

- GitHub URL parsing
- Repository cloning
- Branch/ref handling

---

## 8. CONFLICT DETECTION (conflicts.ts)

**checkIntraPluginConflicts(files): ConflictCheckResult**
- Scans files for duplicate names WITHIN the generated output
- Blocks conversion if duplicates found

**checkStandaloneConflicts(files, targetProvider, scope, projectDir): ConflictCheckResult**
- Checks standalone elements at target scope
- Only checks: skills (folder names), agents (file names)
- Skips plugin elements (use namespace prefixes)
- Scope isolation: user ↔ user, project ↔ project (no cross-scope conflicts)

**ConflictInfo:**
- name, type, existingPath, existingSource (standalone/plugin), scope

---

## 9. CONVERSION FLOW DIAGRAM

```
INPUT (ConvertOptions)
  ↓
[detect.ts]
  Auto-detect source provider
  (if not specified)
  ↓
[getParser(providerId)]
  Load parser module
  ↓
[Parser.parse(dir)]
  Scan file system
  Extract frontmatter, body, refs
  ↓
ProjectIR (unified intermediate)
  {
    skills: SkillIR[],
    agents: AgentIR[],
    instructions: InstructionIR[],
    mcp: MCPIR,
    commands: CommandIR[],
    hooks: HookIR[],
    sourceProvider,
    rootDir
  }
  ↓
[Rewrite Phase]
  - rewriteSkillBodies (args + body text)
  - rewriteBody (instructions)
  - rewriteAgentModels (model mapping)
  - rewriteAgentTools (tool mapping)
  ↓
[getEmitter(targetProvider)]
  Load emitter module
  ↓
[Emitter.emit(ProjectIR)]
  Convert IR to target format
  Generate ConvertedFile[]
  ↓
ConvertedFile[]
  {
    path: string (relative to output root)
    content: string
    type: ElementType
    warnings: string[]
  }
  ↓
[Conflict Checks]
  - Intra-plugin duplicates
  - Standalone conflicts
  ↓
[Write Phase]
  - Resolve output root (user vs project scope)
  - Guard path traversal
  - Write files (unless --dryRun)
  ↓
OUTPUT (ConvertResult)
  {
    ok: boolean,
    error?: string,
    files: ConvertedFile[],
    warnings: string[],
    elements: Record<ElementType, number>,
    sourceProvider,
    targetProvider
  }
```

---

## 10. MCP HANDLING BY EMITTER

### Common Pattern

All emitters preserve the MCPServerDef structure during conversion:

```typescript
interface MCPServerDef {
  name: string
  command?: string
  args?: string[]
  env?: Record<string, string>
  type?: string
  url?: string
  headers?: Record<string, string>
}
```

### Per-Emitter Output Paths & Format

| Provider | Path | Format | Nesting | Type Inference |
|----------|------|--------|---------|---|
| claude-code | `.mcp.json` | JSON | `{ mcpServers: {...} }` | Auto from command/url |
| codex | `.codex/config.toml` | TOML | `[mcp_servers.X]` | Auto from command/url |
| gemini | `.gemini/settings.json` | JSON | `{ mcpServers: {...} }` | Auto from command/url |
| opencode | `opencode.json` | JSON | `{ mcp: {...} }` | Auto, sets type: 'local'/'remote' |
| kiro | `.kiro/settings/mcp.json` | JSON | `{ mcpServers: {...} }` | Auto from command/url |

### Arg & Env Preservation

All emitters preserve args and env as-is:
- args: string[]
- env: Record<string, string>

HTTP-specific fields (url, headers) preserved for HTTP transports.

### Type Inference

Emitters infer `type` field if not explicit:
- command present → 'stdio'
- url present → 'http'

---

## 11. GAPS RELATIVE TO ACPLUGIN CHANGES

### Known Limitations

1. **Plugin Metadata**: acplugin defines extensive plugin.toml schema (tags, features, resource lists) — not yet integrated into ProjectIR or emitters.

2. **Resources**: acplugin supports `resources:` (file:// URIs to bundled files) — only Kiro emitter implements partial resource handling via extras.kiro.resources.

3. **MCPServerDef Extensions**: acplugin may extend MCPServerDef with additional fields (e.g., resource_references, authentication) — not yet modeled in converter types.

4. **Hooks Standardization**: acplugin standardizes hook event names and matchers across all providers — converter assumes provider-specific event naming and may need normalization mappings.

5. **Tool Aliasing**: Codex and Kiro support tool aliasing (custom tool names) — not captured in AgentIR.tools field.

6. **Skill Paths Glob**: Claude Code v2.1.86+ supports `paths: string[]` for skill activation globs — only Claude and OpenCode parsers support this; others drop the field without warning.

7. **Agent Isolation Modes**: Claude Code supports isolation levels (plugin, sandbox, file-restricted) — not fully mapped to other providers.

8. **Command/Hook Inline vs Separate**: Some providers support inline hooks/commands in agent definitions (Claude, Kiro) while others require separate files — conversion may not preserve intent.

9. **Plugin System Parity**: Only claude-code and codex support supportsPlugins=true — no converter logic for plugin-scoped elements (commands, hooks).

10. **Frontmatter Strict Validation**: Converter does not validate frontmatter schemas (e.g., required vs optional fields) per provider — relies on emitters to guard.

### Areas for Future Integration

- Plugin.toml parsing and schema validation
- Resource bundling and URI resolution
- Hook event standardization (mapping between providers)
- Tool alias management
- Agent isolation level mapping
- Plugin-scoped element conversion
- Dry-run → detailed diff output

---

## 12. FILE SUMMARY

| File | LOC | Role |
|------|-----|------|
| types.ts | ~400 | Core IR type definitions (ProjectIR, SkillIR, AgentIR, etc.) |
| registry.ts | ~80 | Provider metadata registry (5 providers × 18 fields each) |
| convert.ts | ~180 | Main orchestration pipeline (parse → rewrite → emit → write) |
| detect.ts | ~190 | Auto-detection of source provider and element types |
| emitters/index.ts | 20 | Lazy-loaded emitter registry |
| emitters/shared.ts | ~100 | Shared emitter utilities (emitSkill, emitAgent, etc.) |
| emitters/claude.ts | ~70 | Claude Code emitter (lossless) |
| emitters/codex.ts | ~180 | Codex emitter (lossy: TOML agents, dollar args) |
| emitters/gemini.ts | ~120 | Gemini emitter (lossy: collapsed args, minimal fields) |
| emitters/kiro.ts | ~190 | Kiro emitter (lossy: JSON agents, per-hook files) |
| emitters/opencode.ts | ~80 | OpenCode emitter (near-parity with Claude) |
| parsers/index.ts | 20 | Lazy-loaded parser registry |
| parsers/shared.ts | ~230 | Shared parser logic (skill/agent parsing, arg detection) |
| parsers/claude.ts | ~210 | Claude Code parser (richest source) |
| parsers/codex.ts | ~230 | Codex parser (TOML agents, dollar args) |
| parsers/gemini.ts | ~120 | Gemini parser (collapsed args) |
| parsers/kiro.ts | ~210 | Kiro parser (JSON agents, per-hook files) |
| parsers/opencode.ts | ~110 | OpenCode parser (similar to Claude) |
| rewrite/args.ts | ~100 | Argument placeholder rewriting (mustache ↔ dollar ↔ collapsed) |
| rewrite/body.ts | ~30 | Body text rewriting (instruction phrases) |
| rewrite/model.ts | ~50 | Agent model name mapping |
| rewrite/tools.ts | ~50 | Agent tool format mapping |
| utils/frontmatter.ts | ~60 | YAML frontmatter parsing/serialization |
| utils/fs.ts | ~80 | File system operations (read, write, list) |
| utils/github.ts | ~50 | GitHub URL parsing and utilities |
| utils/plugin.ts | ~40 | Plugin metadata and schema utils |
| utils/toml.ts | ~30 | TOML serialization |
| utils/warnings.ts | ~40 | Warning collection and formatting |
| conflicts.ts | ~150 | Conflict detection (intra-plugin, standalone) |
| **TOTAL** | **~3200** | **Complete cross-client converter system** |

---

## 13. CONCLUSION

The converter system is a complete bidirectional IR-hub architecture supporting six AI coding clients (Claude Code, Codex, Gemini, OpenCode, Kiro) and six element types (skills, agents, instructions, MCP, commands, hooks). The design separates concerns via:

- **Types** (IR): Unified schema for all elements
- **Registry**: Metadata for each provider (paths, formats, capabilities)
- **Parsers**: Client-specific scanning and extraction
- **Rewriters**: Format-specific transformations (args, body text, models, tools)
- **Emitters**: Client-specific output generation
- **Utils**: Shared infrastructure (frontmatter, file I/O, conflict detection)

Lossy conversions are tracked via warnings. Provenance is injected into converted files for traceability. The architecture is ready for extension with acplugin features (plugin.toml, resources, tool aliases, hook standardization).

