# Claude Code Plugin & Element Specification Reference

> Source: Official Anthropic documentation at https://code.claude.com/docs/
> Date: 2026-04-01

---

## Table of Contents

1. [Overview & Architecture](#overview--architecture)
2. [Skills (SKILL.md)](#skills-skillmd)
3. [Sub-Agents](#sub-agents)
4. [Hooks](#hooks)
5. [Commands (Legacy)](#commands-legacy)
6. [MCP Servers (.mcp.json)](#mcp-servers-mcpjson)
7. [LSP Servers (.lsp.json)](#lsp-servers-lspjson)
8. [Plugins (plugin.json)](#plugins-pluginjson)
9. [Settings (settings.json)](#settings-settingsjson)
10. [Configuration Scopes & File Locations Summary](#configuration-scopes--file-locations-summary)
11. [Built-in Commands Reference](#built-in-commands-reference)

---

## Overview & Architecture

Claude Code supports two ways to add custom functionality:

| Approach | Skill names | Best for |
|---|---|---|
| **Standalone** (`.claude/` directory) | `/hello` | Personal workflows, project-specific, quick experiments |
| **Plugins** (directories with `.claude-plugin/plugin.json`) | `/plugin-name:hello` | Sharing with teams, distributing to community, versioned releases |

### Plugin Component Types

A plugin can contain any combination of:

| Directory | Location | Purpose |
|---|---|---|
| `.claude-plugin/` | Plugin root | `plugin.json` manifest (ONLY this goes here) |
| `commands/` | Plugin root | Skills as simple Markdown files (legacy) |
| `skills/` | Plugin root | Agent skills with `SKILL.md` files |
| `agents/` | Plugin root | Custom sub-agent definitions |
| `hooks/` | Plugin root | Event handlers in `hooks.json` |
| `.mcp.json` | Plugin root | MCP server configurations |
| `.lsp.json` | Plugin root | LSP server configurations |
| `output-styles/` | Plugin root | Custom output style definitions |
| `settings.json` | Plugin root | Default settings applied when plugin is enabled |
| `scripts/` | Plugin root | Hook and utility scripts (convention, not enforced) |

**CRITICAL WARNING**: Commands, agents, skills, hooks, and output-styles directories MUST be at the plugin root, NOT inside `.claude-plugin/`. Only `plugin.json` goes inside `.claude-plugin/`.

---

## Skills (SKILL.md)

### File Format

Skills are directories containing a `SKILL.md` file with YAML frontmatter followed by markdown instructions.

```
skill-name/
├── SKILL.md           # Required: main instructions with YAML frontmatter
├── reference.md       # Optional: detailed reference material
├── examples.md        # Optional: usage examples
└── scripts/
    └── helper.py      # Optional: utility scripts
```

The `SKILL.md` file format:

```yaml
---
name: my-skill
description: What this skill does and when to use it.
# ... other frontmatter fields
---

Markdown instruction content here...
```

### File Locations

| Scope | Path | Applies to |
|---|---|---|
| Enterprise (managed) | See managed settings | All users in organization |
| Personal | `~/.claude/skills/<skill-name>/SKILL.md` | All projects for this user |
| Project | `.claude/skills/<skill-name>/SKILL.md` | This project only |
| Plugin | `<plugin>/skills/<skill-name>/SKILL.md` | Where plugin is enabled |

When skills share the same name, priority order: enterprise > personal > project. Plugin skills use `plugin-name:skill-name` namespace, so they can never conflict with other levels.

**NOTE**: Files in `.claude/commands/` still work identically and support the same frontmatter. Skills are recommended for new work as they support supporting files. If a skill and command share the same name, the skill takes precedence.

**Monorepo auto-discovery**: When working in subdirectories, Claude Code automatically discovers skills from nested `.claude/skills/` directories (e.g., `packages/frontend/.claude/skills/`).

### Frontmatter Reference (All Fields)

All fields are **optional** unless noted. Only `description` is strongly recommended.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `name` | No | string | directory name | Display name and slash-command. Lowercase letters, numbers, hyphens only. Max 64 chars. |
| `description` | Recommended | string | first paragraph of content | What the skill does and when to use it. Claude uses this to decide when to apply. Truncated at 250 chars in skill listing. Front-load the key use case. |
| `argument-hint` | No | string | — | Hint shown during autocomplete for expected arguments. Example: `[issue-number]` or `[filename] [format]` |
| `disable-model-invocation` | No | boolean | `false` | Set `true` to prevent Claude from auto-loading this skill. Only you can invoke it manually with `/name`. |
| `user-invocable` | No | boolean | `true` | Set `false` to hide from the `/` menu. Use for background knowledge users shouldn't invoke directly. |
| `allowed-tools` | No | string/list | — | Tools Claude can use without asking permission when this skill is active. |
| `model` | No | string | — | Model to use when this skill is active. |
| `effort` | No | string | inherits from session | Effort level when active. Options: `low`, `medium`, `high`, `max` (Opus 4.6 only). |
| `context` | No | string | — | Set to `fork` to run in a forked subagent context. |
| `agent` | No | string | `general-purpose` | Which subagent type to use when `context: fork` is set. Options: built-in agents (`Explore`, `Plan`, `general-purpose`) or any custom subagent name. |
| `hooks` | No | object | — | Hooks scoped to this skill's lifecycle. Same format as hooks in `settings.json`. |
| `paths` | No | string/list | — | Glob patterns limiting when this skill is auto-activated. Only activated when working with files matching these patterns. |
| `shell` | No | string | `bash` | Shell for `` !`command` `` blocks. Options: `bash` or `powershell`. |

**Invocation control summary:**

| Frontmatter | You can invoke | Claude can invoke | When loaded into context |
|---|---|---|---|
| (default) | Yes | Yes | Description always in context, full skill loads when invoked |
| `disable-model-invocation: true` | Yes | No | Description NOT in context, full skill loads when you invoke |
| `user-invocable: false` | No | Yes | Description always in context, full skill loads when invoked |

### Available String Substitutions

| Variable | Description |
|---|---|
| `$ARGUMENTS` | All arguments passed when invoking the skill. If not present, arguments are appended as `ARGUMENTS: <value>`. |
| `$ARGUMENTS[N]` | Specific argument by 0-based index. `$ARGUMENTS[0]` = first argument. |
| `$N` | Shorthand for `$ARGUMENTS[N]`. `$0` = first, `$1` = second, etc. |
| `${CLAUDE_SESSION_ID}` | Current session ID. |
| `${CLAUDE_SKILL_DIR}` | Directory containing the skill's `SKILL.md`. For plugin skills, the skill's subdirectory within the plugin. |

### Dynamic Context Injection

The `` !`<command>` `` syntax runs shell commands before the skill content is sent to Claude. Output replaces the placeholder. This is preprocessing — Claude only sees the final rendered result.

```yaml
---
name: pr-summary
description: Summarize a pull request
context: fork
---

## PR context
- Diff: !`gh pr diff`
- Comments: !`gh pr view --comments`
```

### Running Skills in a Subagent

Add `context: fork` to run the skill in isolation. The skill content becomes the subagent's prompt. It won't have access to conversation history.

```yaml
---
name: deep-research
context: fork
agent: Explore
---

Research $ARGUMENTS thoroughly...
```

When `context: fork` runs:
1. A new isolated context is created
2. The subagent receives skill content as its prompt
3. The `agent` field determines the execution environment
4. Results are summarized and returned to main conversation

---

## Sub-Agents

### File Format

Sub-agents are Markdown files with YAML frontmatter:

```markdown
---
name: code-reviewer
description: Reviews code for quality and best practices
tools: Read, Glob, Grep
model: sonnet
---

You are a code reviewer. When invoked, analyze the code...
```

The frontmatter defines metadata and configuration. The body becomes the system prompt. Sub-agents receive only this system prompt plus basic environment details (working directory) — NOT the full Claude Code system prompt.

### File Locations & Scope Priority

| Location | Scope | Priority |
|---|---|---|
| `--agents` CLI flag (JSON) | Current session only | 1 (highest) |
| `.claude/agents/` | Current project | 2 |
| `~/.claude/agents/` | All projects for this user | 3 |
| Plugin's `agents/` directory | Where plugin is enabled | 4 (lowest) |

When sub-agents share the same name, the higher-priority location wins. Project agents (`.claude/agents/`) can be committed to version control for team sharing.

**File naming convention**: Markdown files (`.md`), filename becomes the agent identifier by default (unless overridden by the `name` frontmatter field).

### Supported Frontmatter Fields

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `name` | **Yes** | string | — | Unique identifier using lowercase letters and hyphens. |
| `description` | **Yes** | string | — | When Claude should delegate to this sub-agent. |
| `tools` | No | string (comma-separated) or list | inherits all tools | Tools the sub-agent can use. If omitted, inherits all tools from main conversation. |
| `disallowedTools` | No | string (comma-separated) or list | — | Tools to deny. Removed from inherited or specified list. If both `tools` and `disallowedTools` are set, `disallowedTools` is applied first. |
| `model` | No | string | `inherit` | Model to use. Options: `sonnet`, `opus`, `haiku`, a full model ID (e.g. `claude-opus-4-6`), or `inherit`. |
| `permissionMode` | No | string | inherits | Permission mode: `default`, `acceptEdits`, `dontAsk`, `bypassPermissions`, or `plan`. NOT supported in plugin sub-agents. |
| `maxTurns` | No | number | — | Maximum agentic turns before the sub-agent stops. |
| `skills` | No | list of strings | — | Skills to preload into the sub-agent's context at startup. Full skill content is injected (not just made available). Sub-agents do NOT inherit skills from parent conversation. |
| `mcpServers` | No | list | — | MCP servers for this sub-agent. Each entry is a server name (string, referencing an already-configured server) or an inline definition. NOT supported in plugin sub-agents. |
| `hooks` | No | object | — | Lifecycle hooks scoped to this sub-agent. NOT supported in plugin sub-agents. |
| `memory` | No | string | — | Persistent memory scope: `user`, `project`, or `local`. Enables cross-session learning. |
| `background` | No | boolean | `false` | Set `true` to always run as a background task. |
| `effort` | No | string | inherits from session | Effort level. Options: `low`, `medium`, `high`, `max` (Opus 4.6 only). |
| `isolation` | No | string | — | Set to `worktree` to run in a temporary git worktree. Worktree is cleaned up if no changes are made. |
| `initialPrompt` | No | string | — | Auto-submitted as first user turn when this agent runs as main session agent (via `--agent` or `agent` setting). Commands and skills are processed. Prepended to any user-provided prompt. |

**Security restriction for plugin sub-agents**: `hooks`, `mcpServers`, and `permissionMode` frontmatter fields are NOT supported and are ignored when loading agents from a plugin.

### Model Resolution Order

When Claude invokes a sub-agent, model resolution order:
1. `CLAUDE_CODE_SUBAGENT_MODEL` environment variable (if set)
2. Per-invocation `model` parameter
3. Sub-agent definition's `model` frontmatter
4. Main conversation's model

### Memory Scopes

| Scope | Location | Use when |
|---|---|---|
| `user` | `~/.claude/agent-memory/<agent-name>/` | Sub-agent should remember learnings across all projects |
| `project` | `.claude/agent-memory/<agent-name>/` | Knowledge is project-specific and shareable via version control |
| `local` | `.claude/agent-memory-local/<agent-name>/` | Knowledge is project-specific but should NOT be checked into version control |

When memory is enabled, the sub-agent's system prompt includes instructions for reading/writing to the memory directory, and the first 200 lines or 25KB of `MEMORY.md` is injected.

### Available Tools for Restricting Sub-Agent Spawning

When an agent runs as the main thread with `claude --agent`, use `Agent(agent_type)` syntax in `tools` to restrict which sub-agents it can spawn:

```yaml
tools: Agent(worker, researcher), Read, Bash
```

This is an allowlist: only `worker` and `researcher` can be spawned. To allow spawning any sub-agent: `Agent` (without parentheses). If `Agent` is omitted entirely, no sub-agents can be spawned.

### Built-in Sub-Agents

| Agent | Model | Tools | Purpose |
|---|---|---|---|
| `Explore` | Haiku (fast) | Read-only (no Write/Edit) | File discovery, code search, codebase exploration |
| `Plan` | Inherits | Read-only (no Write/Edit) | Codebase research during plan mode |
| `general-purpose` | Inherits | All tools | Complex research + modification tasks |
| `Bash` | Inherits | — | Running terminal commands in separate context |
| `statusline-setup` | Sonnet | — | When you run `/statusline` |
| `Claude Code Guide` | Haiku | — | When asking questions about Claude Code features |

---

## Hooks

### Configuration Locations

| Location | Scope | Shareable |
|---|---|---|
| `~/.claude/settings.json` | All projects for user | No |
| `.claude/settings.json` | Single project | Yes (committed to git) |
| `.claude/settings.local.json` | Single project | No (gitignored) |
| Plugin `hooks/hooks.json` | When plugin is enabled | Yes |
| Skill/Agent frontmatter `hooks:` field | Component lifetime | Yes |

### Configuration Structure

```json
{
  "hooks": {
    "EventName": [
      {
        "matcher": "regex_pattern",
        "hooks": [
          {
            "type": "command|http|prompt|agent",
            "if": "permission_rule_syntax",
            "timeout": 600,
            "statusMessage": "Custom message",
            "once": false
          }
        ]
      }
    ]
  },
  "disableAllHooks": false
}
```

### Hook Types

#### 1. Command Hooks (`type: "command"`)

Execute shell commands. Input arrives on stdin as JSON; output via exit codes and stdout.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `type` | Yes | string | — | Must be `"command"` |
| `command` | Yes | string | — | Shell command string. Use `${CLAUDE_PROJECT_DIR}` for project-relative paths. |
| `async` | No | boolean | `false` | Run in background without blocking |
| `shell` | No | string | `"bash"` | Shell to use. Options: `"bash"` or `"powershell"` |
| `timeout` | No | number | `600` | Seconds before cancellation |
| `statusMessage` | No | string | — | Custom spinner message while running |
| `once` | No | boolean | `false` | Run only once per session (skills only) |
| `if` | No | string | — | Permission rule syntax (e.g., `"Bash(git *)"`) — tool events only |

#### 2. HTTP Hooks (`type: "http"`)

Send JSON POST requests to endpoints.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `type` | Yes | string | — | Must be `"http"` |
| `url` | Yes | string | — | Endpoint URL |
| `headers` | No | object | — | Key-value pairs. Supports `$VAR_NAME` interpolation. |
| `allowedEnvVars` | No | array | — | Environment variables permitted in headers |
| `timeout` | No | number | `30` | Seconds before timeout |
| `statusMessage` | No | string | — | Custom spinner message |
| `once` | No | boolean | `false` | Run only once per session (skills only) |
| `if` | No | string | — | Permission rule syntax — tool events only |

#### 3. Prompt Hooks (`type: "prompt"`)

Send prompts to Claude for single-turn evaluation returning yes/no decisions.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `type` | Yes | string | — | Must be `"prompt"` |
| `prompt` | Yes | string | — | Prompt text. Use `$ARGUMENTS` for hook input JSON. |
| `model` | No | string | — | Model to use for evaluation |
| `timeout` | No | number | `30` | Seconds |

#### 4. Agent Hooks (`type: "agent"`)

Spawn sub-agents that can use tools for complex verification.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `type` | Yes | string | — | Must be `"agent"` |
| `prompt` | Yes | string | — | Prompt text. Use `$ARGUMENTS` for hook input JSON. |
| `model` | No | string | — | Model to use |
| `timeout` | No | number | `60` | Seconds |

### Hook Events Reference

#### Events with Matcher Support

| Event | Matcher matches on | Common use |
|---|---|---|
| `PreToolUse` | Tool name | Block or modify tool calls before execution |
| `PostToolUse` | Tool name | React to successful tool executions |
| `PostToolUseFailure` | Tool name | React to failed tool executions |
| `PermissionRequest` | Tool name | Auto-approve or deny permission dialogs |
| `SessionStart` | Session source (`startup`, `resume`, `clear`, `compact`) | Load context at session start |
| `Notification` | Notification type (`permission_prompt`, `idle_prompt`) | React to specific notification types |
| `SubagentStart` | Agent type name | React when specific sub-agent starts |
| `SubagentStop` | Agent type name | React when specific sub-agent stops |
| `FileChanged` | Filename (basename) | React to specific file changes on disk |
| `StopFailure` | Error type (`rate_limit`, `authentication_failed`, `server_error`) | Handle API errors |
| `InstructionsLoaded` | (varies) | When CLAUDE.md or rules file is loaded |

#### Events without Matcher Support (always fire)

`UserPromptSubmit`, `Stop`, `CwdChanged`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `WorktreeCreate`, `WorktreeRemove`, `PreCompact`, `PostCompact`, `Elicitation`, `ElicitationResult`, `SessionEnd`, `ConfigChange`

### Hook Input Format (stdin JSON)

All hooks receive JSON on stdin. Common fields:

```json
{
  "session_id": "abc123",
  "transcript_path": "/path/to/transcript.jsonl",
  "cwd": "/current/working/dir",
  "permission_mode": "default|plan|acceptEdits|auto|dontAsk|bypassPermissions",
  "hook_event_name": "EventName",
  "agent_id": "optional_subagent_id",
  "agent_type": "optional_agent_name"
}
```

Event-specific input fields vary by event type. Key events:

- **PreToolUse**: adds `tool_name`, `tool_input`, `tool_use_id`
- **PostToolUse**: adds `tool_name`, `tool_input`, `tool_response`, `tool_use_id`
- **Stop**: adds `stop_hook_active`, `last_assistant_message`
- **SessionStart**: adds `source`, `model`
- **UserPromptSubmit**: adds `prompt`

### Hook Output Format (exit codes + JSON stdout)

**Exit codes:**
- Exit 0: Success. Parses JSON from stdout.
- Exit 2: Blocking error. Stderr message fed back to Claude.
- Other: Non-blocking error. Shown in verbose mode only.

**JSON output structure:**

```json
{
  "continue": true,
  "stopReason": "message",
  "suppressOutput": false,
  "systemMessage": "warning",
  "decision": "block",
  "reason": "explanation",
  "hookSpecificOutput": {
    "hookEventName": "EventName",
    "permissionDecision": "allow|deny|ask",
    "permissionDecisionReason": "reason",
    "additionalContext": "context_text",
    "updatedInput": { }
  }
}
```

### Environment Variables in Hooks

Available in all hooks:
- `$CLAUDE_PROJECT_DIR`: Project root
- `${CLAUDE_PLUGIN_ROOT}`: Plugin installation directory (plugin hooks only)
- `${CLAUDE_PLUGIN_DATA}`: Plugin persistent data directory (plugin hooks only)
- `$CLAUDE_CODE_REMOTE`: `"true"` in web, unset in CLI

Available in SessionStart, CwdChanged, FileChanged:
- `$CLAUDE_ENV_FILE`: File path to persist environment exports

---

## Commands (Legacy)

Simple Markdown files that create slash commands. Now superseded by Skills but still fully supported.

### File Locations

| Scope | Path |
|---|---|
| Personal | `~/.claude/commands/<command-name>.md` |
| Project | `.claude/commands/<command-name>.md` |
| Plugin | `<plugin>/commands/<command-name>.md` |

**File format**: Simple `.md` files. The filename (without `.md`) becomes the slash command name.

Commands support the same YAML frontmatter as Skills. If a skill and command share the same name, the skill takes precedence.

---

## MCP Servers (.mcp.json)

### File Format

Project-scoped MCP servers are stored in `.mcp.json` at the project root:

```json
{
  "mcpServers": {
    "server-name": {
      "type": "stdio",
      "command": "/path/to/server",
      "args": ["--arg1", "value1"],
      "env": {
        "API_KEY": "${MY_API_KEY}"
      }
    }
  }
}
```

### Configuration Scopes & Storage

| Scope | Storage | Notes |
|---|---|---|
| Project | `.mcp.json` (project root) | Committed to git, shared with team. Requires user approval before use. |
| User | `~/.claude.json` (mcpServers field) | Available across all projects, private to user. |
| Local | `~/.claude.json` (per-project path) | Private to user in current project. |
| Managed | `managed-mcp.json` in system directories | Exclusive control; users cannot add/modify. |

**Scope hierarchy**: Local > Project > User. When servers share the same name, lower-priority entries are skipped.

### Server Types & Fields

#### stdio server

```json
{
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "@company/mcp-server"],
  "env": {
    "API_KEY": "${API_KEY}"
  }
}
```

| Field | Required | Description |
|---|---|---|
| `type` | No (default: `stdio`) | Must be `"stdio"` |
| `command` | Yes | Executable command |
| `args` | No | Array of command-line arguments |
| `env` | No | Environment variables for the server process |

#### http server (recommended for remote)

```json
{
  "type": "http",
  "url": "https://mcp.example.com/mcp",
  "headers": {
    "Authorization": "Bearer ${API_TOKEN}"
  },
  "headersHelper": "/path/to/script.sh",
  "oauth": {
    "clientId": "your-client-id",
    "callbackPort": 8080,
    "authServerMetadataUrl": "https://auth.example.com/.well-known/openid-configuration"
  }
}
```

| Field | Required | Description |
|---|---|---|
| `type` | Yes | Must be `"http"` |
| `url` | Yes | Server URL (supports `${VAR}` and `${VAR:-default}` expansion) |
| `headers` | No | Static headers. Supports `$VAR_NAME` interpolation. |
| `headersHelper` | No | Command that outputs JSON of dynamic headers. Runs on each connection. |
| `oauth` | No | OAuth configuration object |
| `oauth.clientId` | No | Pre-configured OAuth client ID |
| `oauth.callbackPort` | No | Fixed port for OAuth callback |
| `oauth.authServerMetadataUrl` | No | Override OAuth metadata discovery URL (requires v2.1.64+) |

#### sse server (deprecated)

```json
{
  "type": "sse",
  "url": "https://mcp.example.com/sse"
}
```

#### ws server

```json
{
  "type": "ws",
  "url": "wss://mcp.example.com/ws"
}
```

### Environment Variable Expansion in .mcp.json

Supports: `${VAR}` and `${VAR:-default}`. Works in: `command`, `args`, `env`, `url`, `headers`. If a required var is not set and has no default, config fails to parse.

### Plugin-Provided MCP Servers

Plugins can include `.mcp.json` at plugin root or inline in `plugin.json`. Use `${CLAUDE_PLUGIN_ROOT}` for plugin-relative paths and `${CLAUDE_PLUGIN_DATA}` for persistent state. Plugin MCP servers start automatically when the plugin is enabled.

---

## LSP Servers (.lsp.json)

### File Format

```json
{
  "language-name": {
    "command": "language-server-binary",
    "args": ["serve"],
    "extensionToLanguage": {
      ".go": "go"
    }
  }
}
```

### Required Fields

| Field | Required | Description |
|---|---|---|
| `command` | **Yes** | LSP binary to execute (must be in PATH) |
| `extensionToLanguage` | **Yes** | Maps file extensions to language identifiers |

### Optional Fields

| Field | Required | Type | Description |
|---|---|---|---|
| `args` | No | array | Command-line arguments |
| `transport` | No | string | `stdio` (default) or `socket` |
| `env` | No | object | Environment variables when starting |
| `initializationOptions` | No | object | Options passed during initialization |
| `settings` | No | object | Settings via `workspace/didChangeConfiguration` |
| `workspaceFolder` | No | string | Workspace folder path |
| `startupTimeout` | No | number | Max ms to wait for server startup |
| `shutdownTimeout` | No | number | Max ms to wait for graceful shutdown |
| `restartOnCrash` | No | boolean | Auto-restart if server crashes |
| `maxRestarts` | No | number | Max restart attempts |

### File Locations

- Standalone: `.lsp.json` at project root (project scope) or user config
- Plugin: `.lsp.json` at plugin root OR inline in `plugin.json` under `lspServers` key

The user must install the language server binary separately. The `.lsp.json` file only configures how Claude Code connects to it.

### Official Marketplace LSP Plugins

| Plugin | Language Server | Install |
|---|---|---|
| `pyright-lsp` | Pyright (Python) | `pip install pyright` or `npm install -g pyright` |
| `typescript-lsp` | TypeScript Language Server | `npm install -g typescript-language-server typescript` |
| `rust-lsp` | rust-analyzer | See rust-analyzer docs |

---

## Plugins (plugin.json)

### Plugin Directory Structure

```
my-plugin/
├── .claude-plugin/           # ONLY plugin.json goes here
│   └── plugin.json
├── commands/                 # Slash commands (legacy)
├── skills/                   # Agent skills (SKILL.md per skill)
│   └── code-reviewer/
│       └── SKILL.md
├── agents/                   # Sub-agent definitions
│   └── reviewer.md
├── output-styles/            # Output style definitions
├── hooks/
│   └── hooks.json            # Hook configuration
├── settings.json             # Default settings when plugin enabled
├── .mcp.json                 # MCP server definitions
├── .lsp.json                 # LSP server configurations
├── scripts/                  # Scripts referenced by hooks (convention)
├── README.md
└── CHANGELOG.md
```

### Plugin Manifest Schema (plugin.json)

The manifest at `.claude-plugin/plugin.json` is **optional**. If omitted, Claude Code auto-discovers components from default locations using the directory name as the plugin name.

#### Complete Schema

```json
{
  "name": "plugin-name",
  "version": "1.2.0",
  "description": "Brief plugin description",
  "author": {
    "name": "Author Name",
    "email": "author@example.com",
    "url": "https://github.com/author"
  },
  "homepage": "https://docs.example.com/plugin",
  "repository": "https://github.com/author/plugin",
  "license": "MIT",
  "keywords": ["keyword1", "keyword2"],
  "commands": "./custom/commands/",
  "agents": "./custom/agents/",
  "skills": "./custom/skills/",
  "hooks": "./config/hooks.json",
  "mcpServers": "./mcp-config.json",
  "outputStyles": "./styles/",
  "lspServers": "./.lsp.json",
  "userConfig": { },
  "channels": [ ]
}
```

#### Required Fields (if manifest is included)

| Field | Required | Type | Description |
|---|---|---|---|
| `name` | **Yes** (if manifest present) | string | Unique identifier (kebab-case, no spaces). Used as skill namespace. |

#### Metadata Fields

| Field | Required | Type | Description | Example |
|---|---|---|---|---|
| `version` | No | string | Semantic version `MAJOR.MINOR.PATCH`. If also in marketplace entry, `plugin.json` takes priority. | `"2.1.0"` |
| `description` | No | string | Brief explanation of plugin purpose | `"Deployment automation tools"` |
| `author` | No | object | `{ name, email, url }` | `{"name": "Dev Team"}` |
| `homepage` | No | string | Documentation URL | `"https://docs.example.com"` |
| `repository` | No | string | Source code URL | `"https://github.com/user/plugin"` |
| `license` | No | string | License identifier | `"MIT"`, `"Apache-2.0"` |
| `keywords` | No | array | Discovery tags | `["deployment", "ci-cd"]` |

#### Component Path Fields

All paths must be relative to plugin root and start with `./`. Custom paths **replace** the default directory (e.g., if `commands` is specified, the default `commands/` dir is not scanned). To keep default AND add more: use an array including the default path.

| Field | Required | Type | Default | Description |
|---|---|---|---|---|
| `commands` | No | string \| array | `./commands/` | Custom command files/directories |
| `agents` | No | string \| array | `./agents/` | Custom agent files |
| `skills` | No | string \| array | `./skills/` | Custom skill directories |
| `hooks` | No | string \| array \| object | `./hooks/hooks.json` | Hook config paths or inline config |
| `mcpServers` | No | string \| array \| object | `./.mcp.json` | MCP config paths or inline config |
| `outputStyles` | No | string \| array | `./output-styles/` | Output style files/directories |
| `lspServers` | No | string \| array \| object | `./.lsp.json` | LSP server configs |
| `userConfig` | No | object | — | User-configurable values prompted at enable time |
| `channels` | No | array | — | Channel declarations for message injection |

#### userConfig Field

Declares values that Claude Code prompts the user for when the plugin is enabled. Keys must be valid identifiers.

```json
{
  "userConfig": {
    "api_endpoint": {
      "description": "Your team's API endpoint",
      "sensitive": false
    },
    "api_token": {
      "description": "API authentication token",
      "sensitive": true
    }
  }
}
```

- Non-sensitive values: stored in `settings.json` under `pluginConfigs[<plugin-id>].options`
- Sensitive values: stored in system keychain (or `~/.claude/.credentials.json`)
- Available as `${user_config.KEY}` in MCP/LSP configs, hook commands, skill/agent content (non-sensitive only)
- Also exported as `CLAUDE_PLUGIN_OPTION_<KEY>` environment variables

#### channels Field

Lets a plugin declare message channels that inject content into the conversation.

```json
{
  "channels": [
    {
      "server": "telegram",
      "userConfig": {
        "bot_token": { "description": "Telegram bot token", "sensitive": true }
      }
    }
  ]
}
```

The `server` field (required) must match a key in the plugin's `mcpServers`.

#### Plugin Settings File (settings.json at plugin root)

A plugin can include `settings.json` to apply default configuration when enabled. Currently only the `agent` key is supported:

```json
{
  "agent": "security-reviewer"
}
```

This activates a named agent from the plugin's `agents/` directory as the main thread.

### Plugin Installation Scopes

| Scope | Settings file | Use case |
|---|---|---|
| `user` (default) | `~/.claude/settings.json` | Personal plugins across all projects |
| `project` | `.claude/settings.json` | Team plugins shared via version control |
| `local` | `.claude/settings.local.json` | Project-specific plugins, gitignored |
| `managed` | Managed settings | Managed plugins (read-only, update only) |

### Environment Variables Available in Plugin Context

| Variable | Description |
|---|---|
| `${CLAUDE_PLUGIN_ROOT}` | Absolute path to plugin installation directory. Changes on update — don't write files here. |
| `${CLAUDE_PLUGIN_DATA}` | Persistent directory for plugin state that survives updates. Resolves to `~/.claude/plugins/data/{id}/`. Created automatically on first reference. Deleted when plugin is uninstalled from last scope (unless `--keep-data` is used). |

### Plugin CLI Commands

```bash
# Install
claude plugin install <plugin>[@marketplace] [--scope user|project|local]

# Uninstall
claude plugin uninstall <plugin>[@marketplace] [--scope user|project|local] [--keep-data]
# Aliases: remove, rm

# Enable/Disable
claude plugin enable <plugin>[@marketplace] [--scope ...]
claude plugin disable <plugin>[@marketplace] [--scope ...]

# Update
claude plugin update <plugin>[@marketplace] [--scope user|project|local|managed]

# Validate
claude plugin validate  # (within Claude Code: /plugin validate)

# Test locally during development
claude --plugin-dir ./my-plugin
```

### Version Management

Follow semantic versioning: `MAJOR.MINOR.PATCH`

- MAJOR: Breaking changes
- MINOR: New features (backward-compatible)
- PATCH: Bug fixes

**Important**: Claude Code uses version to determine whether to update. If you change code without bumping version, existing users won't see changes due to caching.

---

## Settings (settings.json)

### File Locations

| Scope | File | Notes |
|---|---|---|
| Managed (highest) | `managed-settings.json` in system dirs, MDM, server-managed | Cannot be overridden |
| User | `~/.claude/settings.json` | All projects |
| Project | `.claude/settings.json` | Committed to git, shared with team |
| Local (overrides project) | `.claude/settings.local.json` | Gitignored, not shared |

Managed settings system dirs:
- macOS: `/Library/Application Support/ClaudeCode/managed-settings.json`
- Linux/WSL: `/etc/claude-code/managed-settings.json`
- Windows: `C:\Program Files\ClaudeCode\managed-settings.json`

**Precedence**: Managed > Command line args > Local > Project > User

### settings.json Schema Reference

Add `"$schema": "https://json.schemastore.org/claude-code-settings.json"` to the top for IDE autocomplete and validation.

#### Top-Level Settings

| Key | Type | Description |
|---|---|---|
| `agent` | string | Run main thread as named sub-agent. Applies that agent's system prompt, tools, and model. |
| `autoUpdatesChannel` | string | `"stable"` or `"latest"` (default). |
| `alwaysThinkingEnabled` | boolean | Enable extended thinking by default for all sessions. |
| `apiKeyHelper` | string | Custom script (run in `/bin/sh`) to generate API auth value. |
| `attribution` | object | Customize attribution for git commits and PRs. `{"commit": "...", "pr": ""}` |
| `autoMemoryDirectory` | string | Custom directory for auto memory. Accepts `~/` paths. Not in project settings. |
| `autoMode` | object | Customize auto mode classifier with `environment`, `allow`, `soft_deny` arrays. Not from shared project settings. |
| `availableModels` | array | Restrict which models users can select. |
| `awsAuthRefresh` | string | Custom script that modifies `.aws` dir. |
| `awsCredentialExport` | string | Custom script that outputs JSON with AWS credentials. |
| `cleanupPeriodDays` | number | Delete sessions inactive this many days at startup (default: 30). `0` disables persistence entirely. |
| `companyAnnouncements` | array | Announcement strings shown at startup. |
| `defaultShell` | string | Default shell for `!` commands: `"bash"` or `"powershell"`. |
| `disableAllHooks` | boolean | Disable all hooks and custom status line. |
| `disableAutoMode` | string | Set `"disable"` to prevent auto mode activation. |
| `disableDeepLinkRegistration` | string | Set `"disable"` to prevent `claude-cli://` protocol handler registration. |
| `disabledMcpjsonServers` | array | List of specific MCP servers from `.mcp.json` to reject. |
| `effortLevel` | string | Persist effort level. Options: `"low"`, `"medium"`, `"high"`. |
| `enableAllProjectMcpServers` | boolean | Auto-approve all MCP servers from project `.mcp.json` files. |
| `enabledMcpjsonServers` | array | List of specific MCP servers from `.mcp.json` to approve. |
| `env` | object | Environment variables applied to every session. `{"KEY": "value"}` |
| `fastModePerSessionOptIn` | boolean | When `true`, fast mode requires explicit opt-in each session. |
| `feedbackSurveyRate` | number | Probability (0–1) that session quality survey appears. |
| `fileSuggestion` | object | Custom script for `@` file autocomplete. `{"type": "command", "command": "..."}` |
| `forceLoginMethod` | string | `"claudeai"` or `"console"` to restrict login method. |
| `forceLoginOrgUUID` | string | UUID of org to auto-select during login (requires `forceLoginMethod`). |
| `hooks` | object | Configure custom hook commands. See Hooks section. |
| `includeGitInstructions` | boolean | Include built-in git workflow instructions (default: `true`). |
| `language` | string | Claude's preferred response language (e.g., `"japanese"`, `"spanish"`). |
| `model` | string | Override default model. |
| `modelOverrides` | object | Map Anthropic model IDs to provider-specific IDs. |
| `otelHeadersHelper` | string | Script to generate dynamic OpenTelemetry headers. |
| `outputStyle` | string | Configure output style (e.g., `"Explanatory"`). |
| `permissions` | object | See Permission Settings below. |
| `plansDirectory` | string | Customize where plan files are stored (relative to project root). |
| `prefersReducedMotion` | boolean | Reduce or disable UI animations. |
| `respectGitignore` | boolean | Whether `@` file picker respects `.gitignore` (default: `true`). |
| `showClearContextOnPlanAccept` | boolean | Show "clear context" option on plan accept screen. |
| `spinnerTipsEnabled` | boolean | Show tips in spinner (default: `true`). |
| `spinnerTipsOverride` | object | Override spinner tips. `{ "excludeDefault": bool, "tips": ["..."] }` |
| `spinnerVerbs` | object | Customize spinner verbs. `{"mode": "append\|replace", "verbs": ["..."]}` |
| `statusLine` | object | Configure custom status line. `{"type": "command", "command": "..."}` |
| `voiceEnabled` | boolean | Enable push-to-talk voice dictation. Requires Claude.ai account. |

#### Managed-Only Settings

| Key | Type | Description |
|---|---|---|
| `allowedChannelPlugins` | array | Allowlist of channel plugins that may push messages. |
| `allowedHttpHookUrls` | array | Allowlist of URL patterns for HTTP hooks. |
| `allowedMcpServers` | array | Allowlist of MCP servers users can configure. |
| `allowManagedHooksOnly` | boolean | Prevent user/project/plugin hooks; only allow managed hooks. |
| `allowManagedMcpServersOnly` | boolean | Only allowedMcpServers from managed settings are respected. |
| `allowManagedPermissionRulesOnly` | boolean | Prevent user/project settings from defining permission rules. |
| `blockedMarketplaces` | array | Blocklist of marketplace sources. |
| `channelsEnabled` | boolean | Allow channels for Team and Enterprise users. |
| `deniedMcpServers` | array | Denylist of MCP servers explicitly blocked. |
| `httpHookAllowedEnvVars` | array | Allowlist of env vars HTTP hooks may use in headers. |
| `pluginTrustMessage` | string | Custom message appended to plugin trust warning. |
| `strictKnownMarketplaces` | array | Allowlist of plugin marketplaces users can add. |

#### Permission Settings (nested under `permissions`)

```json
{
  "permissions": {
    "allow": ["Bash(npm run *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["WebFetch", "Read(./.env)"],
    "additionalDirectories": ["../docs/"],
    "defaultMode": "acceptEdits",
    "disableBypassPermissionsMode": "disable",
    "skipDangerousModePermissionPrompt": false
  }
}
```

| Key | Type | Description |
|---|---|---|
| `allow` | array | Permission rules to allow tool use. |
| `ask` | array | Permission rules to ask for confirmation. |
| `deny` | array | Permission rules to deny tool use. |
| `additionalDirectories` | array | Additional working directories for file access. |
| `defaultMode` | string | Default permission mode. Options: `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`. |
| `disableBypassPermissionsMode` | string | Set `"disable"` to prevent `bypassPermissions` mode. |
| `skipDangerousModePermissionPrompt` | boolean | Skip confirmation before entering bypass mode. Ignored in project settings. |

**Permission Rule Syntax**: `Tool` or `Tool(specifier)`. Rules evaluated: deny first, then ask, then allow. First match wins.

Examples: `Bash(npm run *)`, `Read(./.env)`, `WebFetch(domain:example.com)`, `Agent(Explore)`, `Skill(deploy *)`, `mcp__memory__*`

#### Sandbox Settings (nested under `sandbox`)

```json
{
  "sandbox": {
    "enabled": true,
    "filesystem": {
      "allowWrite": ["/tmp/build", "~/.kube"],
      "denyWrite": ["/etc"],
      "denyRead": ["~/.aws/credentials"],
      "allowRead": ["."]
    },
    "network": {
      "allowedDomains": ["github.com", "*.npmjs.org"],
      "allowUnixSockets": ["~/.ssh/agent-socket"],
      "allowLocalBinding": false
    }
  }
}
```

| Key | Type | Default | Description |
|---|---|---|---|
| `enabled` | boolean | `false` | Enable bash sandboxing |
| `failIfUnavailable` | boolean | `false` | Exit with error if sandbox can't start |
| `autoAllowBashIfSandboxed` | boolean | `true` | Auto-approve bash commands when sandboxed |
| `excludedCommands` | array | — | Commands that run outside sandbox |
| `allowUnsandboxedCommands` | boolean | `true` | Allow `dangerouslyDisableSandbox` escape hatch |
| `filesystem.allowWrite` | array | — | Paths where sandboxed commands can write |
| `filesystem.denyWrite` | array | — | Paths where sandboxed commands cannot write |
| `filesystem.denyRead` | array | — | Paths where sandboxed commands cannot read |
| `filesystem.allowRead` | array | — | Paths to re-allow reading within `denyRead` regions |
| `network.allowUnixSockets` | array | — | Unix socket paths accessible in sandbox |
| `network.allowAllUnixSockets` | boolean | `false` | Allow all Unix socket connections |
| `network.allowLocalBinding` | boolean | `false` | Allow binding to localhost ports (macOS only) |
| `network.allowedDomains` | array | — | Allowed domains for outbound network traffic. Supports `*.example.com` wildcards. |
| `network.httpProxyPort` | number | — | HTTP proxy port |
| `network.socksProxyPort` | number | — | SOCKS5 proxy port |
| `enableWeakerNestedSandbox` | boolean | `false` | Enable weaker sandbox for unprivileged Docker (Linux/WSL2) |

Sandbox path prefixes: `/` = absolute, `~/` = home-relative, `./` or no prefix = project-root-relative (project settings) or `~/.claude`-relative (user settings).

#### Worktree Settings (nested under `worktree`)

| Key | Type | Description |
|---|---|---|
| `worktree.symlinkDirectories` | array | Directories to symlink from main repo into each worktree (e.g., `["node_modules"]`) |
| `worktree.sparsePaths` | array | Directories to check out via git sparse-checkout in each worktree |

#### Global Config Settings (stored in ~/.claude.json, NOT settings.json)

Adding these to `settings.json` triggers a schema validation error.

| Key | Type | Default | Description |
|---|---|---|---|
| `autoConnectIde` | boolean | `false` | Auto-connect to running IDE when Claude Code starts |
| `autoInstallIdeExtension` | boolean | `true` | Auto-install Claude Code IDE extension in VS Code terminal |
| `editorMode` | string | `"normal"` | Key binding mode: `"normal"` or `"vim"` |
| `showTurnDuration` | boolean | `true` | Show turn duration messages after responses |
| `terminalProgressBarEnabled` | boolean | `true` | Show terminal progress bar in supported terminals |
| `teammateMode` | string | `"auto"` | Agent team display: `"auto"`, `"in-process"`, or `"tmux"` |

---

## Configuration Scopes & File Locations Summary

| Element Type | User scope | Project scope | Plugin scope |
|---|---|---|---|
| Settings | `~/.claude/settings.json` | `.claude/settings.json` | (see plugin manifest) |
| Settings (local only) | — | `.claude/settings.local.json` | — |
| Skills | `~/.claude/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` | `<plugin>/skills/<name>/SKILL.md` |
| Commands (legacy) | `~/.claude/commands/<name>.md` | `.claude/commands/<name>.md` | `<plugin>/commands/<name>.md` |
| Sub-agents | `~/.claude/agents/<name>.md` | `.claude/agents/<name>.md` | `<plugin>/agents/<name>.md` |
| CLAUDE.md | `~/.claude/CLAUDE.md` | `CLAUDE.md` or `.claude/CLAUDE.md` | — |
| Rules | `~/.claude/rules/*.md` | `.claude/rules/*.md` | — |
| MCP servers | `~/.claude.json` (mcpServers) | `.mcp.json` | `<plugin>/.mcp.json` |
| LSP servers | (user config) | `.lsp.json` | `<plugin>/.lsp.json` |
| Hooks | `~/.claude/settings.json` | `.claude/settings.json` | `<plugin>/hooks/hooks.json` |
| Agent memory | `~/.claude/agent-memory/<name>/` | `.claude/agent-memory/<name>/` | — |
| Plugin cache | `~/.claude/plugins/cache/` | — | — |
| Plugin data | `~/.claude/plugins/data/<id>/` | — | — |

---

## Built-in Commands Reference

Built-in commands (invoked with `/`) that are always available:

| Command | Purpose |
|---|---|
| `/add-dir <path>` | Add working directory for file access |
| `/agents` | Manage sub-agent configurations |
| `/btw <question>` | Quick side question (no tool access, discarded after) |
| `/clear` | Clear conversation history. Aliases: `/reset`, `/new` |
| `/compact [instructions]` | Compact conversation with optional focus |
| `/config` | Open Settings interface. Alias: `/settings` |
| `/context` | Visualize context usage |
| `/copy [N]` | Copy last assistant response to clipboard |
| `/cost` | Show token usage statistics |
| `/diff` | Interactive diff viewer |
| `/doctor` | Diagnose Claude Code installation |
| `/effort [low\|medium\|high\|max\|auto]` | Set model effort level |
| `/exit` | Exit CLI. Alias: `/quit` |
| `/export [filename]` | Export conversation as plain text |
| `/help` | Show help |
| `/hooks` | View hook configurations |
| `/init` | Initialize project with CLAUDE.md |
| `/keybindings` | Open/create keybindings config |
| `/login` | Sign in to Anthropic account |
| `/logout` | Sign out |
| `/mcp` | Manage MCP server connections and OAuth |
| `/memory` | Edit CLAUDE.md memory files |
| `/model [model]` | Select/change AI model |
| `/permissions` | View/update permissions. Alias: `/allowed-tools` |
| `/plan [description]` | Enter plan mode |
| `/plugin` | Manage Claude Code plugins |
| `/pr-comments [PR]` | Fetch GitHub PR comments |
| `/reload-plugins` | Reload all active plugins |
| `/rename [name]` | Rename current session |
| `/resume [session]` | Resume a conversation. Alias: `/continue` |
| `/rewind` | Rewind conversation to previous point. Alias: `/checkpoint` |
| `/security-review` | Analyze pending changes for security vulnerabilities |
| `/skills` | List available skills |
| `/status` | Show status (version, model, account, connectivity) |
| `/statusline` | Configure status line |
| `/tasks` | List and manage background tasks |
| `/theme` | Change color theme |
| `/vim` | Toggle Vim/Normal editing mode |
| `/voice` | Toggle push-to-talk voice dictation |

**Bundled Skills** (appear alongside built-in commands):

| Skill | Purpose |
|---|---|
| `/batch <instruction>` | Orchestrate large-scale changes in parallel (requires git repo) |
| `/claude-api` | Load Claude API reference material |
| `/debug [description]` | Enable debug logging for current session |
| `/loop [interval] <prompt>` | Run a prompt repeatedly on an interval |
| `/simplify [focus]` | Review recent changes for quality/efficiency issues |

**MCP Prompts**: MCP servers can expose prompts as commands using format `/mcp__<server>__<prompt>`.

---

## Quick Reference: Creating Each Element Type

### Minimal Skill

```
~/.claude/skills/my-skill/SKILL.md
```
```yaml
---
description: What this skill does and when to use it
---

Instruction content here.
```

### Minimal Sub-Agent

```
.claude/agents/my-agent.md
```
```yaml
---
name: my-agent
description: When Claude should delegate to this agent
tools: Read, Grep, Glob
model: haiku
---

You are a specialized assistant. Your instructions here.
```

### Minimal Hook (in settings.json)

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "npm run lint:fix"
          }
        ]
      }
    ]
  }
}
```

### Minimal Plugin

```
my-plugin/.claude-plugin/plugin.json
```
```json
{
  "name": "my-plugin",
  "description": "A description",
  "version": "1.0.0"
}
```

### Minimal MCP Server (.mcp.json)

```json
{
  "mcpServers": {
    "my-server": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@company/mcp-server"],
      "env": {
        "API_KEY": "${API_KEY}"
      }
    }
  }
}
```
