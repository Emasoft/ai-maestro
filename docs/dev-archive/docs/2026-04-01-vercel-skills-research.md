# vercel-labs/skills Research Report

**Date:** 2026-04-01
**Repo:** https://github.com/vercel-labs/skills
**Version at time of analysis:** v1.4.7
**Website:** https://skills.sh

---

## 1. What Is This Repo?

`vercel-labs/skills` is **NOT a skill repository** -- it is the **CLI tool** (package manager) for the open agent skills ecosystem. Think of it as `npm` for AI agent skills. The actual skills live in separate repos like `vercel-labs/agent-skills`.

The CLI is published to npm as the `skills` package and invoked via `npx skills <command>`.

**Key commands:**
| Command | Description |
|---------|-------------|
| `skills add <source>` | Install skills from GitHub repos, URLs, or local paths |
| `skills remove` | Remove installed skills |
| `skills list` | List installed skills (`ls` alias) |
| `skills find [query]` | Interactive fzf-style skill search via skills.sh API |
| `skills check` | Check for available updates |
| `skills update` | Update all installed skills |
| `skills init [name]` | Scaffold a new SKILL.md |
| `skills experimental_sync` | Sync skills from node_modules |
| `skills experimental_install` | Restore from skills-lock.json |

---

## 2. Supported Clients (45 agents)

The CLI supports **45 AI coding agents**. Each agent has:
- A unique string ID (used in `--agent` flag)
- A project-scope skills directory (relative to cwd)
- A global-scope skills directory (absolute path)
- An auto-detection function (checks for config directory existence)

### Agent Categories

**Tier 1 (Major clients):**
| Agent | `--agent` ID | Project Path | Global Path |
|-------|-------------|--------------|-------------|
| Claude Code | `claude-code` | `.claude/skills/` | `~/.claude/skills/` |
| Codex (OpenAI) | `codex` | `.agents/skills/` | `~/.codex/skills/` |
| Cursor | `cursor` | `.agents/skills/` | `~/.cursor/skills/` |
| GitHub Copilot | `github-copilot` | `.agents/skills/` | `~/.copilot/skills/` |
| Gemini CLI | `gemini-cli` | `.agents/skills/` | `~/.gemini/skills/` |
| OpenCode | `opencode` | `.agents/skills/` | `~/.config/opencode/skills/` |
| Amp | `amp` | `.agents/skills/` | `~/.config/agents/skills/` |

**"Universal" agents** share the `.agents/skills/` project path:
Amp, Codex, Cline, Cursor, Deep Agents, Firebender, Gemini CLI, GitHub Copilot, Kimi CLI, OpenCode, Replit, Warp, Universal.

**Non-universal agents** each have their own project path:
Claude Code (`.claude/skills/`), Windsurf (`.windsurf/skills/`), Roo Code (`.roo/skills/`), Continue (`.continue/skills/`), etc.

**Full list (45 agents):** amp, antigravity, augment, bob, claude-code, openclaw, cline, codebuddy, codex, command-code, continue, cortex, crush, cursor, deepagents, droid, firebender, gemini-cli, github-copilot, goose, iflow-cli, junie, kilo, kimi-cli, kiro-cli, kode, mcpjam, mistral-vibe, mux, neovate, opencode, openhands, pi, pochi, qoder, qwen-code, replit, roo, trae, trae-cn, warp, windsurf, zencoder, adal, universal.

---

## 3. Repo Structure

