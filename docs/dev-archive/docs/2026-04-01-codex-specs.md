# OpenAI Codex CLI - Complete Plugin & Element Specification

**Date:** 2026-04-01
**Sources:** Official Codex docs (developers.openai.com/codex/), openai/codex GitHub repo, hon454/codex-marketplace repo, local ~/.codex/ installation
**Codex Version Context:** As of April 2026 (gpt-5.4 era, plugins launched March 2026)

---

## Table of Contents

1. [Skills](#1-skills)
2. [Agents (Subagents)](#2-agents-subagents)
3. [Plugins](#3-plugins)
4. [Marketplace](#4-marketplace)
5. [Hooks](#5-hooks)
6. [MCP Servers](#6-mcp-servers)
7. [Instructions (AGENTS.md)](#7-instructions-agentsmd)
8. [Rules](#8-rules)
9. [Apps (Connectors)](#9-apps-connectors)
10. [Configuration (config.toml)](#10-configuration-configtoml)
11. [Comparison with Claude Code](#11-comparison-with-claude-code)

---

## 1. Skills

Skills are reusable workflow bundles that extend Codex with specialized knowledge, tools, and procedures. They follow an open standard adopted across Claude Code, Codex, Gemini CLI, Cursor, and others.

### 1.1 Directory Structure

```
skill-name/
├── SKILL.md              # REQUIRED: instructions + YAML frontmatter
├── scripts/              # Optional: executable helper scripts
├── references/           # Optional: long-form documentation loaded on demand
├── assets/               # Optional: templates, images, resources
└── agents/
    └── openai.yaml       # Optional: Codex-specific UI metadata & policy
```

### 1.2 SKILL.md Format

The SKILL.md file has two parts separated by `---` markers:

```markdown
---
name: my-skill-name
description: >
  Explain when the skill should be triggered and when it should NOT be triggered.
  This is loaded into the system prompt at startup for skill matching.
metadata:
  short-description: One-line summary for UI display
---

# My Skill Name

Detailed instructions for Codex to execute. This body is loaded into context
ONLY when Codex decides to use the skill (progressive disclosure level 2).
```

#### YAML Frontmatter Fields

| Field | Type | Required | Max Length | Notes |
|-------|------|----------|------------|-------|
| `name` | string | **YES** | 64 chars | kebab-case identifier. Must be unique within scope. |
| `description` | string | **YES** | 1024 chars | When to trigger. Loaded at startup into system prompt. |
| `metadata.short-description` | string | No | 1024 chars | UI-facing short description. Fallback: truncated `description`. |

**Validation (from source `loader.rs`):**
- `name` max: 64 chars
- `description` max: 1024 chars
- `short_description` max: 1024 chars
- Missing `name` or `description` produces a `SkillError`
- YAML frontmatter must be delimited by `---` markers

#### Body Content

- Standard Markdown
- Can reference files in `scripts/`, `references/`, `assets/` by relative path
- Codex reads referenced files as progressive disclosure level 3 (on demand)
- **$ARGNAME syntax**: Use `$skill-name` in prompts to explicitly invoke a skill. Users type `$` in CLI/IDE to get a skill picker.
- **Argument hints**: Not a formal spec field. Instructions in the body describe what inputs the skill expects.

### 1.3 agents/openai.yaml Format

This file provides Codex-specific metadata for the skill:

```yaml
interface:
  display_name: "Human-Friendly Name"
  short_description: "One-line for UI"
  icon_small: "./assets/small-logo.svg"    # Relative path from skill root
  icon_large: "./assets/large-logo.png"    # Relative path from skill root
  brand_color: "#3B82F6"                   # Hex color
  default_prompt: "Use $skill-name to do X in this repository."

policy:
  allow_implicit_invocation: false          # Default: true
  products: ["codex"]                       # Optional product gating

dependencies:
  tools:
    - type: "mcp"
      value: "toolName"
      description: "What this tool provides"
      transport: "streamable_http"           # or "stdio"
      command: "npx some-mcp-server"         # For stdio transport
      url: "https://mcp.example.com"         # For HTTP transport
```

#### Interface Fields (all optional)

| Field | Type | Notes |
|-------|------|-------|
| `display_name` | string | UI title |
| `short_description` | string | Max 1024 chars |
| `icon_small` | path | Relative from skill root, must start with `./` |
| `icon_large` | path | Relative from skill root, must start with `./` |
| `brand_color` | string | Hex color code |
| `default_prompt` | string | Max 1024 chars. Starter prompt suggestion. |

#### Policy Fields (all optional)

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `allow_implicit_invocation` | boolean | `true` | When `false`, only explicit `$skill` invocation works |
| `products` | string[] | `[]` (all) | Product gating: `"codex"`, `"chatgpt"`, etc. |

#### Dependencies Fields (all optional)

| Field | Type | Notes |
|-------|------|-------|
| `tools[].type` | string | Max 64 chars. e.g., `"mcp"` |
| `tools[].value` | string | Max 1024 chars. Tool name or identifier |
| `tools[].description` | string | Max 1024 chars |
| `tools[].transport` | string | Max 64 chars. `"stdio"` or `"streamable_http"` |
| `tools[].command` | string | Max 1024 chars. Command for stdio transport |
| `tools[].url` | string | Max 1024 chars. URL for HTTP transport |

When a skill declares tool dependencies and the feature flag `skill_mcp_dependency_install = true` (default), Codex can auto-install the MCP server.

### 1.4 Skill Scopes and Discovery Paths

Skills are discovered from multiple locations with this precedence (highest first):

| Scope | Path | Constant | Notes |
|-------|------|----------|-------|
| **REPO (local)** | `.agents/skills/` | `SkillScope::Repo` | Skills for current working directory |
| **REPO (parent)** | `../.agents/skills/` | `SkillScope::Repo` | Walks up directory tree |
| **REPO (root)** | `$REPO_ROOT/.agents/skills/` | `SkillScope::Repo` | Git root skills |
| **USER** | `$HOME/.agents/skills/` | `SkillScope::User` | Personal skills across repos |
| **USER (codex)** | `$CODEX_HOME/skills/` | `SkillScope::User` | Codex-specific user skills (`~/.codex/skills/`) |
| **ADMIN** | `/etc/codex/skills/` | `SkillScope::Admin` | System-wide shared skills |
| **SYSTEM** | Built-in (`.system/`) | `SkillScope::System` | OpenAI-bundled skills |

**Key notes from source code (`external_agent_config.rs`):**
- Claude Code skills in `~/.claude/skills/` migrate to `~/.agents/skills/` (user scope) or `$REPO_ROOT/.agents/skills/` (repo scope)
- The `.agents/skills/` convention is the **cross-tool standard** (works with Codex, Claude Code, etc.)
- The `~/.codex/skills/` path is **Codex-specific** (legacy, still loaded)
- Both `.agents/skills/` and `~/.codex/skills/` are loaded, with `.agents/skills/` taking priority for same-named skills

**Scan constraints (from `loader.rs`):**
- Max traversal depth from skills root: 6
- Max skill directories per root: 2000

### 1.5 Skill Configuration in config.toml

Disable a skill without deleting it:

```toml
[[skills.config]]
path = "/path/to/skill/SKILL.md"
enabled = false
```

### 1.6 Progressive Disclosure

1. **Level 1 (Startup):** `name`, `description`, file path loaded into system prompt for all installed skills
2. **Level 2 (On Use):** Full `SKILL.md` body loaded when Codex decides to use the skill
3. **Level 3+ (On Demand):** Referenced files in `scripts/`, `references/`, `assets/` loaded when the skill body references them

### 1.7 System Skills

OpenAI bundles system skills in `~/.codex/skills/.system/`:
- `plan/` -- Planning skill (empty SKILL.md observed)
- `skill-creator/` -- Guide for creating skills
- `skill-installer/` -- Skill installation helper
- `plugin-creator/` -- Plugin creation guide
- `openai-docs/` -- OpenAI documentation search
- `imagegen/` -- Image generation

---

## 2. Agents (Subagents)

Codex supports custom subagents that can be spawned in parallel for specialized tasks.

### 2.1 Agent TOML File Format

Agent files are standalone TOML files. Each defines one agent:

```toml
name = "reviewer"
description = "Find correctness, security, and test risks in code."
developer_instructions = """
Stay in exploration mode. Trace the real execution path, cite files and symbols,
and avoid proposing fixes unless the parent agent asks for them.
Prefer fast search and targeted file reads over broad scans.
"""
model = "gpt-5.4"
model_reasoning_effort = "high"
sandbox_mode = "read-only"

nickname_candidates = ["Athena", "Ada"]

# MCP servers available to this agent
[mcp_servers.docs]
command = "docs-server"
args = ["--port", "4000"]

# Skill configuration for this agent
[[skills.config]]
path = "/path/to/SKILL.md"
enabled = true
```

#### Agent TOML Fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `name` | string | **YES** | -- | Identifier used when spawning |
| `description` | string | **YES** | -- | Guidance for when to deploy this agent |
| `developer_instructions` | string | **YES** | -- | Core behavioral directives |
| `model` | string | No | Inherits parent | LLM model identifier |
| `model_reasoning_effort` | string | No | Inherits parent | `minimal`, `low`, `medium`, `high`, `xhigh` |
| `sandbox_mode` | string | No | Inherits parent | `read-only`, `workspace-write`, `danger-full-access` |
| `nickname_candidates` | string[] | No | `[]` | Display names for spawned instances. ASCII letters, digits, spaces, hyphens, underscores only. |
| `mcp_servers` | table | No | Inherits parent | MCP server configurations (same format as config.toml) |
| `skills.config` | array | No | Inherits parent | Skill enable/disable overrides |
| `approval_policy` | string/object | No | Inherits parent | See config.toml section |

**Inheritance:** Unspecified fields inherit from the parent session's configuration.

### 2.2 Agent File Locations

| Scope | Path | Notes |
|-------|------|-------|
| **Personal** | `~/.codex/agents/` | User-level custom agents |
| **Project** | `.codex/agents/` | Project-scoped agents |

### 2.3 Agent Declaration in config.toml

Agents can also be declared in `config.toml` with a reference to their TOML file:

```toml
[agents.reviewer]
description = "Find correctness, security, and test risks in code."
config_file = "./agents/reviewer.toml"    # Relative to config.toml location
nickname_candidates = ["Athena", "Ada"]
```

### 2.4 Global Agent Settings

```toml
[agents]
max_threads = 6           # Concurrent open agent thread cap (default: 6)
max_depth = 1             # Nesting depth, root = 0 (default: 1)
job_max_runtime_seconds = 1800   # Per-worker timeout (default: 1800)
```

### 2.5 Built-in Agents

Three default agents ship with Codex:
- `default` -- General-purpose fallback
- `worker` -- Execution-focused for implementation and fixes
- `explorer` -- Read-heavy codebase exploration

Custom agents with matching names override built-ins.

### 2.6 sandbox_mode Values

| Value | Meaning |
|-------|---------|
| `read-only` | Can only read files, no writes or commands |
| `workspace-write` | Can read and write within workspace, run routine commands (DEFAULT) |
| `danger-full-access` | No sandbox restrictions. Full filesystem and network access. |

---

## 3. Plugins

Plugins bundle skills, apps, and MCP servers into installable packages.

### 3.1 Plugin Directory Structure

```
my-plugin/
├── .codex-plugin/
│   └── plugin.json          # REQUIRED: Plugin manifest
├── skills/                  # Optional: skill folders
│   └── skill-name/
│       ├── SKILL.md
│       └── agents/
│           └── openai.yaml
├── .mcp.json                # Optional: MCP server configuration
├── .app.json                # Optional: App/connector configuration
├── assets/                  # Optional: icons, logos, screenshots
├── references/              # Optional: shared reference files
├── README.md                # Optional: documentation
└── LICENSE                  # Optional: license file
```

**Key constraint:** Only `plugin.json` belongs in `.codex-plugin/`. All other components sit at the plugin root.

**Constant from source:** `PLUGIN_MANIFEST_PATH = ".codex-plugin/plugin.json"`

### 3.2 plugin.json Format (Complete)

```json
{
  "name": "my-plugin",
  "version": "0.1.0",
  "description": "Brief overview of what this plugin does",
  "author": {
    "name": "Author Name",
    "email": "author@example.com",
    "url": "https://github.com/author"
  },
  "homepage": "https://github.com/author/my-plugin",
  "repository": "https://github.com/author/my-plugin",
  "license": "MIT",
  "keywords": ["keyword1", "keyword2"],
  "skills": "./skills/",
  "mcpServers": "./.mcp.json",
  "apps": "./.app.json",
  "interface": {
    "displayName": "My Plugin",
    "shortDescription": "Brief one-liner",
    "longDescription": "Detailed description of what the plugin does...",
    "developerName": "Author Name",
    "category": "Coding",
    "capabilities": ["Read", "Write"],
    "websiteURL": "https://example.com",
    "privacyPolicyURL": "https://example.com/privacy",
    "termsOfServiceURL": "https://example.com/terms",
    "defaultPrompt": [
      "First starter prompt (max 128 chars each)",
      "Second starter prompt",
      "Third starter prompt"
    ],
    "brandColor": "#0F172A",
    "composerIcon": "./assets/icon-small.svg",
    "logo": "./assets/logo.svg",
    "screenshots": [
      "./assets/screenshot1.png",
      "./assets/screenshot2.png"
    ]
  }
}
```

#### Required Fields

| Field | Type | Notes |
|-------|------|-------|
| `name` | string | kebab-case identifier. Used as plugin ID and namespace. Falls back to directory name if empty. |
| `version` | string | Semver string (e.g., `"0.1.0"`) |

#### Optional Metadata Fields

| Field | Type | Notes |
|-------|------|-------|
| `description` | string | Brief overview |
| `author` | object | `{ name, email?, url? }` |
| `homepage` | string | URL |
| `repository` | string | GitHub or VCS URL |
| `license` | string | SPDX identifier (e.g., `"MIT"`) |
| `keywords` | string[] | For marketplace discovery |

#### Component Pointers (all optional)

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `skills` | string | -- | Path to skills directory. Must start with `./`. Default fallback: `./skills/` is NOT auto-detected. |
| `mcpServers` | string | `./.mcp.json` | Path to MCP config file. Must start with `./`. Default: `.mcp.json` at plugin root. |
| `apps` | string | `./.app.json` | Path to app config file. Must start with `./`. Default: `.app.json` at plugin root. |

**Path validation (from `manifest.rs`):**
- All paths MUST start with `./` (relative to plugin root)
- Paths must NOT contain `..` (no parent directory traversal)
- Paths must NOT be just `./` (empty)
- Paths resolve to absolute paths under the plugin root

#### Interface Object (all optional)

| Field | Type | Max | Notes |
|-------|------|-----|-------|
| `displayName` | string | -- | Marketplace title |
| `shortDescription` | string | -- | Brief copy |
| `longDescription` | string | -- | Detailed description |
| `developerName` | string | -- | Publisher attribution |
| `category` | string | -- | e.g., `"Coding"`, `"Productivity"` |
| `capabilities` | string[] | -- | e.g., `["Read", "Write"]` |
| `websiteURL` | string | -- | Also accepts alias `websiteUrl` |
| `privacyPolicyURL` | string | -- | Also accepts alias `privacyPolicyUrl` |
| `termsOfServiceURL` | string | -- | Also accepts alias `termsOfServiceUrl` |
| `defaultPrompt` | string or string[] | 3 prompts, 128 chars each | Starter prompts. String = single prompt. Array = up to 3. |
| `brandColor` | string | -- | Hex color code |
| `composerIcon` | string | -- | Path to icon (must start with `./`) |
| `logo` | string | -- | Path to logo (must start with `./`) |
| `screenshots` | string[] | -- | Paths to screenshots (must start with `./`) |

**Default prompt constraints (from `manifest.rs`):**
- Max 3 prompts
- Max 128 characters each (whitespace-normalized)
- Empty prompts are silently dropped
- Non-string entries are warned and dropped

### 3.3 .mcp.json Format

The `.mcp.json` file configures MCP servers bundled with the plugin:

```json
{
  "mcpServers": {
    "server-name": {
      "command": "npx",
      "args": ["-y", "some-mcp-server@latest"],
      "env": {
        "API_KEY": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 74d1cb91-dfab-41ba-b6b3-18c136740990]"
      }
    }
  }
}
```

Uses the same MCP server field format as `config.toml` but in JSON. See Section 6.

### 3.4 .app.json Format

The `.app.json` file configures app/connector integrations. The complete schema is not fully documented in public docs, but the structure follows the app-server protocol. See Section 9 for what is known.

### 3.5 Plugin Cache Location

Installed plugins are cached at:
```
~/.codex/plugins/cache/$MARKETPLACE_NAME/$PLUGIN_NAME/$VERSION/
```

Default version for local installs: `"local"`

### 3.6 Plugin Lifecycle

| Action | Method |
|--------|--------|
| **Browse** | `/plugins` in TUI or CLI |
| **Install** | Select from marketplace or `codex plugin install` |
| **Enable/Disable** | Set `enabled = false` in config.toml, restart |
| **Uninstall** | Select "Uninstall plugin" in UI |
| **Update** | Reinstall from marketplace (version-based) |

---

## 4. Marketplace

Marketplaces are catalogs of available plugins.

### 4.1 marketplace.json Location

The marketplace file lives at:
```
$ROOT/.agents/plugins/marketplace.json
```

Where `$ROOT` is:
- `$HOME/` for personal marketplace
- Git repo root for project marketplace
- Any additional root passed to Codex

**Constant from source:** `MARKETPLACE_RELATIVE_PATH = ".agents/plugins/marketplace.json"`

### 4.2 marketplace.json Format

```json
{
  "name": "marketplace-id",
  "interface": {
    "displayName": "My Marketplace"
  },
  "plugins": [
    {
      "name": "plugin-name",
      "source": {
        "source": "local",
        "path": "./plugins/plugin-name"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL",
        "products": ["codex"]
      },
      "category": "Coding"
    }
  ]
}
```

#### Top-Level Fields

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | string | **YES** | Marketplace identifier |
| `interface` | object | No | `{ displayName?: string }` |
| `plugins` | array | **YES** | Array of plugin entries |

#### Plugin Entry Fields

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | string | **YES** | Plugin name (must match plugin's plugin.json name) |
| `source` | object | **YES** | `{ source: "local", path: "./relative/path" }` |
| `policy` | object | **YES** | Installation and auth policies |
| `category` | string | No | Overrides plugin.json category when present |

#### Policy Object

| Field | Type | Values | Default |
|-------|------|--------|---------|
| `installation` | string | `"AVAILABLE"`, `"INSTALLED_BY_DEFAULT"`, `"NOT_AVAILABLE"` | `"AVAILABLE"` |
| `authentication` | string | `"ON_INSTALL"`, `"ON_USE"` | `"ON_INSTALL"` |
| `products` | string[] | `["codex"]`, `["chatgpt"]`, etc. | `null` (all products) |

**Source path rules (from `marketplace.rs`):**
- Local plugin paths MUST start with `./`
- Paths are resolved relative to marketplace root (parent of `.agents/plugins/`)
- Path must NOT contain `..` or other non-normal components
- Must NOT be empty after `./` prefix

### 4.3 Marketplace Discovery

Codex discovers marketplaces from:
1. `$HOME/.agents/plugins/marketplace.json`
2. Additional project roots passed to Codex
3. Git repo roots of those projects
4. OpenAI curated marketplace (synced at startup)

### 4.4 Real Example (hon454/codex-marketplace)

```
codex-marketplace/
├── .agents/
│   └── plugins/
│       └── marketplace.json
├── .codex/
│   └── config.toml
├── plugins/
│   └── plan-handoff/
│       ├── .codex-plugin/
│       │   └── plugin.json
│       ├── skills/
│       │   ├── resume-plan/
│       │   │   ├── SKILL.md
│       │   │   └── agents/
│       │   │       └── openai.yaml
│       │   └── save-plan/
│       │       ├── SKILL.md
│       │       └── agents/
│       │           └── openai.yaml
│       ├── references/
│       │   └── handoff-format.md
│       ├── assets/
│       ├── README.md
│       └── LICENSE
├── AGENTS.md
├── README.md
└── LICENSE
```

---

## 5. Hooks

Hooks are lifecycle event handlers that execute external commands during Codex operations.

### 5.1 Enabling Hooks

Hooks are **off by default**. Enable in `config.toml`:

```toml
[features]
codex_hooks = true
```

### 5.2 hooks.json File Locations

| Scope | Path |
|-------|------|
| **User** | `~/.codex/hooks.json` |
| **Project** | `<repo>/.codex/hooks.json` |

All matching hooks from ALL locations execute (additive, not overriding).

### 5.3 hooks.json Format

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup",
        "hooks": [
          {
            "type": "command",
            "command": "/path/to/executable --args",
            "statusMessage": "Running my hook...",
            "timeout": 600,
            "timeoutSec": 600
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "my-guard-script"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [...]
      }
    ],
    "UserPromptSubmit": [
      {
        "hooks": [...]
      }
    ],
    "Stop": [
      {
        "hooks": [...]
      }
    ]
  }
}
```

### 5.4 Event Types

| Event | Matcher Field | Matcher Values | Scope |
|-------|---------------|----------------|-------|
| `SessionStart` | Session source | `"startup"`, `"resume"` | Session |
| `PreToolUse` | Tool name | `"Bash"` (currently only Bash) | Turn |
| `PostToolUse` | Tool name | `"Bash"` (currently only Bash) | Turn |
| `UserPromptSubmit` | Not supported | N/A | Turn |
| `Stop` | Not supported | N/A | Turn |

**Matcher:** Use `"*"`, `""`, or omit entirely to match all occurrences.

### 5.5 Hook Entry Fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `type` | string | **YES** | -- | Currently only `"command"` |
| `command` | string | **YES** | -- | Shell command to execute |
| `statusMessage` | string | No | -- | Displayed in UI while running |
| `timeout` | number | No | 600 | Timeout in seconds |
| `timeoutSec` | number | No | 600 | Alias for `timeout` |

### 5.6 Common Input JSON (stdin to hook command)

All events receive this JSON on stdin:

```json
{
  "session_id": "uuid-string",
  "transcript_path": "string | null",
  "cwd": "/current/working/dir",
  "hook_event_name": "SessionStart|PreToolUse|PostToolUse|UserPromptSubmit|Stop",
  "model": "gpt-5.4",
  "permission_mode": "default|bypassPermissions"
}
```

#### Event-Specific Input Fields

**SessionStart:**
```json
{ "source": "startup|resume" }
```

**PreToolUse:**
```json
{
  "turn_id": "string",
  "tool_name": "Bash",
  "tool_use_id": "string",
  "tool_input": { "command": "the shell command" }
}
```

**PostToolUse:**
```json
{
  "turn_id": "string",
  "tool_name": "Bash",
  "tool_use_id": "string",
  "tool_input": { "command": "the shell command" },
  "tool_response": { ... }
}
```

**UserPromptSubmit:**
```json
{
  "turn_id": "string",
  "prompt": "user input text"
}
```

**Stop:**
```json
{
  "turn_id": "string",
  "stop_hook_active": true|false,
  "last_assistant_message": "text or null"
}
```

### 5.7 Output JSON (stdout from hook command)

#### Universal Output Fields

Supported by `SessionStart`, `UserPromptSubmit`, `Stop`:

```json
{
  "continue": true,
  "stopReason": "optional reason",
  "systemMessage": "optional UI warning",
  "suppressOutput": false
}
```

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `continue` | boolean | `true` | `false` = stop session |
| `stopReason` | string | null | Recorded as stop reason |
| `systemMessage` | string | null | Surfaced as UI warning |
| `suppressOutput` | boolean | `false` | Parsed but not yet implemented |

#### PreToolUse Output

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "allow|deny|ask",
    "permissionDecisionReason": "explanation",
    "updatedInput": { ... },
    "additionalContext": "developer context"
  }
}
```

Legacy format also accepted:
```json
{
  "decision": "approve|block",
  "reason": "explanation"
}
```

#### PostToolUse Output

```json
{
  "decision": "block",
  "reason": "feedback message",
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "developer context",
    "updatedMCPToolOutput": { ... }
  }
}
```

#### Stop Output (Continuation)

```json
{
  "decision": "block",
  "reason": "continuation prompt text (becomes new user message)"
}
```

### 5.8 Exit Codes

| Code | Meaning |
|------|---------|
| **0 + JSON stdout** | Success, parse JSON output fields |
| **0 + plain text stdout** | Success, text added as developer context (SessionStart, UserPromptSubmit only) |
| **2 + stderr** | Block/deny with reason from stderr |

### 5.9 Hook Runtime (from Rust source)

The Rust source (`hooks/src/types.rs`) reveals an **internal** hook API with richer payloads:

```json
{
  "session_id": "uuid",
  "cwd": "path",
  "client": "optional string",
  "triggered_at": "2025-01-01T00:00:00Z",
  "hook_event": {
    "event_type": "after_agent|after_tool_use",
    "thread_id": "uuid",
    "turn_id": "string",
    ...
  }
}
```

**Internal hook event types (for programmatic hooks, not hooks.json):**
- `AfterAgent` -- After agent completes (has `input_messages`, `last_assistant_message`)
- `AfterToolUse` -- After tool execution (has rich fields: `tool_name`, `tool_kind`, `tool_input`, `executed`, `success`, `duration_ms`, `mutating`, `sandbox`, `sandbox_policy`, `output_preview`)

**HookToolKind enum:** `Function`, `Custom`, `LocalShell`, `Mcp`

These internal hooks are NOT exposed via `hooks.json` but are used by the Codex runtime.

---

## 6. MCP Servers

Model Context Protocol servers provide Codex access to external tools and data.

### 6.1 config.toml Format

```toml
# STDIO Transport (local process)
[mcp_servers.my-server]
enabled = true                          # Default: true
required = false                        # Default: false
command = "npx"                         # REQUIRED for stdio
args = ["-y", "some-mcp-server@latest"] # Optional
env = { "API_KEY" = "value" }           # Optional: env vars for server
env_vars = ["ANOTHER_SECRET"]           # Optional: env vars to forward
cwd = "/path/to/server"                 # Optional: working directory
startup_timeout_sec = 10.0              # Default: 10s
tool_timeout_sec = 60.0                 # Default: 60s
enabled_tools = ["search", "summarize"] # Optional: tool allowlist
disabled_tools = ["slow-tool"]          # Optional: tool denylist

# Streamable HTTP Transport
[mcp_servers.remote-server]
url = "https://mcp.example.com/sse"     # REQUIRED for HTTP
bearer_token_env_var = "MCP_TOKEN"      # Optional
http_headers = { "X-Custom" = "value" } # Optional: static headers
env_http_headers = { "Auth" = "TOKEN_VAR" } # Optional: headers from env vars
scopes = ["read", "write"]             # Optional: OAuth scopes
oauth_resource = "https://api.example.com" # Optional: RFC 8707 resource
```

### 6.2 All MCP Server Config Fields

#### STDIO Transport Fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `command` | string | **YES** (stdio) | -- | Command that starts the server |
| `args` | string[] | No | `[]` | Arguments passed to command |
| `env` | map<string,string> | No | `{}` | Environment variables |
| `env_vars` | string[] | No | `[]` | Env vars to forward from host |
| `cwd` | string (path) | No | -- | Working directory |
| `http_headers` | map<string,string> | No | -- | Static HTTP headers (also valid for stdio) |
| `env_http_headers` | map<string,string> | No | -- | Headers from env vars |

#### HTTP Transport Fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `url` | string | **YES** (HTTP) | -- | Server address |
| `bearer_token` | string | No | -- | Direct bearer token (deprecated) |
| `bearer_token_env_var` | string | No | -- | Env var for bearer token |
| `http_headers` | map<string,string> | No | -- | Static headers |
| `env_http_headers` | map<string,string> | No | -- | Headers from env vars |

#### Universal Fields (both transports)

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `enabled` | boolean | No | `true` | Disable without removing config |
| `required` | boolean | No | `false` | Startup fails if server won't init |
| `startup_timeout_sec` | number | No | 10 | Server startup timeout (seconds) |
| `startup_timeout_ms` | number | No | -- | Alternative: timeout in milliseconds |
| `tool_timeout_sec` | number | No | 60 | Tool execution timeout (seconds) |
| `enabled_tools` | string[] | No | `null` (all) | Tool allowlist |
| `disabled_tools` | string[] | No | `null` (none) | Tool denylist (applied after allowlist) |
| `scopes` | string[] | No | -- | OAuth scopes for MCP login |
| `oauth_resource` | string | No | -- | OAuth resource param (RFC 8707) |
| `tools.<name>.approval_mode` | string | No | -- | Per-tool approval: `"auto"`, `"prompt"`, `"approve"` |

### 6.3 Global OAuth Configuration

```toml
mcp_oauth_callback_port = 8080              # Fixed callback port (default: ephemeral)
mcp_oauth_callback_url = "https://..."      # Custom callback URL
```

### 6.4 CLI Commands

```bash
codex mcp add <server-name> --env VAR=VALUE -- <stdio-command>
codex mcp                    # List/manage servers
/mcp                         # TUI command to view active servers
```

---

## 7. Instructions (AGENTS.md)

AGENTS.md is the open standard for providing custom instructions to coding agents.

### 7.1 File Format

Plain Markdown. No proprietary schema, no special syntax. Any headings allowed.

### 7.2 Discovery Precedence

**Global Scope (first):**
1. `$CODEX_HOME/AGENTS.override.md` (if non-empty) -- `$CODEX_HOME` defaults to `~/.codex`
2. `$CODEX_HOME/AGENTS.md` (fallback)
3. Only the FIRST non-empty file at this level

**Project Scope (then, root to leaf):**
For each directory from git root to cwd:
1. `AGENTS.override.md` (if non-empty)
2. `AGENTS.md`
3. Fallback filenames from `project_doc_fallback_filenames`
4. Max ONE file per directory

**Override behavior:** `AGENTS.override.md` supersedes `AGENTS.md` at the same directory level.

### 7.3 Configuration

```toml
# Custom fallback filenames (checked after AGENTS.override.md and AGENTS.md)
project_doc_fallback_filenames = ["TEAM_GUIDE.md", ".agents.md"]

# Max combined size of all instruction files
project_doc_max_bytes = 32768    # Default: 32 KiB
```

### 7.4 Migration from Claude Code

From source (`external_agent_config.rs`):
- `~/.claude/CLAUDE.md` migrates to `~/.codex/AGENTS.md` (if target missing/empty)
- `$REPO/.claude/CLAUDE.md` migrates to `$REPO/AGENTS.md` (if target missing/empty)
- Migration checks for `CLAUDE.md` as the source file name specifically

### 7.5 Environment Variable

`CODEX_HOME` overrides default home directory (`~/.codex`).

---

## 8. Rules

Rules control command execution permissions using a Starlark-based format.

### 8.1 File Format

Files use **Starlark** syntax (Python-like, safe execution, no side effects).

**Extension:** `.rules`
**Location:** `~/.codex/rules/` (also scanned from every Team Config location)

### 8.2 prefix_rule() Function

```python
prefix_rule(
    pattern = ["git", "commit"],        # REQUIRED: command prefix to match
    decision = "allow",                  # "allow" (default) | "prompt" | "forbidden"
    justification = "Git commits are safe", # Optional: human-readable explanation
    match = ["git commit -m 'test'"],    # Optional: example commands for validation
    not_match = ["git push --force"]     # Optional: counter-examples
)
```

#### Fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `pattern` | list | **YES** | -- | Command prefix. Elements are strings or lists of alternatives |
| `decision` | string | No | `"allow"` | `"allow"`, `"prompt"`, `"forbidden"` |
| `justification` | string | No | -- | Surfaced in prompts/rejections |
| `match` | list | No | `[]` | Example commands that should match (validation) |
| `not_match` | list | No | `[]` | Example commands that should NOT match (validation) |

**Pattern elements:**
- String literal: `"git"` -- matches exactly
- List of alternatives: `["view", "list"]` -- matches any one at that position

### 8.3 Decision Precedence

When multiple rules match, the **most restrictive** decision wins:
`forbidden` > `prompt` > `allow`

### 8.4 Command Parsing

- **Safe scripts** (linear chains with `&&`, `||`, `;`, `|`): Split and evaluated separately
- **Complex scripts** (redirection, substitution, variables, wildcards): Treated as `["bash", "-lc", "<full script>"]`

### 8.5 Testing Rules

```bash
codex execpolicy check --pretty \
  --rules ~/.codex/rules/default.rules \
  -- gh pr view 7888 --json title,body,comments
```

### 8.6 Smart Approvals

When smart approvals are enabled (feature flag), Codex may propose `prefix_rule` entries automatically. Users approve via TUI, and rules are saved to `~/.codex/rules/default.rules`.

---

## 9. Apps (Connectors)

Apps are integrations that connect Codex to external services like GitHub, Slack, Google Drive, Gmail, etc.

### 9.1 Overview

Apps enable Codex to read from and write to external tools. They are:
- Configured via `.app.json` files in plugins
- Managed through the app-server JSON-RPC 2.0 protocol
- Subject to their own authentication and approval flows

### 9.2 Configuration in config.toml

```toml
# Global app defaults
[apps._default]
enabled = true
destructive_enabled = false
open_world_enabled = false

# Per-app configuration
[apps.github]
enabled = true
default_tools_enabled = true
default_tools_approval_mode = "auto"     # "auto" | "prompt" | "approve"
destructive_enabled = true
open_world_enabled = false

# Per-tool overrides within an app
[apps.github.tools.create_issue]
enabled = true
approval_mode = "prompt"
```

### 9.3 App Config Fields

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `enabled` | boolean | `true` | Enable/disable entire app |
| `default_tools_enabled` | boolean | -- | Enable all tools by default |
| `default_tools_approval_mode` | string | -- | `"auto"`, `"prompt"`, `"approve"` |
| `destructive_enabled` | boolean | `false` | Allow destructive operations |
| `open_world_enabled` | boolean | `false` | Allow open-world (unconstrained) operations |
| `tools.<name>.enabled` | boolean | -- | Per-tool enable |
| `tools.<name>.approval_mode` | string | -- | Per-tool approval mode |

### 9.4 Feature Flag

Apps are experimental and off by default:
```toml
[features]
apps = false
```

### 9.5 .app.json Format

The complete `.app.json` schema is not fully documented in public docs. Based on source code analysis, it follows a JSON format similar to `.mcp.json` but for app connectors. The app-server protocol uses JSON-RPC 2.0 with `app/list`, `tool/requestUserInput`, and tool-call approval flows.

---

## 10. Configuration (config.toml)

### 10.1 File Locations and Precedence

1. `~/.codex/config.toml` -- User-level (always loaded)
2. `.codex/config.toml` -- Project-level (loaded only for trusted projects)
3. `requirements.toml` -- Admin-enforced constraints (managed machines)

### 10.2 Complete Top-Level Keys

| Key | Type | Default | Notes |
|-----|------|---------|-------|
| `model` | string | -- | Model ID (e.g., `"gpt-5.4"`) |
| `model_provider` | string | `"openai"` | Provider from `model_providers` |
| `model_context_window` | number | -- | Context token count |
| `model_reasoning_effort` | string | -- | `minimal`, `low`, `medium`, `high`, `xhigh` |
| `model_reasoning_summary` | string | -- | `auto`, `concise`, `detailed`, `none` |
| `model_auto_compact_token_limit` | number | -- | Auto-compaction trigger |
| `service_tier` | string | -- | `flex`, `fast` |
| `personality` | string | -- | `none`, `friendly`, `pragmatic` |
| `web_search` | string | `"cached"` | `disabled`, `cached`, `live` |
| `sandbox_mode` | string | -- | `read-only`, `workspace-write`, `danger-full-access` |
| `approval_policy` | string/object | -- | See below |
| `default_permissions` | string | -- | Named permissions profile |
| `allow_login_shell` | boolean | `true` | Shell login semantics |
| `developer_instructions` | string | -- | Additional developer instructions |
| `tool_output_token_limit` | number | -- | Limits tool output tokens |
| `openai_base_url` | string | -- | URL override |
| `chatgpt_base_url` | string | -- | URL override |
| `log_dir` | string | -- | Log directory path |
| `sqlite_home` | string | -- | SQLite directory path |
| `check_for_update_on_startup` | boolean | -- | Update checking |
| `cli_auth_credentials_store` | string | -- | `file`, `keyring`, `auto` |
| `file_opener` | string | -- | `vscode`, `cursor`, `windsurf`, `none` |
| `model_catalog_json` | string | -- | File path |
| `model_instructions_file` | string | -- | File path |
| `project_doc_fallback_filenames` | string[] | -- | AGENTS.md fallback names |
| `project_doc_max_bytes` | number | `32768` | Max instruction size |
| `project_root_markers` | string[] | -- | e.g., `[".git", ".codex"]` |
| `mcp_oauth_callback_port` | number | -- | OAuth callback port |
| `mcp_oauth_callback_url` | string | -- | OAuth callback URL |
| `tools.view_image` | boolean | -- | Image tool toggle |

### 10.3 approval_policy Values

| Value | Meaning |
|-------|---------|
| `"untrusted"` | Pauses for ALL prompts |
| `"on-request"` | Interactive mode (default) |
| `"never"` | Non-interactive auto-approve |
| `{ granular = { ... } }` | Per-category control |

Granular fields: `sandbox_approval`, `rules`, `mcp_elicitations`, `request_permissions`, `skill_approval` (each boolean).

### 10.4 Sections Summary

| Section | Purpose |
|---------|---------|
| `[features]` | Feature flags (codex_hooks, multi_agent, apps, etc.) |
| `[mcp_servers.<id>]` | MCP server configurations |
| `[agents.<name>]` | Agent role declarations |
| `[agents]` (root) | Global agent settings (max_threads, max_depth) |
| `[sandbox_workspace_write]` | Writable roots, network access |
| `[[skills.config]]` | Skill enable/disable |
| `[projects."<path>"]` | Per-project trust and sandbox settings |
| `[profiles.<name>]` | Named configuration profiles |
| `[model_providers.<id>]` | Custom model providers |
| `[notice]` | UI notice suppression |
| `[history]` | Transcript persistence |
| `[tui]` | Terminal UI settings |
| `[otel]` | OpenTelemetry configuration |
| `[apps.<id>]` | App connector settings |
| `[apps._default]` | Default app settings |
| `[windows]` | Windows sandbox settings |
| `[permissions.<name>]` | Named permission profiles |
| `[shell_environment_policy]` | Subprocess env control |

### 10.5 Feature Flags

```toml
[features]
shell_tool = true                  # Default: true
multi_agent = true                 # Default: true
unified_exec = true                # Default: true (except Windows)
fast_mode = true                   # Default: true
personality = true                 # Default: true
undo = false                       # Default: false
apps = false                       # Default: false (experimental)
smart_approvals = false            # Default: false (experimental)
prevent_idle_sleep = false         # Default: false (experimental)
shell_snapshot = true              # Default: true
skill_mcp_dependency_install = true # Default: true
enable_request_compression = true  # Default: true
codex_hooks = false                # Default: false
skills = true                      # Default: true (observed in local config)
```

---

## 11. Comparison with Claude Code

Quick mapping for converter library validation:

### Element Type Mapping

| Claude Code | Codex | Notes |
|------------|-------|-------|
| `SKILL.md` | `SKILL.md` | Same format. Codex adds `agents/openai.yaml` for extra metadata. |
| `CLAUDE.md` | `AGENTS.md` | Same concept, different names. Codex migrates automatically. |
| `settings.json` | `config.toml` | JSON vs TOML. Codex migrates automatically. |
| `.claude/skills/` | `.agents/skills/` | Cross-tool standard path. Both also have tool-specific paths. |
| `~/.claude/skills/` | `~/.agents/skills/` + `~/.codex/skills/` | Codex checks both. |
| Plugin `plugin.json` | Plugin `.codex-plugin/plugin.json` | Different directory (`.claude-plugin/` vs `.codex-plugin/`). Similar JSON schema. |
| Plugin marketplace | `.agents/plugins/marketplace.json` | Similar concept, slightly different JSON format. |
| Hooks `settings.json` | `hooks.json` | Entirely different format. Claude uses settings.json hooks array; Codex uses separate hooks.json. |
| Agent TOML | Agent TOML files in `.codex/agents/` | Claude Code does not have standalone agent TOML files. Closest analog: `.agent.toml` profiles. |
| Rules (`~/.claude/rules/`) | Rules (`~/.codex/rules/`) | Completely different formats. Claude: Markdown. Codex: Starlark. |
| MCP (settings.json `mcpServers`) | MCP (`config.toml [mcp_servers]`) | Same MCP protocol, different config format (JSON vs TOML). |
| Commands | Not applicable | Codex does not have a "commands" element type. |
| Agents (persona .md) | Subagent TOML files | Fundamentally different: Claude agent = persona markdown; Codex agent = TOML config. |
| Apps | Apps (`.app.json`) | Codex-specific concept. Claude Code does not have an apps/connectors system. |

### Key Differences

1. **Config format:** Claude Code uses JSON (`settings.json`, `settings.local.json`). Codex uses TOML (`config.toml`).
2. **Plugin manifest location:** Claude: `.claude-plugin/plugin.json`. Codex: `.codex-plugin/plugin.json`.
3. **Skills metadata:** Claude: YAML frontmatter only. Codex: YAML frontmatter + optional `agents/openai.yaml`.
4. **Hooks format:** Completely different JSON schemas. Claude hooks are in settings.json; Codex hooks in separate hooks.json.
5. **Rules:** Claude uses Markdown rules in `~/.claude/rules/`. Codex uses Starlark `.rules` files in `~/.codex/rules/`.
6. **Agent definitions:** Codex has TOML-based subagent files with model/sandbox/instructions. Claude has `.agent.toml` profiles that generate plugins.
7. **Marketplace path:** Both use `.agents/plugins/marketplace.json` as the cross-tool standard.
8. **Auto-migration:** Codex has built-in migration from Claude Code (CLAUDE.md -> AGENTS.md, settings.json -> config.toml, skills/).

---

## Appendix A: Source Code References

| File | What it defines |
|------|-----------------|
| `codex-rs/core-skills/src/loader.rs` | Skill parsing, frontmatter validation, path scanning |
| `codex-rs/core-skills/src/model.rs` | SkillMetadata, SkillPolicy, SkillInterface structs |
| `codex-rs/core/src/plugins/manifest.rs` | plugin.json parsing, validation, path resolution |
| `codex-rs/core/src/plugins/marketplace.rs` | marketplace.json parsing, plugin discovery |
| `codex-rs/core/src/plugins/store.rs` | Plugin cache layout, install mechanism |
| `codex-rs/hooks/src/types.rs` | Internal hook payload types (HookEvent, HookPayload) |
| `codex-rs/hooks/src/schema.rs` | hooks.json wire format (input/output JSON schemas) |
| `codex-rs/hooks/src/registry.rs` | Hook registration and dispatch |
| `codex-rs/core/src/config/types.rs` | McpServerConfig, RawMcpServerConfig structs |
| `codex-rs/core/src/config/mod.rs` | Config loading, all top-level keys |
| `codex-rs/core/src/external_agent_config.rs` | Claude Code migration (settings, skills, CLAUDE.md) |
| `codex-rs/core/src/project_doc.rs` | AGENTS.md discovery and loading |
| `codex-rs/core/src/skills.rs` | Skill runtime (dependency resolution, invocation) |

## Appendix B: Local Installation Observed Structure

```
~/.codex/
├── AGENTS.md                    # Global instructions
├── config.toml                  # User configuration
├── hooks.json                   # Lifecycle hooks
├── auth.json                    # Authentication credentials
├── rules/
│   ├── default.rules            # Auto-generated from smart approvals
│   └── *.md                     # Additional rule files (Markdown, not Starlark)
├── skills/
│   ├── .system/                 # OpenAI built-in skills
│   │   ├── plan/
│   │   ├── skill-creator/
│   │   ├── skill-installer/
│   │   ├── plugin-creator/
│   │   ├── openai-docs/
│   │   └── imagegen/
│   ├── debug/                   # User-installed skills
│   │   ├── SKILL.md
│   │   ├── agents/
│   │   │   └── openai.yaml
│   │   └── scripts/
│   └── ...
├── skills-disabled/             # Disabled skills (moved here)
├── plugins/
│   └── cache/                   # Installed plugin cache
│       └── $MARKETPLACE/$PLUGIN/$VERSION/
├── sessions/                    # Session data
├── memories/                    # Memory system
├── prompts/                     # Prompt cache
├── log/                         # Logs
├── cache/                       # General cache
├── .tmp/                        # Temporary files
├── history.jsonl                # Conversation history
├── logs_1.sqlite                # Structured logs
├── state_5.sqlite               # State database
├── models_cache.json            # Cached model list
├── internal_storage.json        # Internal state
├── version.json                 # Current version
└── .codex-global-state.json     # Global state
```

```
~/.agents/
└── skills/                      # Cross-tool skills (shared with Claude Code, etc.)
    ├── create-infographics/
    ├── dejank/
    ├── find-skills/
    ├── skill-security-audit/
    └── ...
```

## Appendix C: JSON Schema Reference

The official JSON schema for config.toml is available at:
```
https://developers.openai.com/codex/config-schema.json
```

To use in VS Code with Even Better TOML:
```toml
#:schema https://developers.openai.com/codex/config-schema.json
```

Generated JSON schemas for hook events are in the Codex GitHub repo at:
```
codex-rs/hooks/generated/
├── pre-tool-use.command.input.schema.json
├── pre-tool-use.command.output.schema.json
├── post-tool-use.command.input.schema.json
├── post-tool-use.command.output.schema.json
├── session-start.command.input.schema.json
├── session-start.command.output.schema.json
├── user-prompt-submit.command.input.schema.json
├── user-prompt-submit.command.output.schema.json
├── stop.command.input.schema.json
└── stop.command.output.schema.json
```
