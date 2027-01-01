# Plugin Script Path References Audit

**Date:** 2026-03-31
**Repo:** `Emasoft/ai-maestro-plugins` (cloned at `/tmp/check-plugin-repo`)
**Auditor:** Claude Code

## Summary

**11 WRONG references found** in command files (all using `scripts/amp-*.sh` instead of bare PATH names).
**4 INFORMATIONAL** references in skill reference docs (mentioning `scripts/` as source location alongside `~/.local/bin/`).
**2 WRONG references** in `agent-messaging/SKILL.md` (directing users to add plugin `scripts/` to PATH).
**All other files CORRECT.**

---

## 1. Commands (`commands/*.md`)

Each command `.md` file has an `## Implementation` section with a code block showing what to execute. **11 of 12 files use the WRONG plugin-relative path `scripts/amp-*.sh`**. The 12th (`amp-statusline.md`) has no Implementation section and uses bare script names throughout (CORRECT).

| File | Line | Current Reference | Verdict | Should Be |
|------|------|-------------------|---------|-----------|
| `commands/amp-delete.md` | 45 | `scripts/amp-delete.sh "$@"` | **WRONG** | `amp-delete.sh "$@"` |
| `commands/amp-download.md` | 54 | `scripts/amp-download.sh "$@"` | **WRONG** | `amp-download.sh "$@"` |
| `commands/amp-fetch.md` | 49 | `scripts/amp-fetch.sh "$@"` | **WRONG** | `amp-fetch.sh "$@"` |
| `commands/amp-identity.md` | 48 | `scripts/amp-identity.sh "$@"` | **WRONG** | `amp-identity.sh "$@"` |
| `commands/amp-inbox.md` | 51 | `scripts/amp-inbox.sh "$@"` | **WRONG** | `amp-inbox.sh "$@"` |
| `commands/amp-init.md` | 59 | `scripts/amp-init.sh "$@"` | **WRONG** | `amp-init.sh "$@"` |
| `commands/amp-read.md` | 52 | `scripts/amp-read.sh "$@"` | **WRONG** | `amp-read.sh "$@"` |
| `commands/amp-register.md` | 70 | `scripts/amp-register.sh "$@"` | **WRONG** | `amp-register.sh "$@"` |
| `commands/amp-reply.md` | 55 | `scripts/amp-reply.sh "$@"` | **WRONG** | `amp-reply.sh "$@"` |
| `commands/amp-send.md` | 77 | `scripts/amp-send.sh "$@"` | **WRONG** | `amp-send.sh "$@"` |
| `commands/amp-status.md` | 41 | `scripts/amp-status.sh "$@"` | **WRONG** | `amp-status.sh "$@"` |
| `commands/amp-statusline.md` | N/A | (no Implementation section; uses bare `amp-statusline.sh` throughout) | **CORRECT** | N/A |

**Note:** These command `.md` files are documentation for agents, not executed directly. However, agents reading these instructions would look for `scripts/amp-delete.sh` relative to the plugin dir, which does NOT exist -- the only script in `scripts/` is `ai-maestro-hook.cjs`. The AMP scripts are installed at `~/.local/bin/` and available on PATH.

---

## 2. Skills (`skills/*/SKILL.md`)