```
vercel-labs/skills/
├── src/                    # CLI source (TypeScript)
│   ├── cli.ts              # Entry point, command routing
│   ├── add.ts              # Core add/install logic
│   ├── agents.ts           # 45 agent definitions + detection
│   ├── find.ts             # Interactive search (queries skills.sh API)
│   ├── installer.ts        # Skill installation (symlink/copy)
│   ├── skills.ts           # Skill discovery + SKILL.md parsing
│   ├── source-parser.ts    # Parse GitHub URLs, shorthands, local paths
│   ├── plugin-manifest.ts  # Claude Code plugin marketplace.json support
│   ├── skill-lock.ts       # Global lock file (~/.agents/.skill-lock.json)
│   ├── local-lock.ts       # Project lock file (skills-lock.json)
│   ├── sync.ts             # Sync from node_modules
│   ├── remove.ts           # Remove installed skills
│   ├── list.ts             # List installed skills
│   ├── git.ts              # Git clone operations
│   ├── telemetry.ts        # Anonymous usage tracking
│   ├── types.ts            # TypeScript interfaces
│   ├── constants.ts        # .agents, skills constants
│   └── providers/          # Remote skill host providers
│       ├── wellknown.ts    # RFC 8615 well-known skills discovery
│       ├── registry.ts     # Provider registry
│       └── types.ts        # Provider interfaces
├── skills/
│   └── find-skills/
│       └── SKILL.md        # Meta-skill: helps agents find and install skills
├── tests/                  # 18 test files (vitest)
├── scripts/
│   ├── sync-agents.ts      # Update README.md agent lists
│   └── validate-agents.ts  # Validate agent definitions
├── bin/cli.mjs             # Executable entry point
├── AGENTS.md               # Agent instructions for contributing
├── README.md               # Full documentation
└── package.json            # v1.4.7, MIT license
```

**This repo contains exactly ONE skill** (`find-skills`), which is a meta-skill that teaches agents how to discover and install other skills.

---

## 4. Skill Format

### SKILL.md Structure

Every skill is a **directory** containing a `SKILL.md` file with YAML frontmatter:

```markdown
---
name: my-skill
description: What this skill does and when to use it
---

# My Skill

Instructions for the agent to follow when this skill is activated.

## When to Use
Describe scenarios...

## Steps
1. First, do this
2. Then, do that
```

### Required Fields
- `name` (string): Unique identifier, lowercase with hyphens
- `description` (string): Brief explanation

### Optional Fields
- `metadata.internal` (boolean): Hide from normal discovery (only visible with `INSTALL_INTERNAL_SKILLS=1`)

### Compatibility Matrix (from README)
| Feature | Claude Code | Codex | Cursor | Cline | Gemini | Others |
|---------|:-----------:|:-----:|:------:|:-----:|:------:|:------:|
| Basic skills | Yes | Yes | Yes | Yes | Yes | Yes |
| `allowed-tools` | Yes | Yes | Yes | Yes | Yes | Most |
| `context: fork` | Yes | No | No | No | No | No |
| Hooks | Yes | No | No | Yes | No | No |

### What a Skill Can Contain
A skill directory can contain **multiple files**, not just SKILL.md:
- `SKILL.md` (required)
- Supporting scripts, templates, reference files
- Any file the skill instructions reference

The installer copies the **entire directory** (excluding `.git`, `__pycache__`, metadata.json, and dotfiles).

---

## 5. How Installation Works

### Source Formats
```bash
# GitHub shorthand
npx skills add vercel-labs/agent-skills

# Full URL
npx skills add https://github.com/vercel-labs/agent-skills

# Direct path to specific skill
npx skills add https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines

# Specific skill via @ syntax
npx skills add vercel-labs/agent-skills@react-best-practices

# Local path
npx skills add ./my-local-skills

# Well-known URL (RFC 8615)
npx skills add https://example.com

# GitLab URL
npx skills add https://gitlab.com/org/repo
```

### Two Scopes
| Scope | Flag | Location | Use Case |
|-------|------|----------|----------|
| **Project** | (default) | `./<agent>/skills/` relative to cwd | Committed with project, shared with team |
| **Global** | `-g` | `~/<agent>/skills/` absolute | Available across all projects |

### Two Installation Methods

**Symlink (default, recommended):**
1. Skill is copied to a **canonical location**: `.agents/skills/<skill-name>/`
2. A **symlink** is created from each target agent's directory to the canonical copy
3. Single source of truth -- updating the canonical copy updates all agents

**Copy:**
- Independent copies for each agent
- Used when symlinks aren't supported (some Windows setups)

### Installation Flow
```
Source (GitHub/URL/local)
    │
    ▼
Clone repo → Discover SKILL.md files → User selects skills + agents
    │
    ▼
For each skill × agent:
    ├── Copy to canonical: .agents/skills/<name>/
    ├── Symlink from: .<agent>/skills/<name>/ → canonical
    └── Update lock file: ~/.agents/.skill-lock.json
```

### Lock Files

