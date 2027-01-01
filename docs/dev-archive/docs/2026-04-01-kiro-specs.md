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