### 2a. SKILL.md files — Script References

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `skills/agent-identity/SKILL.md` | 30-41 | `aid-init.sh --auto`, `aid-register.sh`, `aid-token.sh`, `aid-status.sh` | **CORRECT** | All bare PATH names |
| `skills/agent-messaging/SKILL.md` | 71 | `amp-init.sh --auto` | **CORRECT** | Bare PATH name |
| `skills/agent-messaging/SKILL.md` | 96 | `Clone the repo and add scripts/ to your PATH` | **WRONG** | This directs users to the AMP upstream repo, not the AI Maestro plugin. Misleading — scripts are installed at `~/.local/bin/` by AI Maestro. Should say: "Scripts are installed to `~/.local/bin/` by `install-messaging.sh`." |
| `skills/agent-messaging/SKILL.md` | 100 | `export PATH="$HOME/agent-messaging/scripts:$PATH"` | **WRONG** | Same issue — directs to cloned repo `scripts/` dir. Should reference `~/.local/bin/` or omit this section. |
| `skills/agent-messaging/SKILL.md` | 115 | `All commands are bash scripts in the scripts/ directory.` | **WRONG** | Should say "All commands are bash scripts installed at `~/.local/bin/`." |
| `skills/ai-maestro-agents-management/SKILL.md` | 17 | `aimaestro-agent.sh installed in ~/.local/bin/` | **CORRECT** | |
| `skills/debug-hooks/SKILL.md` | all | No script path references | **CORRECT** | |
| `skills/docs-search/SKILL.md` | 19 | `docs-*.sh scripts in ~/.local/bin/` | **CORRECT** | |
| `skills/graph-query/SKILL.md` | 12 | `Scripts are installed at ~/.local/bin/` | **CORRECT** | |
| `skills/graph-query/SKILL.md` | 17 | `~/.local/bin/graph-*.sh` | **CORRECT** | |
| `skills/mcp-discovery/SKILL.md` | 16 | `mcp-discover.sh at ~/.local/bin/` | **CORRECT** | |
| `skills/memory-search/SKILL.md` | 17 | `memory-search.sh installed at ~/.local/bin/` | **CORRECT** | |
| `skills/planning/SKILL.md` | all | No external script references | **CORRECT** | |
| `skills/team-governance/SKILL.md` | all | Uses bare `amp-send`, `amp-inbox` | **CORRECT** | |
| `skills/team-kanban/SKILL.md` | 18 | `kanban-sync.py at ~/.local/bin/` | **CORRECT** | |

### 2b. Reference files (`skills/*/references/*.md`) — INFORMATIONAL

These reference docs mention `scripts/` as the **source** location (in the ai-maestro repo) alongside the installed location (`~/.local/bin/`). This is informational context, not an instruction to use that path. Low priority but could be cleaner.

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `skills/ai-maestro-agents-management/references/REFERENCE.md` | 600 | `All modules in ~/.local/bin/ (installed) or scripts/ (source).` | **INFO** | Dual-location reference. Acceptable as documentation. |
| `skills/docs-search/references/REFERENCE.md` | 155 | `Located at ~/.local/bin/ (installed) or scripts/ (in ai-maestro repo source).` | **INFO** | Same pattern. Acceptable. |
| `skills/memory-search/references/REFERENCE.md` | 173 | `Source location: scripts/memory-helper.sh (in ai-maestro repo)` | **INFO** | Refers to ai-maestro main repo source, not plugin. Acceptable. |
| `skills/graph-query/references/REFERENCE.md` | 195 | `Located at ~/.local/bin/graph-helper.sh (installed) or scripts/graph-helper.sh (source).` | **INFO** | Same pattern. Acceptable. |

---

## 3. Hooks (`hooks/hooks.json`)

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `hooks/hooks.json` | 10 | `node "${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs"` | **CORRECT** | This is the ONE script that lives inside the plugin and SHOULD use `${CLAUDE_PLUGIN_ROOT}` |
| `hooks/hooks.json` | 21 | `node "${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs"` | **CORRECT** | Same, Stop hook |
| `hooks/hooks.json` | 32 | `node "${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs"` | **CORRECT** | Same, SessionStart hook |

---

## 4. Plugin JSON (`.claude-plugin/plugin.json`)

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `plugin.json` | 31 | `"script": "~/.local/bin/amp-init.sh"` | **CORRECT** | |
| `plugin.json` | 37 | `"script": "~/.local/bin/amp-identity.sh"` | **CORRECT** | |
| `plugin.json` | 43 | `"script": "~/.local/bin/amp-status.sh"` | **CORRECT** | |
| `plugin.json` | 49 | `"script": "~/.local/bin/amp-inbox.sh"` | **CORRECT** | |
| `plugin.json` | 55 | `"script": "~/.local/bin/amp-read.sh"` | **CORRECT** | |
| `plugin.json` | 61 | `"script": "~/.local/bin/amp-send.sh"` | **CORRECT** | |
| `plugin.json` | 67 | `"script": "~/.local/bin/amp-reply.sh"` | **CORRECT** | |
| `plugin.json` | 73 | `"script": "~/.local/bin/amp-delete.sh"` | **CORRECT** | |
| `plugin.json` | 79 | `"script": "~/.local/bin/amp-register.sh"` | **CORRECT** | |
| `plugin.json` | 85 | `"script": "~/.local/bin/amp-fetch.sh"` | **CORRECT** | |
| `plugin.json` | 91 | `"script": "~/.local/bin/amp-download.sh"` | **CORRECT** | |
| `plugin.json` | 97 | `"script": "~/.local/bin/amp-statusline.sh"` | **CORRECT** | |

