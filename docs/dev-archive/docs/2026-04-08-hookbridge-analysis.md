# Hookbridge Repository Analysis

**Repository:** https://github.com/REPOZY/Hookbridge
**Analyzed:** 2026-04-08
**Version:** 1.0.0 (single-commit repo, MIT license)
**Language:** JavaScript (Node.js 16+, zero npm dependencies — js-yaml vendored)

---

## 1. What Hookbridge Does

Hookbridge is a **compiler** for AI coding tool plugin hooks. Plugin authors write one YAML source file (`plugin.universal.yaml`) and Hookbridge generates the correct, native hook configuration files for each target platform (currently Claude Code and OpenAI Codex).

It also generates a **loss report** documenting every feature gap between platforms — categorized as native support, approximated (shimmed) behavior, or a hard limit with no workaround.

### CLI Commands

| Command | Purpose |
|---------|---------|
| `compile` | Parse YAML, emit native hook files + shims + loss report |
| `validate` | Parse and validate schema only |
| `diff` | Compare compiled output against files on disk (drift detection) |
| `sync` | Fetch live platform docs, detect new/removed hook events |
| `run` | Simulate an event locally with mock payloads |

---

## 2. Architecture Overview

```
plugin.universal.yaml
        |
        v
   parser.js  -->  IR (Intermediate Representation)
                   { meta, hooks, skills, extensions }
        |
   +----+----+
   v         v
claude-code  codex       Adapters (one per platform, stateless)
   |         |           Each reads IR, writes native files
   v         v
hooks.json  codex-hooks.json
+ .claude-plugin/plugin.json
+ .codex-plugin/plugin.json
+ stop-shim.js (Codex only, when needed)
+ loss-report.md
```

**Key design decisions:**
- Adapters never see raw YAML — they only see the normalized IR
- Each adapter is fully independent; adding a new platform never requires understanding another
- Zero runtime dependencies (js-yaml vendored as single file)
- All types are JSDoc typedefs (plain objects, no classes)

---

## 3. The YAML Manifest Schema (`plugin.universal.yaml`)

### 3.1 Complete Schema

```yaml
meta:
  name: string              # REQUIRED — plugin identifier
  version: string           # REQUIRED — semver
  description: string       # Optional (defaults to "")
  author: string            # Optional
  homepage: string          # Optional
  repository: string        # Optional
  license: string           # Optional — emitted into both plugin manifests
  keywords: string[]        # Optional — emitted into both plugin manifests
  platforms: string[]       # REQUIRED — which platforms to compile for
                            # Valid values: "claude-code", "codex"

hooks:
  - event: string           # REQUIRED — one of 26 valid events (see below)
    type: string            # Optional — "command" | "http" | "prompt" | "agent"
                            # Default: "command"
    command: string         # REQUIRED when type === "command"
    url: string             # REQUIRED when type === "http"
    prompt: string          # REQUIRED when type === "prompt" or "agent"
    model: string           # Optional — for "prompt" and "agent" types
    matcher: string         # Optional — pipe-separated tool names, e.g. "Edit|Write"
    timeout: number         # Optional — hook execution timeout (seconds)
    async: boolean          # Optional — command type only; ignored on Codex
    platforms: string[]     # REQUIRED — which platforms this hook targets

skills:
  - path: string            # Directory path for skills
    recursive: boolean      # Whether to recurse into subdirectories

extensions:
  claude-code:
    env_var: string         # The env var Claude Code uses to find the plugin
    description: string     # Claude Code-specific description

  codex:
    install_path: string    # Where Codex installs the plugin
                            # Supports {meta.name} placeholder
    description: string     # Codex-specific description
    display_name: string    # Optional — human-readable name for Codex UI
    short_description: string  # Optional — one-liner for Codex UI
    windows_hooks_supported: boolean  # Optional — false triggers a warning
```

### 3.2 Valid Hook Events (26 total, from `src/ir.js`)

| Shared (5) | Claude Code Only (21) |
|---|---|
| SessionStart | SessionEnd, InstructionsLoaded |
| PreToolUse | PostToolUseFailure, PermissionRequest, PermissionDenied |
| PostToolUse | SubagentStart, SubagentStop, TeammateIdle |
| UserPromptSubmit | TaskCreated, TaskCompleted |
| Stop | StopFailure, FileChanged, CwdChanged, ConfigChange |
| | WorktreeCreate, WorktreeRemove, Notification |
| | PreCompact, PostCompact, Elicitation, ElicitationResult |

### 3.3 Hook Types

