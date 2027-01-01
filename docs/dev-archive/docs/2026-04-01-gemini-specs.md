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
