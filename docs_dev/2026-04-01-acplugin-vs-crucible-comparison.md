# acplugin vs crucible: Comparison Report

**Date:** 2026-04-01  
**Purpose:** Evaluate two open-source repos that convert AI coding agent plugins/skills between platforms, identify best features of each, and recommend an integration strategy for AI Maestro.

---

## 1. Project Overview

| Dimension | acplugin | crucible |
|-----------|----------|----------|
| **Author** | TokenRollAI (@disdjj) | sustinbebustin |
| **Language** | TypeScript (CommonJS) | JavaScript (ESM, Bun-native) |
| **Version** | 1.5.2 | 0.1.0 |
| **Dependencies** | gray-matter, @iarna/toml, commander, chalk, @inquirer/prompts (6 deps) | smol-toml (1 dep) |
| **Runtime** | Node.js | Bun (v1.3+) |
| **npm** | Published as `@disdjj/acplugin` | Not published |
| **License** | MIT | MIT |
| **Source lines** | ~1,300 LOC (30 files) | ~2,200 LOC (49 files) |

---

## 2. Supported Platforms

| Platform | acplugin (source) | acplugin (target) | crucible (source) | crucible (target) |
|----------|:-:|:-:|:-:|:-:|
| **Claude Code** | YES | -- | YES | YES |
| **Codex CLI** | -- | YES | YES | YES |
| **OpenCode** | -- | YES | YES | YES |
| **Cursor** | -- | YES | YES | YES |
| **Gemini / Antigravity** | -- | YES | YES | YES |
| **GitHub Copilot** | -- | -- | YES | YES |
| **Kiro** | -- | -- | YES | YES |

**Summary:**
- **acplugin** is **unidirectional**: Claude Code -> 4 targets. It cannot read from Codex/Cursor/etc.
- **crucible** is **bidirectional**: any of 7 platforms -> any of 7 platforms (7x7 = 49 conversion pairs, minus 7 identity = 42 useful pairs).
- crucible supports 2 additional platforms (GitHub Copilot, Kiro) that acplugin does not.

**Winner: crucible** (bidirectional, 7 platforms vs. 5 with one-way only)

---

## 3. Element Types Converted

### 3a. Skills

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse skills from source | YES (YAML frontmatter via gray-matter) | YES (custom YAML parser) |
| Emit skills to target | YES | YES |
| Auxiliary/reference files | YES (recursive scan of all non-SKILL.md files) | YES (reads `reference/*.md`) |
| Argument handling | Strips Claude-only fields, preserves in HTML comment | Full IR with `args` array, converts `{{argname}}` / `$ARGNAME` / `{{args}}` syntax |
| Lossy conversion warnings | Basic (per-platform) | Detailed per-field, per-skill warnings |

**Winner: crucible** for skill conversion -- it preserves and transforms argument syntax across platforms, while acplugin just drops Claude-specific fields. However, **acplugin wins on auxiliary files** -- it recursively scans ALL files in a skill directory (scripts/, assets/, etc.), not just `reference/*.md`.

