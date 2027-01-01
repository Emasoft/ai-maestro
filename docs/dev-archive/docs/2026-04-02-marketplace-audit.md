# Marketplace Audit: ai-maestro-plugins vs ai-maestro-plugin (Core)

**Date:** 2026-04-02  
**Auditor:** Claude Code (Opus 4.6)  
**Repos compared:**

| Label | Path | Role |
|-------|------|------|
| **Marketplace built** | `/tmp/ai-maestro-plugins/plugins/ai-maestro/` | What users install |
| **Marketplace src** | `/tmp/ai-maestro-plugins/src/` | Local sources for the build |
| **Core plugin** | `/tmp/ai-maestro-plugin/` | Canonical plugin repo |
| **Main repo** | `~/ai-maestro/` | Canonical script source |

---

## 1. Missing Skills (CRITICAL)

The core plugin has **11 skills**. The marketplace built plugin has only **6 skills**. **5 skills are completely missing.**

| Skill | Core Plugin | Marketplace Built | Status |
|-------|:-----------:|:-----------------:|--------|
| `agent-identity` | Yes (85 lines) | **NO** | **MISSING** |
| `agent-messaging` | Yes (107 lines) | Yes (309 lines, stale version) | STALE |
| `ai-maestro-agents-management` | Yes (85 lines) | Yes (270 lines, stale version) | STALE |
| `debug-hooks` | Yes (93 lines) | **NO** | **MISSING** |
| `docs-search` | Yes (80 lines) | Yes (245 lines, stale version) | STALE |
| `graph-query` | Yes (100 lines) | Yes (171 lines, stale version) | STALE |
| `mcp-discovery` | Yes (87 lines) | **NO** | **MISSING** |
| `memory-search` | Yes (101 lines) | Yes (159 lines, stale version) | STALE |
| `planning` | Yes (88 lines) | Yes (306 lines, stale version) | STALE |
| `team-governance` | Yes (103 lines) | **NO** | **MISSING** |
| `team-kanban` | Yes (94 lines) | **NO** | **MISSING** |

**Missing skills:**
1. `agent-identity` — AID protocol (Ed25519 keys, proof of possession, tokens)
2. `debug-hooks` — Hook debugging utilities
3. `mcp-discovery` — MCP server tool discovery
4. `team-governance` — Team governance, COS management, transfers
5. `team-kanban` — Kanban boards, tasks, dependencies, GitHub sync

**Root cause:** The marketplace `src/skills/` only has 5 skills (no `agent-messaging` even — that comes from the external git source). The build manifest only has 2 sources: `local` (from `src/`) and `git` (from `agentmessaging/claude-plugin`). It never pulls from the core plugin repo where the other 5 skills live.

### Stale Skill Content

All 6 skills present in the marketplace are **significantly older** than their core plugin counterparts:

- **Marketplace versions**: Use old 23blocks authorship, v1.0.0, verbose "CRITICAL: AUTOMATIC BEHAVIOR" style
- **Core plugin versions**: Use Emasoft authorship, v2.0.0–3.1.0, compact `## Overview` style with `user-invocable: false`
- The core plugin skills are ~50-75% smaller (more focused) and have updated `allowed-tools` with scoped permissions

### Missing Reference Files

The marketplace built plugin is missing **14 reference/guide files** that the core plugin includes:

```
agent-identity/reference/detailed-guide.md
agent-messaging/reference/detailed-guide.md
debug-hooks/references/REFERENCE.md
docs-search/references/REFERENCE.md
graph-query/references/REFERENCE.md
mcp-discovery/references/REFERENCE.md
memory-search/references/REFERENCE.md
planning/references/REFERENCE.md
team-governance/references/REFERENCE.md
team-kanban/references/api-reference.md
team-kanban/references/github-sync.md
```

Only `ai-maestro-agents-management/references/REFERENCE.md` exists in the marketplace built output.

---

## 2. Missing Commands (CRITICAL)

The core plugin has **12 AMP commands** in `commands/`. The marketplace built plugin has **ZERO commands** — the `commands/` directory does not exist at all.

