# Claude Code Docs Summary — settings.md + hooks.md

**Source URLs:** `https://code.claude.com/docs/en/settings.md`, `https://code.claude.com/docs/en/hooks.md`
**Fetched:** 2026-04-13 14:48

---

## settings.md — Key Facts

### Settings scope hierarchy (precedence, highest → lowest)

1. **Managed** — `managed-settings.json` (macOS `/Library/Application Support/ClaudeCode/`, Linux `/etc/claude-code/`, Windows `C:\Program Files\ClaudeCode\`) or MDM/registry/server-delivered. Cannot be overridden.
2. **Command line args** — per-session overrides.
3. **Local** — `.claude/settings.local.json` — personal per-repo overrides, auto-gitignored on creation.
4. **Project (shared)** — `.claude/settings.json` — committed to git, shared with team.
5. **User** — `~/.claude/settings.json` — personal, global, across all projects.

### Git-tracked vs gitignored

- `.claude/settings.json` → **git-tracked** (team-shared).
- `.claude/settings.local.json` → **gitignored** (Claude Code auto-configures gitignore on creation).
- `~/.claude/settings.json` → user-scope, not in any repo.

### Array merging rule (critical)

Arrays (e.g. `permissions.allow`, `enabledPlugins` keys, `sandbox.filesystem.allowWrite`) are **concatenated and deduped** across scopes, NOT replaced. Scalars follow precedence.

### Plugin-related fields in `settings.json`

- **`enabledPlugins`** — object keyed by `"plugin-name@marketplace-name"` → `true|false`. Controls per-plugin install state at user/project/local/managed scopes.
- **`extraKnownMarketplaces`** — object of `{ "name": { "source": {...} } }` with source types `github | git | url | npm | file | directory | hostPattern | settings`. Prompts team members to trust+install on folder trust.
- **`strictKnownMarketplaces`** (managed-only) — allowlist of marketplace sources; `[]` = lockdown.
- **`hooks`** — configures hook lifecycle events (format in hooks.md).
- **`permissions.allow|deny|ask`** — tool permission rules (`Bash(git *)`, `Read(./.env)`, `WebFetch(domain:example.com)`).
- **`disableAllHooks: true`** — kills all hooks.
- **`allowManagedHooksOnly`** (managed-only) — block everything except managed + force-enabled plugin hooks.

Plugins themselves ship metadata in `.claude-plugin/plugin.json` and declare hooks via a **separate** `hooks/hooks.json` file (see hooks section below), not via plugin.json frontmatter.

---

## hooks.md — Key Facts

### Hook events (grouped)

- **Session:** `SessionStart`, `SessionEnd`, `InstructionsLoaded`
- **Per-turn:** `UserPromptSubmit`, `Stop`, `StopFailure`
- **Agentic loop (per tool call):** `PreToolUse` (can block), `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`
- **Subagent/team:** `SubagentStart`, `SubagentStop`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`
- **Async:** `Notification`, `ConfigChange`, `CwdChanged`, `FileChanged`, `WorktreeCreate`, `WorktreeRemove`, `PreCompact`, `PostCompact`, `Elicitation`, `ElicitationResult`

### Hook schema

```json
{
  "hooks": {
    "<EventName>": [
      {
        "matcher": "ToolName|Other|^regex",
        "hooks": [
          { "type": "command", "command": "script.sh", "timeout": 600, "if": "Bash(git *)" },
          { "type": "http",    "url": "https://...", "headers": {...}, "allowedEnvVars": ["TOKEN"] },
          { "type": "prompt",  "prompt": "...", "model": "fast-model" },
          { "type": "agent",   "prompt": "..." }
        ]
      }
    ]
  }
}
```

Hook types: `command`, `http`, `prompt`, `agent`. Commands read JSON from stdin, write JSON to stdout. Exit 0 = success; **exit 2 = blocking error** (for blockable events like `PreToolUse`); other = non-blocking error.

### `Stop` hook

- Fires after Claude finishes responding.
- **CAN block** via exit 2 or `{"decision": "block", "reason": "..."}` — Claude keeps working.
- No dedicated fields beyond `decision` / `continue: false` / `stopReason`.

### Rate-limit / API errors — no dedicated event

Use **`StopFailure`** with matcher values: `rate_limit | authentication_failed | billing_error | invalid_request | server_error | max_output_tokens | unknown`. **Cannot block or prevent the error** — output and exit code are ignored. Logging/observability only.

### Plugin hooks

Plugins declare hooks in `hooks/hooks.json` **relative to plugin root** (NOT in `plugin.json`). Use env vars `${CLAUDE_PLUGIN_ROOT}` (install dir, changes on update) and `${CLAUDE_PLUGIN_DATA}` (persistent).

### Permission model

**Hooks bypass `permissions.allow`.** No extra entries needed — hook scripts execute with full env access. `PreToolUse` hooks run BEFORE permission checks and can override decisions. Managed `allowManagedHooksOnly: true` blocks user/project/non-force-enabled plugin hooks.
