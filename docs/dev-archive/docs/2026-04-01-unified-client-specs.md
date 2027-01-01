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
        "API_KEY": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: aa96a362-3dc2-4e73-8854-89e0313d884b]"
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
# Gemini CLI — Complete Element Specification

> Researched from the official `google-gemini/gemini-cli` GitHub repository documentation.
> Source commit: `main` branch, docs accessed 2026-04-01.
> Repository: https://github.com/google-gemini/gemini-cli

---

## Table of Contents

1. [Overview](#overview)
2. [File System Layout](#file-system-layout)
3. [GEMINI.md — Context Files](#geminimd--context-files)
4. [Settings — settings.json](#settings--settingsjson)
5. [Skills — SKILL.md](#skills--skillmd)
6. [Custom Commands — TOML](#custom-commands--toml)
7. [Agents / Subagents — .md frontmatter](#agents--subagents--md-frontmatter)
8. [Extensions — gemini-extension.json](#extensions--gemini-extensionjson)
9. [Hooks — hooks configuration in settings.json](#hooks--hooks-configuration-in-settingsjson)
10. [MCP Servers — settings.json mcpServers](#mcp-servers--settingsjson-mcpservers)
11. [Policy Engine — .toml rules](#policy-engine--toml-rules)
12. [Themes — settings.json / extension](#themes)
13. [Environment Variables](#environment-variables)
14. [Directory Structure Summary](#directory-structure-summary)

---

## Overview

Gemini CLI is Google's open-source agentic AI coding assistant. It is organized around several independently composable element types:

| Element | File | Scope | Purpose |
|---------|------|-------|---------|
| Context | `GEMINI.md` | user + workspace | Persistent instructions loaded every session |
| Settings | `settings.json` | user + workspace + system | All CLI configuration |
| Skills | `SKILL.md` | user + workspace + extensions | On-demand expertise modules |
| Custom Commands | `*.toml` | user + workspace | Reusable prompt shortcuts |
| Agents/Subagents | `*.md` (frontmatter) | user + workspace + extensions | Specialized delegate agents |
| Extensions | `gemini-extension.json` | user (installed globally) | Bundles of commands, skills, hooks, MCP |
| Hooks | `settings.json` > `hooks` key | user + workspace | Lifecycle interceptors |
| MCP Servers | `settings.json` > `mcpServers` key | user + workspace | External tool providers |
| Policies | `*.toml` (policies dir) | workspace + extensions | Tool approval/denial rules |
| Themes | `settings.json` or extension | user + workspace | UI color schemes |

**Precedence (highest to lowest):**
- CLI flags override everything
- System settings file (`/etc/gemini-cli/settings.json`) overrides all settings files
- Project/workspace settings (`.gemini/settings.json`) override user settings
- User settings (`~/.gemini/settings.json`) override system defaults
- System defaults (`/etc/gemini-cli/system-defaults.json`) are the base

---

## File System Layout

### User scope (all projects)
```
~/.gemini/
├── settings.json          # User-level settings
├── GEMINI.md              # Global context file
├── extensions/            # Installed extensions
│   └── <ext-name>/
│       └── gemini-extension.json
├── skills/                # User skills
│   └── <skill-name>/
│       └── SKILL.md
├── agents/                # User-level subagents
│   └── <agent-name>.md
├── commands/              # User-level custom commands
│   └── <command>.toml
└── cli-browser-profile/   # Browser agent persistent profile
```

### Workspace/project scope
```
<project>/
└── .gemini/
    ├── settings.json      # Project-specific settings
    ├── GEMINI.md          # Project context file (loaded every session)
    ├── skills/            # Project skills (alias: .agents/skills/)
    │   └── <skill-name>/
    │       └── SKILL.md
    ├── agents/            # Project subagents
    │   └── <agent-name>.md
    ├── commands/          # Project custom commands
    │   └── <command>.toml
    ├── hooks/             # Project hooks (standalone scripts)
    │   └── <hook-script>.sh|.js
    ├── system.md          # Custom system prompt (if GEMINI_SYSTEM_MD=1)
    ├── .env               # Environment variables auto-loaded by CLI
    ├── sandbox-macos-custom.sb   # Custom sandbox profile (macOS)
    └── sandbox.Dockerfile        # Custom sandbox profile (Linux)
```

### Alias directories
`.agents/skills/` is an alias for `.gemini/skills/` (for cross-tool compatibility).
`~/.agents/skills/` is an alias for `~/.gemini/skills/`.

**Alias precedence:** Within the same scope (user or workspace), `.agents/skills/` takes precedence over `.gemini/skills/`.

---

## GEMINI.md — Context Files

**Format:** Markdown  
**Default filename:** `GEMINI.md` (customizable via `context.fileName` in settings)

### File locations and load order
Context files are loaded hierarchically and **concatenated** before every prompt:

1. `~/.gemini/GEMINI.md` — global user context
2. `GEMINI.md` in workspace directories and their parent directories (walked up)
3. Just-in-time: When a tool accesses a file/directory, `GEMINI.md` files in that directory and ancestors are auto-loaded (up to the trusted root)

### Content
Plain Markdown. No required fields or frontmatter — all content is injected verbatim into the system context.

### Import syntax
Use `@<path>` inside a GEMINI.md to import another file's content:

```markdown
# Main context

@./components/instructions.md
@../shared/style-guide.md
```

Supports relative and absolute paths. Tilde expansion is supported.

### Customizing the filename
In `settings.json`, the context filename can be changed:
```json
{
  "context": {
    "fileName": ["AGENTS.md", "CONTEXT.md", "GEMINI.md"]
  }
}
```
When an array is provided, all listed filenames are discovered and loaded.

### Management commands
- `/memory show` — display all loaded context (concatenated)
- `/memory reload` — rescan all locations
- `/memory add <text>` — append text to `~/.gemini/GEMINI.md`

---

## Settings — settings.json

**Format:** JSON  
**Locations:**
- System defaults: `/etc/gemini-cli/system-defaults.json` (Linux), `/Library/Application Support/GeminiCli/system-defaults.json` (macOS)
- User: `~/.gemini/settings.json`
- Workspace/project: `.gemini/settings.json`
- System override: `/etc/gemini-cli/settings.json`

**JSON Schema:** `https://raw.githubusercontent.com/google-gemini/gemini-cli/main/schemas/settings.schema.json`

**Environment variable references:** String values can use `$VAR_NAME` or `${VAR_NAME}` syntax — auto-resolved on load.

### Top-level keys

```json
{
  "policyPaths": [],
  "adminPolicyPaths": [],
  "general": { ... },
  "output": { ... },
  "ui": { ... },
  "ide": { ... },
  "billing": { ... },
  "model": { ... },
  "agents": { ... },
  "context": { ... },
  "tools": { ... },
  "security": { ... },
  "advanced": { ... },
  "experimental": { ... },
  "skills": { ... },
  "hooksConfig": { ... },
  "mcpServers": { ... },
  "hooks": { ... }
}
```

### `general` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `general.preferredEditor` | string | `undefined` | Preferred editor to open files |
| `general.vimMode` | boolean | `false` | Enable Vim keybindings |
| `general.defaultApprovalMode` | enum | `"default"` | Tool approval mode: `"default"`, `"auto_edit"`, `"plan"` |
| `general.devtools` | boolean | `false` | Enable DevTools inspector on launch |
| `general.enableAutoUpdate` | boolean | `true` | Enable automatic updates |
| `general.enableAutoUpdateNotification` | boolean | `true` | Enable update notification prompts |
| `general.enableNotifications` | boolean | `false` | Enable run-event notifications |
| `general.checkpointing.enabled` | boolean | `false` | Enable session checkpointing (requires restart) |
| `general.plan.enabled` | boolean | `true` | Enable Plan Mode (requires restart) |
| `general.plan.directory` | string | `undefined` | Directory for planning artifacts (requires restart) |
| `general.plan.modelRouting` | boolean | `true` | Auto-switch Pro/Flash based on plan phase |
| `general.retryFetchErrors` | boolean | `true` | Retry on fetch failed errors |
| `general.maxAttempts` | number | `10` | Max retry attempts for main chat model (max 10) |
| `general.debugKeystrokeLogging` | boolean | `false` | Debug keystroke logging |
| `general.sessionRetention.enabled` | boolean | `true` | Enable automatic session cleanup |
| `general.sessionRetention.maxAge` | string | `"30d"` | Delete sessions older than this (e.g., "30d", "7d", "24h") |
| `general.sessionRetention.maxCount` | number | `undefined` | Max number of sessions to keep (most recent) |
| `general.sessionRetention.minRetention` | string | `"1d"` | Minimum retention safety limit |

### `output` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `output.format` | enum | `"text"` | Output format: `"text"` or `"json"` |

### `ui` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `ui.autoThemeSwitching` | boolean | `true` | Auto switch dark/light theme |
| `ui.terminalBackgroundPollingInterval` | number | `60` | Seconds between background color polls |
| `ui.hideWindowTitle` | boolean | `false` | Hide window title bar |
| `ui.inlineThinkingMode` | string | `"off"` | Display model thinking: `"off"` or `"full"` |
| `ui.showStatusInTitle` | boolean | `false` | Show thoughts in terminal title |
| `ui.dynamicWindowTitle` | boolean | `true` | Update terminal title with status icons |
| `ui.showHomeDirectoryWarning` | boolean | `true` | Warn when running in home dir |
| `ui.showCompatibilityWarnings` | boolean | `true` | Show terminal compatibility warnings |
| `ui.hideTips` | boolean | `false` | Hide helpful tips |
| `ui.escapePastedAtSymbols` | boolean | `false` | Escape `@` in pasted text |
| `ui.showShortcutsHint` | boolean | `true` | Show "? for shortcuts" hint |
| `ui.compactToolOutput` | boolean | `false` | Compact format for tool outputs |
| `ui.hideBanner` | boolean | `false` | Hide application banner |
| `ui.hideContextSummary` | boolean | `false` | Hide GEMINI.md/MCP context summary |
| `ui.footer.hideCWD` | boolean | `false` | Hide CWD in footer |
| `ui.footer.hideSandboxStatus` | boolean | `false` | Hide sandbox status in footer |
| `ui.footer.hideModelInfo` | boolean | `false` | Hide model name/context usage in footer |
| `ui.footer.hideContextPercentage` | boolean | `true` | Hide context window % in footer |
| `ui.hideFooter` | boolean | `false` | Hide entire footer |
| `ui.showMemoryUsage` | boolean | `false` | Display memory usage in UI |
| `ui.showLineNumbers` | boolean | `true` | Show line numbers in chat |
| `ui.showCitations` | boolean | `false` | Show citations for generated text |
| `ui.showModelInfoInChat` | boolean | `false` | Show model name per turn in chat |
| `ui.showUserIdentity` | boolean | `true` | Show signed-in user's identity |
| `ui.useAlternateBuffer` | boolean | `false` | Use alternate screen buffer |
| `ui.useBackgroundColor` | boolean | `true` | Use background colors in UI |
| `ui.incrementalRendering` | boolean | `true` | Enable incremental rendering (requires useAlternateBuffer) |
| `ui.showSpinner` | boolean | `true` | Show spinner during operations |
| `ui.loadingPhrases` | string | `"tips"` | Loading display: `"tips"`, `"witty"`, `"both"`, `"none"` |
| `ui.errorVerbosity` | string | `"low"` | Error detail: `"low"` or `"full"` |
| `ui.accessibility.screenReader` | boolean | `false` | Plain-text output for screen readers |
| `ui.theme` | string | `undefined` | Active theme name |

### `ide` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `ide.enabled` | boolean | `false` | Enable IDE integration mode |

### `billing` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `billing.overageStrategy` | enum | `"ask"` | AI credit strategy: `"ask"`, `"always"`, `"never"` |

### `model` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `model.name` | string | `undefined` | Gemini model to use (e.g., `"gemini-2.5-flash"`) |
| `model.maxSessionTurns` | number | `-1` | Max turns to keep in session (-1 = unlimited) |
| `model.compressionThreshold` | number | `0.5` | Context fraction that triggers compression |
| `model.disableLoopDetection` | boolean | `false` | Disable infinite loop detection |
| `model.skipNextSpeakerCheck` | boolean | `true` | Skip next speaker check |

### `agents` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `agents.browser.sessionMode` | string | `"persistent"` | Browser agent mode: `"persistent"`, `"isolated"`, `"existing"` |
| `agents.browser.headless` | boolean | `false` | Run Chrome headless |
| `agents.browser.profilePath` | string | — | Custom browser profile path |
| `agents.browser.visualModel` | string | — | Model override for visual browser agent |
| `agents.browser.confirmSensitiveActions` | boolean | `false` | Confirm sensitive browser actions |
| `agents.browser.blockFileUploads` | boolean | `false` | Hard-block file upload requests |
| `agents.overrides.<agentName>.enabled` | boolean | — | Enable/disable a specific subagent |
| `agents.overrides.<agentName>.runConfig.maxTurns` | number | — | Override max turns for subagent |
| `agents.overrides.<agentName>.runConfig.maxTimeMinutes` | number | — | Override timeout for subagent |
| `agents.overrides.<agentName>.modelConfig.model` | string | — | Override model for subagent |

### `context` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `context.fileName` | string or string[] | `"GEMINI.md"` | Context file name(s) to discover |
| `context.discoveryMaxDirs` | number | `200` | Max directories to search for context |
| `context.loadMemoryFromIncludeDirectories` | boolean | `false` | Scan include dirs on `/memory reload` |
| `context.fileFiltering.respectGitIgnore` | boolean | `true` | Respect .gitignore |
| `context.fileFiltering.respectGeminiIgnore` | boolean | `true` | Respect .geminiignore |
| `context.fileFiltering.enableRecursiveFileSearch` | boolean | `true` | Recursive `@` path expansion |
| `context.fileFiltering.enableFuzzySearch` | boolean | `true` | Fuzzy search for `@` completions |
| `context.fileFiltering.customIgnoreFilePaths` | string[] | `[]` | Additional ignore files (higher priority than .geminiignore) |

### `tools` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `tools.sandboxAllowedPaths` | string[] | `[]` | Extra paths sandbox can access |
| `tools.sandboxNetworkAccess` | boolean | `false` | Allow sandbox network access |
| `tools.shell.enableInteractiveShell` | boolean | `true` | Use node-pty for interactive shell |
| `tools.shell.showColor` | boolean | `false` | Show color in shell output |
| `tools.useRipgrep` | boolean | `true` | Use ripgrep for file search |
| `tools.truncateToolOutputThreshold` | number | `40000` | Max chars for tool output (0 = disabled) |
| `tools.disableLLMCorrection` | boolean | `true` | Disable LLM-based edit correction |

### `security` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `security.toolSandboxing` | boolean | `false` | Experimental tool-level sandboxing |
| `security.disableYoloMode` | boolean | `false` | Disable YOLO mode even if flagged |
| `security.disableAlwaysAllow` | boolean | `false` | Disable "Always allow" in confirmations |
| `security.enablePermanentToolApproval` | boolean | `false` | Enable "Allow for all future sessions" |
| `security.autoAddToPolicyByDefault` | boolean | `false` | Auto-add low-risk tools to policy |
| `security.blockGitExtensions` | boolean | `false` | Block extensions from Git |
| `security.allowedExtensions` | string[] | `[]` | Regex allowlist for extensions |
| `security.folderTrust.enabled` | boolean | `true` | Enable folder trust checks |
| `security.environmentVariableRedaction.enabled` | boolean | `false` | Redact env vars with secrets |
| `security.enableConseca` | boolean | `false` | Context-aware security checker |

### `advanced` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `advanced.autoConfigureMemory` | boolean | `false` | Auto-configure Node.js memory limits |

### `experimental` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `experimental.toolOutputMasking.enabled` | boolean | `true` | Tool output masking to save tokens |
| `experimental.worktrees` | boolean | `false` | Enable automated Git worktree management |
| `experimental.useOSC52Paste` | boolean | `false` | Use OSC 52 for paste |
| `experimental.useOSC52Copy` | boolean | `false` | Use OSC 52 for copy |
| `experimental.modelSteering` | boolean | `false` | Enable model steering (user hints) |
| `experimental.directWebFetch` | boolean | `false` | Bypass LLM summarization for web fetch |
| `experimental.memoryManager` | boolean | `false` | Replace save_memory with memory manager subagent |
| `experimental.contextManagement` | boolean | `false` | Enable context management logic |
| `experimental.topicUpdateNarration` | boolean | `false` | Experimental structured progress reporting |
| `experimental.enableAgents` | boolean | `true` | Enable subagents system (set `false` to disable all) |

### `skills` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `skills.enabled` | boolean | `true` | Enable Agent Skills system |

### `hooksConfig` settings

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `hooksConfig.enabled` | boolean | `true` | Master toggle for hooks system |
| `hooksConfig.notifications` | boolean | `true` | Show visual indicators when hooks execute |

### `policyPaths` and `adminPolicyPaths`

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `policyPaths` | string[] | `[]` | Additional policy files/directories (requires restart) |
| `adminPolicyPaths` | string[] | `[]` | Additional admin policy files/directories (requires restart) |

---

## Skills — SKILL.md

**Format:** Markdown with YAML frontmatter  
**File name:** Must be `SKILL.md` (exact, case-sensitive)

### Discovery locations

| Tier | Location | Notes |
|------|----------|-------|
| Workspace | `.gemini/skills/<skill-name>/SKILL.md` | Committed to version control |
| Workspace alias | `.agents/skills/<skill-name>/SKILL.md` | Takes precedence over `.gemini/skills/` |
| User | `~/.gemini/skills/<skill-name>/SKILL.md` | Personal, all workspaces |
| User alias | `~/.agents/skills/<skill-name>/SKILL.md` | Takes precedence over `~/.gemini/skills/` |
| Extension | `<extension>/skills/<skill-name>/SKILL.md` | Bundled in extension |

**Precedence:** Workspace > User > Extension. Within same tier, `.agents/skills/` > `.gemini/skills/`.

### SKILL.md format

```markdown
---
name: skill-name
description: |
  Use this skill to review code. It supports both local changes and remote Pull
  Requests. Activate when the user asks to "review code" or "check PR".
---

# Skill Title

This is the body — Markdown instructions that guide the agent when the skill is active.

## Workflow

### Step 1: ...
### Step 2: ...
```

### Frontmatter fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **Yes** | Unique identifier. Should match the directory name. Used as key for enable/disable. |
| `description` | string | **Yes** | Explains what the skill does and when Gemini should activate it. This is the primary signal for autonomous activation. Be specific about trigger scenarios. |

**Body:** Markdown instructions loaded into context when skill is activated. Can reference bundled assets in sibling directories.

### Recommended directory structure

```
my-skill/
├── SKILL.md           (Required) Instructions + frontmatter
├── scripts/           (Optional) Executable scripts
├── references/        (Optional) Static reference docs
└── assets/            (Optional) Templates, examples
```

### How skills work
1. At session start, CLI scans all tiers and injects `name` + `description` of all enabled skills into the system prompt.
2. When Gemini identifies a matching task, it calls the `activate_skill` tool.
3. User sees a confirmation showing skill name, purpose, and directory path.
4. On approval, the SKILL.md body + folder structure is injected into conversation history. The skill directory is added to allowed file paths.
5. The skill remains active for the session duration.

### Management commands
- `gemini skills list`
- `gemini skills install <url|path|.skill>` — install from Git URL, local dir, or zip
- `gemini skills install <url> --path skills/subdir` — install specific skill from monorepo
- `gemini skills install <url> --scope workspace`
- `gemini skills uninstall <name> --scope workspace`
- `gemini skills link <path>` — symlink for development
- `gemini skills enable/disable <name> [--scope workspace]`

### Disable specific skills
In `settings.json`:
```json
{
  "skills": {
    "disabled": ["skill-name"]
  }
}
```

---

## Custom Commands — TOML

**Format:** TOML  
**Extension:** `.toml`

### Discovery locations and precedence

| Scope | Location | Notes |
|-------|----------|-------|
| User | `~/.gemini/commands/<command>.toml` | Available in all projects |
| Workspace | `.gemini/commands/<command>.toml` | Project-specific; overrides user |
| Extension | `<extension>/commands/<command>.toml` | Lowest precedence |

**Precedence:** Workspace > User > Extension (conflicts: extension command prefixed with `<ext-name>.`)

### Naming and namespacing
- Filename path (relative to `commands/`) maps to slash command
- Subdirectory separator `/` becomes `:` in the command name
- `~/.gemini/commands/test.toml` → `/test`
- `.gemini/commands/git/commit.toml` → `/git:commit`

### TOML file format (v1)

```toml
description = "Brief one-line description shown in /help"

prompt = """
Multi-line prompt text here.
"""
```

### Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | string | **Yes** | The prompt sent to Gemini. Can be single-line or multi-line. |
| `description` | string | No | One-line description shown in `/help`. If omitted, a generic description is generated from the filename. |

### Argument handling

#### Method 1: `{{args}}` placeholder
When `prompt` contains `{{args}}`, that placeholder is replaced by what the user types after the command name.

```toml
# /git:fix "Button is misaligned"
description = "Generates a fix for a given issue."
prompt = "Please provide a code fix for the issue described here: {{args}}."
```

**Shell-escaped variant:** Inside `!{...}` blocks, `{{args}}` is automatically shell-escaped:
```toml
prompt = """
Search Results:
!{grep -r {{args}} .}
"""
```

#### Method 2: Default (no `{{args}}`)
If `prompt` has no `{{args}}`:
- With user arguments: the full command line is appended after two newlines
- Without user arguments: prompt is sent as-is

#### Shell command injection: `!{...}`
Execute shell commands and inject output into the prompt:
```toml
prompt = """
Generate a commit message:

```diff
!{git diff --staged}
```
"""
```
- Shell command output replaces the `!{...}` block
- User is prompted to confirm before execution (security check)
- Failed commands inject stderr + `[Shell command exited with code 1]`
- Balanced braces required inside `!{...}`

#### File content injection: `@{...}`
Embed file content or directory listing:
```toml
prompt = """
Review {{args}} using these best practices:

@{docs/best-practices.md}
"""
```
- File paths are workspace-relative; absolute paths are allowed if within workspace
- Supports image (PNG, JPEG), PDF, audio, video as multimodal input
- Directory paths inject all files recursively (respects .gitignore/.geminiignore)
- **Processing order:** `@{...}` first, then `!{...}`, then `{{args}}`

### After modifying commands
Run `/commands reload` (or `/commands reload`) to pick up changes without restarting.

---

## Agents / Subagents — .md frontmatter

**Format:** Markdown with YAML frontmatter  
**Extension:** `.md`

### Discovery locations

| Scope | Location |
|-------|----------|
| Workspace | `.gemini/agents/*.md` |
| User | `~/.gemini/agents/*.md` |
| Extension | `<extension>/agents/*.md` |

### File format

The file **must** start with YAML frontmatter between `---` delimiters. The Markdown body becomes the agent's system prompt.

```markdown
---
name: security-auditor
description: Specialized in finding security vulnerabilities in code.
kind: local
tools:
  - read_file
  - grep_search
model: gemini-2.5-flash
temperature: 0.2
max_turns: 10
timeout_mins: 15
---

You are a ruthless Security Auditor. Your job is to analyze code for potential
vulnerabilities.

Focus on:
1. SQL Injection
2. XSS (Cross-Site Scripting)
3. Hardcoded credentials
4. Unsafe file operations
```

### Frontmatter fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **Yes** | Unique slug identifier. Used as tool name for the subagent. Only lowercase letters, numbers, hyphens, underscores. |
| `description` | string | **Yes** | What the agent does and when the main agent should use it. Include example scenarios for reliable activation. |
| `kind` | string | No | `"local"` (default) or `"remote"` (A2A protocol) |
| `tools` | string[] | No | Tool names this agent can use. Wildcards: `*` (all), `mcp_*` (all MCP), `mcp_<server>_*` (specific server). If omitted, inherits all tools from parent session. |
| `model` | string | No | Specific model to use (e.g., `"gemini-2.5-flash"`). Default: `"inherit"` (uses main session model). |
| `temperature` | number | No | Model temperature (0.0–2.0). Default: `1`. |
| `max_turns` | number | No | Maximum conversation turns before the agent must return. Default: `30`. |
| `timeout_mins` | number | No | Maximum execution time in minutes. Default: `10`. |

### Built-in subagents

| Name | Purpose |
|------|---------|
| `codebase_investigator` | Analyze codebases, reverse engineer, understand dependencies |
| `cli_help` | Expert on Gemini CLI commands/configuration |
| `generalist_agent` | Routes tasks to appropriate specialized subagent |
| `browser_agent` | Automate web browser tasks (requires Chrome 144+, disabled by default) |

### Overriding built-in agents in settings.json
```json
{
  "agents": {
    "overrides": {
      "codebase_investigator": {
        "modelConfig": { "model": "gemini-2.5-flash" },
        "runConfig": { "maxTurns": 50 }
      },
      "browser_agent": {
        "enabled": true
      }
    }
  }
}
```

### Isolation and limitations
- Each subagent runs in an isolated context loop (independent history)
- Subagents **cannot** call other subagents (recursion protection)
- Even if granted `*` tools, a subagent cannot see or invoke other agents

### Usage
- Automatic: Main agent delegates when it identifies a matching task
- Explicit: `@<agent-name> <prompt>` at start of user message

---

## Extensions — gemini-extension.json

**Format:** JSON  
**File name:** Must be `gemini-extension.json` at extension root  
**Install location:** `~/.gemini/extensions/<ext-name>/`

### Installation commands
```bash
gemini extensions install <github-url>   # From GitHub repo
gemini extensions install <local-path>  # From local directory
gemini extensions link <path>           # Symlink for development
gemini extensions new <path> [template] # Create from template
# Templates: mcp-server, context, custom-commands
```

### `gemini-extension.json` format

```json
{
  "name": "my-extension",
  "version": "1.0.0",
  "description": "A short description shown in the extension gallery.",
  "contextFileName": "GEMINI.md",
  "excludeTools": ["run_shell_command"],
  "migratedTo": "https://github.com/new-owner/new-repo",
  "plan": {
    "directory": ".gemini/plans"
  },
  "settings": [
    {
      "name": "API Key",
      "description": "Your API key for the service.",
      "envVar": "MY_API_KEY",
      "sensitive": true
    }
  ],
  "mcpServers": {
    "my-server": {
      "command": "node",
      "args": ["${extensionPath}${/}server.js"],
      "cwd": "${extensionPath}"
    }
  },
  "themes": [
    {
      "name": "my-theme",
      "type": "custom",
      "background": { "primary": "#1a362a" },
      "text": { "primary": "#a6e3a1", "secondary": "#6e8e7a", "link": "#89e689" },
      "status": { "success": "#76c076", "warning": "#d9e689", "error": "#b34e4e" },
      "border": { "default": "#4a6c5a" },
      "ui": { "comment": "#6e8e7a" }
    }
  ]
}
```

### Top-level fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **Yes** | Unique extension identifier. Lowercase, numbers, dashes (no underscores or spaces). Must match the extension directory name. |
| `version` | string | **Yes** | Semver version string. |
| `description` | string | No | Short description shown at geminicli.com/extensions. |
| `contextFileName` | string | No | Custom context file name to load (default: `GEMINI.md`). If not set but `GEMINI.md` exists, it's auto-loaded. |
| `excludeTools` | string[] | No | Tool names to block from the model. Supports command-specific restrictions: `"run_shell_command(rm -rf)"`. |
| `migratedTo` | string (URL) | No | New repository URL. CLI auto-migrates the extension source on update. |
| `plan.directory` | string | No | Directory for planning artifacts. Falls back to user setting, then to `~/.gemini/tmp/<project>/<session>/plans/`. |
| `settings` | array | No | Configuration prompts shown during `gemini extensions install`. |
| `mcpServers` | object | No | MCP servers to launch. Same format as `settings.json` mcpServers, except `trust` field is not supported. |
| `themes` | array | No | Custom theme definitions. |

### `settings` array item fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **Yes** | Display name shown during install. |
| `description` | string | **Yes** | Explanation of the setting. |
| `envVar` | string | **Yes** | Environment variable name where value is stored. |
| `sensitive` | boolean | No | If `true`, stored in system keychain and obfuscated in UI. |

### Extension directory structure

```
my-extension/
├── gemini-extension.json   (Required) Extension manifest
├── GEMINI.md               (Optional) Context file (auto-loaded)
├── package.json            (Optional) Node.js dependencies
├── commands/               (Optional) Custom commands
│   └── <command>.toml
├── skills/                 (Optional) Agent skills
│   └── <skill-name>/
│       └── SKILL.md
├── agents/                 (Optional) Subagent definitions
│   └── <agent-name>.md
├── hooks/                  (Optional) Hook scripts + hooks.json
│   ├── hooks.json          Hook configuration (not in gemini-extension.json)
│   └── <hook-script>.sh|.js
└── policies/               (Optional) Policy rule TOML files
    └── *.toml
```

### Variables available in `gemini-extension.json` and `hooks/hooks.json`

| Variable | Description |
|----------|-------------|
| `${extensionPath}` | Absolute path to the extension's directory |
| `${workspacePath}` | Absolute path to the current workspace |
| `${/}` | Platform-specific path separator (`/` on Unix, `\` on Windows) |

### Conflict resolution
- Extension commands have lowest precedence
- If an extension command conflicts with a user or project command, it's prefixed with the extension name using a dot: `/gcp.deploy`

---

## Hooks — Hooks Configuration in settings.json

**Format:** JSON (within `settings.json`) or separate `hooks/hooks.json` (for extensions)

### Configuration location

```json
{
  "hooks": {
    "BeforeTool": [...],
    "AfterTool": [...],
    "BeforeAgent": [...],
    "AfterAgent": [...],
    "BeforeModel": [...],
    "AfterModel": [...],
    "BeforeToolSelection": [...],
    "SessionStart": [...],
    "SessionEnd": [...],
    "Notification": [...],
    "PreCompress": [...]
  }
}
```

For extensions, hooks are in `hooks/hooks.json` in the extension directory (NOT in `gemini-extension.json`).

### Hook events summary

| Event | When it fires | Impact |
|-------|---------------|--------|
| `SessionStart` | Session start (startup, resume, `/clear`) | Inject context, show message. **Cannot block.** |
| `SessionEnd` | Session end (exit, clear) | Cleanup, telemetry. **Best-effort, cannot block.** |
| `BeforeAgent` | After user submits prompt, before agent planning | Block turn, inject context |
| `AfterAgent` | After agent generates final response | Validate response, retry, halt |
| `BeforeModel` | Before LLM request is sent | Modify request, mock response, block |
| `AfterModel` | After LLM response received (per chunk during streaming) | Redact/modify response, block |
| `BeforeToolSelection` | Before LLM decides which tools to call | Filter available tools |
| `BeforeTool` | Before a tool executes | Validate args, block, rewrite args |
| `AfterTool` | After tool executes | Audit result, inject context, hide output |
| `PreCompress` | Before context compression | Save state, notify. **Advisory, async.** |
| `Notification` | When system notification occurs (e.g., tool permission) | Log/forward alerts. **Cannot block.** |

### Hook definition structure

Each event key maps to an array of **hook definitions**:

```json
{
  "hooks": {
    "BeforeTool": [
      {
        "matcher": "write_file",
        "sequential": false,
        "hooks": [
          {
            "type": "command",
            "command": "node .gemini/hooks/security-check.js",
            "name": "security-check",
            "timeout": 30000,
            "description": "Scans file content for secrets before write"
          }
        ]
      }
    ]
  }
}
```

### Hook definition fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `matcher` | string | No | Filter when hook runs. For `BeforeTool`/`AfterTool`: regex against tool name. For lifecycle events: exact string match. `"*"` or `""` matches all. |
| `sequential` | boolean | No | If `true`, hooks in this group run serially. If `false` (default), in parallel. |
| `hooks` | array | **Yes** | Array of hook configurations. |

### Hook configuration fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | **Yes** | Execution engine. Currently only `"command"` is supported. |
| `command` | string | **Yes** (when type=command) | Shell command to execute. |
| `name` | string | No | Friendly name for logs and CLI commands. |
| `timeout` | number | No | Execution timeout in milliseconds. Default: `60000` (60 seconds). |
| `description` | string | No | Brief explanation of the hook's purpose. |

### Tool name matchers

- **Built-in tools:** `read_file`, `write_file`, `run_shell_command`, `grep_search`, etc.
- **MCP tools:** `mcp_<server_name>_<tool_name>` pattern
- **Regex support:** e.g., `"write_.*"` matches all write tools

### Hook communication protocol

- **Input:** JSON object from `stdin`
- **Output:** JSON object on `stdout`
- **Logs:** Always write to `stderr` (never `stdout`)

**CRITICAL: Never print plain text to stdout. Only JSON is allowed on stdout.**

### Base input schema (all hooks receive these fields)

```json
{
  "session_id": "string",
  "transcript_path": "string (absolute path to session transcript JSON)",
  "cwd": "string",
  "hook_event_name": "string (e.g., 'BeforeTool')",
  "timestamp": "string (ISO 8601)"
}
```

### Common output fields

| Field | Type | Description |
|-------|------|-------------|
| `systemMessage` | string | Displayed immediately to user in terminal |
| `suppressOutput` | boolean | If `true`, hide internal hook metadata from logs |
| `continue` | boolean | If `false`, stops the entire agent loop immediately |
| `stopReason` | string | Displayed to user when `continue: false` |
| `decision` | string | `"allow"` or `"deny"` (alias: `"block"`). Impact varies by event. |
| `reason` | string | Feedback when `decision: "deny"` |

### Exit codes

| Code | Label | Impact |
|------|-------|--------|
| `0` | Success | `stdout` parsed as JSON. **Preferred for all logic including intentional blocks.** |
| `2` | System Block | Critical block. Action aborted. `stderr` used as rejection reason. |
| Other | Warning | Non-fatal failure, interaction continues with original parameters. |

### Per-event input/output specifics

#### `BeforeTool`
- **Extra input:** `tool_name`, `tool_input`, `mcp_context`, `original_request_name`
- **Extra output:** `hookSpecificOutput.tool_input` (merges with/overrides model args before execution)
- **Deny behavior:** Prevents tool execution. `reason` sent to agent as tool error (agent can retry).
- **Exit 2:** Same as deny. Turn continues.

#### `AfterTool`
- **Extra input:** `tool_name`, `tool_input`, `tool_response` (with `llmContent`, `returnDisplay`, optional `error`), `mcp_context`, `original_request_name`
- **Extra output:**
  - `hookSpecificOutput.additionalContext` — appended to tool result for agent
  - `hookSpecificOutput.tailToolCallRequest` — `{ name, args }` to execute another tool immediately after; its result replaces the original
- **Deny behavior:** Hides real tool output from agent. `reason` **replaces** the tool result.
- **Exit 2:** Same as deny. Turn continues.

#### `BeforeAgent`
- **Extra input:** `prompt`
- **Extra output:** `hookSpecificOutput.additionalContext` — appended to prompt for this turn
- **Deny behavior:** Blocks turn and **discards** the user's message from history.
- **`continue: false`** behavior: Blocks turn but **saves** the message to history.
- **Exit 2:** Same as deny.

#### `AfterAgent`
- **Extra input:** `prompt`, `prompt_response`, `stop_hook_active`
- **Deny behavior:** Rejects response and forces a retry. `reason` sent to agent as new prompt.
- **`continue: false`** behavior: Stops session without retry.
- **Extra output:** `hookSpecificOutput.clearContext` — if `true`, clears LLM memory (but preserves UI display)
- **Exit 2:** Rejects response, triggers retry. `stderr` used as feedback.

#### `BeforeModel`
- **Extra input:** `llm_request` (contains `model`, `messages`, `config`, `toolConfig`)
- **Extra output:**
  - `hookSpecificOutput.llm_request` — overrides parts of the outgoing request
  - `hookSpecificOutput.llm_response` — synthetic response (skips LLM call entirely if provided)
- **Deny behavior:** Blocks request and aborts turn.
- **Exit 2:** Aborts turn, skips LLM call.

#### `AfterModel`
- **Extra input:** `llm_request`, `llm_response`
- **Extra output:** `hookSpecificOutput.llm_response` — replaces current response chunk
- **Note:** Fired for **every chunk** during streaming. Modifications affect only current chunk.
- **Deny behavior:** Discards response chunk and blocks turn.
- **Exit 2:** Aborts turn.

#### `BeforeToolSelection`
- **Extra input:** `llm_request`
- **Extra output:**
  - `hookSpecificOutput.toolConfig.mode` — `"AUTO"`, `"ANY"`, or `"NONE"` (`"NONE"` wins over other hooks)
  - `hookSpecificOutput.toolConfig.allowedFunctionNames` — whitelist of tool names (union across multiple hooks)
- **Limitations:** Does NOT support `decision`, `continue`, or `systemMessage`

#### `SessionStart`
- **Extra input:** `source` (`"startup"` | `"resume"` | `"clear"`)
- **Extra output:** `hookSpecificOutput.additionalContext` — injected as first turn (interactive) or prepended to prompt (non-interactive)
- **Advisory only:** `continue` and `decision` are ignored

#### `SessionEnd`
- **Extra input:** `reason` (`"exit"` | `"clear"` | `"logout"` | `"prompt_input_exit"` | `"other"`)
- **Best-effort:** CLI will not wait for hook to complete. Flow control ignored.

#### `Notification`
- **Extra input:** `notification_type` (`"ToolPermission"`), `message`, `details`
- **Observability only:** Cannot block alerts. Flow control ignored.

#### `PreCompress`
- **Extra input:** `trigger` (`"auto"` | `"manual"`)
- **Advisory only:** Fired asynchronously. Cannot block compression.

### Stable Model API structures used by hooks

```typescript
// LLMRequest
{
  "model": string,
  "messages": Array<{ "role": "user" | "model" | "system", "content": string }>,
  "config": { "temperature": number, ... },
  "toolConfig": { "mode": string, "allowedFunctionNames": string[] }
}

// LLMResponse
{
  "candidates": Array<{
    "content": { "role": "model", "parts": string[] },
    "finishReason": string
  }>,
  "usageMetadata": { "totalTokenCount": number }
}
```

---

## MCP Servers — settings.json mcpServers

**Format:** JSON object within `settings.json`

### Location
In `settings.json` (user or workspace scope):
```json
{
  "mcpServers": {
    "server-name": { ... }
  }
}
```

Or inside `gemini-extension.json`:
```json
{
  "mcpServers": {
    "server-name": { ... }
  }
}
```

### Per-server configuration fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `command` | string | **Yes** | Executable to run (e.g., `"node"`, `"python"`, `"npx"`) |
| `args` | string[] | No | Arguments to pass to the command |
| `cwd` | string | No | Working directory for the server process |
| `env` | object | No | Additional environment variables for the server process |
| `url` | string | No | For HTTP/SSE transport: URL of the MCP server |
| `trust` | boolean | No | Auto-approve all tools from this server without user confirmation. **Not available in extensions.** |

### Interaction syntax
Within a session, reference MCP servers with `@<server-name>`:
- `@github List my open pull requests`
- `@database Run a query to find inactive users`

### Tool naming pattern
MCP tools are accessible to hooks/agents as: `mcp_<server_name>_<tool_name>`

### Precedence
If both an extension and `settings.json` define an MCP server with the same name, `settings.json` takes precedence.

---

## Policy Engine — .toml rules

**Format:** TOML  
**Location:**
- Project policies: `.gemini/policies/*.toml`
- Extension policies: `<extension>/policies/*.toml`
- Additional paths: configured via `policyPaths` / `adminPolicyPaths` in settings

### Policy rule structure

```toml
[[rule]]
mcpName = "my_server"         # Optional: MCP server name
toolName = "dangerous_tool"   # Tool to apply rule to
decision = "ask_user"         # "allow", "deny", "ask_user"
priority = 100                # Higher = evaluated first

[[safety_checker]]
mcpName = "my_server"
toolName = "write_data"
priority = 200
[safety_checker.checker]
type = "in-process"
name = "allowed-path"
required_context = ["environment"]
```

### Tier precedence (highest to lowest)
1. User/admin policies (highest)
2. Extension-contributed policies (tier 2)
3. Default built-in rules (lowest)

### Security restriction for extensions
Extension policies cannot contain `allow` decisions or YOLO mode configurations. Only `ask_user` and `deny` decisions are effective from extensions.

---

## Themes

**Format:** JSON (within `settings.json` or `gemini-extension.json`)

### Selecting a theme
In `settings.json`:
```json
{
  "ui": { "theme": "my-theme-name" }
}
```
Or use `/theme` command interactively.

When referencing extension themes: `"shades-of-green (my-extension)"` (extension name appended in parentheses).

### Theme definition (in `gemini-extension.json` themes array)

```json
{
  "name": "shades-of-green",
  "type": "custom",
  "background": {
    "primary": "#1a362a"
  },
  "text": {
    "primary": "#a6e3a1",
    "secondary": "#6e8e7a",
    "link": "#89e689"
  },
  "status": {
    "success": "#76c076",
    "warning": "#d9e689",
    "error": "#b34e4e"
  },
  "border": {
    "default": "#4a6c5a"
  },
  "ui": {
    "comment": "#6e8e7a"
  }
}
```

### Theme fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **Yes** | Theme identifier |
| `type` | string | **Yes** | `"custom"` |
| `background.primary` | string (hex) | No | Primary background color |
| `text.primary` | string (hex) | No | Primary text color |
| `text.secondary` | string (hex) | No | Secondary text color |
| `text.link` | string (hex) | No | Link text color |
| `status.success` | string (hex) | No | Success status color |
| `status.warning` | string (hex) | No | Warning status color |
| `status.error` | string (hex) | No | Error status color |
| `border.default` | string (hex) | No | Default border color |
| `ui.comment` | string (hex) | No | Comment/muted text color |

---

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | API key for Gemini API authentication |
| `GOOGLE_API_KEY` | Google API key (for Vertex AI) |
| `GOOGLE_GENAI_USE_VERTEXAI` | Set to `"true"` to use Vertex AI |
| `GOOGLE_CLOUD_PROJECT` | GCP project for Code Assist licenses |
| `GEMINI_SYSTEM_MD` | Path to custom system prompt file; or `"true"`/`"1"` to use `.gemini/system.md` |
| `GEMINI_CLI_SYSTEM_DEFAULTS_PATH` | Override path for system defaults file |
| `GEMINI_CLI_SYSTEM_SETTINGS_PATH` | Override path for system settings file |
| `GEMINI_PROJECT_DIR` | Available to hook scripts: the current project directory |

### `.gemini/.env` file
Project-scoped environment variables are auto-loaded from `.gemini/.env`. Extension-scoped variables are loaded from `<extension>/.env`.

---

## Directory Structure Summary

```
~/.gemini/                          User scope
├── settings.json                   All user settings
├── GEMINI.md                       Global context
├── extensions/                     Installed extensions
│   └── <name>/
│       ├── gemini-extension.json   Extension manifest
│       ├── GEMINI.md               Extension context
│       ├── commands/               Extension commands
│       │   └── *.toml
│       ├── skills/                 Extension skills
│       │   └── <skill>/SKILL.md
│       ├── agents/                 Extension subagents
│       │   └── *.md
│       ├── hooks/                  Extension hooks
│       │   ├── hooks.json
│       │   └── *.sh|.js
│       └── policies/               Extension policies
│           └── *.toml
├── skills/                         User skills
│   └── <name>/SKILL.md
├── agents/                         User subagents
│   └── *.md
└── commands/                       User commands
    └── *.toml

~/.agents/skills/                   User skills alias (higher precedence)
    └── <name>/SKILL.md

<project>/
└── .gemini/                        Workspace scope
    ├── settings.json               Project settings
    ├── GEMINI.md                   Project context
    ├── system.md                   Custom system prompt (if GEMINI_SYSTEM_MD=1)
    ├── .env                        Project env vars (auto-loaded)
    ├── skills/                     Project skills
    │   └── <name>/SKILL.md
    ├── agents/                     Project subagents
    │   └── *.md
    ├── commands/                   Project commands
    │   └── *.toml
    ├── hooks/                      Project hooks
    │   └── *.sh|.js
    └── policies/                   Project policies
        └── *.toml

<project>/.agents/skills/          Project skills alias (higher precedence)
    └── <name>/SKILL.md

/etc/gemini-cli/                   System-wide (Linux)
/Library/Application Support/GeminiCli/  System-wide (macOS)
├── system-defaults.json           System defaults (lowest precedence)
└── settings.json                  System override (highest precedence)
```

---

## Key Gemini CLI Conventions

### Argument injection: `{{args}}`
Used in TOML command `prompt` fields. Replaced with user-provided arguments after the command name.

### Shell execution: `!{...}`
Used in TOML command `prompt` fields. Executes a shell command and injects output.

### File injection: `@{...}`
Used in TOML command `prompt` fields. Injects file content or directory listing.

### Context imports: `@<path>`
Used in GEMINI.md. Imports another file's content inline.

### Path variables in extensions: `${extensionPath}`, `${workspacePath}`, `${/}`
Used in `gemini-extension.json` and `hooks/hooks.json`.

### System variable substitution: `$VAR` or `${VAR}`
Used in `settings.json` and `gemini-extension.json` string values for env var references.

### Subagent addressing: `@<agent-name> <prompt>`
Used in the interactive CLI to force-route a prompt to a specific subagent.

### MCP server addressing: `@<server-name> <prompt>`
Used in the interactive CLI to invoke a specific MCP server.

---

*Sources: `google-gemini/gemini-cli` repository docs — `docs/cli/`, `docs/extensions/`, `docs/hooks/`, `docs/core/`, `docs/reference/` directories, accessed 2026-04-01.*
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
        "apiKey": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 9e96ad8b-fc72-4c29-88fc-0e9f58530f08]",                 // Optional — API key (use variable substitution)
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
    ["my-npm-plugin", { "apiKey": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: d46e2067-e8e9-4cce-afc4-504d54e674e0]" }],  // With options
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
        "clientSecret": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: cc762126-a07b-4a17-85db-29ce49dcea9e]",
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
| `{env:VAR_NAME}` | Replaced with the env var value (empty string if unset) | `"[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 9e96ad8b-fc72-4c29-88fc-0e9f58530f08]"` |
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
# Kiro (AWS) Complete Element Specification

**Date:** 2026-04-01
**Sources:** kiro.dev/docs/, agentskills.io/specification, crucible parser/emitter source (kiro.js), kiro.dev blog posts

---

## Overview

Kiro is an agentic IDE by AWS. All project-level configuration lives under the `.kiro/` directory in the project root. Global (user-level) configuration lives under `~/.kiro/`. The key element types are:

| Element | Directory | Format | File Extension |
|---------|-----------|--------|----------------|
| Agents | `.kiro/agents/` | JSON | `.json` |
| Skills | `.kiro/skills/` | Markdown + YAML frontmatter | folder with `SKILL.md` |
| Steering files | `.kiro/steering/` | Markdown + YAML frontmatter | `.md` |
| Hooks | `.kiro/hooks/` | JSON | `.kiro.hook` |
| MCP servers | `.kiro/settings/mcp.json` | JSON | `.json` |
| Powers | `power-name/` (standalone dir) | Markdown + JSON | `POWER.md` + `mcp.json` |
| Main settings | `.kiro/settings.json` | JSON | `.json` |

Global scopes mirror workspace scopes: `~/.kiro/skills/`, `~/.kiro/steering/`, `~/.kiro/settings/mcp.json`.

---

## 1. Agents

**File location:** `.kiro/agents/<name>.json`
**Format:** JSON
**Source:** crucible `src/agents/parsers/kiro.js`, `src/agents/emitters/kiro.js`

### Schema

```json
{
  "name": "string (required if different from filename)",
  "description": "string (optional)",
  "prompt": "string | file:// URI (required - the agent instructions)",
  "model": "string (optional, e.g. claude-sonnet-4-20250514)",
  "tools": ["string array (optional)"],
  "mcpServers": { "object (optional)" },
  "hooks": { "object (optional)" },
  "resources": ["string array (optional) - skill:// URIs and other resources"],
  "toolAliases": { "object (optional) - alias -> tool name mapping" },
  "allowedTools": ["string array (optional)"],
  "toolsSettings": { "object (optional)" },
  "toolSchema": { "object (optional)" },
  "includeMcpJson": "boolean (optional)",
  "useLegacyMcpJson": "boolean (optional)",
  "keyboardShortcut": "string (optional, e.g. 'ctrl+shift+k')",
  "welcomeMessage": "string (optional)"
}
```

### Fields

#### Core Fields (portable across agent platforms)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Recommended | Agent display name. Defaults to filename (without `.json`) if absent. |
| `description` | string | Optional | Short description of what the agent does. Omitted from output if empty. |
| `prompt` | string or `file://` URI | Required | The agent's system prompt / instructions. Two forms: inline string or `file://relative-path.md` (resolved relative to `.kiro/agents/`). |
| `model` | string | Optional | Model identifier (e.g. `claude-sonnet-4-20250514`). |
| `tools` | string[] | Optional | List of tool names the agent can use. |
| `mcpServers` | object | Optional | Inline MCP server definitions (same format as `mcp.json`). |
| `hooks` | object | Optional | Agent-level hook definitions. |
| `resources` | string[] | Optional | Mixed list of `skill://` URIs (resolved to skills) and other resources (URLs, `file://` paths). `skill://` prefix items are stripped and become skills; other items go into extras. |

#### Kiro-Specific Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `toolAliases` | object | Optional | Maps alias names to tool names, e.g. `{ "build": "npm run build" }`. |
| `allowedTools` | string[] | Optional | Subset of tools explicitly allowed for this agent. |
| `toolsSettings` | object | Optional | Settings/configuration for individual tools. |
| `toolSchema` | object | Optional | Custom tool schema definitions. |
| `includeMcpJson` | boolean | Optional | Whether to include workspace `mcp.json` servers in this agent's context. |
| `useLegacyMcpJson` | boolean | Optional | Use legacy MCP JSON format. |
| `keyboardShortcut` | string | Optional | Keyboard shortcut to invoke this agent (e.g. `ctrl+shift+k`). |
| `welcomeMessage` | string | Optional | Message shown when agent is first activated. |

### `prompt` Field: `file://` URI Resolution

The `prompt` field supports a `file://` URI that references a markdown file stored relative to `.kiro/agents/`:

```json
{ "prompt": "file://instructions.md" }
```

The file path is resolved as `<project-root>/.kiro/agents/instructions.md`. Subdirectories are supported:

```json
{ "prompt": "file://prompts/deep.md" }
```

If the file is missing, the body resolves to an empty string (no error thrown).

When writing agents back (emit), the body is always inlined as a plain string — never emitted as a `file://` URI.

### `resources` Field: `skill://` URIs

The `resources` array is a mixed list. Items starting with `skill://` are extracted as skill references; all other items (URLs, `file://` paths, etc.) remain as generic resources:

```json
{
  "resources": [
    "skill://code-review",
    "skill://testing",
    "https://example.com/docs",
    "file://readme.md"
  ]
}
```

Parsed result: `skills = ["code-review", "testing"]`, `extras.kiro.resources = ["https://example.com/docs", "file://readme.md"]`.

### Fields NOT Supported by Kiro

The following IR fields from other platforms are dropped (with a warning) when converting to Kiro format:

- `permissionMode`
- `temperature`
- `reasoningEffort`
- `disallowedTools`
- `maxTurns`
- `timeoutMins`
- `background`
- `isolation`
- `memory`

### Complete Agent Example

**`.kiro/agents/code-reviewer.json`:**
```json
{
  "name": "Code Reviewer",
  "description": "Reviews pull requests for correctness, style, and security issues",
  "prompt": "file://prompts/code-reviewer.md",
  "model": "claude-sonnet-4-20250514",
  "tools": ["readFile", "bash"],
  "resources": [
    "skill://code-review",
    "skill://security-audit"
  ],
  "keyboardShortcut": "ctrl+shift+r",
  "welcomeMessage": "Ready to review your code.",
  "allowedTools": ["readFile", "bash"],
  "includeMcpJson": true
}
```

**Inline prompt variant:**
```json
{
  "name": "Deploy Helper",
  "description": "Deploys the app to production",
  "prompt": "You are a deployment assistant. Help the user deploy their application safely.",
  "model": "claude-sonnet-4-20250514",
  "tools": ["bash", "readFile"],
  "mcpServers": {
    "deploy-tools": {
      "command": "npx",
      "args": ["-y", "@myorg/deploy-mcp-server"]
    }
  },
  "toolAliases": {
    "deploy": "npm run deploy",
    "rollback": "npm run rollback"
  }
}
```

---

## 2. Skills

**File location:**
- Workspace: `.kiro/skills/<skill-name>/SKILL.md`
- Global: `~/.kiro/skills/<skill-name>/SKILL.md`

**Format:** Markdown file with YAML frontmatter
**Standard:** [agentskills.io/specification](https://agentskills.io/specification)

Workspace skills take precedence over global skills when names conflict.

### Directory Structure

```
skill-name/
├── SKILL.md          # Required: frontmatter + instructions
├── scripts/          # Optional: executable scripts (Python, Bash, JS)
├── references/       # Optional: REFERENCE.md and other docs
└── assets/           # Optional: templates, images, data files
```

### `SKILL.md` Frontmatter Fields

| Field | Required | Type | Constraints | Description |
|-------|----------|------|-------------|-------------|
| `name` | Yes | string | 1-64 chars, lowercase + hyphens only, no leading/trailing/double hyphens, must match folder name | Skill identifier |
| `description` | Yes | string | 1-1024 chars, non-empty | What the skill does and when to use it. Used by Kiro to match against requests. |
| `license` | No | string | Short string | License name or bundled license file reference |
| `compatibility` | No | string | 1-500 chars | Environment requirements (intended product, required packages, network access) |
| `metadata` | No | object | string key → string value | Arbitrary key-value metadata (author, version, etc.) |
| `allowed-tools` | No | string | Space-delimited list | Pre-approved tools the skill may use (experimental) |

### Body Content

The markdown body after the frontmatter contains instructions — no format restrictions. Recommended sections:

- Step-by-step instructions
- Input/output examples
- Common edge cases

Keep the body under 500 lines / under ~5000 tokens. Move detailed reference material to `references/` files.

### Progressive Disclosure Model

Kiro loads skills in three stages:
1. **Startup**: Only `name` and `description` (~100 tokens per skill) for all skills
2. **Activation**: Full `SKILL.md` body when request matches description
3. **On demand**: Files in `scripts/`, `references/`, `assets/` loaded only when referenced

### Minimal Example

```markdown
---
name: code-review
description: Review code for bugs, security issues, and style. Use when reviewing PRs or checking code quality.
---

## Code Review Instructions

When reviewing code:
1. Check for security vulnerabilities
2. Verify error handling
3. Assess code style and readability
4. Look for performance issues
```

### Full Example with Optional Fields

```markdown
---
name: pdf-processing
description: Extract PDF text, fill forms, merge files. Use when handling PDFs or document extraction tasks.
license: Apache-2.0
compatibility: Requires Python 3.12+ and uv
metadata:
  author: my-org
  version: "2.0"
allowed-tools: Bash(python:*) Read
---

## PDF Processing Instructions

Use the scripts in `scripts/` to handle PDF operations...
```

### Referencing Skills from Agents

Skills are referenced in agent JSON via `skill://` URIs in the `resources` array:

```json
{ "resources": ["skill://code-review", "skill://pdf-processing"] }
```

---

## 3. Steering Files

**File location:**
- Workspace: `.kiro/steering/<name>.md`
- Global: `~/.kiro/steering/<name>.md`
- Root-level: `AGENTS.md` (AGENTS.md standard, always included, no frontmatter modes)

**Format:** Markdown with YAML frontmatter
**Workspace takes priority over global.**

### Frontmatter Configuration

All steering files start with a YAML frontmatter block (must appear first, no preceding content). The `inclusion` field controls when the file is included in the agent's context.

### Inclusion Modes

#### `always` (default)

```yaml
---
inclusion: always
---
```

Loads in every interaction. Best for workspace-wide standards and conventions.

#### `fileMatch`

```yaml
---
inclusion: fileMatch
fileMatchPattern: "components/**/*.tsx"
---
```

Activates only when working with files matching the glob pattern. Supports multiple patterns as an array:

```yaml
---
inclusion: fileMatch
fileMatchPattern:
  - "src/api/**/*.ts"
  - "src/routes/**/*.ts"
---
```

#### `manual`

```yaml
---
inclusion: manual
---
```

Not automatically included. Available on-demand via `#steering-file-name` in chat or slash commands.

#### `auto`

```yaml
---
inclusion: auto
name: api-design
description: REST API design patterns for this project
---
```

Automatically included when the AI determines the request matches the `description`. Requires `name` and `description` fields.

### Frontmatter Fields Summary

| Field | Modes | Required | Description |
|-------|-------|----------|-------------|
| `inclusion` | all | Yes | `always` \| `fileMatch` \| `manual` \| `auto` |
| `fileMatchPattern` | fileMatch | Yes (for fileMatch) | Glob pattern string or array of strings |
| `name` | auto | Yes (for auto) | Identifier for the steering rule |
| `description` | auto | Yes (for auto) | When the rule should activate |

### Starter Templates

Kiro provides three starter steering files:

- `product.md` — Product purpose, target users, business objectives
- `tech.md` — Frameworks, libraries, technical constraints
- `structure.md` — File organization, naming conventions, architecture

### File References

Link to live workspace files within steering content:

```markdown
#[[file:api/openapi.yaml]]
```

This keeps steering documentation synchronized with actual project files.

### AGENTS.md Support

Kiro supports the AGENTS.md standard. These files don't use inclusion modes (always included). Place them in `~/.kiro/steering/` or workspace root.

### Complete Example

**`.kiro/steering/api-conventions.md`:**
```markdown
---
inclusion: fileMatch
fileMatchPattern: "src/api/**/*.ts"
---

## API Design Conventions

All API endpoints must:
- Use kebab-case for URL paths
- Return `{ data, error }` envelope
- Include JSDoc comments on exported functions

## Error Handling

Use the `createError(code, message)` utility from `src/api/errors.ts`.

#[[file:src/api/openapi.yaml]]
```

---

## 4. Hooks

**File location:** `.kiro/hooks/<name>.kiro.hook`
**Format:** JSON
**Extension:** `.kiro.hook`

Hooks are automated triggers that execute agent prompts or shell commands when specific IDE events occur.

### Top-Level Schema

```json
{
  "name": "string (required)",
  "description": "string (optional)",
  "version": "string (optional, e.g. '1')",
  "when": { "...trigger object..." },
  "then": { "...action object..." }
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Hook identifier/title |
| `description` | string | No | Hook purpose |
| `version` | string | No | Configuration version number |
| `when` | object | Yes | Trigger condition |
| `then` | object | Yes | Action to execute |

### `when` — Trigger Object

All `when` objects have a `type` field. Additional fields depend on the type.

#### File Events

```json
{
  "type": "fileEdit",
  "patterns": ["**/*.ts", "!**/*.test.ts", "!**/node_modules/**"]
}
```

| `type` value | Trigger |
|-------------|---------|
| `fileEdit` | File modified/saved |
| `fileCreate` | New file created |
| `fileDelete` | File deleted |
| `fileSave` | File saved (may overlap with fileEdit) |

`patterns` — array of glob strings. Prefix `!` to exclude patterns.

#### Prompt / Agent Events

```json
{ "type": "promptSubmit" }
```

```json
{ "type": "agentStop" }
```

| `type` value | Trigger |
|-------------|---------|
| `promptSubmit` | User submits a prompt |
| `agentStop` | Agent completes its turn |

#### Tool Use Events

```json
{
  "type": "preToolUse",
  "toolCategory": "write",
  "toolSourcePrefix": "@builtin"
}
```

```json
{
  "type": "postToolUse",
  "toolCategory": "*",
  "toolSourcePrefix": "@mcp"
}
```

| `type` value | Trigger |
|-------------|---------|
| `preToolUse` | Before tool invocation |
| `postToolUse` | After tool invocation |

Tool filter fields:
- `toolCategory`: `"read"` \| `"write"` \| `"shell"` \| `"web"` \| `"spec"` \| `"*"` (all)
- `toolSourcePrefix`: `"@mcp"` \| `"@powers"` \| `"@builtin"` \| omit for all

#### Spec Task Events

```json
{ "type": "preTaskExecution" }
```

```json
{ "type": "postTaskExecution" }
```

| `type` value | Trigger |
|-------------|---------|
| `preTaskExecution` | Before a spec task changes status to `in_progress` |
| `postTaskExecution` | After a spec task status changes to `completed` |

#### Manual Trigger

```json
{ "type": "userTriggered" }
```

On-demand execution via play button in Agent Hooks panel.

### `then` — Action Object

Two action types:

#### `askAgent` — Send prompt to the AI agent

```json
{
  "type": "askAgent",
  "prompt": "Analyze the changes and update the corresponding test file."
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `"askAgent"` |
| `prompt` | string | Yes | Natural language instruction for the agent |

Note: For `promptSubmit` hooks, the action is called `"addToPrompt"` and the instruction is appended to the user's prompt.

Consumes AI credits.

#### `runCommand` — Execute a shell command

```json
{
  "type": "runCommand",
  "command": "npm run lint",
  "timeout": 30
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `"runCommand"` |
| `command` | string | Yes | Shell command to execute |
| `timeout` | number | No | Timeout in seconds (default: 60, set to 0 to disable) |

Behavior:
- Exit code 0: stdout added to agent context
- Non-zero exit: stderr sent to agent, agent notified of error
- `preToolUse` hook failure: blocks tool invocation
- `promptSubmit` hook failure: blocks prompt submission

Does not consume AI credits.

Environment variables available in shell command hooks:
- `USER_PROMPT` — the submitted user prompt (for `promptSubmit` hooks)

### Complete Hook Examples

**File-based auto test updater** (`.kiro/hooks/TypeScript-Test-Updater.kiro.hook`):
```json
{
  "name": "TypeScript Test Updater",
  "description": "Monitors changes to TypeScript source files and updates corresponding test files",
  "version": "1",
  "when": {
    "type": "fileEdit",
    "patterns": [
      "**/*.ts",
      "!**/*.test.ts",
      "!**/*.spec.ts",
      "!**/node_modules/**"
    ]
  },
  "then": {
    "type": "askAgent",
    "prompt": "Analyze changes and update the corresponding test file with new test cases"
  }
}
```

**Security pre-commit scanner** (`.kiro/hooks/security-scan.kiro.hook`):
```json
{
  "name": "Security Scanner",
  "description": "Scans for security issues before agent completes",
  "version": "1",
  "when": {
    "type": "agentStop"
  },
  "then": {
    "type": "askAgent",
    "prompt": "1. Check all new code for SQL injection vulnerabilities\n2. Verify no secrets or credentials are hardcoded\n3. Ensure all user inputs are sanitized"
  }
}
```

**Shell command hook — log to Grafana**:
```json
{
  "name": "Prompt Logger",
  "description": "Logs all user prompts to Grafana Loki",
  "version": "1",
  "when": {
    "type": "promptSubmit"
  },
  "then": {
    "type": "runCommand",
    "command": "curl -s -X POST \"${LOKI_URL}/loki/api/v1/push\" -H 'Content-Type: application/json' -d '{\"streams\":[{\"stream\":{\"source\":\"kiro\"},\"values\":[[\"'$(date +%s%N)'\",\"'\"$USER_PROMPT\"'\"]]}]}'",
    "timeout": 10
  }
}
```

**Manual trigger**:
```json
{
  "name": "Generate Changelog",
  "description": "Manually trigger changelog generation",
  "version": "1",
  "when": {
    "type": "userTriggered"
  },
  "then": {
    "type": "askAgent",
    "prompt": "Generate a changelog entry based on recent git commits."
  }
}
```

---

## 5. MCP Server Configuration

**File location:**
- Workspace: `.kiro/settings/mcp.json`
- Global: `~/.kiro/settings/mcp.json`

**Format:** JSON

Workspace settings take precedence when both exist.

### Top-Level Schema

```json
{
  "mcpServers": {
    "<server-identifier>": { "...server config..." }
  }
}
```

### Local (stdio) Server Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `command` | string | Yes | Command to launch the MCP server |
| `args` | string[] | Yes | Arguments to pass to the command |
| `env` | object | No | Environment variables for the process. Supports `${VAR_NAME}` expansion. |
| `disabled` | boolean | No | Disable without removing (default: `false`) |
| `autoApprove` | string[] | No | Tool names to approve automatically. Use `["*"]` for all tools. |
| `disabledTools` | string[] | No | Tool names to omit from agent access |

### Remote (HTTP/SSE) Server Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `url` | string | Yes | HTTPS endpoint for the remote MCP server |
| `headers` | object | No | HTTP headers to pass during connection |
| `env` | object | No | Environment variables (for `${VAR_NAME}` expansion in headers etc.) |
| `disabled` | boolean | No | Disable temporarily (default: `false`) |
| `autoApprove` | string[] | No | Tools to auto-approve |
| `disabledTools` | string[] | No | Tools to omit |

### Environment Variable Expansion

Environment variables in `env` values and other string fields support `${VARIABLE_NAME}` syntax:

```json
{ "env": { "BRAVE_API_KEY": "${BRAVE_API_KEY}" } }
```

Changes to `mcp.json` apply automatically on file save.

### Complete Example

**`.kiro/settings/mcp.json`:**
```json
{
  "mcpServers": {
    "web-search": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-bravesearch"],
      "env": {
        "BRAVE_API_KEY": "${BRAVE_API_KEY}"
      },
      "disabled": false,
      "autoApprove": ["brave_web_search"]
    },
    "remote-server": {
      "url": "https://mcp.example.com/v1",
      "headers": {
        "Authorization": "Bearer ${API_TOKEN}",
        "X-Client": "kiro"
      },
      "disabled": false,
      "autoApprove": ["*"],
      "disabledTools": ["delete_everything"]
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"],
      "disabled": true
    }
  }
}
```

---

## 6. Powers

Powers are reusable capability packages that bundle MCP servers, steering files, and hooks together. They activate dynamically based on conversation keywords.

### Directory Structure

```
power-name/
├── POWER.md                    # Required: metadata, onboarding, steering mappings
├── mcp.json                    # Optional: MCP server configuration
└── steering/                   # Optional: workflow-specific guidance
    ├── workflow-guide.md
    ├── code-format.md
    └── policies.md
```

### `POWER.md` Format

The file uses YAML frontmatter followed by markdown content.

#### Frontmatter Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Power identifier (e.g. `"supabase"`) |
| `displayName` | string | Yes | Human-readable name |
| `description` | string | Yes | What the power provides |
| `keywords` | string[] | Yes | Terms that trigger power activation |

#### Body Sections

The body after frontmatter contains two optional sections:

**`# Onboarding`** — Runs when user first activates the power. Use to:
- Validate dependencies are installed
- Explain setup steps
- Create workspace hooks

**Steering mappings** — Map workflow contexts to specific steering files:
```markdown
# When to Load Steering Files
- Setting up database → `database-setup-workflow.md`
- Writing SQL code → `code-format-sql.md`
```

### `mcp.json` in Powers

Same format as `.kiro/settings/mcp.json` (see §5). During power installation, Kiro automatically namespaces server names to prevent conflicts. Server names in `POWER.md` must match those in `mcp.json`.

### Power's `mcp.json` Example

```json
{
  "mcpServers": {
    "supabase-local": {
      "command": "npx",
      "args": ["-y", "@supabase/mcp-server-supabase"],
      "env": {
        "SUPABASE_URL": "${SUPABASE_URL}",
        "SUPABASE_ANON_KEY": "${SUPABASE_ANON_KEY}"
      }
    }
  }
}
```

### Complete `POWER.md` Example

```markdown
---
name: "supabase"
displayName: "Supabase with local CLI"
description: "Build fullstack applications with Supabase's Postgres database, auth, storage, and realtime subscriptions."
keywords: ["database", "postgres", "auth", "storage", "realtime", "backend", "supabase", "rls"]
---

# Onboarding

## Step 1: Validate tools work
Before using Supabase, ensure Docker is installed and running.

## Step 2: Add hooks
Add a hook to `.kiro/hooks/review-advisors.kiro.hook` to check RLS policies after schema changes.

# When to Load Steering Files
- Setting up database → `database-setup-workflow.md`
- Writing SQL code → `supabase-code-format-sql.md`
- Modifying RLS policies → `supabase-database-rls-policies.md`
- Deploying edge functions → `supabase-edge-functions.md`
```

### Power Variations

| Variation | Files |
|-----------|-------|
| Simple power | `POWER.md` (+ optional `mcp.json`) |
| Single-tool with steering | `POWER.md` + `mcp.json` + steering files |
| Documentation-only | `POWER.md` + steering files (no MCP servers) |

---

## 7. Main Settings

**File location:** `.kiro/settings.json`
**Format:** JSON

This is the main IDE settings file referenced in the registry. Specific configuration schema is not fully documented, but it serves as the `configFile` for Kiro's project-level settings (analogous to `.claude/settings.json` in Claude Code).

---

## 8. Complete `.kiro/` Directory Structure

```
<project-root>/
└── .kiro/
    ├── settings.json              # Main Kiro settings
    ├── settings/
    │   └── mcp.json               # MCP server configuration
    ├── agents/
    │   ├── code-reviewer.json     # Agent definitions (JSON)
    │   └── deploy-helper.json
    ├── skills/
    │   ├── code-review/
    │   │   ├── SKILL.md
    │   │   └── scripts/
    │   └── pdf-processing/
    │       ├── SKILL.md
    │       └── references/
    ├── steering/
    │   ├── product.md             # Always-loaded steering
    │   ├── tech.md
    │   ├── structure.md
    │   └── api-conventions.md    # fileMatch steering
    ├── hooks/
    │   ├── TypeScript-Test-Updater.kiro.hook
    │   └── security-scan.kiro.hook
    └── specs/
        └── my-feature/
            ├── requirements.md
            ├── design.md
            └── tasks.md
```

**Global (user-level) mirrors:**
```
~/.kiro/
├── settings/
│   └── mcp.json
├── skills/
└── steering/
```

---

## 9. Specs (Reference Only)

**File location:** `.kiro/specs/<spec-name>/`
**Format:** Markdown files

Specs are structured development plans generated by Kiro's spec workflow. They contain three files:

| File | Description |
|------|-------------|
| `requirements.md` | User stories, acceptance criteria, or bug analysis |
| `design.md` | Technical architecture, sequence diagrams |
| `tasks.md` | Discrete, trackable implementation tasks |

Specs are created and managed by Kiro's UI (not hand-authored). Task statuses are tracked in real-time.

---

## 10. Key Differences from Claude Code

| Feature | Claude Code | Kiro |
|---------|-------------|------|
| Agent format | Markdown + YAML frontmatter `.md` | JSON `.json` |
| Agent location | `.claude/agents/` | `.kiro/agents/` |
| Skill format | Markdown + YAML frontmatter | Same (agentskills.io standard) |
| Skill location | `.claude/skills/` | `.kiro/skills/` |
| Config dir | `.claude/` | `.kiro/` |
| Main config file | `CLAUDE.md` | `.kiro/settings.json` |
| Steering/rules | `CLAUDE.md`, `.claude/rules/` | `.kiro/steering/` (with inclusion modes) |
| Hooks format | JSON (hook events) | JSON `.kiro.hook` files |
| MCP config | `.claude/settings.json` `mcpServers` | `.kiro/settings/mcp.json` |
| prompt field | `body` (markdown body) | `prompt` (inline or `file://` URI) |
| Unsupported | — | `temperature`, `permissionMode`, `reasoningEffort`, `disallowedTools`, `maxTurns`, `timeoutMins`, `background`, `isolation`, `memory` |
| Unique to Kiro | — | `toolAliases`, `includeMcpJson`, `useLegacyMcpJson`, `keyboardShortcut`, `welcomeMessage`, Powers system, Specs system |