Missing commands:
```
amp-delete.md
amp-download.md
amp-fetch.md
amp-identity.md
amp-inbox.md
amp-init.md
amp-read.md
amp-register.md
amp-reply.md
amp-send.md
amp-status.md
amp-statusline.md
```

**Root cause:** The build manifest `plugin.manifest.json` has no mapping for `commands/`. The external git source (`agentmessaging/claude-plugin`) only maps `skills/agent-messaging` and `scripts/*.sh` — it does not map the `commands/` directory even if one exists in that repo. The local `src/` directory also has no `commands/` folder.

---

## 3. Stale Scripts (CRITICAL)

### ai-maestro-hook.cjs

| Location | Lines | Events Handled |
|----------|------:|---------------|
| Main repo (canonical) | 536 | 10 events |
| Core plugin | 536 | 10 events |
| **Marketplace built** | **419** | **4 events** |

The marketplace has the **simpler 419-line version**, NOT the comprehensive 536-line one.

**Events in core/main repo but MISSING from marketplace:**
- `StopFailure` — Turn ends due to API error
- `SessionEnd` — Session terminates
- `SubagentStart` — Background subagent spawned
- `SubagentStop` — Background subagent completes
- `PreCompact` — Before context compaction
- `PostCompact` — After context compaction

**Additional missing features in the 419-line version:**
- `getSubagentCount()` function
- `elicitation_dialog` notification type in comment header
- Subagent tracking state management
- Session transcript path tracking

The core plugin and main repo versions are **identical** (diff exit code 0).

### Shell Scripts

The marketplace built plugin has **43 shell scripts** in `scripts/` — these come from the local `src/scripts/` directory. The core plugin has only **1 script** (`ai-maestro-hook.cjs`), as it relies on system-installed scripts from `~/.local/bin/`.

**Scripts in the main repo (canonical) but NOT in the marketplace built plugin (30 missing):**

```
aid-helper.sh        aid-init.sh          aid-register.sh
aid-status.sh        aid-token.sh         amp-clone-repo.sh
amp-create-branch.sh amp-create-repo.sh   amp-kanban-archive.sh
amp-kanban-create-task.sh  amp-kanban-list.sh   amp-kanban-move.sh
amp-list-local-repos.sh   amp-project-info.sh  amp-project-repos.sh
amp-statusline.sh    amp-submit-pr.sh     amp-task-blocked.sh
amp-task-done.sh     amp-team-members.sh  bump-version.sh
ecosystem-config.sh  index-all-agents.sh  mcp-discover.sh
remote-install.sh    setup-gateway.sh     setup-tmux.sh
start-with-ssh.sh    test-amp-cross-host.sh  test-amp-routing.sh
```

Notable missing categories:
- **All 5 AID scripts** (`aid-*.sh`) — Agent Identity CLI
- **All kanban scripts** (`amp-kanban-*.sh`) — Team task management
- **All project/repo scripts** (`amp-*-repo.sh`, `amp-project-*.sh`) — Git operations
- **Team scripts** (`amp-team-members.sh`, `amp-task-*.sh`)
- `amp-statusline.sh` — Status line for Claude Code
- `mcp-discover.sh` — MCP discovery CLI

---

## 4. hooks.json

The `hooks.json` files are **identical** across all three locations:
- `/tmp/ai-maestro-plugins/plugins/ai-maestro/hooks/hooks.json`
- `/tmp/ai-maestro-plugins/src/hooks/hooks.json`
- `/tmp/ai-maestro-plugin/hooks/hooks.json`

All define 3 events: `Notification` (with `idle_prompt|permission_prompt` matcher), `Stop`, `SessionStart`.

**However**, the hooks.json only covers 3 of the 10 events that the 536-line hook script handles. The core plugin hook script handles 7 additional event types (`StopFailure`, `SessionEnd`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, plus better `PermissionRequest` handling) but the hooks.json doesn't register listeners for all of them. This is technically a separate issue (both repos have the same hooks.json), but the marketplace's 419-line script can't handle these events even if they were registered.

---

## 5. plugin.json