| Type | Required Field | Behavior | Codex Support |
|---|---|---|---|
| `command` (default) | `command` | Runs shell command; payload via stdin | Yes |
| `http` | `url` | POST to URL with JSON payload body | No (hard limit) |
| `prompt` | `prompt` | Sends prompt to LLM; optional `model` | No (hard limit) |
| `agent` | `prompt` | Runs agent with prompt; optional `model` | No (hard limit) |

### 3.4 The `{PLUGIN_ROOT}` Placeholder

Used in hook `command` fields instead of hardcoded paths. Each adapter resolves it differently:

- **Claude Code:** `"${MY_PLUGIN_ROOT}/hooks/start.js"` (environment variable expansion)
- **Codex:** `if [ -f "$HOME/.codex/my-plugin/hooks/start.js" ]; then node "..."; elif [ -f "...superpowers/..." ]; then node "..."; else echo '{}'; fi` (install path with if-guard fallback)

---

## 4. The Intermediate Representation (IR)

Defined in `src/ir.js` via JSDoc typedefs:

```typescript
// Reconstructed TypeScript types from JSDoc

interface PluginMeta {
  name: string;
  version: string;
  description: string;
  platforms: string[];
  author?: string;
  homepage?: string;
  repository?: string;
  license?: string;
  keywords?: string[];
}

interface HookEntry {
  event: string;
  matcher?: string;
  type: 'command' | 'http' | 'prompt' | 'agent';  // default: 'command'
  command?: string;       // required when type === 'command'
  url?: string;           // required when type === 'http'
  prompt?: string;        // required when type === 'prompt' or 'agent'
  model?: string;         // optional for prompt/agent
  timeout?: number;
  async?: boolean;        // command type only
  platforms: string[];
}

interface SkillEntry {
  path: string;
  recursive?: boolean;
}

interface PluginIR {
  meta: PluginMeta;
  hooks: HookEntry[];
  skills: SkillEntry[];
  extensions: Record<string, unknown>;
}

interface Loss {
  platform: string;
  feature: string;
  severity: 'shimmed' | 'hard-limit' | 'warn' | 'error';
  reason: string;
  shimMechanism?: string;
  limitations?: string;
  workaround?: string;
}

interface AdapterResult {
  files: Map<string, string>;     // file path -> content
  shims: Map<string, string>;     // shim file path -> generated code
  losses: Loss[];
}
```

---

## 5. How Adapters Map Universal -> Platform-Specific

### 5.1 Claude Code Adapter (`src/adapters/claude-code.js`)

**Input:** IR
**Output:**
- `hooks/hooks.json` — Claude Code's native hook format
- `.claude-plugin/plugin.json` — Claude Code plugin manifest

**Hook format mapping:**

```
Universal YAML                    Claude Code hooks.json
--------------                    ----------------------
hooks:                            { "hooks": {
  - event: PostToolUse              "PostToolUse": [
    matcher: "Edit|Write"             {
    command: "node ..."                 "matcher": "Edit|Write",
    platforms: [claude-code]            "hooks": [{
                                          "type": "command",
                                          "command": "node \"${ENV_VAR}/...\""
                                        }]
                                      }
                                    ]
                                  }}
```

**Key behaviors:**
- Hooks are grouped by event name
- Each hook gets wrapped in a group object (`{ matcher?, hooks: [hookEntry] }`)
- `{PLUGIN_ROOT}` is replaced with `"${env_var}/..."` (escaped double-quotes in JSON)
- Non-command types (http, prompt, agent) pass through directly with their native fields
- `async`, `timeout` fields are preserved
- Only hooks with `platforms` containing `"claude-code"` are emitted
- No losses generated — Claude Code is the superset platform

### 5.2 Codex Adapter (`src/adapters/codex.js`)

**Input:** IR
**Output:**
- `hooks/codex-hooks.json` — Codex's hook format (no outer `hooks` wrapper)
- `.codex-plugin/plugin.json` — Codex plugin manifest with `skills`, `hooks`, `interface` fields
- `hooks/codex/stop-shim.js` — Generated shim script (only when approximation needed)

**Critical format differences from Claude Code:**

| Aspect | Claude Code | Codex |
|---|---|---|
| Hook file | `hooks/hooks.json` | `hooks/codex-hooks.json` |
| Structure | `{ hooks: { EventName: [...] } }` | `{ EventName: [...] }` (no outer wrapper) |
| Plugin manifest dir | `.claude-plugin/` | `.codex-plugin/` |
| Manifest extra fields | — | `skills`, `hooks` (paths), `interface` (display) |
| Path resolution | `${ENV_VAR}/path` | `if [ -f "path" ]; then ...; fi` |
| Hook types | command, http, prompt, agent | command only |
| Supported events | 26 | 5 |
| `async` flag | Honored | Ignored (warning) |