**Global lock** (`~/.agents/.skill-lock.json`):
- Tracks all globally installed skills
- Contains source, ref, skillFolderHash (GitHub tree SHA), timestamps
- Used by `skills check` and `skills update`
- Version 3 format

**Local lock** (`skills-lock.json` in project root):
- Tracks project-scoped installations
- Meant to be checked into git (deterministic, sorted)
- Contains source, sourceType, computedHash (SHA-256 of all files)
- Minimal fields to reduce merge conflicts

---

## 6. Skill Discovery

### Where the CLI Searches for Skills

When scanning a source repo, the CLI searches these locations (in order):

1. Root directory (if it contains SKILL.md)
2. `skills/` (plus `.curated/`, `.experimental/`, `.system/` subdirs)
3. `.agents/skills/`
4. `.claude/skills/`
5. Agent-specific skill dirs (`.cline/skills/`, `.codex/skills/`, etc.)
6. Paths declared in `.claude-plugin/marketplace.json` or `.claude-plugin/plugin.json`
7. **Recursive fallback** if nothing found in standard locations

### Plugin Manifest Discovery

The CLI also discovers skills from Claude Code plugin manifests:

```json
// .claude-plugin/marketplace.json
{
  "metadata": { "pluginRoot": "./plugins" },
  "plugins": [
    {
      "name": "my-plugin",
      "source": "my-plugin",
      "skills": ["./skills/review", "./skills/test"]
    }
  ]
}
```

This enables compatibility with the Claude Code plugin marketplace ecosystem. Skills found via manifests get a `pluginName` property for grouping.

### Well-Known Provider (RFC 8615)

Organizations can host skills at standard URLs:
```
https://example.com/.well-known/agent-skills/index.json
https://example.com/.well-known/skills/index.json (legacy fallback)
```

The `index.json` structure:
```json
{
  "skills": [
    {
      "name": "my-skill",
      "description": "What it does",
      "files": ["SKILL.md", "helper.sh"]
    }
  ]
}
```

### Search via skills.sh API

The `skills find` command queries `https://skills.sh/api/search?q=<query>&limit=10` and returns results sorted by install count.

---

## 7. How Multi-Agent Support Works

**One copy, many agents.** The CLI does NOT create separate copies per client. Instead:

1. **Canonical copy** goes to `.agents/skills/<skill-name>/` (universal location)
2. **Symlinks** are created for each non-universal agent's directory
3. Universal agents (Codex, Cursor, Copilot, Gemini, etc.) share `.agents/skills/` directly -- no symlink needed

When installing to multiple agents:
```
.agents/skills/my-skill/SKILL.md          ← canonical copy
.claude/skills/my-skill → .agents/skills/my-skill  ← symlink
.windsurf/skills/my-skill → .agents/skills/my-skill ← symlink
.roo/skills/my-skill → .agents/skills/my-skill      ← symlink
```