| Field | Core Plugin | Marketplace Built | Issue |
|-------|-------------|-------------------|-------|
| `name` | `ai-maestro-plugin` | `ai-maestro` | **MISMATCH** — different names |
| `version` | `2.3.0` | `1.0.0` | **STALE** — marketplace is 1.0.0 |
| `displayName` | `AI Maestro` | *(missing)* | **MISSING** field |
| `description` | Full description with 11 skills | *(missing)* | **MISSING** field |
| `author.email` | `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: d8cf54ed-29b5-48dc-adf1-3bb11d00cb9d]` | *(missing)* | **MISSING** field |
| `repository` | `https://github.com/...` | *(missing)* | **MISSING** field |
| `keywords` | 12 keywords | *(missing)* | **MISSING** field |
| `requirements` | `curl, jq, openssl, base64` | *(missing)* | **MISSING** field |
| `storage` | Full storage config | *(missing)* | **MISSING** field |

The marketplace built `plugin.json` is generated from the `plugin.manifest.json` and is a **minimal skeleton** with only 5 fields. It's missing almost all metadata that Claude Code uses for plugin display and functionality.

**Root cause:** The `plugin.manifest.json`'s `"plugin"` section only defines `name`, `version`, `author`, `homepage`, `license`. The build script generates `plugin.json` from this section verbatim.

---

## 6. marketplace.json

The marketplace.json lists **7 plugins** (1 main + 6 role-plugins).

**Main plugin entry issues:**
- Version listed: `2.2.0` — but core plugin is at `2.3.0` (**stale by 1 minor version**)
- Source URL: `https://github.com/Emasoft/ai-maestro-plugin.git` — correct
- Description mentions all 11 skills correctly

**Role-plugin entries** — all 6 are present with correct Emasoft GitHub URLs:

| Role Plugin | Version | URL |
|-------------|---------|-----|
| `ai-maestro-assistant-manager-agent` | 2.6.6 | `Emasoft/ai-maestro-assistant-manager-agent.git` |
| `ai-maestro-chief-of-staff` | 2.12.3 | `Emasoft/ai-maestro-chief-of-staff.git` |
| `ai-maestro-architect-agent` | 2.4.2 | `Emasoft/ai-maestro-architect-agent.git` |
| `ai-maestro-orchestrator-agent` | 1.6.5 | `Emasoft/ai-maestro-orchestrator-agent.git` |
| `ai-maestro-integrator-agent` | 1.2.7 | `Emasoft/ai-maestro-integrator-agent.git` |
| `ai-maestro-programmer-agent` | 1.0.22 | `Emasoft/ai-maestro-programmer-agent.git` |

The role-plugin URLs and structure are correct.

---

## 7. README Files

### Marketplace README (`/tmp/ai-maestro-plugins/README.md`, 115 lines)
- Lists only **6 skills** (missing 5: agent-identity, debug-hooks, mcp-discovery, team-governance, team-kanban)
- Does not mention AMP commands
- Describes itself as a "plugin builder" — accurate for the repo concept
- No version number displayed

### Built Plugin README (`/tmp/ai-maestro-plugins/plugins/ai-maestro/README.md`, 9 lines)
- Auto-generated by build script
- Says "Skills: 6" — correctly reflects the stale build, but should be 11
- Says "Built at: 2026-03-13T00:04:27Z" — **nearly 3 weeks stale**
- No skill listing or command listing

### Core Plugin README (`/tmp/ai-maestro-plugin/README.md`, 69 lines)
- Lists all **11 skills** correctly
- Lists all **12 AMP commands** correctly
- Lists **14 AMP scripts** and **5 AID scripts** correctly
- Says "Skills: 11 | Commands: 12 | Scripts: 69"
- Version: "Built at: 2026-03-30T00:00:00Z" — recent

---

## 8. build-plugin.sh Analysis

**Location:** `/tmp/ai-maestro-plugins/build-plugin.sh` (182 lines)

**How it works:**
1. Reads `plugin.manifest.json`
2. Processes 2 sources:
   - `core` (local): copies from `./src/` — maps `skills/*`, `scripts/*`, `hooks/*`
   - `amp-messaging` (git): clones `agentmessaging/claude-plugin.git` — maps `skills/agent-messaging` and `scripts/*.sh`