**Loss classification logic:**

| Scenario | Severity | Action |
|---|---|---|
| `async: true` | `warn` | Hook emitted; warning in loss report |
| Non-command type (http/prompt/agent) | `hard-limit` | Hook NOT emitted |
| Claude-only events (21 events) | `hard-limit` | Hook NOT emitted |
| `PostToolUse(Edit\|Write)` | `shimmed` | Stop-shim generated; transcript analysis at session end |
| `PostToolUse(Skill)` | `shimmed` | Stop-shim generated; aggregate stats at session end |
| `SubagentStop` | `shimmed` | Stop-shim generated; transcript analysis |
| `SubagentStart` | `shimmed` | Stop-shim generated; transcript analysis |
| `PreToolUse` with non-Bash matchers | `hard-limit` | Hook NOT emitted |
| `windows_hooks_supported: false` | `warn` | Warning in loss report |

### 5.3 The Stop-Shim (Approximation Mechanism)

When Codex cannot natively support an event, Hookbridge generates a `stop-shim.js` that runs at session end (hooked to the `Stop` event). This shim:

1. Reads the session transcript from `data.transcript_path`
2. Extracts all tool call entries
3. Filters by tool name to simulate the missing events
4. Calls the user's hook scripts with the extracted data

**Limitations of shimmed behavior:**
- Fires once at session end, not in real-time
- Reactive, not preventive (subagent guard fires after the subagent ran)
- Aggregate stats only (no per-invocation granularity)

---

## 6. Supporting Infrastructure

### 6.1 Parser (`src/parser.js`)

- Validates all required fields, valid event names, valid platform IDs, valid hook types
- Type-specific validation (http needs url, prompt/agent needs prompt, command needs command)
- Cross-validates: warns if a hook targets a platform not in `meta.platforms`
- Produces structured `{ ir, errors, warnings }` — errors block compilation, warnings don't

### 6.2 Loss Reporter (`src/loss-reporter.js`)

Generates `loss-report.md` with:
- Summary table (files, approximated, hard limits, warnings, errors per platform)
- Per-platform detail sections with severity labels (APPROXIMATED, HARD LIMIT, WARN, ERROR)
- For shimmed items: approximation mechanism and limitations

### 6.3 Differ (`src/differ.js`)

Compares compiled output against files on disk:
- Normalizes line endings
- Reports: matches, changed (with line diff count), missing files
- Used for drift detection after manual edits

### 6.4 Platform Syncer (`src/platform-syncer.js`)

Fetches live documentation URLs, extracts event names from markdown tables, compares against known events:
- Detects new events, removed events, page content changes
- Uses SHA-256 page hashes for change detection
- Filters extracted names against a blocklist of non-event words (Bash, Edit, etc.)
- Generates `platform-sync-report.md`

### 6.5 Payload Runner (`src/payload-runner.js`)

Generates mock payloads for local testing:
- Uses sentinel values (`__session_id__`, `__cwd__`, etc.) resolved at runtime
- Platform-specific payload templates in `payloads/<platform-id>.json`
- Coverage tracking: `verified` (from official docs) vs `inferred` (generates warning)
- Supports `--merge` for custom field overrides

### 6.6 Platform Specs (`platforms/<id>.json`)

```json
{
  "id": "claude-code",
  "docUrls": ["https://code.claude.com/docs/en/hooks"],
  "knownEvents": ["SessionStart", "SessionEnd", ...],
  "knownHookTypes": ["command", "http", "prompt", "agent"],
  "lastChecked": "2026-04-05",
  "pageHashes": { "<url>": "<sha256>" },
  "env": {}
}
```

---

## 7. Patterns We Can Extend to a Universal Plugin IR

### 7.1 What Hookbridge Already Covers

Hookbridge handles **hooks** and **skills** (path references only) well. But a complete universal plugin IR needs to cover all plugin component types.

### 7.2 Component Types Missing from Hookbridge

| Component | Claude Code | Codex | Notes |
|---|---|---|---|
| **Hooks** | hooks.json | codex-hooks.json | **COVERED by Hookbridge** |
| **Skills** | `skills/*/SKILL.md` | `AGENTS.md` sections | Hookbridge has `skills: [{path, recursive}]` but no content conversion |
| **Agents** | `agents/*.md` (frontmatter) | Not natively supported | Agent personas with YAML frontmatter |
| **Commands** | `commands/*.md` (YAML frontmatter) | Not supported | Slash commands like `/amp-send` |
| **MCP servers** | `mcp.json` | Not supported | Tool providers |
| **Instructions** | `CLAUDE.md` / project rules | `AGENTS.md` | System prompts and instructions |
| **Output styles** | `output-styles/*.md` | Not supported | Response formatting |
| **Rules** | `rules/*.md` | Not supported | Behavioral constraints |
| **LSP servers** | `.lsp.json` | Not supported | Language server configs |
| **Plugin manifest** | `.claude-plugin/plugin.json` | `.codex-plugin/plugin.json` | **COVERED by Hookbridge** |