**The skill file itself is identical across all agents.** There is NO client-specific metadata or per-client copies. The SKILL.md format is designed to be universal -- the [Agent Skills Specification](https://agentskills.io) defines the common format.

Agent-specific features (like `context: fork` for Claude Code, or `allowed-tools` in frontmatter) are simply ignored by agents that don't support them.

---

## 8. Is There a Registry/Manifest?

**No central manifest in this repo.** This repo is just the CLI tool.

The actual skill registry is at **https://skills.sh** which:
- Tracks install counts
- Provides search API (`/api/search`)
- Hosts skill pages (e.g., `https://skills.sh/vercel-labs/agent-skills/react-best-practices`)
- Ranks skills on a leaderboard

There is no local registry file. Skills are discovered at install time by:
1. Cloning the source repo
2. Scanning for SKILL.md files in standard locations
3. Parsing frontmatter for name/description

The **lock file** (`~/.agents/.skill-lock.json`) serves as the local registry of installed skills.

---

## 9. Elements Beyond Skills

This CLI handles **skills only** -- no agents, hooks, MCP servers, or other elements. However:

- **Claude Code plugin manifests** are supported for skill discovery (it reads `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json`)
- The **well-known provider** supports multi-file skills (not just SKILL.md)
- Skills CAN reference external tools and scripts in their instructions

The CLI explicitly avoids being a full plugin manager. It's focused on the `SKILL.md` format as defined by the [Agent Skills Specification](https://agentskills.io).

---

## 10. Key Architectural Decisions

### 1. Symlink-First Architecture
Skills are installed once to a canonical location and symlinked to each agent's directory. This avoids N copies of the same skill and makes updates atomic.

### 2. Universal .agents/skills/ Convention
Many agents share `.agents/skills/` as their project-scope directory. This means a single directory serves Codex, Cursor, Copilot, Gemini CLI, and others simultaneously.

### 3. Git-Based Distribution
Skills are distributed via git repos. The CLI clones repos, scans for SKILL.md files, and copies them locally. No npm publish required -- any GitHub repo with SKILL.md files is a valid skill source.

### 4. Agent Auto-Detection
The CLI detects installed agents by checking for their config directories (e.g., `~/.claude` for Claude Code, `~/.cursor` for Cursor). Only detected agents are offered during interactive installation.

### 5. No Client-Specific Adaptations
The same SKILL.md is used for ALL agents. Client-specific features (hooks, context forking) are expressed in frontmatter fields that unsupported agents simply ignore.

### 6. Two Lock Files
- **Global lock** (~/.agents/.skill-lock.json) for `skills check/update`
- **Local lock** (skills-lock.json) for team sharing via git -- designed for minimal merge conflicts

### 7. Provider Architecture
Extensible provider system for fetching skills from different hosts:
- GitHub (default, built-in)
- GitLab (built-in)
- Well-Known (RFC 8615 standard URLs)
- Provider registry allows adding custom providers

---

## 11. Comparison with AI Maestro Plugin System

| Aspect | vercel-labs/skills CLI | AI Maestro Plugin System |
|--------|----------------------|--------------------------|
| **Scope** | Skills only | Full plugins (skills, agents, hooks, MCP, etc.) |
| **Distribution** | Git repos | Git repos (marketplace) |
| **Multi-client** | 45 agents via symlinks | Claude Code only |
| **Format** | SKILL.md with YAML frontmatter | SKILL.md + plugin.json + marketplace.json |
| **Installation** | `npx skills add` | `claude plugin install` |
| **Lock file** | `.skill-lock.json` | None (settings.json tracks plugins) |
| **Scope types** | Project (-default) / Global (-g) | Local (--scope local) / User (--scope user) |
| **Canonical dir** | `.agents/skills/` | `.claude/skills/` |
| **Registry** | skills.sh (central) | marketplace.json (per-repo) |
| **Update checking** | Git tree SHA comparison | Manual |
| **Search** | skills.sh API | No centralized search |
| **Agent management** | No | Full lifecycle |
| **Governance** | No | Teams, roles, COS |

### Key Takeaway for AI Maestro

The Vercel skills CLI represents a **skill-only** distribution system that targets maximum breadth (45 agents). AI Maestro's plugin system is deeper (full lifecycle management) but narrower (Claude Code only). The two systems are complementary:

1. Skills installed via `npx skills add` to `.claude/skills/` are immediately visible to Claude Code
2. Skills inside AI Maestro plugins are discoverable by the Vercel CLI via plugin manifest parsing
3. The `SKILL.md` format is shared between both systems
4. The `.agents/skills/` canonical directory convention is already emerging as a cross-agent standard

### Potential Integration Points

1. **AI Maestro could use `npx skills find`** to search the skills.sh registry
2. **The skills CLI already reads `.claude-plugin/marketplace.json`** -- skills inside AI Maestro plugins are discoverable
3. **The `.agents/skills/` convention** could be adopted for cross-agent skill storage alongside the existing `.claude/skills/` path
4. **The well-known provider** could allow AI Maestro to publish its skills at a standard URL

---

## 12. Technical Notes

- **Package:** `skills` v1.4.7 on npm
- **Build:** obuild (TypeScript bundler)
- **Test framework:** vitest (18 test files)
- **Dependencies:** gray-matter (YAML frontmatter), simple-git, @clack/prompts, picocolors, xdg-basedir
- **CI:** GitHub Actions (Ubuntu + Windows, type-check + format + tests)
- **Telemetry:** Anonymous usage tracking (disable with `DISABLE_TELEMETRY=1`)
- **Node requirement:** >= 18
- **License:** MIT
- **Spec:** https://agentskills.io (Agent Skills Specification)
- **Website:** https://skills.sh (skill discovery + leaderboard)
