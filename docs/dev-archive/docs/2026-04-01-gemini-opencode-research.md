# Cross-Client Configuration Format Research

**Date:** 2026-04-01
**Purpose:** Document the configuration element formats for Gemini CLI, OpenCode, Kiro, GitHub Copilot Agents, Codex, and Cursor — for the cross-client conversion library.
**Source:** Local inspection (~/.gemini/, /tmp/crucible/), official documentation sites, web search.

---

## Table of Contents

1. [Provider Registry (from Crucible)](#1-provider-registry-from-crucible)
2. [Intermediate Representations (IR)](#2-intermediate-representations-ir)
3. [Gemini CLI](#3-gemini-cli)
4. [OpenCode](#4-opencode)
5. [Kiro](#5-kiro)
6. [GitHub Copilot Agents](#6-github-copilot-agents)
7. [Codex (OpenAI)](#7-codex-openai)
8. [Cursor](#8-cursor)
9. [Claude Code (Reference)](#9-claude-code-reference)
10. [Feature Support Matrix](#10-feature-support-matrix)
11. [Lossy Conversion Warnings](#11-lossy-conversion-warnings)
12. [Sources](#12-sources)

---

## 1. Provider Registry (from Crucible)

The [crucible](https://github.com/sustinbebustin/crucible) repo (`/tmp/crucible/`) is a conversion tool that already implements parsers and emitters for all 7 providers. Its registry defines:

| Provider | ID | Config Dir | Skills Path | Agents Path | Agents Format | Agent Extension | Config File |
|----------|-----|------------|-------------|-------------|---------------|-----------------|-------------|
| Claude Code | `claude-code` | `.claude` | `.claude/skills` | `.claude/agents` | markdown-yaml | `.md` | `CLAUDE.md` |
| OpenCode | `opencode` | `.opencode` | `.opencode/skill` | `.opencode/agent` | markdown-yaml | `.md` | `.opencode/config` |
| Cursor | `cursor` | `.cursor` | `.cursor/skills` | `.cursor/agents` | markdown-yaml | `.md` | `.cursorrules` |
| Gemini | `gemini` | `.gemini` | `.gemini/skills` | `.gemini/agents` | markdown-yaml | `.md` | `GEMINI.md` |
| Codex | `codex` | `.codex` | `.codex/skills` | `.codex/agents` | toml | `.toml` | `AGENTS.md` |
| GitHub Copilot | `agents` | `.agents` | `.agents/skills` | `.github/agents` | markdown-yaml | `.agent.md` | `.github/copilot-instructions.md` |
| Kiro | `kiro` | `.kiro` | `.kiro/skills` | `.kiro/agents` | json | `.json` | `.kiro/settings.json` |

**Note:** OpenCode docs now use **plural** directory names (`agents/`, `skills/`). Crucible uses singular (`agent/`, `skill/`) for backward compat. Both are accepted.

---

## 2. Intermediate Representations (IR)

### Skills IR

```javascript
{
  name: string,          // Required. Unique skill name.
  description: string,   // Skill description.
  userInvokable: bool,   // Whether user can invoke via slash command.
  args: [                // Named arguments (Claude Code, OpenCode only).
    { name: string, description: string, required: bool }
  ],
  license: string|null,
  compatibility: string|null,
  metadata: object|null,    // String-to-string map.
  allowedTools: array|null, // Tool whitelist (Claude Code, OpenCode only).
  body: string,             // Markdown instruction body.
  references: [             // Reference files bundled with skill.
    { path: string, content: string }
  ]
}
```

### Agents IR

```javascript
{
  name: string,              // Required. Agent identifier.
  description: string,       // Agent description.
  body: string,              // System prompt / instructions (markdown).
  model: string|null,        // Model override.
  temperature: number|null,  // Creativity control (Gemini, OpenCode only).
  reasoningEffort: string|null, // OpenCode 'variant', Codex 'model_reasoning_effort'.
  tools: string[]|null,      // Allowed tools list.
  disallowedTools: string[]|null, // Disallowed tools (Claude Code, OpenCode).
  permissionMode: string|null,    // 'plan', 'dontAsk', 'bypassPermissions' etc.
  maxTurns: number|null,     // Max agentic iterations (Gemini, Copilot).
  timeoutMins: number|null,  // Timeout in minutes (Gemini).
  background: bool,          // Run in background (Claude Code, Cursor).
  isolation: string|null,    // Isolation mode (Claude Code only).
  mcpServers: object|null,   // MCP server definitions.
  skills: string[]|null,     // Skill references (Kiro uses skill:// URIs).
  hooks: object|null,        // Hook definitions (Kiro, Claude Code).
  memory: string|null,       // Memory mode (Claude Code only).
  extras: object,            // Provider-specific fields that don't map to IR.
}
```

---

## 3. Gemini CLI

### Overview

Gemini CLI is Google's terminal-based AI coding agent. Configuration lives in `~/.gemini/` (user scope) and `.gemini/` (project scope).

### Directory Structure

```
~/.gemini/                          # User scope
├── settings.json                   # Global settings (hooks, theme, etc.)
├── GEMINI.md                       # Global context/instructions (like CLAUDE.md)
├── rules                           # Plain text rules file (not markdown)
├── skills/                         # User-level skills
│   └── <skill-name>/
│       ├── SKILL.md                # Required: frontmatter + instructions
│       ├── references/             # Optional: reference .md files
│       ├── scripts/                # Optional: helper scripts
│       └── assets/                 # Optional: other assets
├── agents/                         # User-level custom agents
│   └── <agent-name>.md             # Markdown with YAML frontmatter
├── extensions/                     # Installed extensions
│   └── <ext-name>/
│       ├── gemini-extension.json   # Extension manifest
│       ├── commands/               # TOML command files
│       ├── hooks/hooks.json        # Extension hooks
│       ├── agents/                 # Extension sub-agents
│       ├── skills/                 # Extension skills
│       ├── policies/               # TOML policy rules
│       └── GEMINI.md               # Extension context (optional)
├── history/                        # Conversation history
├── projects.json                   # Project registry
├── state.json                      # Session state
├── google_accounts.json            # Auth
├── trustedFolders.json             # Trusted project folders
├── installation_id                 # Unique install ID
└── user_id                         # Unique user ID

.gemini/                            # Project scope
├── settings.json                   # Project settings
├── GEMINI.md                       # Project context (workspace-level)
├── commands/                       # Project-level slash commands (TOML)
├── agents/                         # Project-level agents
├── skills/                         # Project-level skills
├── extensions/                     # Project extensions
├── policies/                       # Project policies
└── storage/                        # Session data
```

### Skills (SKILL.md)

**Format:** Markdown with YAML frontmatter.
**Path:** `~/.gemini/skills/<name>/SKILL.md` (user) or `.gemini/skills/<name>/SKILL.md` (project).
**Also loads from:** `~/.agents/skills/` and `.agents/skills/` (alias paths, higher precedence).

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Unique skill identifier |
| `description` | string | Yes | What the skill does + when to activate |

**Body:** Markdown instructions that load on-demand when agent activates the skill.

**Precedence:** Workspace > User > Extension. Within same tier, `.agents/skills/` > `.gemini/skills/`.

**Example (from local ~/.gemini/skills/typst/SKILL.md):**
```yaml
---
name: typst
description: "Typst document creation and package development. Use when: (1) Working with .typ files, (2) User mentions typst, typst.toml, or typst-cli, (3) Creating or using Typst packages, (4) Developing document templates, (5) Converting Markdown/LaTeX to Typst"
---
# Typst
Typst is a modern typesetting system...
```

**Lossy compared to Claude Code:** No `user-invokable`, no named `args`, no `allowed-tools`, no `license`, no `compatibility`, no `metadata`. Gemini collapses `{{argname}}` to `{{args}}` in the body.

### Agents

**Format:** Markdown with YAML frontmatter.
**Path:** `.gemini/agents/<name>.md` (project) or `~/.gemini/agents/<name>.md` (user).

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Agent identifier |
| `description` | string | Yes | Agent description |
| `model` | string | No | Model override |
| `temperature` | number | No | Creativity control |
| `max_turns` | number | No | Max agentic iterations |
| `timeout_mins` | number | No | Timeout in minutes |
| `tools` | string[] | No | Tool whitelist (supports wildcards: `*`, `mcp_*`) |
| `kind` | string | No | Gemini-specific agent kind |

**Body:** Markdown becomes the agent's system prompt.

**Lossy:** No `disallowedTools`, no `permissionMode`, no `background`, no `isolation`, no `mcpServers` (configured separately), no `skills` (loaded separately), no `hooks` (in settings.json), no `memory`, no `reasoningEffort`.

### MCP Configuration

MCP is configured in `settings.json`, NOT in agent files. Agent files reference MCP tools by name via the `tools` array (e.g., `mcp_servername_toolname`).

### Hooks

**Format:** JSON in `settings.json` under the `hooks` key, or `hooks/hooks.json` in extensions.
**NOT in agent files.** Configured globally or per-project in settings.

**Hook events:**

| Event | Description |
|-------|-------------|
| `SessionStart` | Session begins |
| `BeforeAgent` | Before agent loop starts |
| `BeforeToolSelection` | Before tool selection |
| `BeforeTool` | Before tool execution |
| `AfterTool` | After tool execution |
| `AfterModel` | After each LLM output chunk |
| `AfterAgent` | After agent loop completes |
| `Notification` | On error/warning/info events |
| `SessionEnd` | Session ends |

**Communication:** stdin (JSON input) → stdout (JSON output). No plain text allowed on stdout.

### Rules / Instructions

- `GEMINI.md` files: hierarchical context discovery (project root, parent dirs, global).
- `~/.gemini/rules`: Plain text file with global rules (verified locally — it's a single file, not a directory).

### Commands

**Format:** TOML files in `.gemini/commands/` or `~/.gemini/commands/`.
**Loaded via:** `/commands reload`.

### Extensions (Plugin System)

**Manifest:** `gemini-extension.json` in extension root.

**Key manifest fields:**
- `name`: Extension identifier (must match directory name).
- `description`: Short description.
- `mcpServers`: MCP server configurations with `command`, `args`, `env`.
- `settings`: User-configurable settings (prompted during install).
- `planDirectory`: Where planning artifacts are stored.
- `migratedTo`: URL for extension migration.

**Bundled elements:**
- `commands/` — TOML command files
- `hooks/hooks.json` — Hook definitions (NOT in manifest)
- `agents/` — Sub-agent .md files
- `skills/` — SKILL.md directories
- `policies/` — TOML policy rules
- `GEMINI.md` — Extension context

---

## 4. OpenCode

### Overview

OpenCode is an open-source AI coding agent (terminal, desktop, IDE). Configuration lives in `~/.config/opencode/` (user scope) and `.opencode/` (project scope).

### Directory Structure

```
~/.config/opencode/                 # User/global scope
├── opencode.json                   # Global config (JSON/JSONC)
├── AGENTS.md                       # Global rules/instructions
├── agents/                         # Global agents (markdown)
├── commands/                       # Global commands (markdown)
├── modes/                          # Global modes (markdown)
├── plugins/                        # Global plugins (JS/TS)
├── skills/                         # Global skills (SKILL.md dirs)
├── tools/                          # Custom tools (JS/TS)
└── themes/                         # Custom themes (JSON)

.opencode/                          # Project scope
├── opencode.json                   # Project config
├── agents/                         # Project agents
├── commands/                       # Project commands
├── modes/                          # Project modes
├── plugins/                        # Project plugins
├── skills/                         # Project skills
├── tools/                          # Project tools
├── themes/                         # Project themes
└── plans/                          # Plan-mode output
```

**Note:** Singular names (`agent/`, `skill/`) accepted for backward compat.

**Fallback paths:** Also reads from `~/.claude/CLAUDE.md`, `~/.claude/skills/`, and `.agents/skills/`.

### Skills (SKILL.md)

**Format:** Markdown with YAML frontmatter. Identical structure to Claude Code.
**Path:** `.opencode/skills/<name>/SKILL.md` (project) or `~/.config/opencode/skills/<name>/SKILL.md` (global).

**Frontmatter fields (rich — matches Claude Code):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | 1-64 chars, lowercase alphanumeric + single hyphens |
| `description` | string | Yes | What skill does |
| `user-invokable` | bool | No | Whether user can invoke |
| `args` | array | No | Named arguments (same format as Claude Code) |
| `license` | string | No | License info |
| `compatibility` | string | No | Compatibility info |
| `metadata` | object | No | String-to-string map |
| `allowed-tools` | array | No | Tool whitelist |

**Body:** Markdown instructions. Protected from session compaction pruning.

### Agents

**Format:** Markdown with YAML frontmatter.
**Path:** `.opencode/agents/<name>.md` or `~/.config/opencode/agents/<name>.md`.

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `description` | string | Yes | Agent purpose |
| `model` | string | No | Model override (`provider/model-id`) |
| `temperature` | number | No | Creativity control |
| `steps` | number | No | Max agentic iterations (was `maxSteps`) |
| `disabled` | bool | No | Disable agent |
| `prompt` | string | No | Path to custom system prompt file |
| `tools` | object | No | Tool map: `{ "toolName": true/false }` |
| `permission` | string/object | No | Permission config (`"ask"`, or per-tool object) |
| `mode` | string | No | OpenCode-specific mode reference |
| `variant` | string | No | Reasoning effort (maps to IR `reasoningEffort`) |
| `options` | object | No | OpenCode-specific options |

**Body:** Markdown becomes agent system prompt.

**Unique:** OpenCode tools are an **object map** (`{name: true/false}`) not an array. `true` = allowed, `false` = disallowed. This merges both `tools` and `disallowedTools` from the IR.

**Lossy:** No `maxTurns`, no `timeoutMins`, no `background`, no `isolation`, no `mcpServers` (in opencode.json), no `skills` (loaded separately), no `hooks` (in plugins), no `memory`.

### MCP Configuration

In `opencode.json` under `mcp` key. Supports `local` (stdio) and `remote` types.

```json
{
  "mcp": {
    "server-name": {
      "type": "local",
      "command": "npx",
      "args": ["-y", "@some/mcp-server"],
      "env": { "KEY": "value" }
    }
  }
}
```

### Hooks / Plugins

**Format:** JavaScript/TypeScript modules in `.opencode/plugins/` or `~/.config/opencode/plugins/`.
**Also loadable from:** npm packages via `plugin` config option.

**Hook events:**
- `tool.execute.before` — Before tool execution
- `tool.execute.after` — After tool execution
- `experimental.session.compacting` — Before session compaction

Plugins export functions that receive context and return hook objects. Can also define custom tools.

### Rules / Instructions

- `AGENTS.md` in project root (primary) or `~/.config/opencode/AGENTS.md` (global).
- Fallback: `CLAUDE.md` if no `AGENTS.md` exists.
- Additional instruction files configurable in `opencode.json` (local paths or remote URLs).

### Commands

**Format:** Markdown files in `.opencode/commands/` or `~/.config/opencode/commands/`.

**Frontmatter fields:**
- `template` (required): Prompt template sent to LLM
- `description`: Command description
- `agent`: Target agent for execution
- `subtask`: Force subagent invocation
- `model`: Model override

### Modes

**Format:** Markdown files in `.opencode/modes/` or `~/.config/opencode/modes/`, or in `opencode.json`.
Control which tools are available. Examples: build, plan, review, debug, docs.

### Themes

**Format:** JSON files in `.opencode/themes/` or `~/.config/opencode/themes/`.

---

## 5. Kiro

### Overview

Kiro (by Amazon/AWS) is an AI IDE + CLI. Configuration lives in `~/.kiro/` (user scope) and `.kiro/` (project scope).

### Directory Structure

```
~/.kiro/                            # User/global scope
├── settings/
│   ├── mcp.json                    # Global MCP config
│   └── hooks.json                  # Global hooks config
├── steering/                       # Global steering files (always active)
│   ├── product.md
│   ├── tech.md
│   └── AGENTS.md                   # Supported via AGENTS.md standard
├── agents/                         # Global custom agents (JSON)
│   └── <name>.json
└── skills/                         # Global skills
    └── <name>/
        └── SKILL.md

.kiro/                              # Project scope
├── settings/
│   ├── mcp.json                    # Project MCP config
│   └── hooks.json                  # Project hooks config
├── steering/                       # Project steering files
│   ├── product.md
│   ├── tech.md
│   ├── api-standards.md
│   └── code-conventions.md
├── agents/                         # Project custom agents (JSON)
│   └── <name>.json
├── skills/                         # Project skills
│   └── <name>/
│       ├── SKILL.md
│       ├── references/
│       ├── scripts/
│       └── assets/
└── docs/                           # Project documentation
```

### Skills (SKILL.md)

**Format:** Markdown with YAML frontmatter (same open standard).
**Path:** `.kiro/skills/<name>/SKILL.md` or `~/.kiro/skills/<name>/SKILL.md`.

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Skill identifier |
| `description` | string | Yes | What skill does + when to activate |
| `license` | string | No | License |
| `compatibility` | string | No | Compatibility info |
| `metadata` | object | No | String-to-string map |

**Body:** Markdown instructions, loaded on-demand via progressive disclosure.

**Lossy:** No `user-invokable`, no named `args`, no `allowed-tools`.

**In agents:** Skills referenced via `skill://` URIs in agent `resources` field:
```json
"resources": ["skill://.kiro/skills/**/SKILL.md"]
```

### Agents

**Format:** JSON files (NOT markdown).
**Path:** `.kiro/agents/<name>.json` or `~/.kiro/agents/<name>.json`.
**Extension:** `.json`

**JSON fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Agent identifier |
| `description` | string | No | Agent description |
| `prompt` | string | Yes | System prompt (inline text or `file://` URI) |
| `model` | string | No | Model override |
| `tools` | string[] | No | Tool list (supports `*`, `@server/*` wildcards) |
| `mcpServers` | object | No | Inline MCP server definitions |
| `hooks` | object | No | Hook definitions (inline in agent) |
| `resources` | string[] | No | `file://` and `skill://` URIs |
| `toolAliases` | object | No | Tool name → alias mapping |
| `allowedTools` | string[] | No | Auto-approved tools |
| `toolsSettings` | object | No | Per-tool configuration |
| `toolSchema` | object | No | Custom tool schemas |
| `includeMcpJson` | bool | No | Include MCP from settings/mcp.json |
| `useLegacyMcpJson` | bool | No | Use legacy MCP format |
| `keyboardShortcut` | string | No | Keyboard shortcut to activate |
| `welcomeMessage` | string | No | Message shown on activation |

**Unique features:**
- `file://` URI for prompt (can reference external .md files)
- `skill://` URIs in resources for on-demand skill loading
- `resources` with glob patterns: `file://docs/**/*.md`
- Knowledge base resources for indexing large doc sets

**Lossy:** No `temperature`, no `reasoningEffort`, no `disallowedTools`, no `maxTurns`, no `timeoutMins`, no `background`, no `isolation`, no `memory`, no `permissionMode`.

### MCP Configuration

**Format:** JSON in `.kiro/settings/mcp.json` (project) or `~/.kiro/settings/mcp.json` (global).

```json
{
  "mcpServers": {
    "server-name": {
      "command": "npx",
      "args": ["-y", "@some/server"],
      "env": { "KEY": "value" }
    }
  }
}
```

Also definable inline in agent JSON via `mcpServers` field. If `includeMcpJson: true`, agent inherits global+project MCP servers.

### Hooks

**Format:** JSON in `.kiro/settings/hooks.json` or inline in agent JSON.

**Hook types:**

| Type | When | Can Block? |
|------|------|------------|
| `agentSpawn` | Agent activated | No |
| `userPromptSubmit` | User submits prompt | No (output added to context) |
| `preToolUse` | Before tool execution | Yes (exit code 2) |
| `postToolUse` | After tool execution | No |

**Hook fields:**
- `command`: Shell command to execute
- `matcher`: Tool name pattern (canonical names: `fs_read`, `fs_write`, `execute_bash`, `use_aws`)
- `timeout_ms`: Timeout (default 30000)
- `cache_ttl_seconds`: Cache duration (0 = no cache)

**Communication:** JSON via stdin, exit codes control behavior.

### Steering / Rules

- `.kiro/steering/*.md` — Always-active context files (project conventions, coding standards).
- `AGENTS.md` support — In workspace root or `~/.kiro/steering/`.
- **Steering is NOT auto-included in custom agents.** Must explicitly add via `resources`:
  ```json
  "resources": ["file://.kiro/steering/**/*.md"]
  ```

---

## 6. GitHub Copilot Agents

### Overview

Copilot custom agents are defined in `.github/agents/` using `.agent.md` files.

### Directory Structure

```
.github/
├── agents/                         # Custom agents
│   └── <name>.agent.md             # Agent definition
├── copilot-instructions.md         # Global instructions (like CLAUDE.md)
└── skills/                         # Via .agents/skills/ alias
```

### Skills

**Path:** `.agents/skills/<name>/SKILL.md` (using cross-client alias path).

**Frontmatter fields:**
- `name`, `description`
- `user-invokable`
- `argument-hint`: String describing args (e.g., `<target> [verbose=false]`)

**Lossy:** No named `args` (uses `argument-hint` string instead), no `allowed-tools`, no `license`, no `compatibility`, no `metadata`.

### Agents

**Format:** Markdown with YAML frontmatter.
**Path:** `.github/agents/<name>.agent.md` (note: compound extension `.agent.md`).

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Agent identifier |
| `description` | string | Yes | Agent description |
| `model` | string | No | Model override |
| `tools` | string[] | No | Tool list (all enabled if omitted, `[]` disables all) |
| `mcp-servers` | object | No | Inline MCP server definitions |
| `target` | string | No | `vscode` or `github-copilot` |
| `userInvocable` | bool | No | Whether user can invoke directly |
| `disableModelInvocation` | bool | No | Prevent model from invoking |
| `argumentHint` | string | No | Argument hint for invocation |
| `agents` | array | No | Sub-agent references |
| `handoffs` | array | No | Sequential workflow handoffs |
| `metadata` | object | No | Custom metadata |

**Body:** Markdown becomes agent prompt (max 30,000 chars).

**Handoffs:** Unique to Copilot — define sequential workflow transitions:
```yaml
handoffs:
  - label: "Review Code"
    agent: code-reviewer
    prompt: "Review the changes made"
    send: false  # User must manually send
```

**MCP servers inline:**
```yaml
mcp-servers:
  custom-mcp:
    type: local
    command: some-command
    args: [--arg1]
    tools: ["*"]
    env:
      KEY: ${{ secrets.VALUE }}
```

**Unique:** `agent/runSubagent` tool auto-added to all agents. Supports `handoffs` for multi-step workflows.

**Lossy:** No `temperature`, no `reasoningEffort`, no `disallowedTools`, no `permissionMode`, no `maxTurns`, no `timeoutMins`, no `background`, no `isolation`, no `skills`, no `hooks`, no `memory`.

---

## 7. Codex (OpenAI)

### Overview

Codex is OpenAI's CLI agent. Uses TOML for agent files, markdown for skills.

### Directory Structure

```
.codex/
├── agents/                         # Agent definitions (TOML)
│   └── <name>.toml
└── skills/                         # Skills (SKILL.md dirs)
    └── <name>/
        └── SKILL.md

AGENTS.md                           # Project instructions
```

### Skills (SKILL.md)

**Format:** Markdown with YAML frontmatter.
**Path:** `.codex/skills/<name>/SKILL.md`.

**Frontmatter fields:**
- `name`, `description`
- `argument-hint`: String (like Copilot)
- `license`

**Body transform:** `{{argname}}` → `$ARGNAME` for user-invokable skills.

**Lossy:** No `user-invokable` in frontmatter (inferred from `argument-hint`), no `allowed-tools`, no `compatibility`, no `metadata`.

### Agents

**Format:** TOML files.
**Path:** `.codex/agents/<name>.toml`.

**TOML fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Agent identifier |
| `description` | string | No | Agent description |
| `model` | string | No | Model override |
| `model_reasoning_effort` | string | No | Reasoning effort level |
| `sandbox_mode` | string | No | `read-only`, `workspace-write`, `danger-full-access` |
| `developer_instructions` | string | No | System prompt (body equivalent) |

**Permission mapping:**

| Codex `sandbox_mode` | IR `permissionMode` |
|----------------------|---------------------|
| `read-only` | `plan` |
| `workspace-write` | `dontAsk` |
| `danger-full-access` | `bypassPermissions` |

**Lossy:** No `temperature`, no `tools`, no `disallowedTools`, no `maxTurns`, no `timeoutMins`, no `background`, no `isolation`, no `mcpServers`, no `skills`, no `hooks`, no `memory`.

---

## 8. Cursor

### Overview

Cursor uses markdown agents and skills, with minimal metadata support.

### Directory Structure

```
.cursor/
├── agents/                         # Agent definitions
│   └── <name>.md
└── skills/                         # Skills
    └── <name>/
        └── SKILL.md

.cursorrules                        # Project instructions
```

### Skills

**Format:** Same SKILL.md standard.
**Frontmatter:** Minimal — `name`, `description` only.

### Agents

**Format:** Markdown with YAML frontmatter.
**Path:** `.cursor/agents/<name>.md`.

**Frontmatter fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Agent identifier |
| `description` | string | Yes | Agent description |
| `model` | string | No | Model override |
| `readonly` | bool | No | Read-only mode (maps to `permissionMode: 'plan'`) |
| `background` | bool | No | Run in background |

**Lossy:** No `temperature`, no `reasoningEffort`, no `tools`, no `disallowedTools`, no `maxTurns`, no `timeoutMins`, no `isolation`, no `mcpServers`, no `skills`, no `hooks`, no `memory`. Most limited agent format.

---

## 9. Claude Code (Reference)

### Skills

**Richest format.** All IR fields supported natively.

**Frontmatter:** `name`, `description`, `user-invokable`, `args`, `license`, `compatibility`, `metadata`, `allowed-tools`.

### Agents

**Format:** Markdown with YAML frontmatter in `.claude/agents/<name>.md`.

**Frontmatter:** `name`, `description`, `model`, `permissionMode`, `maxTurns`, `background`, `isolation`, `memory`, `tools`, `disallowedTools`, `skills`, `mcpServers`, `hooks`.

### Hooks

In `settings.json`. Events: `PreToolUse`, `PostToolUse`, `Notification`, `Stop`, `SubagentStop`.

### MCP

In `settings.json` under `mcpServers`.

---

## 10. Feature Support Matrix

### Skills Features

| Feature | Claude Code | OpenCode | Gemini | Codex | Copilot | Kiro | Cursor |
|---------|:-----------:|:--------:|:------:|:-----:|:-------:|:----:|:------:|
| name | X | X | X | X | X | X | X |
| description | X | X | X | X | X | X | X |
| user-invokable | X | X | - | ~ | ~ | - | - |
| named args | X | X | - | ~ | ~ | - | - |
| allowed-tools | X | X | - | - | - | - | - |
| license | X | X | - | X | - | X | - |
| compatibility | X | X | - | - | - | X | - |
| metadata | X | X | - | - | - | X | - |
| references/ | X | X | X | X | X | X | X |

`X` = native support, `~` = partial (via argument-hint), `-` = not supported

### Agent Features

| Feature | Claude Code | OpenCode | Gemini | Codex | Copilot | Kiro | Cursor |
|---------|:-----------:|:--------:|:------:|:-----:|:-------:|:----:|:------:|
| model | X | X | X | X | X | X | X |
| temperature | - | X | X | - | - | - | - |
| reasoningEffort | - | X (variant) | - | X | - | - | - |
| tools (allow) | X | X | X | - | X | X | - |
| tools (disallow) | X | X (merged) | - | - | - | - | - |
| permissionMode | X | X | - | X | - | - | X (readonly) |
| maxTurns | X | X (steps) | X | - | - | - | - |
| timeoutMins | - | - | X | - | - | - | - |
| background | X | - | - | - | - | - | X |
| isolation | X | - | - | - | - | - | - |
| mcpServers inline | X | - | - | - | X | X | - |
| skills ref | X | - | - | - | - | X (URI) | - |
| hooks inline | X | - | - | - | - | X | - |
| memory | X | - | - | - | - | - | - |
| handoffs | - | - | - | - | X | - | - |
| resources | - | - | - | - | - | X | - |

### Other Elements

| Element | Claude Code | OpenCode | Gemini | Codex | Copilot | Kiro | Cursor |
|---------|:-----------:|:--------:|:------:|:-----:|:-------:|:----:|:------:|
| Hooks | settings.json | plugins (JS) | settings.json | - | - | hooks.json + inline | - |
| MCP config | settings.json | opencode.json | settings.json / ext | - | inline only | mcp.json + inline | settings |
| Rules/Instructions | CLAUDE.md | AGENTS.md | GEMINI.md | AGENTS.md | copilot-instructions.md | steering/ + AGENTS.md | .cursorrules |
| Commands | slash commands | markdown cmds | TOML cmds | - | - | - | - |
| Plugins/Extensions | plugins | plugins (JS) | extensions | - | - | - | - |
| Themes | - | JSON themes | ext themes | - | - | - | - |
| Modes | - | markdown modes | - | - | - | - | - |
| Policies | - | - | TOML policies | - | - | - | - |

---

## 11. Lossy Conversion Warnings

Based on crucible's emitters, these fields are dropped when converting:

### To Gemini
- `disallowedTools`, `permissionMode`, `background`, `isolation`, `mcpServers` (inline), `skills`, `hooks`, `memory`, `reasoningEffort`
- Skills: `user-invokable`, named `args` (collapsed to `{{args}}`), `allowed-tools`, `license`, `compatibility`, `metadata`

### To OpenCode
- `maxTurns`, `timeoutMins`, `background`, `isolation`, `mcpServers` (inline), `skills`, `hooks`, `memory`
- OpenCode `tools` merges allow+disallow into one object map

### To Kiro
- `permissionMode`, `temperature`, `reasoningEffort`, `disallowedTools`, `maxTurns`, `timeoutMins`, `background`, `isolation`, `memory`
- Skills: `user-invokable`, `args`, `allowed-tools`

### To Copilot
- `temperature`, `reasoningEffort`, `disallowedTools`, `permissionMode`, `maxTurns`, `timeoutMins`, `background`, `isolation`, `skills`, `hooks`, `memory`
- Skills: `args` (converted to `argument-hint`), `allowed-tools`, `license`, `compatibility`, `metadata`

### To Codex
- `temperature`, `tools`, `disallowedTools`, `maxTurns`, `timeoutMins`, `background`, `isolation`, `mcpServers`, `skills`, `hooks`, `memory`
- Skills: `args` (to `argument-hint` + `$ARGNAME` body transform), `allowed-tools`, `compatibility`, `metadata`

### To Cursor
- `temperature`, `reasoningEffort`, `tools`, `disallowedTools`, `maxTurns`, `timeoutMins`, `isolation`, `mcpServers`, `skills`, `hooks`, `memory`
- Most lossy target

---

## 12. Sources

### Local files examined
- `~/.gemini/` — Full directory listing, settings.json, GEMINI.md, rules, skills/typst/SKILL.md, projects.json, state.json, trustedFolders.json
- `/tmp/crucible/` — Complete parser/emitter source for all 7 providers, registry.js, IR definitions

### Web sources
- [OpenCode Config](https://opencode.ai/docs/config/)
- [OpenCode Agents](https://opencode.ai/docs/agents/)
- [OpenCode Skills](https://opencode.ai/docs/skills/)
- [OpenCode Plugins](https://opencode.ai/docs/plugins/)
- [OpenCode MCP Servers](https://opencode.ai/docs/mcp-servers/)
- [OpenCode Rules](https://opencode.ai/docs/rules/)
- [OpenCode Commands](https://opencode.ai/docs/commands/)
- [OpenCode Modes](https://opencode.ai/docs/modes/)
- [OpenCode Custom Tools](https://opencode.ai/docs/custom-tools/)
- [OpenCode Themes](https://opencode.ai/docs/themes/)
- [OpenCode Formatters](https://opencode.ai/docs/formatters/)
- [Gemini CLI Skills](https://geminicli.com/docs/cli/skills/)
- [Gemini CLI Creating Skills](https://geminicli.com/docs/cli/creating-skills/)
- [Gemini CLI Hooks](https://geminicli.com/docs/hooks/)
- [Gemini CLI Hooks Reference](https://geminicli.com/docs/hooks/reference/)
- [Gemini CLI Extensions](https://geminicli.com/docs/extensions/)
- [Gemini CLI Extension Reference](https://geminicli.com/docs/extensions/reference/)
- [Gemini CLI Subagents](https://geminicli.com/docs/core/subagents/)
- [Gemini CLI Configuration](https://geminicli.com/docs/reference/configuration/)
- [Gemini CLI Custom Commands](https://geminicli.com/docs/cli/custom-commands/)
- [Kiro Agent Configuration Reference](https://kiro.dev/docs/cli/custom-agents/configuration-reference/)
- [Kiro CLI Hooks](https://kiro.dev/docs/cli/hooks/)
- [Kiro CLI Creating Custom Agents](https://kiro.dev/docs/cli/custom-agents/creating/)
- [Kiro CLI Skills](https://kiro.dev/docs/cli/skills/)
- [Kiro CLI Steering](https://kiro.dev/docs/cli/steering/)
- [Kiro MCP Configuration](https://kiro.dev/docs/cli/mcp/configuration/)
- [GitHub Copilot Custom Agents Configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration)
- [GitHub Copilot Creating Custom Agents](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/create-custom-agents)
- [Crucible README](https://github.com/sustinbebustin/crucible)