### 7.3 Extensible Patterns from Hookbridge

**Pattern 1: Platform-agnostic IR with per-platform adapters**

This is the core Hookbridge pattern and should be the foundation. Each component type gets its own section in the universal YAML and its own IR type. Adapters remain stateless functions: `(ir) => { files, shims, losses }`.

**Pattern 2: The `{PLUGIN_ROOT}` placeholder**

Should be expanded to handle more path patterns:
- `{PLUGIN_ROOT}` — plugin installation directory
- `{SKILLS_DIR}` — skills directory
- `{AGENTS_DIR}` — agents directory
- `{PROJECT_ROOT}` — the project being worked on

**Pattern 3: The Loss Report**

Critical for cross-platform plugins. Each component type needs its own loss categories:
- Skills: content conversion gaps (markdown flavor differences, frontmatter schemas)
- MCP: protocol differences (JSON-RPC vs gRPC vs REST)
- Instructions: format differences (CLAUDE.md vs AGENTS.md vs instructions.md)

**Pattern 4: Per-platform `extensions` block**

The `extensions` key allows platform-specific metadata without polluting the universal schema. This should be extended for all component types:

```yaml
extensions:
  claude-code:
    env_var: MY_PLUGIN_ROOT
    skills_format: markdown-with-frontmatter
  codex:
    install_path: "$HOME/.codex/{meta.name}"
    instructions_target: AGENTS.md
  gemini:
    install_path: "$HOME/.gemini/plugins/{meta.name}"
  cursor:
    rules_file: .cursorrules
  opencode:
    config_format: toml
  kiro:
    spec_format: json
```

**Pattern 5: The `sync` command (docs monitoring)**

Each platform spec file tracks documentation URLs and page hashes. This should extend to all component types, not just hooks, to detect when platforms add new capabilities.

**Pattern 6: The `run` command (local testing)**

Platform-specific payload templates with coverage tracking. Should extend to: skill invocation testing, command testing, MCP server connection testing.

### 7.4 Proposed Universal Plugin IR Extension

```yaml
meta:
  name: string
  version: string
  description: string
  platforms: [claude-code, codex, gemini, cursor, opencode, kiro]

hooks:
  # (Hookbridge format — already defined, see section 3)

skills:
  - name: string             # Skill identifier
    path: string             # Path to SKILL.md or directory
    description: string      # One-line summary
    instructions_path: string  # Path to instructions file
    platforms: string[]      # Which platforms support this skill

agents:
  - name: string             # Agent filename (without .md)
    path: string             # Path to agent .md file
    persona: string          # Persona name
    model: string            # Preferred model
    platforms: string[]

commands:
  - name: string             # Slash command name (e.g. "amp-send")
    path: string             # Path to command .md file
    description: string
    platforms: string[]

mcp:
  - name: string             # MCP server name
    command: string           # How to start it
    args: string[]
    env: Record<string, string>
    platforms: string[]

instructions:
  - path: string             # Path to instruction file
    scope: string            # "project" | "global" | "agent"
    platforms: string[]

rules:
  - path: string
    scope: string
    platforms: string[]

output_styles:
  - name: string
    path: string
    platforms: string[]

extensions:
  # Per-platform overrides (same pattern as Hookbridge)
```

---

## 8. Limitations and Gaps

### 8.1 Hookbridge Limitations

1. **Hooks only.** Skills are declared but not converted. No support for agents, commands, MCP, instructions, rules, or output styles.

2. **Two platforms only.** Only Claude Code and Codex adapters exist. No Gemini, Cursor, OpenCode, Kiro, or GitHub Copilot.

3. **No skill content conversion.** The `skills` section in the YAML is just a path reference. There is no conversion between Claude Code's `SKILL.md` format (markdown with frontmatter) and Codex's equivalent (if any).