3. Generates minimal `plugin.json` from manifest's `"plugin"` section
4. Generates auto-README with counts

**Build issues identified:**

1. **Only 2 sources defined** — The manifest does not pull from the core plugin repo (`Emasoft/ai-maestro-plugin`), which is where 5 of the 11 skills live. The build only knows about `./src/` (5 skills) and the external AMP repo (1 skill).

2. **No commands mapping** — Neither source maps a `commands/` directory. The manifest has no concept of the 12 AMP commands.

3. **plugin.json is skeletal** — The `"plugin"` section in the manifest is minimal. Should include `displayName`, `description`, `keywords`, `requirements`, `storage`.

4. **Hook script is local, stale** — The `src/scripts/ai-maestro-hook.cjs` is the 419-line version. It should be the 536-line version from the core plugin.

5. **No AID scripts in src** — The `src/scripts/` has no `aid-*.sh` files, no kanban scripts, no team scripts, no project scripts.

6. **Build cache was empty** — `.build-cache/` directory did not exist, suggesting the git source (amp-messaging) was never successfully cloned or the cache was cleaned.

---

## Summary of Critical Findings

| # | Finding | Severity | Action Required |
|---|---------|----------|-----------------|
| 1 | 5 skills missing (agent-identity, debug-hooks, mcp-discovery, team-governance, team-kanban) | **CRITICAL** | Add core plugin as a git source in manifest |
| 2 | 12 AMP commands entirely missing | **CRITICAL** | Add commands/ mapping from core plugin |
| 3 | Hook script is 419-line version (missing 6 event handlers) | **CRITICAL** | Update `src/scripts/ai-maestro-hook.cjs` to 536-line version |
| 4 | All 6 existing skills are stale (old v1.0.0 format, wrong author, verbose) | **HIGH** | Sync from core plugin skills/ |
| 5 | 14 reference/guide files missing from skills | **HIGH** | Add reference dir mappings |
| 6 | 30 scripts missing from main repo (AID, kanban, team, project) | **HIGH** | Add main repo as a git source for scripts |
| 7 | Built plugin.json missing description, keywords, requirements, storage | **MEDIUM** | Expand manifest `"plugin"` section |
| 8 | Plugin name mismatch: `ai-maestro` vs `ai-maestro-plugin` | **MEDIUM** | Align names |
| 9 | marketplace.json version (2.2.0) behind core plugin (2.3.0) | **LOW** | Bump version |
| 10 | Marketplace README lists only 6 skills | **LOW** | Update after fixing #1 |
| 11 | Build was last run 2026-03-13 (3 weeks stale) | **LOW** | Rebuild after fixes |

---

## Recommended Fix: Update plugin.manifest.json

The manifest needs **3 additional git sources** to match the core plugin:

```json
{
  "name": "ai-maestro-plugin",
  "description": "...(full description)...",
  "type": "git",
  "repo": "https://github.com/Emasoft/ai-maestro-plugin.git",
  "ref": "main",
  "map": {
    "skills/*": "skills/",
    "commands/*": "commands/",
    "scripts/ai-maestro-hook.cjs": "scripts/ai-maestro-hook.cjs",
    ".claude-plugin/plugin.json": ".claude-plugin/plugin.json"
  }
}
```

And a source for the main repo's newer scripts:

```json
{
  "name": "ai-maestro-scripts",
  "type": "git",
  "repo": "https://github.com/Emasoft/ai-maestro.git",
  "ref": "main",
  "map": {
    "scripts/aid-*.sh": "scripts/",
    "scripts/amp-kanban-*.sh": "scripts/",
    "scripts/amp-task-*.sh": "scripts/",
    "scripts/amp-team-*.sh": "scripts/",
    "scripts/amp-statusline.sh": "scripts/",
    "scripts/amp-*-repo*.sh": "scripts/",
    "scripts/amp-project-*.sh": "scripts/",
    "scripts/amp-submit-pr.sh": "scripts/",
    "scripts/amp-list-local-repos.sh": "scripts/",
    "scripts/mcp-discover.sh": "scripts/"
  }
}
```

The core plugin source should take **precedence** over the local `src/` for overlapping content (skills, hook script).
