# OpenAI Codex CLI Plugin System Research

**Date:** 2026-04-01  
**Sources:** Official Codex docs (developers.openai.com/codex/), openai/codex GitHub repo (Rust source), hon454/codex-marketplace, openai/codex-plugin-cc, web articles.

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [Element Types Comparison (Claude Code vs Codex)](#2-element-types-comparison)
3. [Plugin System](#3-plugin-system)
4. [Skills](#4-skills)
5. [Hooks](#5-hooks)
6. [Rules (Exec Policy)](#6-rules-exec-policy)
7. [MCP Servers](#7-mcp-servers)
8. [Apps (Connectors)](#8-apps-connectors)
9. [Subagents](#9-subagents)
10. [AGENTS.md (Custom Instructions)](#10-agentsmd-custom-instructions)
11. [Configuration System](#11-configuration-system)
12. [Marketplace System](#12-marketplace-system)
13. [codex-plugin-cc (Cross-Platform Plugin)](#13-codex-plugin-cc)
14. [Key Differences from Claude Code](#14-key-differences-from-claude-code)
15. [Summary Mapping Table](#15-summary-mapping-table)

---

## 1. High-Level Architecture

Codex uses a **layered configuration system** with a `.codex/` directory structure analogous to Claude's `.claude/`. The system supports user-level, project-level, and admin-level configuration.

**State directory:** `CODEX_HOME` (defaults to `~/.codex/`).

**Key directories/files:**

```
~/.codex/                          # User-level (CODEX_HOME)
  config.toml                      # User configuration
  hooks.json                       # User hooks
  auth.json                        # Credentials
  agents/                          # Custom subagent definitions
    reviewer.toml                  # One TOML per agent
  rules/                           # Exec policy rules
    default.rules                  # Starlark rule files
  AGENTS.md                        # User-level instructions
  AGENTS.override.md               # Override instructions
  plugins/                         # Plugin state
    cache/                         # Installed plugin cache
      <marketplace>/<plugin>/<ver>/

$REPO_ROOT/.codex/                 # Project-level (per-repo)
  config.toml                      # Project configuration
  hooks.json                       # Project hooks
  agents/                          # Project-scoped agents
  handoffs/                        # Used by plugins (e.g., plan-handoff)

$HOME/.agents/                     # Shared agent assets
  skills/                          # User-level skills
  plugins/marketplace.json         # Personal marketplace

$REPO_ROOT/.agents/                # Repo-level agent assets
  skills/                          # Repo-level skills
  plugins/marketplace.json         # Repo marketplace

/etc/codex/                        # System/admin level
  config.toml                      # System defaults
  skills/                          # System skills
  requirements.toml                # Admin enforcement
```

---

## 2. Element Types Comparison

| Claude Code Element | Codex Equivalent | Notes |
|---|---|---|
| Skills (`skills/<name>/SKILL.md`) | Skills (`skills/<name>/SKILL.md`) | Nearly identical format (YAML frontmatter + markdown) |
| Commands (`commands/*.md`) | Slash commands (via skills/plugins) | Codex uses `$skill-name` for explicit invocation; no dedicated commands directory |
| Agents (`agents/*.md`) | Subagents (`agents/*.toml`) | Codex uses **TOML** format, not Markdown |
| Hooks (`hooks.json`) | Hooks (`hooks.json`) | Very similar event model, different internal event names |
| Rules (`.claude/rules/`) | Rules (`.codex/rules/*.rules`) | Codex uses **Starlark** syntax, Claude uses markdown |
| MCP Servers (`.mcp.json`) | MCP Servers (`config.toml`) | Codex uses TOML inline config; plugins use `.mcp.json` |
| Plugins (`.claude-plugin/`) | Plugins (`.codex-plugin/`) | Very similar structure |
| CLAUDE.md | AGENTS.md | Same concept, different name |
| Output Styles | -- | No Codex equivalent |
| LSP Servers | -- | No Codex equivalent |

---

## 3. Plugin System

### 3.1 Plugin Structure

Plugins are the distribution unit, bundling skills, MCP servers, and app integrations:

```
my-plugin/
├── .codex-plugin/
│   └── plugin.json           # REQUIRED manifest (JSON)
├── skills/                   # Optional: skill directories
│   └── my-skill/
│       ├── SKILL.md          # Skill definition
│       ├── agents/
│       │   └── openai.yaml   # Skill metadata/interface
│       ├── scripts/          # Optional helper scripts
│       ├── references/       # Optional reference docs
│       └── assets/           # Optional visual assets
├── .mcp.json                 # Optional: MCP server configs
├── .app.json                 # Optional: App/connector configs
├── assets/                   # Plugin-level visual assets
│   ├── logo.png
│   └── icon.png
├── README.md
└── LICENSE
```

**Key rule:** Only `plugin.json` belongs inside `.codex-plugin/`. Everything else goes at the plugin root.

### 3.2 Plugin Manifest (plugin.json)

```json
{
  "name": "my-plugin",
  "version": "0.1.0",
  "description": "Bundle reusable skills and app integrations.",
  "author": {
    "name": "Your team",
    "email": "team@example.com",
    "url": "https://example.com"
  },
  "homepage": "https://example.com/plugins/my-plugin",
  "repository": "https://github.com/example/my-plugin",
  "license": "MIT",
  "keywords": ["research", "crm"],
  "skills": "./skills/",
  "mcpServers": "./.mcp.json",
  "apps": "./.app.json",
  "interface": {
    "displayName": "My Plugin",
    "shortDescription": "Reusable skills and apps",
    "longDescription": "Distribute skills and app integrations together.",
    "developerName": "Your team",
    "category": "Productivity",
    "capabilities": ["Read", "Write"],
    "websiteURL": "https://example.com",
    "privacyPolicyURL": "https://example.com/privacy",
    "termsOfServiceURL": "https://example.com/terms",
    "defaultPrompt": [
      "Use My Plugin to summarize new CRM notes.",
      "Use My Plugin to triage customer follow-ups."
    ],
    "brandColor": "#10A37F",
    "composerIcon": "./assets/icon.png",
    "logo": "./assets/logo.png",
    "screenshots": ["./assets/screenshot-1.png"]
  }
}
```

**Manifest field categories:**

| Category | Fields |
|---|---|
| **Package identity** | `name`, `version`, `description` |
| **Author info** | `author` (name, email, url), `homepage`, `repository`, `license`, `keywords` |
| **Component references** | `skills` (path), `mcpServers` (path to .mcp.json), `apps` (path to .app.json) |
| **Interface (UI)** | `displayName`, `shortDescription`, `longDescription`, `developerName`, `category`, `capabilities`, `websiteURL`, `privacyPolicyURL`, `termsOfServiceURL`, `defaultPrompt`, `brandColor`, `composerIcon`, `logo`, `screenshots` |

### 3.3 Plugin Components

A Codex plugin can contain exactly **three** component types:

1. **Skills** -- Reusable prompt-based instructions (the core element)
2. **Apps** -- Third-party service connectors (Gmail, Slack, GitHub, etc.)
3. **MCP Servers** -- External tool/data providers

Notably ABSENT from plugins:
- No hooks (hooks are configured separately in `hooks.json`)
- No rules (rules use separate `.rules` files)
- No agents/subagents (agents are separate TOML files)
- No commands (commands are part of skills or slash command invocations)

### 3.4 Plugin Installation

**Plugin ID format:** `<plugin-name>@<marketplace-name>`

Example: `plan-handoff@codex-marketplace`

**Cache location:** `~/.codex/plugins/cache/<marketplace>/<plugin>/<version>/`

For local plugins, `<version>` is `local`.

**Enable/disable in config.toml:**

```toml
[plugins."gmail@openai-curated"]
enabled = false
```

### 3.5 Installation Scoping

Codex does NOT have explicit `--scope user` vs `--scope local` like Claude Code. Instead:

- **Plugin directory (curated)**: Official plugins from OpenAI's curated marketplace
- **Repo marketplace**: `.agents/plugins/marketplace.json` in repo root (project-scoped)
- **Personal marketplace**: `~/.agents/plugins/marketplace.json` (user-scoped)

Plugins are discovered from these three sources and managed through the plugin directory UI.

### 3.6 Built-in Plugin Creator

Codex ships with a built-in `$plugin-creator` skill that scaffolds:
- Plugin manifest and directory structure
- Local marketplace entry for testing
- Wiring existing plugins into local marketplaces

---

## 4. Skills

### 4.1 Skill File Format

Skills use **SKILL.md with YAML frontmatter** (identical to Claude Code's format):

```markdown
---
name: my-skill
description: Explain exactly when this skill should and should not trigger.
---

Skill instructions for Codex to follow.

## Steps
1. Do X
2. Do Y
3. Do Z
```

**Required fields:**
- `name` (string) -- Skill identifier
- `description` (string) -- Trigger description (CRITICAL for implicit invocation)

**Optional frontmatter:**
- `metadata.short-description` (string) -- Brief summary

### 4.2 Skill Metadata File (agents/openai.yaml)

Each skill can include an optional `agents/openai.yaml` for richer metadata:

```yaml
interface:
  display_name: "User-facing name"
  short_description: "Brief description"
  icon_small: "./assets/small-logo.svg"
  icon_large: "./assets/large-logo.png"
  brand_color: "#3B82F6"
  default_prompt: "Surrounding prompt template"

policy:
  allow_implicit_invocation: false
  products: ["codex", "chatgpt"]     # Product gating

dependencies:
  tools:
    - type: "mcp"
      value: "openaiDeveloperDocs"
      description: "Tool description"
      transport: "streamable_http"
      url: "https://example.com/mcp"
```

### 4.3 Skill Discovery Locations

Codex scans skills from multiple locations, in order of specificity:

| Scope | Path | Use Case |
|---|---|---|
| REPO (current) | `.agents/skills/` | Folder-specific workflows |
| REPO (parent) | `../.agents/skills/` | Nested repository workflows |
| REPO (root) | `$REPO_ROOT/.agents/skills/` | Organization-wide skills |
| USER | `$HOME/.agents/skills/` | Personal cross-repo skills |
| ADMIN | `/etc/codex/skills/` | System-wide defaults |
| SYSTEM | Bundled | Built-in skills (skill-creator, etc.) |
| PLUGIN | `<plugin-root>/skills/` | Bundled with installed plugins |

### 4.4 Skill Invocation

- **Explicit:** `$skill-name` mention in prompt, or via `/skills` command in TUI
- **Implicit:** Codex auto-selects based on the `description` matching the user's task
- **Plugin-scoped:** `@plugin-name` to invoke all skills from a specific plugin

### 4.5 Skill Configuration

Disable skills without deletion via `config.toml`:

```toml
[[skills.config]]
path = "/path/to/skill/SKILL.md"
enabled = false

[[skills.config]]
name = "skill-name"
enabled = false
```

### 4.6 Progressive Disclosure

Codex uses a staged loading approach:
1. **First:** Load name + description for discovery
2. **Second:** Load full SKILL.md when skill is selected
3. **Third:** Read references/scripts only when needed during execution

---

## 5. Hooks

### 5.1 Overview

Hooks inject custom scripts into the Codex agent loop. They are defined in `hooks.json` files, separate from plugins.

**Feature flag required:**

```toml
[features]
codex_hooks = true
```

### 5.2 Configuration Location

- `~/.codex/hooks.json` (user-level)
- `<repo>/.codex/hooks.json` (repository-level)

Multiple `hooks.json` files coexist; they don't replace each other.

### 5.3 Hook Events

| Event | When it fires | Matcher filters |
|---|---|---|
| **SessionStart** | Session starts or resumes | `startup`, `resume`, `clear` |
| **PreToolUse** | Before tool execution | Tool name (currently `Bash` only) |
| **PostToolUse** | After tool execution | Tool name (currently `Bash` only) |
| **UserPromptSubmit** | Before user prompt is sent | Not supported |
| **Stop** | Agent stop/continue decision | Not supported |

### 5.4 Hook Configuration Format

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "/path/to/script.sh",
            "statusMessage": "Running safety check...",
            "timeout": 600
          }
        ]
      }
    ]
  }
}
```

### 5.5 Hook Input/Output Schema

**Common input fields (all hooks):**
- `session_id`, `cwd`, `hook_event_name`, `model`, `permission_mode`, `transcript_path`
- Codex-specific: `turn_id` (not in Claude Code hooks)

**PreToolUse output (can block/approve):**

```json
{
  "continue": true,
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Blocked: unsafe command",
    "updatedInput": { "command": "safer-command" }
  }
}
```

**PreToolUse decisions:** `allow`, `deny`, `ask`

**PostToolUse output (can override tool output):**

```json
{
  "decision": "block",
  "reason": "Output contains secrets",
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "Redacted secret from output",
    "updatedMCPToolOutput": { "result": "[REDACTED]" }
  }
}
```

**Stop output (can force continuation):**

```json
{
  "decision": "block",
  "reason": "Continue with next step"
}
```

### 5.6 Internal Hook Types (from Rust source)

From `codex-rs/hooks/src/types.rs`, the internal hook system also supports:

- `AfterAgent` -- fires after agent turn completes (includes `input_messages`, `last_assistant_message`)
- `AfterToolUse` -- fires after any tool use (includes `tool_kind`: Function, Custom, LocalShell, Mcp)

The tool kinds are richer than the documented "Bash only":
- **Function** -- API function calls
- **Custom** -- Custom tool invocations
- **LocalShell** -- Shell commands (the documented "Bash")
- **Mcp** -- MCP tool calls (includes `server` and `tool` name)

### 5.7 Notify Hooks (Separate from Lifecycle Hooks)

Codex also has a `notify` system for side-channel alerts:

```toml
[notify]
command = "/path/to/notifier"
events = ["agent-turn-complete"]
```

This is for desktop toasts, chat webhooks, CI updates -- not for blocking/modifying behavior.

---

## 6. Rules (Exec Policy)

### 6.1 Overview

Rules control which shell commands Codex can execute. They use **Starlark** syntax (Python-like, side-effect-free).

**Location:** `.codex/rules/` directory (e.g., `~/.codex/rules/default.rules`)

### 6.2 Rule Format

```python
prefix_rule(
    pattern = ["gh", "pr", "view"],
    decision = "prompt",
    justification = "Viewing PRs is allowed with approval",
    match = ["gh pr view 7888"],
    not_match = ["gh pr --repo openai/codex view 7888"],
)
```

**Fields:**

| Field | Required | Description |
|---|---|---|
| `pattern` | Yes | Command prefix to match (list of strings or unions) |
| `decision` | No (default: `"allow"`) | `allow`, `prompt`, or `forbidden` |
| `justification` | No | Human-readable explanation |
| `match` | No | Test cases that should match |
| `not_match` | No | Test cases that should not match |

### 6.3 Decision Precedence

When multiple rules match, the **most restrictive** decision wins:
`forbidden` > `prompt` > `allow`

### 6.4 Testing Rules

```bash
codex execpolicy check --pretty \
  --rules ~/.codex/rules/default.rules \
  -- gh pr view 7888 --json title,body,comments
```

### 6.5 Admin Enforcement

Admins enforce rules via `requirements.toml` which overrides user defaults regardless of location.

---

## 7. MCP Servers

### 7.1 Configuration (in config.toml)

**STDIO servers:**

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

**HTTP servers:**

```toml
[mcp_servers.figma]
url = "https://mcp.figma.com/mcp"
bearer_token_env_var = "FIGMA_OAUTH_TOKEN"
http_headers = { "X-Figma-Region" = "us-east-1" }
```

### 7.2 MCP in Plugins

Plugins reference MCP configs via `.mcp.json` at the plugin root:

```json
{
  "mcpServers": "./.mcp.json"
}
```

### 7.3 Universal Options

```toml
[mcp_servers.chrome_devtools]
url = "http://localhost:3000/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
required = true
```

### 7.4 MCP Transport Types

- **STDIO** -- Local process, command-based
- **Streamable HTTP** -- Remote service, URL-based with optional OAuth

### 7.5 MCP in Skill Dependencies

Skills can declare MCP dependencies in `agents/openai.yaml`:

```yaml
dependencies:
  tools:
    - type: "mcp"
      value: "openaiDeveloperDocs"
      transport: "streamable_http"
      url: "https://developers.openai.com/mcp"
```

When a skill declares MCP dependencies, Codex auto-installs and wires them (if `skill_mcp_dependency_install` feature is enabled).

---

## 8. Apps (Connectors)

### 8.1 Overview

Apps are third-party service integrations (Gmail, Google Drive, Slack, GitHub, etc.). They are distinct from MCP servers.

**Configuration:** `.app.json` at the plugin root, referenced from `plugin.json`:

```json
{
  "apps": "./.app.json"
}
```

### 8.2 App Authentication

- Some apps authenticate during plugin installation (`ON_INSTALL`)
- Others authenticate on first use (`ON_FIRST_USE`)

### 8.3 App Approval Policy

```toml
[apps."app-connector-id"]
approval_mode = "auto"    # or "manual"
```

### 8.4 Relationship to Plugins

Apps are ONLY distributed via plugins. There's no standalone app installation. Each app gets an `AppConnectorId` that uniquely identifies the integration.

---

## 9. Subagents

### 9.1 Overview

Subagents are specialized delegated agents spawned for parallel work. They are NOT automatically spawned -- the user must explicitly request them.

### 9.2 Built-in Agents

| Agent | Purpose |
|---|---|
| `default` | General-purpose fallback |
| `worker` | Execution-focused (implementation, fixes) |
| `explorer` | Read-heavy codebase exploration |

### 9.3 Custom Agent Definition

Custom agents are TOML files (not Markdown like Claude Code):

**Location:** `~/.codex/agents/<name>.toml` (user) or `.codex/agents/<name>.toml` (project)

```toml
# Required fields
name = "reviewer"
description = "PR reviewer focused on correctness, security, and missing tests"
developer_instructions = """
Review code like an owner.
Prioritize correctness, security, behavior regressions, and missing test coverage.
"""

# Optional fields
nickname_candidates = ["Atlas", "Delta", "Echo"]
model = "gpt-5.4"
model_reasoning_effort = "high"
sandbox_mode = "read-only"

[mcp_servers.openaiDeveloperDocs]
url = "https://developers.openai.com/mcp"

[[skills.config]]
path = "/path/to/skill/SKILL.md"
enabled = true
```

### 9.4 Agent Configuration in config.toml

```toml
[agents]
max_threads = 6                    # Max concurrent open threads
max_depth = 1                      # Max spawning nesting depth
job_max_runtime_seconds = 1800     # Per-worker timeout
```

### 9.5 Path-Based Addressing (Multi-Agent v2)

Subagents use readable path-based addresses:
- `/root/agent_a`
- `/root/reviewer`

This replaced the previous UUID-based system.

### 9.6 CSV Batch Processing

```
spawn_agents_on_csv(
  csv_path: "/path/to/file.csv",
  instruction: "Review {column_name}...",
  id_column: "path",
  output_schema: {...},
  output_csv_path: "/output.csv",
  max_concurrency: 4,
  max_runtime_seconds: 3600
)
```

---

## 10. AGENTS.md (Custom Instructions)

### 10.1 Overview

`AGENTS.md` is Codex's equivalent of Claude's `CLAUDE.md`. It provides persistent custom instructions.

### 10.2 File Discovery Chain

Codex checks each directory in this order:
1. `AGENTS.override.md` (highest priority)
2. `AGENTS.md`
3. Fallback filenames (configurable, e.g., `TEAM_GUIDE.md`, `.agents.md`)

### 10.3 Scoping

| Scope | Location |
|---|---|
| Global | `~/.codex/AGENTS.md` |
| Repo root | `$REPO_ROOT/AGENTS.md` |
| Nested directory | `path/to/dir/AGENTS.md` |

Files are concatenated root-down. Closer files override earlier guidance.

### 10.4 Size Limits

```toml
project_doc_max_bytes = 32768    # Default: 32 KiB
project_doc_fallback_filenames = ["TEAM_GUIDE.md", ".agents.md"]
```

### 10.5 Override Pattern

`AGENTS.override.md` takes precedence over `AGENTS.md` in the same directory. When an override exists, the regular AGENTS.md in that directory is skipped.

---

## 11. Configuration System

### 11.1 Config Format

**TOML** (not JSON or YAML). File: `config.toml`.

### 11.2 Resolution Precedence (highest to lowest)

1. CLI overrides (`--config key=value`, `--model`, etc.)
2. Project-scoped `.codex/config.toml` (closest to CWD wins)
3. User-level `~/.codex/config.toml`
4. System/admin `/etc/codex/config.toml`
5. Built-in defaults

### 11.3 Project Trust

Project-scoped configs load ONLY when the project is trusted. Untrusted projects skip all `.codex/` layers.

### 11.4 Profiles (Experimental)

```toml
model = "gpt-5-codex"
approval_policy = "on-request"

[profiles.deep-review]
model = "gpt-5-pro"
model_reasoning_effort = "high"

[profiles.lightweight]
model = "gpt-4.1"
```

Switch: `codex --profile deep-review`

### 11.5 Key Config Sections

| Section | Purpose |
|---|---|
| `model` / `model_provider` | Model selection, reasoning effort |
| `approval_policy` / `sandbox_mode` | Security and permissions |
| `[mcp_servers.*]` | MCP server definitions |
| `[plugins.*]` | Plugin enable/disable |
| `[skills]` | Skill configuration |
| `[agents]` | Subagent limits |
| `[features]` | Feature flags (hooks, skills, etc.) |
| `[notify]` | Notification hooks |
| `[otel]` | OpenTelemetry export |
| `[history]` | Transcript persistence |
| `[shell_environment_policy]` | Env var filtering |
| `[apps.*]` | App connector approval modes |

### 11.6 Admin Enforcement

`requirements.toml` allows admins to enforce constraints that override all other config levels.

---

## 12. Marketplace System

### 12.1 Marketplace Sources

Codex reads plugins from three sources:

1. **Official Plugin Directory** -- OpenAI-curated (20+ launch partners: Slack, Figma, Notion, Sentry)
2. **Repo marketplace** -- `$REPO_ROOT/.agents/plugins/marketplace.json` (project-scoped)
3. **Personal marketplace** -- `~/.agents/plugins/marketplace.json` (user-scoped)

### 12.2 Marketplace File Format

```json
{
  "name": "my-marketplace",
  "interface": {
    "displayName": "My Plugin Collection"
  },
  "plugins": [
    {
      "name": "my-plugin",
      "source": {
        "source": "local",
        "path": "./plugins/my-plugin"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL"
      },
      "category": "Productivity"
    }
  ]
}
```

### 12.3 Installation Policies

| Policy | Value | Behavior |
|---|---|---|
| `installation` | `AVAILABLE` | User can choose to install |
| `installation` | `INSTALLED_BY_DEFAULT` | Pre-enabled |
| `installation` | `NOT_AVAILABLE` | Disabled/hidden |
| `authentication` | `ON_INSTALL` | Auth during install |
| `authentication` | `ON_FIRST_USE` | Auth on first access |

### 12.4 hon454/codex-marketplace (Community Example)

The `hon454/codex-marketplace` repo demonstrates a community marketplace:

```
codex-marketplace/
  .agents/plugins/marketplace.json   # Catalog
  .codex/config.toml                 # Team config
  plugins/
    plan-handoff/                    # Example plugin
      .codex-plugin/plugin.json
      skills/
        save-plan/SKILL.md
        resume-plan/SKILL.md
      references/
      assets/
  AGENTS.md
  docs/
    adding-a-plugin.md
    codex-marketplace-setup.md
```

The marketplace becomes a selectable source in Codex's plugin directory when the repo is opened as a project.

---

## 13. codex-plugin-cc (Cross-Platform Plugin)

### 13.1 Overview

OpenAI released `codex-plugin-cc` (Apache 2.0) -- an official plugin that runs Codex INSIDE Claude Code. This is a Claude Code plugin (not a Codex plugin) that bridges the two systems.

**Repo:** https://github.com/openai/codex-plugin-cc (6.7k stars)

### 13.2 Structure

```
codex-plugin-cc/
├── .claude-plugin/          # Claude Code plugin metadata
├── plugins/codex/           # Main implementation
├── tests/
├── package.json
├── LICENSE (Apache 2.0)
└── README.md
```

### 13.3 Slash Commands

| Command | Description |
|---|---|
| `/codex:review` | Standard read-only code review |
| `/codex:adversarial-review` | Challenge mode review |
| `/codex:rescue` | Delegate task to Codex as subagent |
| `/codex:setup` | Validate installation and auth |
| `/codex:status` | Monitor running/recent jobs |
| `/codex:result` | Retrieve completed output |
| `/codex:cancel` | Terminate active tasks |

### 13.4 Architecture

The plugin wraps Codex's app server, using the local `codex` binary. It uses:
- Slash commands in Claude Code
- A Node.js companion subprocess
- JSON-RPC messaging over Unix socket to Codex app server
- Claude Code's existing auth and environment

### 13.5 Review Gate

Optional feature that runs Codex review on Claude's output before finalizing. Implemented as a Claude Code Stop hook. Warning: can create long-running loops.

---

## 14. Key Differences from Claude Code

### 14.1 Architecture Differences

| Aspect | Claude Code | Codex |
|---|---|---|
| **Core binary** | Node.js (TypeScript) | Rust (`codex-rs`) |
| **Config format** | JSON (`settings.json`) | TOML (`config.toml`) |
| **Instructions file** | `CLAUDE.md` | `AGENTS.md` |
| **Agent format** | Markdown (`agents/*.md`) | TOML (`agents/*.toml`) |
| **Rule format** | Markdown in `.claude/rules/` | Starlark in `.codex/rules/` |
| **Plugin dir** | `.claude-plugin/` | `.codex-plugin/` |
| **Skill invocation** | `/<skill-name>` or `$skill-name` | `$skill-name` or `@plugin` |
| **Plugin scope** | `--scope user` / `--scope local` | Marketplace-based (no explicit scoping) |
| **Hook config** | In `settings.json` | In `hooks.json` (separate file) |

### 14.2 What Codex Has That Claude Code Doesn't

1. **Apps/Connectors** -- First-party integrations with Gmail, Slack, GitHub, etc. (distinct from MCP)
2. **Starlark rules** -- Deterministic, testable command policy (Claude uses markdown)
3. **CSV batch processing** -- `spawn_agents_on_csv()` for batch tasks
4. **Admin enforcement** -- `requirements.toml` for enterprise governance
5. **Config profiles** -- Named config sets switchable via `--profile`
6. **Skill MCP dependencies** -- Skills can declare and auto-install MCP servers
7. **Project trust model** -- Untrusted projects skip all project-level config
8. **Plugin marketplace with UI** -- `/plugins` TUI browser
9. **Skill metadata file** (`agents/openai.yaml`) -- Richer skill metadata than SKILL.md frontmatter alone

### 14.3 What Claude Code Has That Codex Doesn't

1. **Output styles** -- No Codex equivalent
2. **LSP servers** -- No Codex equivalent
3. **Commands** -- Dedicated `commands/*.md` format (Codex uses skills/slash commands)
4. **Plugin scope flags** -- `--scope user` / `--scope local` (Codex uses marketplace sources)
5. **Plugin hooks/rules bundling** -- Claude plugins can include hooks and rules; Codex plugins cannot
6. **Marketplace fork/upstream model** -- Claude Code's `23blocks-OS` fork pattern vs Codex's centralized official directory

### 14.4 Plugin Component Bundling Comparison

| Component | Claude Plugin | Codex Plugin |
|---|---|---|
| Skills | Yes | Yes |
| Commands | Yes | No (use skills) |
| Agents | Yes | No (separate TOML files) |
| Hooks | Yes | No (separate hooks.json) |
| Rules | Yes | No (separate .rules files) |
| MCP Servers | Yes | Yes |
| Apps/Connectors | No | Yes |
| Output Styles | Yes | No |

---

## 15. Summary Mapping Table

| Feature | Claude Code | Codex | Format |
|---|---|---|---|
| **Instructions** | `CLAUDE.md` | `AGENTS.md` | Markdown |
| **Config** | `.claude/settings.json` | `.codex/config.toml` | JSON vs TOML |
| **Skills** | `skills/<name>/SKILL.md` | `skills/<name>/SKILL.md` | MD + YAML frontmatter |
| **Skill metadata** | In SKILL.md frontmatter | `agents/openai.yaml` | YAML |
| **Commands** | `commands/<name>.md` | Via skills/`$skill-name` | MD vs None |
| **Agents** | `agents/<name>.md` | `agents/<name>.toml` | MD vs TOML |
| **Hooks** | In `settings.json` | `hooks.json` | JSON |
| **Rules** | `.claude/rules/*.md` | `.codex/rules/*.rules` | MD vs Starlark |
| **MCP** | `.mcp.json` | `config.toml [mcp_servers]` | JSON vs TOML |
| **Plugin manifest** | `.claude-plugin/plugin.json` | `.codex-plugin/plugin.json` | JSON |
| **Marketplace** | `marketplace.json` | `marketplace.json` | JSON |
| **Plugin ID** | `<plugin>@<marketplace>` | `<plugin>@<marketplace>` | Same! |
| **User dir** | `~/.claude/` | `~/.codex/` | -- |
| **Skills dir** | `~/.claude/skills/` | `~/.agents/skills/` | -- |
| **Plugin cache** | `~/.claude/plugins/cache/` | `~/.codex/plugins/cache/` | -- |

---

## Sources

- [Codex Plugin Build Docs](https://developers.openai.com/codex/plugins/build)
- [Codex Main Docs](https://developers.openai.com/codex/)
- [Codex Plugins Overview](https://developers.openai.com/codex/plugins)
- [Codex Hooks](https://developers.openai.com/codex/hooks)
- [Codex Skills](https://developers.openai.com/codex/skills)
- [Codex Rules](https://developers.openai.com/codex/rules)
- [Codex MCP](https://developers.openai.com/codex/mcp)
- [Codex AGENTS.md](https://developers.openai.com/codex/guides/agents-md)
- [Codex Customization](https://developers.openai.com/codex/concepts/customization)
- [Codex Config Reference](https://developers.openai.com/codex/config-reference)
- [Codex Config Advanced](https://developers.openai.com/codex/config-advanced)
- [Codex Config Sample](https://developers.openai.com/codex/config-sample)
- [Codex Subagents](https://developers.openai.com/codex/subagents)
- [Codex Changelog](https://developers.openai.com/codex/changelog)
- [openai/codex GitHub Repo](https://github.com/openai/codex) (Rust source: `codex-rs/`)
- [hon454/codex-marketplace](https://github.com/hon454/codex-marketplace) (Community marketplace example)
- [openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc) (Cross-platform Claude Code plugin)
- [OpenAI Codex March 2026 Update Summary](https://help.apiyi.com/en/openai-codex-march-2026-updates-summary-plugins-triggers-security-en.html)
- [Codex Plugin Guide (Mejba Ahmed)](https://www.mejba.me/blog/openai-codex-plugins-guide)
- [SmartScope: codex-plugin-cc Analysis](https://smartscope.blog/en/blog/codex-plugin-cc-openai-claude-code-2026/)
- [WinBuzzer: Codex Plugin Marketplace Launch](https://winbuzzer.com/2026/03/31/openai-launches-plugin-marketplace-codex-enterprise-controls-xcxwbn/)
- [DEV Community: Codex Plugin for Claude Code](https://dev.to/oldeucryptoboi/openai-just-shipped-a-plugin-so-codex-runs-inside-claude-code-51oa)