4. **No TOML support.** Codex uses TOML for some configuration (like OpenCode's `agents.toml`). Hookbridge only outputs JSON.

5. **No instruction/rule conversion.** CLAUDE.md, AGENTS.md, .cursorrules, etc. are completely different formats with different semantics. Hookbridge does not address this.

6. **No plugin.json deep merge.** The generated plugin.json files have different schemas for Claude Code vs Codex, but the adapter hardcodes the structure rather than using a template system.

7. **JavaScript only, no TypeScript.** All types are JSDoc; no actual TypeScript compilation or type checking. For integration into a TypeScript project (like AI Maestro), the IR types would need to be ported to proper TypeScript interfaces.

8. **Shim is transcript-based only.** The approximation mechanism for Codex relies on reading the session transcript at stop time. This is inherently limited — real-time hooks cannot be shimmed this way.

9. **No bidirectional conversion.** Hookbridge compiles from universal YAML to platform files. It cannot parse an existing `hooks.json` back into the universal format (though the README suggests doing this manually or with AI).

### 8.2 Gaps for AI Maestro Integration

1. **No `.agent.toml` support.** AI Maestro uses TOML profiles for agent configuration. Hookbridge's IR has no representation for agent profiles.

2. **No plugin-level metadata beyond hooks.** AI Maestro plugins have `compatible-titles`, `compatible-clients`, quad-match identity — none of this is in Hookbridge's IR.

3. **No governance-aware compilation.** AI Maestro's plugin system is governance-aware (title restrictions, communication graphs). Hookbridge has no concept of governance.

4. **No MCP server configuration.** MCP is a major component of AI Maestro's plugin system. Hookbridge does not address it.

5. **No hook payload normalization.** While the `run` command shows that Claude Code and Codex have different payload schemas (Codex adds `model`, `permission_mode`, `turn_id`, `tool_use_id`, `source`), Hookbridge does not normalize payloads for hook scripts.

---

## 9. Key Takeaways for AI Maestro's Universal Plugin IR

### What to Adopt

1. **The IR-hub architecture.** Universal YAML → platform-agnostic IR → per-platform adapters. This is the right pattern and matches AI Maestro's existing cross-client conversion design.

2. **The loss report system.** Every cross-platform compilation should generate a loss report. This is essential for plugin authors to understand what works where.

3. **The `{PLUGIN_ROOT}` placeholder pattern.** Extend to more placeholders for different path contexts.

4. **Stateless adapters with `emit(ir) -> { files, shims, losses }`** interface. Clean, testable, independently developable.

5. **Platform spec files.** Tracking known events, hook types, documentation URLs, and page hashes per platform is valuable for keeping the compiler current.

6. **The `diff` command.** Drift detection between compiled output and files on disk is essential for migration workflows.

### What to Extend

1. **Add all component types to the IR** (skills, agents, commands, MCP, instructions, rules, output-styles, LSP).

2. **Add more platform adapters** (Gemini, Cursor, OpenCode, Kiro, GitHub Copilot).

3. **Add content conversion** — not just path references. Skills have actual content that differs between platforms.

4. **Add bidirectional conversion** — parse existing platform files back into the universal format.

5. **Add TypeScript types** — proper interfaces instead of JSDoc.

6. **Add `.agent.toml` as an IR section** for agent profiles/personas.

7. **Add governance metadata** to the IR for AI Maestro's title/team system.

---

## 10. File Index

| File | Lines | Purpose |
|---|---|---|
| `hookbridge.js` | 515 | CLI entry point — compile, validate, diff, sync, run |
| `src/ir.js` | 91 | IR types (JSDoc), factory functions, valid events/types lists |
| `src/parser.js` | 130 | YAML → IR parser with validation |
| `src/adapter-registry.js` | 30 | Adapter lookup by platform ID |
| `src/adapters/claude-code.js` | 93 | Claude Code adapter — emits hooks.json + plugin.json |
| `src/adapters/codex.js` | 200 | Codex adapter — emits codex-hooks.json + plugin.json + stop-shim |
| `src/differ.js` | 48 | Compiled output vs disk comparison |
| `src/loss-reporter.js` | 78 | Loss report markdown generator |
| `src/payload-runner.js` | 107 | Mock payload generator for `run` command |
| `src/platform-syncer.js` | 124 | Live docs sync for event change detection |
| `src/shims/stop-shim-template.js` | 149 | Code generator for Codex stop-shim.js |
| `example/plugin.universal.yaml` | 82 | Example manifest with all features |
| `platforms/claude-code.json` | 45 | Claude Code platform spec (26 events, 4 hook types) |
| `platforms/codex.json` | 22 | Codex platform spec (5 events, 1 hook type) |
| `payloads/claude-code.json` | 281 | Claude Code mock payloads (26 events, 6 verified) |
| `payloads/codex.json` | 69 | Codex mock payloads (5 events, all verified) |
| `tests/*.test.js` (7 files) | ~600 | Test suite (Node assert, no framework) |
