# OpenCode CLI — Complete Element Specification

**Source**: `github.com/sst/opencode` (v1.3.13, April 2026), `opencode.ai/docs`  
**Compiled**: 2026-04-01

---

## Table of Contents

1. [Overview & Architecture](#1-overview--architecture)
2. [Configuration File (`opencode.json`)](#2-configuration-file-opencodejson)
3. [Agents](#3-agents)
4. [Skills](#4-skills)
5. [Custom Commands](#5-custom-commands)
6. [Plugins](#6-plugins)
7. [Custom Tools](#7-custom-tools)
8. [MCP Servers](#8-mcp-servers)
9. [LSP Servers](#9-lsp-servers)
10. [TUI Configuration (`tui.json`)](#10-tui-configuration-tuijson)
11. [Permissions System](#11-permissions-system)
12. [Environment Variables & Variable Substitution](#12-environment-variables--variable-substitution)
13. [File Discovery & Search Paths](#13-file-discovery--search-paths)
14. [Built-in Agents Reference](#14-built-in-agents-reference)
15. [Built-in Tools Reference](#15-built-in-tools-reference)
16. [Plugin SDK (`@opencode-ai/plugin`)](#16-plugin-sdk-opencode-aiplugin)

---

## 1. Overview & Architecture

OpenCode is a terminal-based, open-source AI coding agent. It uses a **client/server architecture** where a headless server exposes REST + WebSocket endpoints and a TUI client connects to it.

### Key Concepts

| Concept | Description |
|---------|-------------|
| **Agent** | A named AI assistant configuration (model + system prompt + permissions). Two types: `primary` (user-facing) and `subagent` (invoked programmatically). |
| **Skill** | A `SKILL.md` file containing instructions the agent can use as context. Loaded automatically from known directories. |
| **Command** | A named prompt template invokable via `/command-name` in the TUI. |
| **Plugin** | A TypeScript/JavaScript module loaded at runtime that hooks into lifecycle events and can register custom tools. |
| **Custom Tool** | A JS/TS file defining tools via the `tool()` helper from `@opencode-ai/plugin`. |
| **MCP Server** | A Model Context Protocol server providing additional tools over stdio or HTTP. |
| **LSP Server** | A Language Server Protocol server used for code intelligence features. |

---

## 2. Configuration File (`opencode.json`)

### File Locations & Load Order

Config files are **merged** (not replaced). Later sources override earlier conflicts, except `plugin` and `instructions` arrays which are concatenated and deduplicated.

| Priority | Source | Path |
|----------|--------|------|
| 1 (lowest) | Remote / enterprise `.well-known/opencode` | Retrieved at runtime |
| 2 | Global config | `~/.config/opencode/opencode.json` (or `.jsonc`) |
| 3 | `OPENCODE_CONFIG` env var | Custom file path |
| 4 | Project config | `opencode.json` / `opencode.jsonc` in project root (traversed upward to worktree root) |
| 5 | `.opencode` directory files | `<project>/.opencode/opencode.json` (traversed upward) |
| 6 | `OPENCODE_CONFIG_CONTENT` env var | Inline JSON content |
| 7 (highest) | Managed / enterprise config | `/Library/Application Support/opencode/opencode.json` (macOS), `C:\ProgramData\opencode\opencode.json` (Windows), `/etc/opencode/opencode.json` (Linux) |

**Note**: Global config also searches `~/.config/opencode/config.json` and loads `~/.opencode/` directories.

**Legacy TOML**: `~/.config/opencode/config` (no extension) is auto-migrated to `config.json` on first run.

### File Format

- Supported formats: JSON (`.json`) and JSONC (`.jsonc`) with comments and trailing commas allowed.
- Schema URL: `https://opencode.ai/config.json`
- Always add `"$schema": "https://opencode.ai/config.json"` for editor autocomplete (auto-injected on first save).

### Complete `opencode.json` Schema

```jsonc
{
  "$schema": "https://opencode.ai/config.json",             // Optional — enables editor autocomplete

  // ── Model ─────────────────────────────────────────────
  "model": "anthropic/claude-sonnet-4-5",                   // Required* — primary model, format: provider/model-id
  "small_model": "anthropic/claude-haiku-4",                // Optional — lightweight model for title gen etc.
  "default_agent": "build",                                  // Optional — default primary agent (must exist)
  "username": "alice",                                       // Optional — override OS username in conversations

  // ── Providers ─────────────────────────────────────────
  "provider": {
    "<provider-id>": {                                       // Key is provider ID (e.g., "anthropic", "openai")
      "options": {
        "apiKey": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 0edeb7cb-5442-4a9e-8b7c-35ed51ef4ee8]",                 // Optional — API key (use variable substitution)
        "baseURL": "https://custom.endpoint.com",           // Optional — custom base URL
        "enterpriseUrl": "https://ghe.company.com",         // Optional — GitHub Enterprise URL (copilot only)
        "setCacheKey": false,                               // Optional — enable promptCacheKey (default: false)
        "timeout": 300000,                                  // Optional — ms, or false to disable (default: 300000)
        "chunkTimeout": 30000                               // Optional — ms between SSE chunks before abort
      },
      "whitelist": ["claude-*"],                            // Optional — allowlist of model name patterns
      "blacklist": ["*-preview"],                           // Optional — blocklist of model name patterns
      "models": {                                           // Optional — per-model overrides
        "<model-id>": {
          // any ModelsDev.Model fields (partial)
          "variants": {                                     // Optional — variant-specific config
            "<variant-name>": {
              "disabled": false                             // Optional — disable this variant
              // + any provider-specific passthrough fields
            }
          }
        }
      }
    }
  },
  "disabled_providers": ["copilot"],                        // Optional — providers to exclude
  "enabled_providers": ["anthropic", "openai"],             // Optional — allowlist (all others disabled)

  // ── Agents ────────────────────────────────────────────
  "agent": {
    "build": { /* Agent object — see §3 */ },               // Override built-in "build" agent
    "plan": { /* Agent object */ },                         // Override built-in "plan" agent
    "general": { /* Agent object */ },                      // Override built-in "general" subagent
    "explore": { /* Agent object */ },                      // Override built-in "explore" subagent
    "title": { /* Agent object */ },                        // Override built-in "title" system agent
    "summary": { /* Agent object */ },                      // Override built-in "summary" system agent
    "compaction": { /* Agent object */ },                   // Override built-in "compaction" system agent
    "<custom-name>": { /* Agent object */ }                 // Define new custom agent
  },

  // ── Commands ──────────────────────────────────────────
  "command": {
    "<command-name>": {                                     // Key is the command name (/command-name in TUI)
      "template": "Create a test for $ARGUMENTS",          // Required — prompt template
      "description": "Creates unit tests",                 // Optional
      "agent": "build",                                    // Optional — which agent runs it
      "model": "anthropic/claude-sonnet-4-5",              // Optional — override model
      "subtask": false                                     // Optional — force subagent invocation
    }
  },

  // ── Skills ────────────────────────────────────────────
  "skills": {
    "paths": ["./my-skills/", "~/shared-skills/"],         // Optional — additional skill folder paths
    "urls": ["https://example.com/.well-known/skills/"]    // Optional — remote skill index URLs
  },

  // ── MCP Servers ───────────────────────────────────────
  "mcp": {
    "<server-name>": { /* McpLocal or McpRemote — see §8 */ }
  },

  // ── Plugins ───────────────────────────────────────────
  "plugin": [
    "my-plugin-package",                                   // npm package name
    ["my-plugin-package", { "option": "value" }],         // npm package + options
    "./plugins/my-plugin.ts",                              // local path (resolved relative to this config file)
    "file:///abs/path/to/plugin.ts"                        // absolute file URL
  ],

  // ── Instructions ──────────────────────────────────────
  "instructions": [
    "AGENTS.md",                                           // Relative path (resolved from project root)
    "docs/prompts/**/*.md",                                // Glob pattern
    "~/shared-instructions.md"                             // Home-relative path
  ],

  // ── LSP Servers ───────────────────────────────────────
  "lsp": false,                                            // false to disable ALL LSP
  // OR:
  "lsp": {
    "<server-id>": {                                       // Built-in IDs: typescript, deno, vue, eslint, etc.
      "disabled": true                                     // Disable a server
    },
    "<custom-server-id>": {
      "command": ["my-lsp-server", "--stdio"],             // Required for custom servers
      "extensions": [".myext"],                            // Required for custom servers (not built-in)
      "disabled": false,                                   // Optional
      "env": { "MY_VAR": "value" },                       // Optional — extra environment variables
      "initialization": { "initOptions": {} }              // Optional — LSP initializationOptions
    }
  },

  // ── Formatters ────────────────────────────────────────
  "formatter": false,                                      // false to disable ALL formatters
  // OR:
  "formatter": {
    "<language>": {
      "command": ["prettier", "--write", "$FILE"],         // Optional — command to run
      "extensions": [".ts", ".tsx"],                       // Optional — file extensions to format
      "environment": { "NODE_ENV": "production" },        // Optional — env vars
      "disabled": false                                    // Optional — disable this formatter
    }
  },

  // ── Permissions (global defaults) ─────────────────────
  "permission": { /* Permission object — see §11 */ },

  // ── Tools (global, legacy) ────────────────────────────
  "tools": {                                               // @deprecated — use "permission" instead
    "write": true,
    "edit": true,
    "bash": true,
    "read": true,
    "webfetch": true,
    "websearch": true
  },

  // ── Server ────────────────────────────────────────────
  "server": {
    "port": 4096,                                         // Optional — default: 4096
    "hostname": "127.0.0.1",                              // Optional — default: localhost
    "mdns": false,                                        // Optional — enable mDNS service discovery
    "mdnsDomain": "opencode.local",                       // Optional — custom mDNS domain
    "cors": ["http://localhost:5173"]                     // Optional — additional CORS origins
  },

  // ── Context Compaction ────────────────────────────────
  "compaction": {
    "auto": true,                                         // Optional — auto-compact when full (default: true)
    "prune": true,                                        // Optional — prune old tool outputs (default: true)
    "reserved": 1000                                      // Optional — token buffer before compaction
  },

  // ── Sharing ───────────────────────────────────────────
  "share": "manual",                                      // Optional — "manual" | "auto" | "disabled"

  // ── Updates ───────────────────────────────────────────
  "autoupdate": true,                                     // Optional — true | false | "notify"

  // ── File Watching ─────────────────────────────────────
  "watcher": {
    "ignore": ["**/node_modules/**", "**/.git/**"]        // Optional — additional glob patterns to ignore
  },

  // ── Snapshots ─────────────────────────────────────────
  "snapshot": true,                                       // Optional — track file changes for undo (default: true)

  // ── Logging ───────────────────────────────────────────
  "logLevel": "info",                                     // Optional — "debug" | "info" | "warn" | "error"

  // ── Enterprise ────────────────────────────────────────
  "enterprise": {
    "url": "https://my-opencode.company.com"              // Optional — enterprise URL
  },

  // ── Experimental ──────────────────────────────────────
  "experimental": {
    "disable_paste_summary": false,                       // Optional
    "batch_tool": false,                                  // Optional — enable batch tool
    "openTelemetry": false,                               // Optional — OTel spans for AI SDK calls
    "primary_tools": ["bash", "edit"],                    // Optional — tools only available to primary agents
    "continue_loop_on_deny": false,                       // Optional — continue loop when tool is denied
    "mcp_timeout": 5000                                   // Optional — global MCP timeout override (ms)
  }
}
```

**`* model` is technically optional** in the schema but required in practice for OpenCode to make LLM calls.

---

## 3. Agents

### Locations

Agents can be defined in two ways:
1. **Inline in `opencode.json`** under the `agent` key
2. **Markdown files** in agent directories

| Scope | Paths |
|-------|-------|
| Global | `~/.config/opencode/agents/` |
| Global (plural alt) | `~/.config/opencode/agent/` |
| Global (compat) | `~/.opencode/agents/` |
| Project | `.opencode/agents/` |
| Project (plural alt) | `.opencode/agent/` |
| Custom dir | `$OPENCODE_CONFIG_DIR/agents/` |

For project-local paths, OpenCode traverses upward from the current directory to the git worktree root, loading agents at each level. Deeper (closer to cwd) definitions override shallower ones.

The markdown **filename** (without extension) becomes the agent identifier. `review.md` → agent name `review`.

### Agent Fields

| Field | Type | Required | Source | Description |
|-------|------|----------|--------|-------------|
| `description` | string | No* | frontmatter / JSON | Shown in `@` autocomplete; controls when subagents are auto-selected. *Required for subagents to be useful. |
| `mode` | `"primary"` \| `"subagent"` \| `"all"` | No | frontmatter / JSON | `primary` = user-facing (cycled with Tab); `subagent` = invoked via `@mention` or by other agents; `all` = both. Default: `"all"` for new agents. |
| `model` | string | No | frontmatter / JSON | Model override. Format: `"provider/model-id"` (e.g., `"anthropic/claude-opus-4"`). |
| `variant` | string | No | frontmatter / JSON | Default model variant (e.g., `"thinking"`). Only applies when the agent is using its configured model. **OpenCode-specific field.** |
| `temperature` | number (0.0–1.0) | No | frontmatter / JSON | Response randomness. |
| `top_p` | number (0.0–1.0) | No | frontmatter / JSON | Nucleus sampling alternative to temperature. |
| `prompt` | string | No | frontmatter / JSON | Path to a system prompt file, OR inline system prompt content. In markdown files, the body below frontmatter IS the prompt. |
| `steps` | integer (positive) | No | frontmatter / JSON | Max agentic iterations before forcing text-only response. |
| `maxSteps` | integer (positive) | No | frontmatter / JSON | **@deprecated** — use `steps` instead. |
| `color` | string | No | frontmatter / JSON | Visual color in TUI. Accepts hex `#RRGGBB` or theme values: `"primary"`, `"secondary"`, `"accent"`, `"success"`, `"warning"`, `"error"`, `"info"`. |
| `hidden` | boolean | No | frontmatter / JSON | Hide from `@` autocomplete (applies to `mode: subagent` agents only). Default: `false`. |
| `disable` | boolean | No | JSON only | Remove/disable this agent entirely. Useful to override inherited configs. Default: `false`. |
| `permission` | Permission object | No | frontmatter / JSON | Fine-grained per-agent permission overrides. Merged on top of global permissions. See §11. |
| `tools` | `Record<string, boolean>` | No | frontmatter / JSON | **@deprecated** — use `permission` instead. Maps tool names to `true` (allow) or `false` (deny). `write`, `edit`, `patch`, `multiedit` all map to `edit` permission. |
| `options` | `Record<string, any>` | No | frontmatter / JSON | Provider-specific passthrough options (e.g., `reasoningEffort` for OpenAI). Unknown top-level keys are also collected here automatically. |

### Agent Markdown File Format

```markdown
---
description: Reviews code for security vulnerabilities and best practices
mode: subagent
model: anthropic/claude-opus-4
temperature: 0.1
variant: extended-thinking
steps: 20
color: "#FF5733"
hidden: false
permission:
  edit: deny
  bash: deny
  read: allow
  webfetch: allow
---

You are a security-focused code reviewer. When asked to review code:

1. Check for injection vulnerabilities (SQL, XSS, etc.)
2. Verify input validation and sanitization
3. Review authentication and authorization logic
4. Check for sensitive data exposure
5. Identify dependency vulnerabilities

Always provide severity ratings (Critical/High/Medium/Low) and remediation steps.
```

### Agent Markdown in JSON Config

```jsonc
// opencode.json
{
  "agent": {
    "security-review": {
      "description": "Security-focused code reviewer",
      "mode": "subagent",
      "model": "anthropic/claude-opus-4",
      "temperature": 0.1,
      "steps": 20,
      "permission": {
        "edit": "deny",
        "bash": "deny"
      }
    }
  }
}
```

**Note**: When defined in `opencode.json`, the `prompt` field is a **file path** or inline text. When defined as a markdown file, the body IS the prompt.

### Built-in Agents (cannot delete, can override)

See §14 for full details.

---

## 4. Skills

### Overview

Skills are `SKILL.md` files providing reusable instructions or knowledge. They are automatically loaded and made available as tools/context to agents.

### File Locations (Search Priority Order)

Lower index = higher priority (loaded last, overrides earlier):

| Priority | Scope | Path Pattern |
|----------|-------|--------------|
| 1 | Global, Claude-compat | `~/.claude/skills/<name>/SKILL.md` |
| 2 | Global, agents-compat | `~/.agents/skills/<name>/SKILL.md` |
| 3 | Global, native | `~/.config/opencode/skills/<name>/SKILL.md` |
| 4 | Project (traversed up), Claude-compat | `.claude/skills/<name>/SKILL.md` |
| 5 | Project (traversed up), agents-compat | `.agents/skills/<name>/SKILL.md` |
| 6 | Project (traversed up), native | `.opencode/skills/<name>/SKILL.md` |
| 7 | Custom paths | From `skills.paths` in config |
| 8 | Remote URLs | From `skills.urls` in config (fetched to cache) |

**Glob patterns used internally:**
- External dirs (`.claude`, `.agents`): `skills/**/SKILL.md`
- Native opencode dirs: `{skill,skills}/**/SKILL.md`
- Custom paths: `**/SKILL.md`

Duplicate skill names: last loaded wins (later in priority list). A warning is logged.

### Skill File Format (`SKILL.md`)

```markdown
---
name: my-skill-name
description: Brief description of what this skill provides
license: MIT
compatibility: opencode
metadata:
  author: "Your Name"
  version: "1.0.0"
---

# Skill Content

The main body contains the skill's instructions or knowledge.
This content is passed as context to the agent.

You can include:
- Code examples
- Domain knowledge
- Step-by-step procedures
- Reference material
```

### Skill Frontmatter Fields

| Field | Type | Required | Validation | Description |
|-------|------|----------|------------|-------------|
| `name` | string | **Yes** | `^[a-z0-9]+(-[a-z0-9]+)*$`, 1–64 chars | Must match the containing folder name. Lowercase alphanumeric with hyphens only. |
| `description` | string | **Yes** | 1–1024 chars | Shown in tool descriptions; helps agents decide when to use this skill. |
| `license` | string | No | — | License identifier (e.g., `"MIT"`, `"Apache-2.0"`). |
| `compatibility` | string | No | — | Platform compatibility marker (e.g., `"opencode"`, `"claude"`). |
| `metadata` | `Record<string, string>` | No | — | Custom key-value pairs (arbitrary string-to-string). |

Unknown frontmatter fields are silently ignored.

### Folder Structure

```
.opencode/
  skills/
    my-skill-name/
      SKILL.md          ← the skill file
      optional-file.md  ← additional context files (can be @referenced)
```

### Skill Permissions

Skills can be allowed or denied globally or per-agent using the `skill` permission key:

```jsonc
// opencode.json
{
  "permission": {
    "skill": {
      "*": "allow",
      "internal-*": "deny"
    }
  }
}
```

### Remote Skills via URL Index

Skills can be fetched from a remote HTTP endpoint. The URL must serve an `index.json` with this format:

```json
{
  "skills": [
    {
      "name": "my-remote-skill",
      "files": ["SKILL.md", "helper.md"]
    }
  ]
}
```

Each file is downloaded to `~/.cache/opencode/skills/<name>/`. The URL index is specified in config:

```jsonc
{
  "skills": {
    "urls": ["https://example.com/.well-known/skills/"]
  }
}
```

---

## 5. Custom Commands

### Locations

| Scope | Path |
|-------|------|
| Global | `~/.config/opencode/commands/` |
| Global (alt) | `~/.config/opencode/command/` |
| Project | `.opencode/commands/` |
| Project (alt) | `.opencode/command/` |
| Custom dir | `$OPENCODE_CONFIG_DIR/commands/` |

### File Format (Markdown)

The filename (without `.md`) becomes the command name. `review-code.md` → `/review-code`.

```markdown
---
description: Performs a comprehensive code review
agent: build
model: anthropic/claude-opus-4
subtask: false
---
Review the following code for quality issues, performance concerns, and best practices:

$ARGUMENTS

Focus on:
1. Code correctness
2. Edge cases
3. Error handling
4. Performance implications
```

### Command Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `template` | string | **Yes** (in JSON) | The prompt sent to the LLM. Body content in markdown files. |
| `description` | string | No | Short description shown in the TUI command list. |
| `agent` | string | No | Which agent executes this command. Must be a valid agent name. |
| `model` | string | No | Override model for this command. Format: `"provider/model-id"`. |
| `subtask` | boolean | No | Force execution as a subagent invocation. Default: `false`. |

### Template Placeholders

| Placeholder | Description |
|-------------|-------------|
| `$ARGUMENTS` | All arguments passed after the command name |
| `$1`, `$2`, `$3`, ... | Individual positional arguments |
| `` !`command` `` | Execute a shell command and inject its output |
| `@filename` | Include file contents inline |

### Inline Definition in `opencode.json`

```jsonc
{
  "command": {
    "review-code": {
      "template": "Review this code:\n\n$ARGUMENTS\n\nOutput from linter:\n!`npm run lint`",
      "description": "Run a code review",
      "agent": "build",
      "model": "anthropic/claude-opus-4",
      "subtask": false
    }
  }
}
```

---

## 6. Plugins

### Overview

Plugins are TypeScript/JavaScript modules that hook into OpenCode's lifecycle events. They can:
- Register custom tools
- Modify parameters sent to the LLM
- Handle authentication for new providers
- React to events (messages, tool calls, etc.)

### Locations

| Scope | Path |
|-------|------|
| Global | `~/.config/opencode/plugins/` |
| Project | `.opencode/plugins/` |

Files matching `{plugin,plugins}/*.{ts,js}` are auto-discovered.

### Load Order

1. Global config `plugin` array (lowest priority)
2. Project config `plugin` array
3. Global `plugins/` directory
4. Project `plugins/` directory (highest priority)

Plugins with the same npm package name are deduplicated — the higher-priority entry wins.

### Plugin Format

```typescript
// .opencode/plugins/my-plugin.ts
import type { Plugin, Hooks, PluginInput, PluginOptions } from "@opencode-ai/plugin"

const MyPlugin: Plugin = async (input: PluginInput, options?: PluginOptions): Promise<Hooks> => {
  const { client, project, directory, worktree, serverUrl, $ } = input

  return {
    // See §16 for full Hooks interface
    async event({ event }) {
      console.log("Event:", event.type)
    },
    async "chat.message"(input, output) {
      // Called for each new message
    }
  }
}

export default MyPlugin
```

### `PluginInput` Fields

| Field | Type | Description |
|-------|------|-------------|
| `client` | SDK client | OpenCode SDK client for API calls |
| `project` | `Project` | Current project metadata |
| `directory` | `string` | Current working directory |
| `worktree` | `string` | Git worktree root path |
| `serverUrl` | `URL` | URL of the running OpenCode server |
| `$` | Bun Shell | Bun shell API for executing commands |

### Specifying Plugins in Config

```jsonc
{
  "plugin": [
    "my-npm-plugin",                             // Install from npm
    ["my-npm-plugin", { "apiKey": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b5eaca6c-4c06-42f0-ac08-2086537f8704]" }],  // With options
    "./plugins/local-plugin.ts",                 // Local path (relative to config file)
    "file:///abs/path/plugin.ts"                 // Absolute file URL
  ]
}
```

### npm Plugin Dependencies

Create `.opencode/package.json` to specify npm dependencies. OpenCode runs `bun install` automatically at startup:

```json
{
  "dependencies": {
    "my-plugin": "^1.0.0",
    "@opencode-ai/plugin": "*"
  }
}
```

A `.gitignore` is auto-created containing `node_modules`, `package.json`, `package-lock.json`, `bun.lock`.

---

## 7. Custom Tools

### Locations

| Scope | Path |
|-------|------|
| Global | `~/.config/opencode/tools/` |
| Project | `.opencode/tools/` |

Auto-discovered; files loaded as plugins automatically.

### Tool Format

```typescript
// .opencode/tools/my-tools.ts
import { tool } from "@opencode-ai/plugin"
import z from "zod"  // re-exported as tool.schema

export const my_tool = tool({
  description: "Runs a custom analysis on a file",
  args: {
    file: z.string().describe("Path to the file to analyze"),
    mode: z.enum(["quick", "thorough"]).describe("Analysis depth").default("quick")
  },
  async execute(args, context) {
    const { file, mode } = args
    const { directory, worktree, sessionID, messageID } = context

    // Update tool display title and metadata
    context.metadata({ title: `Analyzing ${file}`, metadata: { mode } })

    // Perform work
    const result = await analyzeFile(file, mode)
    return result  // Must return string
  }
})

// Export multiple tools from one file
export const another_tool = tool({ ... })
```

### `tool()` Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `description` | string | **Yes** | Describes what the tool does (shown to LLM). |
| `args` | `ZodRawShape` | **Yes** | Parameter definitions. Use `z.string()`, `z.number()`, `z.enum()`, etc. with `.describe()`. |
| `execute` | `async (args, context) => string` | **Yes** | The tool implementation. Must return a string. |

### `ToolContext` Fields

| Field | Type | Description |
|-------|------|-------------|
| `sessionID` | string | Current session ID |
| `messageID` | string | Current message ID |
| `agent` | string | Name of the active agent |
| `directory` | string | Current working directory |
| `worktree` | string | Git worktree root |
| `abort` | `AbortSignal` | Signal to abort long-running operations |
| `metadata(input)` | function | Update tool display title and metadata |
| `ask(input)` | `async function` | Request permission from user |

### Tool Name Collision

Custom tools with the same ID as a built-in tool **override** the built-in. Use with caution.

---

## 8. MCP Servers

### Configuration

MCP servers are configured in `opencode.json` under the `mcp` key:

```jsonc
{
  "mcp": {
    "<server-name>": { /* McpLocal or McpRemote */ }
  }
}
```

To disable a configured server without removing it:
```jsonc
{
  "mcp": {
    "my-server": { "enabled": false }
  }
}
```

### Local MCP Server

For MCP servers that run as local processes (stdio-based):

```jsonc
{
  "mcp": {
    "filesystem": {
      "type": "local",
      "command": ["npx", "@modelcontextprotocol/server-filesystem", "/path/to/dir"],
      "environment": {
        "NODE_ENV": "production",
        "DEBUG": "false"
      },
      "enabled": true,
      "timeout": 10000
    }
  }
}
```

#### `McpLocal` Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | `"local"` | **Yes** | Discriminator — must be `"local"`. |
| `command` | `string[]` | **Yes** | Command and arguments to spawn the MCP server process. |
| `environment` | `Record<string, string>` | No | Environment variables for the spawned process. |
| `enabled` | boolean | No | Enable/disable at startup. Default: `true`. |
| `timeout` | integer (ms) | No | Timeout per tool request. Default: `5000` (5s). |

### Remote MCP Server

For MCP servers accessible over HTTP/HTTPS (SSE-based):

```jsonc
{
  "mcp": {
    "remote-tools": {
      "type": "remote",
      "url": "https://mcp.example.com/v1",
      "headers": {
        "Authorization": "Bearer {env:MCP_TOKEN}"
      },
      "oauth": {
        "clientId": "my-client-id",
        "clientSecret": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: c06927e2-25d8-4c3c-be62-fb4d8cf31580]",
        "scope": "tools:read tools:execute"
      },
      "enabled": true,
      "timeout": 15000
    }
  }
}
```

#### `McpRemote` Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | `"remote"` | **Yes** | Discriminator — must be `"remote"`. |
| `url` | string | **Yes** | URL of the remote MCP server. |
| `headers` | `Record<string, string>` | No | HTTP headers to include with requests. |
| `oauth` | `McpOAuth` or `false` | No | OAuth config. Set `false` to disable OAuth auto-detection. |
| `enabled` | boolean | No | Enable/disable at startup. Default: `true`. |
| `timeout` | integer (ms) | No | Timeout per tool request. Default: `5000` (5s). |

#### `McpOAuth` Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `clientId` | string | No | OAuth client ID. If omitted, dynamic registration (RFC 7591) is attempted. |
| `clientSecret` | string | No | OAuth client secret. |
| `scope` | string | No | Requested OAuth scopes (space-separated). |

---

## 9. LSP Servers

### Built-in LSP Servers

OpenCode auto-detects and configures these servers when installed:

| ID | Languages | Auto-start triggers |
|----|-----------|---------------------|
| `typescript` | `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts` | `package-lock.json`, `bun.lockb`, `yarn.lock`, etc. |
| `deno` | `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` | `deno.json`, `deno.jsonc` |
| `vue` | `.vue` | `package-lock.json` etc. + `@vue/language-server` |
| `eslint` | `.ts`, `.tsx`, `.js`, `.jsx`, `.vue`, etc. | `eslint` package in project |
| `oxlint` | `.ts`, `.tsx`, `.js`, `.jsx`, `.vue`, `.astro`, `.svelte`, etc. | `.oxlintrc.json` etc. |

### Configuration

```jsonc
{
  "lsp": {
    // Disable a built-in server
    "typescript": {
      "disabled": true
    },

    // Configure a custom LSP server
    "my-language-server": {
      "command": ["my-lsp", "--stdio"],    // Required for custom servers
      "extensions": [".myl"],              // Required for custom servers
      "disabled": false,
      "env": { "MY_LSP_DEBUG": "1" },
      "initialization": {
        "my_option": true
      }
    }
  }
}
```

### LSP Configuration Fields

For built-in servers (only `disabled` is valid):

| Field | Type | Description |
|-------|------|-------------|
| `disabled` | `true` | Disable this server. |

For custom servers:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `command` | `string[]` | **Yes** | Command and args to spawn the LSP server. |
| `extensions` | `string[]` | **Yes** | File extensions this server handles (e.g., `[".py"]`). |
| `disabled` | boolean | No | Disable this server. |
| `env` | `Record<string, string>` | No | Extra environment variables for the server process. |
| `initialization` | `Record<string, any>` | No | LSP `initializationOptions` sent during protocol initialization. |

### Disabling All LSP

```jsonc
{ "lsp": false }
```

---

## 10. TUI Configuration (`tui.json`)

The TUI configuration is stored separately from the main config to allow headless-mode deployments to share `opencode.json`.

### File Locations

| Scope | Path |
|-------|------|
| Global | `~/.config/opencode/tui.json` |
| Project | `tui.json` (alongside `opencode.json`) |
| Custom | `OPENCODE_TUI_CONFIG` env var |

Schema URL: `https://opencode.ai/tui.json`

### Complete `tui.json` Schema

```jsonc
{
  "$schema": "https://opencode.ai/tui.json",

  // ── Appearance ────────────────────────────────────────
  "theme": "dark",                                         // Optional — TUI theme name
  "scroll_speed": 3.0,                                     // Optional — scroll speed (min: 0.001)
  "scroll_acceleration": {
    "enabled": true                                        // Optional — enable scroll acceleration
  },
  "diff_style": "auto",                                    // Optional — "auto" | "stacked"

  // ── Plugins ───────────────────────────────────────────
  "plugin": ["my-tui-plugin"],                             // Optional — TUI-specific plugins
  "plugin_enabled": {                                      // Optional — enable/disable installed plugins
    "my-plugin": true,
    "another-plugin": false
  },

  // ── Keybinds ──────────────────────────────────────────
  "keybinds": {                                            // Optional — override default keybinds
    // See full keybind reference below
  }
}
```

**Note**: `theme` and `keybinds` in `opencode.json` are deprecated — they are auto-migrated to `tui.json` on first read.

### Keybind Format

Keybinds use comma-separated alternatives: `"ctrl+x,alt+x"` means either Ctrl+X or Alt+X triggers the action.

Special values:
- `"none"` — disable this keybind
- `"<leader>X"` — leader key + X (default leader: `ctrl+x`)

### Keybind Reference

| Key | Default | Description |
|-----|---------|-------------|
| `leader` | `ctrl+x` | Leader key prefix |
| `app_exit` | `ctrl+c,ctrl+d,<leader>q` | Exit the application |
| `editor_open` | `<leader>e` | Open external editor |
| `theme_list` | `<leader>t` | List available themes |
| `sidebar_toggle` | `<leader>b` | Toggle sidebar |
| `scrollbar_toggle` | `none` | Toggle session scrollbar |
| `username_toggle` | `none` | Toggle username visibility |
| `status_view` | `<leader>s` | View status |
| `session_export` | `<leader>x` | Export session to editor |
| `session_new` | `<leader>n` | Create new session |
| `session_list` | `<leader>l` | List all sessions |
| `session_timeline` | `<leader>g` | Show session timeline |
| `session_fork` | `none` | Fork session from message |
| `session_rename` | `ctrl+r` | Rename session |
| `session_delete` | `ctrl+d` | Delete session |
| `stash_delete` | `ctrl+d` | Delete stash entry |
| `model_provider_list` | `ctrl+a` | Open provider list |
| `model_favorite_toggle` | `ctrl+f` | Toggle model favorite |
| `session_share` | `none` | Share current session |
| `session_unshare` | `none` | Unshare current session |
| `session_interrupt` | `escape` | Interrupt current session |
| `session_compact` | `<leader>c` | Compact session |
| `messages_page_up` | `pageup,ctrl+alt+b` | Scroll messages up by page |
| `messages_page_down` | `pagedown,ctrl+alt+f` | Scroll messages down by page |
| `messages_line_up` | `ctrl+alt+y` | Scroll messages up one line |
| `messages_line_down` | `ctrl+alt+e` | Scroll messages down one line |
| `messages_half_page_up` | `ctrl+alt+u` | Scroll messages up half page |
| `messages_half_page_down` | `ctrl+alt+d` | Scroll messages down half page |
| `messages_first` | `ctrl+g,home` | Go to first message |
| `messages_last` | `ctrl+alt+g,end` | Go to last message |
| `messages_next` | `none` | Go to next message |
| `messages_previous` | `none` | Go to previous message |
| `messages_last_user` | `none` | Go to last user message |
| `messages_copy` | `<leader>y` | Copy message |
| `messages_undo` | `<leader>u` | Undo message |
| `messages_redo` | `<leader>r` | Redo message |
| `messages_toggle_conceal` | `<leader>h` | Toggle code block concealment |
| `tool_details` | `none` | Toggle tool details |
| `model_list` | `<leader>m` | List available models |
| `model_cycle_recent` | `f2` | Next recently used model |
| `model_cycle_recent_reverse` | `shift+f2` | Previous recently used model |
| `model_cycle_favorite` | `none` | Next favorite model |
| `model_cycle_favorite_reverse` | `none` | Previous favorite model |
| `command_list` | `ctrl+p` | List available commands |
| `agent_list` | `<leader>a` | List agents |
| `agent_cycle` | `tab` | Switch to next primary agent |
| `agent_cycle_reverse` | `shift+tab` | Switch to previous primary agent |
| `variant_cycle` | `ctrl+t` | Cycle model variants |
| `input_clear` | `ctrl+c` | Clear input |
| `input_paste` | `ctrl+v` | Paste from clipboard |
| `input_submit` | `return` | Submit input |
| `input_newline` | `shift+return,ctrl+return,alt+return,ctrl+j` | Insert newline |
| `session_child_first` | `<leader>down` | Go to first child session |
| `session_child_cycle` | `right` | Next child session |
| `session_child_cycle_reverse` | `left` | Previous child session |
| `session_parent` | `up` | Go to parent session |
| `terminal_suspend` | `ctrl+z` | Suspend terminal |
| `terminal_title_toggle` | `none` | Toggle terminal title |
| `tips_toggle` | `<leader>h` | Toggle tips on home screen |
| `plugin_manager` | `none` | Open plugin manager dialog |
| `display_thinking` | `none` | Toggle thinking blocks |

*(Input movement and editing keybinds omitted for brevity — all follow standard readline patterns)*

---

## 11. Permissions System

### Permission Actions

| Value | Description |
|-------|-------------|
| `"allow"` | Immediately execute without prompting |
| `"ask"` | Prompt user for approval before executing |
| `"deny"` | Block the tool/action entirely |

### Permission Object Format

A permission can be a simple action string or a glob-pattern map:

```jsonc
// Simple (applies to all patterns)
"permission": "ask"

// Pattern map (glob patterns, processed in order)
"permission": {
  "*": "allow",           // default for all
  "*.env": "ask",         // override for .env files
  "*.env.example": "allow" // more specific override
}
```

### Full Permission Schema

```jsonc
{
  "permission": {
    // File reading
    "read": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // File editing (write, edit, patch, multiedit all map here)
    "edit": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // File globbing/listing
    "glob": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // Code/content search
    "grep": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // Directory listing
    "list": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // Bash command execution
    "bash": "allow" | "ask" | "deny" | {
      "git *": "ask",
      "npm *": "allow",
      "rm *": "deny"
    },

    // Subagent task invocation
    "task": "allow" | "ask" | "deny" | { "<agent-name>": "allow" | "ask" | "deny" },

    // Access to directories outside the worktree
    "external_directory": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // TodoWrite tool (for plan management)
    "todowrite": "allow" | "ask" | "deny",

    // Question tool (agent asking user questions)
    "question": "allow" | "ask" | "deny",

    // Web fetching
    "webfetch": "allow" | "ask" | "deny",

    // Web search
    "websearch": "allow" | "ask" | "deny",

    // Code/semantic search
    "codesearch": "allow" | "ask" | "deny",

    // LSP operations
    "lsp": "allow" | "ask" | "deny" | { "<glob>": "allow" | "ask" | "deny" },

    // Prevent infinite agent loops
    "doom_loop": "allow" | "ask" | "deny",

    // Skill loading/access
    "skill": "allow" | "ask" | "deny" | { "<skill-name-pattern>": "allow" | "ask" | "deny" },

    // Enter/exit plan mode
    "plan_enter": "allow" | "ask" | "deny",
    "plan_exit": "allow" | "ask" | "deny",

    // Any other tool name (custom tools, MCP tools, etc.)
    "<tool-name>": "allow" | "ask" | "deny" | { "<pattern>": "allow" | "ask" | "deny" }
  }
}
```

### Default Global Permissions

Applied to all agents unless overridden:

```jsonc
{
  "*": "allow",
  "doom_loop": "ask",
  "external_directory": {
    "*": "ask",
    // skill dirs are automatically added as "allow"
  },
  "question": "deny",
  "plan_enter": "deny",
  "plan_exit": "deny",
  "read": {
    "*": "allow",
    "*.env": "ask",
    "*.env.*": "ask",
    "*.env.example": "allow"
  }
}
```

### Merge Order

Permissions are merged in this order (later = higher priority):
1. Global defaults (hardcoded in agent.ts)
2. User's global `permission` in `opencode.json`
3. Agent-specific `permission` field

The `build` agent additionally enables `question` and `plan_enter`.
The `plan` agent additionally enables `question` and `plan_exit`, and denies all `edit`.

---

## 12. Environment Variables & Variable Substitution

### Variable Substitution in Config

Two substitution syntaxes work inside JSON string values in `opencode.json`:

| Syntax | Description | Example |
|--------|-------------|---------|
| `{env:VAR_NAME}` | Replaced with the env var value (empty string if unset) | `"[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 0edeb7cb-5442-4a9e-8b7c-35ed51ef4ee8]"` |
| `{file:path/to/file}` | Replaced with the trimmed contents of a file | `"{file:~/.secrets/api-key}"` |

Path resolution for `{file:}`:
- Absolute paths are used as-is
- `~/...` paths are resolved from home directory
- Relative paths are resolved relative to the config file's directory

### OpenCode Environment Variables

| Variable | Description |
|----------|-------------|
| `OPENCODE_CONFIG` | Path to a custom config file (merged after global) |
| `OPENCODE_CONFIG_CONTENT` | Inline JSON config content (merged last, highest priority) |
| `OPENCODE_TUI_CONFIG` | Path to a custom TUI config file |
| `OPENCODE_CONFIG_DIR` | Additional directory to search for agents, commands, plugins, etc. |
| `OPENCODE_TEST_HOME` | Override home directory (for test isolation) |
| `OPENCODE_TEST_MANAGED_CONFIG_DIR` | Override managed config directory (for tests) |
| `OPENCODE_DISABLE_EXTERNAL_SKILLS` | Disable loading from `.claude/` and `.agents/` directories |
| `OPENCODE_DISABLE_PROJECT_CONFIG` | Disable loading project-level `opencode.json` |
| `OPENCODE_PERMISSION` | JSON-encoded permission overrides (highest priority) |
| `OPENCODE_PURE` | Disable all external plugins |
| `OPENCODE_DISABLE_AUTOCOMPACT` | Disable auto-compaction |
| `OPENCODE_DISABLE_PRUNE` | Disable tool output pruning |
| `OPENCODE_DISABLE_LSP_DOWNLOAD` | Prevent downloading LSP binaries |
| `OPENCODE_STRICT_CONFIG_DEPS` | Treat plugin install failures as fatal errors |
| `OPENCODE_SERVER_PASSWORD` | HTTP basic auth password for the OpenCode server |
| `OPENCODE_SERVER_USERNAME` | HTTP basic auth username (default: `"opencode"`) |
| `OPENCODE_INSTALL_DIR` | Override installation directory |
| `XDG_BIN_DIR` | Override XDG binary directory |

---

## 13. File Discovery & Search Paths

### XDG Base Directories

OpenCode follows the XDG Base Directory Specification:

| Type | Default (macOS) | Default (Linux) |
|------|----------------|-----------------|
| Config (`~/.config/opencode/`) | `~/Library/Preferences/opencode/` | `~/.config/opencode/` |
| Data (`~/.local/share/opencode/`) | `~/Library/Application Support/opencode/` | `~/.local/share/opencode/` |
| Cache (`~/.cache/opencode/`) | `~/Library/Caches/opencode/` | `~/.cache/opencode/` |
| State (`~/.local/state/opencode/`) | `~/Library/Application Support/opencode/` | `~/.local/state/opencode/` |

### Directory Traversal

For project-scoped elements (agents, commands, skills, plugins), OpenCode walks **upward** from the current working directory to the git worktree root, collecting matching directories at each level. This means inner (closer to cwd) directories take precedence over outer ones.

### Backwards Compatibility Paths

OpenCode accepts both singular and plural directory names:
- `agent/` or `agents/`
- `command/` or `commands/`
- `plugin/` or `plugins/`
- `skill/` or `skills/`
- `tool/` or `tools/`
- `mode/` or `modes/`

---

## 14. Built-in Agents Reference

### Primary Agents (Tab-switchable)

#### `build` (default)
- **Mode**: `primary`
- **Description**: "The default agent. Executes tools based on configured permissions."
- **Default permissions**: All `allow` + doom_loop `ask` + external_directory `ask` + question `allow` + plan_enter `allow` + `.env` files `ask`

#### `plan`
- **Mode**: `primary`
- **Description**: "Plan mode. Disallows all edit tools."
- **Default permissions**: `edit: deny` (except `.opencode/plans/*.md`), question `allow`, plan_exit `allow`. Bash is allowed but file modifications are blocked.

### Subagents

#### `general`
- **Mode**: `subagent`
- **Description**: "General-purpose agent for researching complex questions and executing multi-step tasks. Use this agent to execute multiple units of work in parallel."
- **Restrictions**: `todowrite: deny`

#### `explore`
- **Mode**: `subagent`
- **Description**: "Fast agent specialized for exploring codebases. Use this when you need to quickly find files by patterns, search code for keywords, or answer questions about the codebase. Specify thoroughness: 'quick', 'medium', or 'very thorough'."
- **Restrictions**: All tools `deny` except `grep`, `glob`, `list`, `bash`, `webfetch`, `websearch`, `codesearch`, `read`. External directories: `ask`.

### Hidden System Agents

These are hidden from the TUI and user. All have `"*": "deny"` permissions.

| Agent | Purpose | Notes |
|-------|---------|-------|
| `title` | Auto-generates session titles | `temperature: 0.5` |
| `summary` | Generates session summaries | — |
| `compaction` | Handles context compaction | — |

---

## 15. Built-in Tools Reference

| Tool ID | Permission Key | Description |
|---------|---------------|-------------|
| `read` | `read` | Read file contents |
| `write` | `edit` | Write/create files |
| `edit` | `edit` | Edit file contents (line-based) |
| `apply_patch` | `edit` | Apply unified diff patches |
| `bash` | `bash` | Execute shell commands |
| `glob` | `glob` | Find files by glob pattern |
| `grep` | `grep` | Search file contents |
| `list` (ls) | `list` | List directory contents |
| `webfetch` | `webfetch` | Fetch web URLs |
| `websearch` | `websearch` | Search the web |
| `codesearch` | `codesearch` | Semantic code search |
| `task` | `task` | Invoke a subagent |
| `todowrite` | `todowrite` | Manage plan/todo items |
| `question` | `question` | Ask user a clarifying question |
| `lsp` | `lsp` | Use LSP for code intelligence |
| `batch` | — | Batch multiple tool calls (experimental) |
| `truncate` | `external_directory` | Access files outside worktree |

---

## 16. Plugin SDK (`@opencode-ai/plugin`)

### Hooks Interface

All hooks are optional. Each hook is an async function that can modify its `output` parameter in-place.

```typescript
interface Hooks {
  // Fires on any event
  event?: (input: { event: Event }) => Promise<void>

  // Called with full config after loading — can modify config
  config?: (input: Config) => Promise<void>

  // Register custom tools: { [toolId]: ToolDefinition }
  tool?: Record<string, ToolDefinition>

  // Auth configuration for new providers
  auth?: AuthHook

  // Called when a new message is received
  "chat.message"?: (
    input: { sessionID: string; agent?: string; model?: {...}; messageID?: string; variant?: string },
    output: { message: UserMessage; parts: Part[] }
  ) => Promise<void>

  // Modify LLM call parameters
  "chat.params"?: (
    input: { sessionID: string; agent: string; model: Model; provider: ProviderContext; message: UserMessage },
    output: { temperature: number; topP: number; topK: number; options: Record<string, any> }
  ) => Promise<void>

  // Modify LLM request headers
  "chat.headers"?: (
    input: { sessionID: string; agent: string; model: Model; provider: ProviderContext; message: UserMessage },
    output: { headers: Record<string, string> }
  ) => Promise<void>

  // Handle permission requests
  "permission.ask"?: (input: Permission, output: { status: "ask" | "deny" | "allow" }) => Promise<void>

  // Called before a slash command executes
  "command.execute.before"?: (
    input: { command: string; sessionID: string; arguments: string },
    output: { parts: Part[] }
  ) => Promise<void>

  // Called before a tool executes — can modify args
  "tool.execute.before"?: (
    input: { tool: string; sessionID: string; callID: string },
    output: { args: any }
  ) => Promise<void>

  // Inject environment variables into shell executions
  "shell.env"?: (
    input: { cwd: string; sessionID?: string; callID?: string },
    output: { env: Record<string, string> }
  ) => Promise<void>

  // Called after a tool executes — can modify output
  "tool.execute.after"?: (
    input: { tool: string; sessionID: string; callID: string; args: any },
    output: { title: string; output: string; metadata: any }
  ) => Promise<void>

  // Modify tool definitions sent to LLM
  "tool.definition"?: (
    input: { toolID: string },
    output: { description: string; parameters: any }
  ) => Promise<void>

  // [experimental] Transform messages in context
  "experimental.chat.messages.transform"?: (
    input: {},
    output: { messages: { info: Message; parts: Part[] }[] }
  ) => Promise<void>

  // [experimental] Transform system prompt
  "experimental.chat.system.transform"?: (
    input: { sessionID?: string; model: Model },
    output: { system: string[] }
  ) => Promise<void>

  // [experimental] Customize compaction prompts
  "experimental.session.compacting"?: (
    input: { sessionID: string },
    output: { context: string[]; prompt?: string }
  ) => Promise<void>

  // [experimental] Modify completed text generations
  "experimental.text.complete"?: (
    input: { sessionID: string; messageID: string; partID: string },
    output: { text: string }
  ) => Promise<void>
}
```

### Plugin Module Format (v2 — recommended)

```typescript
export const MyPlugin: PluginModule = {
  id: "my-plugin",         // Optional — stable plugin identifier
  server: async (input, options) => {
    return { /* Hooks */ }
  }
}
```

### Legacy Plugin Format (v1)

```typescript
// Default export function (still supported)
export default async (input: PluginInput, options?: PluginOptions): Promise<Hooks> => {
  return { /* Hooks */ }
}
```

---

## Appendix A: Key Differences from Claude Code

| Feature | OpenCode | Claude Code |
|---------|----------|-------------|
| Config format | JSON/JSONC (`opencode.json`) | JSON (`settings.json`) / Markdown (CLAUDE.md) |
| Skills | `SKILL.md` in `skills/` dirs | `SKILL.md` in `skills/` dirs (compatible) |
| Agents | `agents/*.md` or JSON inline | `agents/*.md` (compatible) |
| Skills compat | Reads `.claude/skills/` | Native |
| Agents compat | Reads `.claude/agents/` (partially) | Native |
| Permissions | `permission` key, glob maps, `ask`/`allow`/`deny` | `allow`/`deny` in `settings.json` |
| Tools | Plugin-registered + built-ins | Built-ins only |
| Plugins | npm or local TS/JS modules | Claude Code plugin system (YAML/JSON) |
| MCP | `mcp` key in JSON | `mcpServers` key |
| Multi-model | Yes — any AI SDK provider | No — Anthropic only |
| Open source | Yes (MIT) | No |

## Appendix B: File Extension Summary

| Element | Extension | Location |
|---------|-----------|----------|
| Config | `.json`, `.jsonc` | `opencode.json` in project root or `~/.config/opencode/` |
| TUI Config | `.json`, `.jsonc` | `tui.json` alongside config |
| Agent | `.md` | `agents/` directory |
| Mode (legacy) | `.md` | `modes/` directory (treated as `primary` agents) |
| Command | `.md` | `commands/` directory |
| Skill | `.md` | `skills/<name>/SKILL.md` |
| Plugin | `.ts`, `.js` | `plugins/` directory or npm |
| Custom Tool | `.ts`, `.js` | `tools/` directory |

---

*Generated from source code analysis of `github.com/sst/opencode` at v1.3.13 (April 2026) and `opencode.ai/docs`.*