### 3b. Agents

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse agents | YES (Claude Code only) | YES (all 7 platforms) |
| Emit agents | YES (TOML for Codex, YAML-frontmatter MD for others) | YES (TOML for Codex, JSON for Kiro, YAML-frontmatter MD for others) |
| Agent IR | No formal IR -- direct Claude->target conversion | Full Agent IR with 18 fields: name, description, body, model, temperature, reasoningEffort, tools, disallowedTools, permissionMode, maxTurns, timeoutMins, background, isolation, mcpServers, skills, hooks, memory, extras |
| Model mapping | YES (Claude -> GPT-5.4 / Gemini 3 Pro/Flash) | No model mapping (passes through raw model string, relies on body rewriting for model name references) |
| Tool mapping | YES (maps Claude tool names to platform equivalents, e.g., `Read` -> `read_file` for Antigravity) | Partial (stores tools array, emits where supported, warns where not) |
| Permission mapping | Basic (tools -> sandbox_mode for Codex, readonly for Cursor) | Bidirectional (Codex sandbox_mode <-> Claude permissionMode, OpenCode permission objects) |
| Kiro JSON support | -- | YES (JSON format, file:// URI resolution for prompt field, skill:// resource URIs) |
| Copilot .agent.md | -- | YES (compound extension .agent.md, handoffs, sub-agent tools) |

**Winner: crucible** for agent conversion -- its Agent IR is comprehensive and handles all 7 format variants including Kiro JSON and Codex TOML. acplugin has better model mapping logic though.

### 3c. Instructions (CLAUDE.md / AGENTS.md / rules)

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse instructions | YES (CLAUDE.md, .claude/CLAUDE.md, .claude/rules/*.md) | NO |
| Merge instructions | YES (merge multiple into AGENTS.md for Codex/OpenCode, separate .mdc files for Cursor, GEMINI.md for Antigravity) | NO |
| Rule files (.claude/rules/) | YES (converted to .cursor/rules/*.mdc with frontmatter) | NO |

**Winner: acplugin** -- crucible does not handle instruction/rule files at all.

### 3d. MCP Server Configuration

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse .mcp.json | YES | NO |
| Emit MCP config | YES (TOML for Codex, JSON for OpenCode/Cursor/Antigravity) | NO |
| HTTP vs stdio servers | YES (handles both types) | NO |

**Winner: acplugin** -- crucible does not handle MCP configuration.

### 3e. Commands (slash commands)

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse commands | YES (.claude/commands/*.md) | NO |
| Emit commands | YES (to skills for Codex/Antigravity, to commands dir for OpenCode/Cursor) | NO |

**Winner: acplugin** -- crucible does not handle commands.

### 3f. Hooks

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse hooks | YES (from settings.json, hooks.json) | NO |
| Emit hooks | Partial (Cursor hooks JSON, documented in AGENTS.md for others) | NO |
| Hook event mapping | YES (PascalCase -> camelCase for Cursor) | NO |

**Winner: acplugin** -- crucible does not handle hooks.

### 3g. Plugin Metadata

| Feature | acplugin | crucible |
|---------|----------|----------|
| Parse plugin.json | YES | NO |
| Parse marketplace.json | YES (multi-plugin marketplace repos) | NO |
| Emit plugin manifest | YES (generates .cursor-plugin/plugin.json for Cursor) | NO |

**Winner: acplugin** -- crucible has no awareness of the plugin/marketplace structure.

---

## 4. Conversion Architecture

### acplugin: Scanner -> Converter -> Writer (one-direction)

```
Source (Claude Code)
  |
  v
Scanner (claude.ts / plugin.ts)
  |-- scanSkillsDir()
  |-- scanAgentsDir()
  |-- scanCommandsDir()
  |-- scanMCPJson()
  |-- scanSettingsHooks()
  |-- scanInstructions()
  |
  v
ScanResult { skills[], instructions[], mcp, agents[], commands[], hooks }
  |
  v
Converter Layer (per element type)
  |-- converter/skill.ts     -- convertSkill(skill, platform) -> ConvertedFile
  |-- converter/agent.ts     -- convertAgent(agent, platform) -> ConvertedFile
  |-- converter/command.ts   -- convertCommand(cmd, platform) -> ConvertedFile
  |-- converter/instructions.ts -- mergeInstructions(instr[], platform) -> ConvertedFile[]
  |-- converter/mcp.ts       -- convertMCP(mcp, platform) -> ConvertedFile
  |-- converter/hooks.ts     -- convertHooks(hooks, platform) -> {files, warnings}
  |
  v
Writer Layer (per platform)
  |-- writer/codex.ts        -- generateCodex(scan) -> ConvertResult
  |-- writer/opencode.ts
  |-- writer/cursor.ts
  |-- writer/antigravity.ts
  |
  v
ConvertResult { platform, files: ConvertedFile[], warnings[] }
```

**Strengths:**
- Handles ALL element types (6 categories)
- Plugin/marketplace awareness (scans multi-plugin repos)
- GitHub repo download (tarball API + extraction)
- Strong TUI (inquirer prompts with checkbox selection)
- ConvertedFile abstraction (path + content + type) is clean

**Weaknesses:**
- One-direction only (Claude -> others)
- No intermediate representation -- conversions are ad-hoc per platform switch statements
- No body rewriting (model name mentions, config file references, etc. are NOT transformed)
- Adding a new source platform requires rewriting the entire scanner + all converters

### crucible: Parser -> IR -> Rewriter -> Emitter (bidirectional)

```
Source (any platform)
  |
  v
Parser (per platform)
  |-- parsers/claude-code.js  -- parse(dir) -> IR[]
  |-- parsers/codex.js
  |-- parsers/cursor.js
  |-- parsers/gemini.js
  |-- parsers/opencode.js
  |-- parsers/agents.js       (GitHub Copilot)
  |-- parsers/kiro.js
  |
  v
IR (Intermediate Representation)
  |  Skills: { name, description, userInvokable, args[], license, compatibility,
  |            metadata, allowedTools, body, references[] }
  |  Agents: { name, description, body, model, temperature, reasoningEffort,
  |            tools[], disallowedTools[], permissionMode, maxTurns, timeoutMins,
  |            background, isolation, mcpServers, skills[], hooks, memory, extras{} }
  |
  v
Rewriter (cross-platform body transformation)
  |-- rewrite/body.js   -- model name, config file, ask instruction
  |-- rewrite/args.js   -- {{argname}} <-> $ARGNAME <-> {{args}}
  |
  v
Emitter (per platform)
  |-- emitters/claude-code.js  -- emit(skills, dir, opts) -> filePaths[]
  |-- emitters/codex.js
  |-- emitters/cursor.js
  |-- emitters/gemini.js
  |-- emitters/opencode.js
  |-- emitters/agents.js
  |-- emitters/kiro.js
  |
  v
Written files on disk
```

**Strengths:**
- Bidirectional (any -> any via IR hub)
- Clean IR design with validation (`validateIR()`, `validateAgentIR()`)
- Body rewriting transforms model name mentions ("Claude" -> "GPT"), config file references ("CLAUDE.md" -> "AGENTS.md"), and ask instructions
- Arg syntax rewriting handles 4 different syntaxes (mustache, dollar, collapsed, none)
- Agent IR is comprehensive (18 fields + extras bag for platform-specific data)
- The `extras` field in Agent IR preserves platform-specific data that has no cross-platform equivalent (e.g., Kiro's `toolAliases`, Copilot's `handoffs`, OpenCode's `permission` objects)
- Detailed per-field lossy conversion warnings
- Adding a new platform = 1 parser + 1 emitter (O(1) not O(N))
- Minimal dependencies (1 dep: smol-toml)

**Weaknesses:**
- Skills-and-agents only (no instructions, MCP, commands, hooks, plugin metadata)
- No GitHub repo download support
- No plugin/marketplace awareness
- Custom YAML frontmatter parser (hand-written regex) instead of battle-tested library
- Bun-only runtime (not Node.js compatible without changes)
- No interactive plugin selection (only source/target platform selection)

---

## 5. Format Handling

### TOML (Codex agents)

| Feature | acplugin | crucible |
|---------|----------|----------|
| Library | `@iarna/toml` (stringify + parse) | `smol-toml` (stringify + parse) |
| Read TOML | Not needed (doesn't read from Codex) | YES (parses Codex agent .toml files) |
| Write TOML | YES (agents, MCP config) | YES (agents only) |

### JSON (Kiro agents, MCP configs)

| Feature | acplugin | crucible |
|---------|----------|----------|
| Kiro JSON agents | NO | YES (with file:// URI resolution) |
| MCP .mcp.json | YES (read) | NO |
| Various JSON configs | YES (OpenCode, Cursor, Gemini) | NO |

### YAML Frontmatter

| Feature | acplugin | crucible |
|---------|----------|----------|
| Library | `gray-matter` (parse + stringify) | Custom hand-written parser + generator |
| Robustness | Battle-tested library, handles edge cases | Basic regex-based, supports arrays of objects and scalars |
| Round-trip fidelity | Good (gray-matter preserves formatting) | Adequate for simple cases, may lose complex YAML |

### Cursor .mdc format

| Feature | acplugin | crucible |
|---------|----------|----------|
| Generate .mdc rules | YES (with frontmatter: description, alwaysApply) | NO |

---

## 6. Body Rewriting

### acplugin: NO body rewriting

acplugin copies the markdown body verbatim. Claude-specific frontmatter fields are stripped and appended as HTML comments:

```html
<!-- Claude Code specific fields (not supported on this platform):
- context: "fork"
- agent: "Explore"
-->
```

The body text itself is NOT transformed. If a skill says "refer to CLAUDE.md" or "ask Claude to...", those references remain in the output for Codex/Cursor.

### crucible: YES, three types of body rewriting

**1. Model name replacement** (`rewrite/body.js`):
- Word-boundary regex substitution: "Claude" -> "GPT" (Codex), "Gemini" (Gemini), "the model" (Cursor/Copilot/Kiro)
- Prevents false positives on partial matches

**2. Config file replacement** (`rewrite/body.js`):
- Literal string replacement: "CLAUDE.md" -> "AGENTS.md" (Codex/OpenCode), ".cursorrules" (Cursor), "GEMINI.md" (Gemini)

**3. Ask instruction replacement** (`rewrite/body.js`):
- "STOP and call the AskUserQuestionTool to clarify." -> "ask the user directly to clarify what you cannot infer." (for platforms without AskUserQuestionTool)

**4. Argument placeholder rewriting** (`rewrite/args.js`):
- `{{argname}}` (Claude/OpenCode) <-> `$ARGNAME` (Codex)
- Any -> `{{args}}` (Gemini, lossy -- collapses all named args)
- Gemini -> Any: warns that individual arg names cannot be recovered

**Winner: crucible** -- its body rewriting is a critical feature for producing usable output. Without it, converted skills reference the wrong model names and config files.

---

## 7. Best Features from Each

### What acplugin does better:

1. **Element breadth**: Handles 6 element types (skills, instructions, MCP, agents, commands, hooks) vs. crucible's 2 (skills, agents). This is the single biggest gap in crucible.

2. **Plugin/marketplace awareness**: Understands `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, can scan multi-plugin repos, generate Cursor plugin manifests. crucible has zero plugin awareness.

3. **GitHub repo download**: Direct tarball download from GitHub API with auth token support. Convert directly from `owner/repo` without cloning.

4. **Model mapping for agents**: Maps Claude model identifiers to platform-specific equivalents (e.g., `sonnet` -> `gpt-5.4`, `haiku` -> `gemini-3-flash`). crucible passes model strings through but only rewrites model NAME mentions in body text.

5. **Tool name mapping**: Maps Claude tool names to platform equivalents for agent conversion (e.g., `Read` -> `read_file`, `Bash` -> `run_terminal_command` for Antigravity).

6. **Auxiliary file support**: Recursively scans ALL files in a skill directory (scripts/, assets/, references/, etc.), not just `reference/*.md`.

7. **TUI quality**: Full interactive wizard with inquirer prompts, checkbox selection for plugins/platforms, colored output, progress indicators.

8. **Cursor plugin generation**: Generates complete `.cursor-plugin/plugin.json` manifest and remaps paths to plugin directory layout.

9. **Instruction merging**: Intelligently merges multiple instruction files (CLAUDE.md + rules) into platform-appropriate formats (.cursor/rules/*.mdc, single AGENTS.md, GEMINI.md).

### What crucible does better:

1. **Bidirectional conversion**: Any of 7 platforms -> any of 7 platforms via IR hub. This is the single biggest architectural advantage.

2. **Intermediate Representation (IR)**: Clean, validated IR for both skills and agents. Adding a new platform is O(1) (one parser + one emitter) instead of O(N) (modify every converter).

3. **Body rewriting**: Transforms model names, config file references, ask instructions, and argument placeholders in the body text. This produces output that actually works on the target platform.

4. **Agent IR comprehensiveness**: 18-field agent IR with `extras` bag for platform-specific data. Preserves Kiro-specific fields (toolAliases, keyboardShortcut), Copilot-specific fields (handoffs, target), OpenCode permission objects.

5. **Argument syntax conversion**: Full cross-platform arg placeholder conversion (`{{argname}}` <-> `$ARGNAME` <-> `{{args}}`), including deduplication when collapsing.

6. **Lossy conversion diagnostics**: Per-field, per-skill warnings for every piece of data that cannot be represented in the target format.

7. **Platform-specific format handling**: Properly handles Kiro JSON (with file:// URI resolution for prompt field, skill:// resource URIs), Copilot .agent.md (compound extension), Codex TOML (bidirectional).

8. **Minimal dependencies**: 1 dependency (smol-toml) vs. acplugin's 6. The custom YAML parser avoids the gray-matter dependency.

9. **Provider registry pattern**: Centralizes platform metadata (configDir, skillsPath, agentsPath, format, extension, modelName, configFile, askInstruction) in one place. Clean and extensible.

---

## 8. Integration Recommendation

### Goal: A single TypeScript library for AI Maestro

Combine the **architecture of crucible** with the **element breadth of acplugin** into one TypeScript ESM library.

### Architecture: Adopt crucible's IR hub pattern

```
Source (any platform)
  |
  v
Parser (per platform, per element type)
  |
  v
IR (per element type: SkillIR, AgentIR, InstructionIR, MCPIR, CommandIR, HookIR)
  |
  v
Rewriter (body text + arg syntax + model names)
  |
  v
Emitter (per platform, per element type)
  |
  v
ConvertedFile[] (path + content + type + warnings[])
```

### IR types (TypeScript)

```typescript
// From crucible (already well-designed)
interface SkillIR {
  name: string;
  description: string;
  userInvokable: boolean;
  args: { name: string; description: string; required: boolean }[];
  license: string | null;
  compatibility: unknown | null;
  metadata: unknown | null;
  allowedTools: string | null;
  body: string;
  references: { path: string; content: string }[];
  auxFiles: { relativePath: string; content: string }[]; // from acplugin
}

// From crucible (already comprehensive)
interface AgentIR {
  name: string;
  description: string;
  body: string;
  model: string | null;
  temperature: number | null;
  reasoningEffort: string | null;
  tools: string[] | null;
  disallowedTools: string[] | null;
  permissionMode: string | null;
  maxTurns: number | null;
  timeoutMins: number | null;
  background: boolean;
  isolation: string | null;
  mcpServers: Record<string, unknown> | null;
  skills: string[] | null;
  hooks: Record<string, unknown> | null;
  memory: string | null;
  extras: Record<string, unknown>;
}

// NEW -- from acplugin (no crucible equivalent)
interface InstructionIR {
  fileName: string;
  content: string;
  isRule: boolean;
}

// NEW -- from acplugin (no crucible equivalent)
interface MCPIR {
  servers: {
    name: string;
    command?: string;
    args?: string[];
    env?: Record<string, string>;
    type?: string;
    url?: string;
    headers?: Record<string, string>;
  }[];
}

// NEW -- from acplugin (no crucible equivalent)
interface CommandIR {
  name: string;
  content: string;
}

// NEW -- from acplugin (no crucible equivalent)
interface HookIR {
  event: string;
  matcher?: string;
  type: string;
  command?: string;
  url?: string;
}

// Combined scan result
interface ProjectIR {
  skills: SkillIR[];
  agents: AgentIR[];
  instructions: InstructionIR[];
  mcp: MCPIR | null;
  commands: CommandIR[];
  hooks: HookIR[];
  pluginMeta?: PluginMeta;
}
```

### Provider registry (from crucible, extended)

```typescript
interface Provider {
  id: string;
  displayName: string;
  configDir: string;
  skillsPath: string;
  agentsPath: string;
  agentsFormat: 'markdown-yaml' | 'json' | 'toml';
  agentsExtension: string;
  modelName: string;
  configFile: string;
  askInstruction: string;
  // NEW extensions:
  instructionFile: string;         // 'AGENTS.md' | '.cursor/rules/' | 'GEMINI.md'
  mcpConfigPath: string | null;    // '.codex/config.toml' | 'opencode.json' | etc.
  commandsPath: string | null;     // '.opencode/commands/' | '.cursor/commands/' | null
  hooksFormat: string | null;      // 'json' | 'settings-json' | null
  supportsPlugins: boolean;
}
```

### Minimal API Surface

```typescript
// Core conversion
export function convert(options: {
  from: string;          // provider ID
  to: string;            // provider ID
  dir: string;           // project root
  elements?: string[];   // ['skills', 'agents', 'instructions', 'mcp', 'commands', 'hooks']
  dryRun?: boolean;
  force?: boolean;
}): Promise<ConvertResult>;

// Scanning
export function scan(dir: string, source?: string): Promise<ProjectIR>;

// Plugin/marketplace
export function scanMarketplace(dir: string): Promise<{ name: string; plugins: ProjectIR[] }>;

// Provider info
export function getProviders(): Provider[];
export function getProvider(id: string): Provider | null;

// GitHub integration
export function downloadRepo(source: string): Promise<{ dir: string; cleanup: () => void }>;

// Result type
interface ConvertResult {
  ok: boolean;
  error?: string;
  files: { path: string; content: string; type: string }[];
  warnings: string[];
}
```

### What to take from each repo:

| Component | Take from | Reason |
|-----------|-----------|--------|
| Overall architecture (IR hub) | crucible | Bidirectional, O(1) new platform cost |
| Skill IR + validation | crucible | Already validated and tested |
| Agent IR + validation | crucible | 18-field comprehensive IR with extras |
| Body rewriting (model, config, args) | crucible | Critical for usable output |
| Provider registry | crucible | Clean, extensible |
| Instruction handling | acplugin | crucible has none |
| MCP config handling | acplugin | crucible has none |
| Command handling | acplugin | crucible has none |
| Hook handling | acplugin | crucible has none |
| Plugin/marketplace scanning | acplugin | crucible has none |
| GitHub repo download | acplugin | crucible has none |
| Model mapping (for agents) | acplugin | crucible only rewrites body text mentions |
| Tool name mapping | acplugin | crucible doesn't map tool names |
| Auxiliary file scanning | acplugin | crucible only reads reference/*.md |
| Cursor plugin manifest generation | acplugin | crucible has none |
| YAML frontmatter handling | acplugin (gray-matter) | More robust than crucible's hand-written parser |
| TOML handling | crucible (smol-toml) | Lighter than @iarna/toml, bidirectional |
| Lossy conversion warnings | crucible | More granular and systematic |
| TUI / CLI | acplugin (commander + inquirer) | More complete wizard flow |

### Implementation phases:

1. **Phase 1**: Port crucible's IR + parser + emitter pattern to TypeScript. Add gray-matter for YAML frontmatter. Add smol-toml for TOML. Create the 7 parsers + 7 emitters for skills and agents with body rewriting.

2. **Phase 2**: Port acplugin's instruction, MCP, command, and hook handling into the IR pattern. Create InstructionIR, MCPIR, CommandIR, HookIR types. Write parsers and emitters for these (initially Claude Code source only, matching acplugin's current coverage).

3. **Phase 3**: Add plugin/marketplace scanning from acplugin. Add GitHub repo download. Build the CLI with commander + interactive prompts.

4. **Phase 4**: Extend instruction/MCP/command/hook parsing to all 7 platforms (bidirectional) as those platforms add support for these element types.

### File structure:

```
src/
  types.ts              -- All IR types, Provider, ConvertResult
  registry.ts           -- Provider registry (from crucible)
  convert.ts            -- Main conversion orchestrator
  scan.ts               -- Project scanning / detection
  github.ts             -- GitHub repo download (from acplugin)
  
  parsers/
    index.ts            -- Parser registry
    shared.ts           -- Shared parsing logic
    claude-code.ts      -- Claude Code parser (skills, agents, instructions, MCP, commands, hooks)
    codex.ts            -- Codex parser
    cursor.ts           -- Cursor parser
    gemini.ts           -- Gemini parser
    opencode.ts         -- OpenCode parser
    copilot.ts          -- GitHub Copilot parser
    kiro.ts             -- Kiro parser
    
  emitters/
    index.ts            -- Emitter registry
    shared.ts           -- Shared emit logic
    claude-code.ts
    codex.ts
    cursor.ts
    gemini.ts
    opencode.ts
    copilot.ts
    kiro.ts
    
  rewrite/
    body.ts             -- Model name, config file, ask instruction rewriting (from crucible)
    args.ts             -- Argument placeholder syntax conversion (from crucible)
    model.ts            -- Model identifier mapping (from acplugin)
    tools.ts            -- Tool name mapping (from acplugin)
    
  utils/
    frontmatter.ts      -- YAML frontmatter (gray-matter wrapper)
    toml.ts             -- TOML (smol-toml wrapper)
    fs.ts               -- File system utilities
    warnings.ts         -- Warning collector (from crucible)
```

### Estimated effort:

- Phase 1 (skills + agents, bidirectional): ~3 days (mostly porting + TypeScript types)
- Phase 2 (instructions + MCP + commands + hooks): ~2 days (porting from acplugin)
- Phase 3 (plugin/marketplace + GitHub + CLI): ~2 days
- Phase 4 (full bidirectional for all element types): ongoing as platforms evolve

---

## 9. Summary Table

| Criterion | acplugin | crucible | Winner |
|-----------|:--------:|:--------:|:------:|
| Platform count | 5 (1 source) | 7 (all bidirectional) | crucible |
| Conversion direction | One-way | Bidirectional | crucible |
| Element types | 6 (skills, agents, instructions, MCP, commands, hooks) | 2 (skills, agents) | acplugin |
| Architecture quality | Ad-hoc switch statements | Clean IR hub + registry | crucible |
| Body rewriting | None | 4 types (model, config, ask, args) | crucible |
| IR design | None (direct conversion) | Validated IR with extras | crucible |
| Plugin awareness | Full (plugin.json, marketplace.json) | None | acplugin |
| GitHub integration | Full (tarball download + auth) | None | acplugin |
| Model mapping | Explicit tables | Body text substitution only | acplugin |
| Tool name mapping | YES | NO | acplugin |
| Lossy warnings | Basic | Detailed per-field | crucible |
| TUI quality | Full wizard + checkboxes | Minimal raw TTY select | acplugin |
| Dependencies | 6 | 1 | crucible |
| TypeScript | YES | NO (plain JS) | acplugin |
| Test coverage | Vitest tests exist | Bun tests exist | Tie |
| Maturity | v1.5.2 (published to npm) | v0.1.0 (not published) | acplugin |

**Overall recommendation:** Use crucible's architecture (IR hub, provider registry, body rewriting) as the foundation, and port acplugin's element breadth (instructions, MCP, commands, hooks, plugin scanning, GitHub download) into it. Convert to TypeScript (acplugin's language) and use ESM modules (crucible's module system). The result is a bidirectional converter for 7 platforms covering all 6 element types.