---

## 5. README.md

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `README.md` | all | No `scripts/` path references | **CORRECT** | Lists script names without paths |

---

## 6. GitHub Workflow Files

| File | Line | Current Reference | Verdict | Notes |
|------|------|-------------------|---------|-------|
| `.github/workflows/notify-marketplace.yml` | 12 | `- 'scripts/**'` (path trigger) | **CORRECT** | This is a CI trigger path, not a runtime reference |
| `.github/workflows/validate.yml` | 12 | `- 'scripts/**'` (path trigger) | **CORRECT** | Same — CI path filter |

---

## Fixes Required

### Priority 1: Command files (11 files)

Each of these needs the `scripts/` prefix removed from the Implementation code block:

```
commands/amp-delete.md:45     scripts/amp-delete.sh "$@"     →  amp-delete.sh "$@"
commands/amp-download.md:54   scripts/amp-download.sh "$@"   →  amp-download.sh "$@"
commands/amp-fetch.md:49      scripts/amp-fetch.sh "$@"      →  amp-fetch.sh "$@"
commands/amp-identity.md:48   scripts/amp-identity.sh "$@"   →  amp-identity.sh "$@"
commands/amp-inbox.md:51      scripts/amp-inbox.sh "$@"      →  amp-inbox.sh "$@"
commands/amp-init.md:59       scripts/amp-init.sh "$@"       →  amp-init.sh "$@"
commands/amp-read.md:52       scripts/amp-read.sh "$@"       →  amp-read.sh "$@"
commands/amp-register.md:70   scripts/amp-register.sh "$@"   →  amp-register.sh "$@"
commands/amp-reply.md:55      scripts/amp-reply.sh "$@"      →  amp-reply.sh "$@"
commands/amp-send.md:77       scripts/amp-send.sh "$@"       →  amp-send.sh "$@"
commands/amp-status.md:41     scripts/amp-status.sh "$@"     →  amp-status.sh "$@"
```

### Priority 2: agent-messaging SKILL.md (3 references)

```
skills/agent-messaging/SKILL.md:96    "Clone the repo and add scripts/ to your PATH"
  → Remove or rewrite: "Scripts are installed to ~/.local/bin/ by install-messaging.sh."

skills/agent-messaging/SKILL.md:100   export PATH="$HOME/agent-messaging/scripts:$PATH"
  → Remove this line or replace with a note about ~/.local/bin/

skills/agent-messaging/SKILL.md:115   "All commands are bash scripts in the scripts/ directory."
  → Rewrite: "All commands are bash scripts installed at ~/.local/bin/."
```

### Priority 3: Reference docs (4 files, INFORMATIONAL)

These mention `scripts/` as the source code location alongside the installed path. Low priority — they are accurate as documentation of where the source lives in the ai-maestro main repo. Could optionally be simplified to only mention `~/.local/bin/`.

---

## Verification Checklist

- [x] `commands/*.md` — 11 WRONG, 1 CORRECT
- [x] `skills/*/SKILL.md` — 3 WRONG (agent-messaging), rest CORRECT
- [x] `hooks/hooks.json` — All 3 CORRECT (uses `${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs` as expected)
- [x] `.claude-plugin/plugin.json` — All 12 CORRECT (`~/.local/bin/amp-*.sh`)
- [x] `README.md` — CORRECT (no `scripts/` path refs)
- [x] Reference docs — 4 INFORMATIONAL (dual-location documentation)
- [x] GitHub workflows — CORRECT (CI path triggers, not runtime)
