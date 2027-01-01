# AI Maestro Plugin Validation Report

**Plugin path:** `/tmp/check-plugin-repo`
**Plugin name:** `ai-maestro`
**Version:** `2.2.0`
**Validated:** 2026-03-31
**Validator:** Manual pipeline (no validate_plugin.py scripts present in project)

---

## Summary

| Category | Status | CRITICAL | MAJOR | MINOR | NIT | PASSED |
|----------|--------|----------|-------|-------|-----|--------|
| Plugin Structure | PASS | 0 | 0 | 1 | 0 | 7 |
| Skills Validation | PASS | 0 | 0 | 0 | 0 | 11 |
| Commands Validation | PASS | 0 | 0 | 0 | 0 | 12 |
| Hooks Validation | PASS | 0 | 0 | 0 | 1 | 3 |
| Cross-References | PASS | 0 | 1 | 0 | 0 | 14 |
| Security Audit | PASS | 0 | 0 | 2 | 1 | 3 |
| Encoding | PASS | 0 | 0 | 0 | 0 | 41 |
| **TOTAL** | **PASS** | **0** | **1** | **3** | **2** | **91** |

**Overall verdict: PASS with warnings (exit code 2 — MAJOR)**

---

## 1. Plugin Structure

**Location of plugin.json:** `.claude-plugin/plugin.json`

### Required Fields Check

| Field | Value | Status |
|-------|-------|--------|
| `name` | `ai-maestro` | PASS |
| `displayName` | `AI Maestro` | PASS |
| `description` | Full description present | PASS |
| `version` | `2.2.0` (valid semver) | PASS |
| `author.name` | `23blocks` | PASS |
| `author.email` | `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 100a3839-4c82-4e82-8d97-76e3d6ba3ddc]` | PASS |
| `license` | `MIT` | PASS |

### Plugin Directory Structure

```
/tmp/check-plugin-repo/
├── .claude-plugin/
│   └── plugin.json         ✓
├── commands/               ✓  (12 .md files)
├── hooks/
│   └── hooks.json          ✓
├── scripts/
│   └── ai-maestro-hook.cjs ✓
├── skills/                 ✓  (11 subdirs)
├── LICENSE                 ✓
└── README.md               ✓
```

### Issues

- **MINOR:** `plugin.json` does not declare a `skills` field. The 11 skills are present on disk (in `skills/` directory) but are not listed in `plugin.json`. Claude Code uses directory convention for skill discovery, so this is not blocking, but an explicit declaration would improve portability and tooling support.

---

## 2. Skills Validation

All 11 skills present. All have valid YAML frontmatter with `name:` and `description:` fields. All skill directory names match the `name:` in their respective frontmatter.

| Skill | Size (bytes) | Frontmatter | Sections | name match | Status |
|-------|-------------|-------------|----------|------------|--------|
| `agent-identity` | 8177 | PASS | PASS | PASS | PASS |
| `agent-messaging` | 10271 | PASS | PASS | PASS | PASS |
| `ai-maestro-agents-management` | 3600 | PASS | PASS | PASS | PASS |
| `debug-hooks` | 3077 | PASS | PASS | PASS | PASS |
| `docs-search` | 2858 | PASS | PASS | PASS | PASS |
| `graph-query` | 3745 | PASS | PASS | PASS | PASS |
| `mcp-discovery` | 2937 | PASS | PASS | PASS | PASS |
| `memory-search` | 3673 | PASS | PASS | PASS | PASS |
| `planning` | 2987 | PASS | PASS | PASS | PASS |
| `team-governance` | 3435 | PASS | PASS | PASS | PASS |
| `team-kanban` | 3180 | PASS | PASS | PASS | PASS |

**Some skills have a `references/` subdirectory** (`agent-messaging`, `team-governance`). These are additional reference documents within the skill — valid pattern.

---

## 3. Commands Validation

All 12 command `.md` files present and each correctly references its corresponding `.sh` script.

| Command file | Script referenced | Status |
|-------------|-------------------|--------|
| `amp-delete.md` | `amp-delete.sh` | PASS |
| `amp-download.md` | `amp-download.sh` | PASS |
| `amp-fetch.md` | `amp-fetch.sh` | PASS |
| `amp-identity.md` | `amp-identity.sh` | PASS |
| `amp-inbox.md` | `amp-inbox.sh` | PASS |
| `amp-init.md` | `amp-init.sh` | PASS |
| `amp-read.md` | `amp-read.sh` | PASS |
| `amp-register.md` | `amp-register.sh` | PASS |
| `amp-reply.md` | `amp-reply.sh` | PASS |
| `amp-send.md` | `amp-send.sh` | PASS |
| `amp-status.md` | `amp-status.sh` | PASS |
| `amp-statusline.md` | `amp-statusline.sh` | PASS |

All 12 command entries in `plugin.json` point to `~/.local/bin/<name>.sh` — correct external script pattern (not bundled scripts).

**Commands count:** `plugin.json` declares 12 commands. 12 `.md` files on disk. Match: PASS.

---

## 4. Hooks Validation

### hooks.json Structure

| Hook type | Valid type | Matcher | Script exists | Timeout | Status |
|-----------|-----------|---------|---------------|---------|--------|
| `Notification` | PASS | `idle_prompt\|permission_prompt` | PASS | 5s | PASS |
| `Stop` | PASS | (none) | PASS | 5s | PASS |
| `SessionStart` | PASS | (none) | PASS | 5s | PASS |

All three hook types are valid per the Claude Code hooks specification.

The script path uses `${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs` — correct variable substitution pattern.

### Issues

- **NIT:** The `Notification` hook uses the combined matcher `idle_prompt|permission_prompt`. This fires the hook for both idle prompts (where message checking is appropriate) and permission prompts. For permission prompts, the hook correctly reads existing state to avoid overwriting the permission request context. This is functional but slightly over-broad — a dedicated `PermissionRequest` hook type would be cleaner.

---

## 5. Cross-References (XRef)

### README vs Skills on Disk

- All 11 skills on disk are mentioned in README: **PASS**
- README also mentions command names (`/amp-*`) and AID scripts (`aid-*.sh`) as separate table entries — these are commands/external scripts, not skills. This is a documentation choice, not an error.

### plugin.json commands vs command .md files

- 12 declared in `plugin.json`, 12 `.md` files on disk: **PASS**

### Hooks script xref

- `scripts/ai-maestro-hook.cjs` referenced in all 3 hook entries and exists on disk: **PASS**

### MAJOR Issue: `PermissionRequest` hook event handled in code but not declared in hooks.json

The hook script (`ai-maestro-hook.cjs`) handles a `PermissionRequest` case (lines handling `case 'PermissionRequest':` with full tool permission UI logic), but `hooks.json` does **not** register a `PermissionRequest` hook type. This means the `PermissionRequest` branch in the code is **dead code** — it will never execute because Claude Code will never call the hook for that event.

The hook only fires for `Notification` (with `permission_prompt` matcher), `Stop`, and `SessionStart`. The detailed permission request UI (description, options array with allow_once/allow_session/allow_always) built in the `PermissionRequest` case is never triggered.

**Impact:** The permission request UI feature is silently non-functional. Any dashboard functionality that reads `status: 'permission_request'` state will never receive it from this hook.

**Fix:** Add a `PermissionRequest` hook entry to `hooks.json`:
```json
"PermissionRequest": [
  {
    "hooks": [
      {
        "type": "command",
        "command": "node \"${CLAUDE_PLUGIN_ROOT}/scripts/ai-maestro-hook.cjs\"",
        "timeout": 5
      }
    ]
  }
]
```

---

## 6. Security Audit

### Script: `scripts/ai-maestro-hook.cjs`

| Check | Result | Severity |
|-------|--------|----------|
| Hardcoded secrets/passwords/API keys | None found | PASS |
| `eval()` usage | Not found | PASS |
| `child_process` / shell execution | Not found | PASS |
| Error handling (non-blocking) | `process.exit(0)` on error — PASS | PASS |
| Hardcoded `localhost:23000` | Present | MINOR |
| Path traversal risk (cwd from user input) | Present | MINOR |
| Stdin timeout (5s) | Present — PASS | PASS |
| Debug logging | Writes to `~/.aimaestro/chat-state/hook-debug.log` | NIT |

### MINOR: Hardcoded `localhost:23000`

The hook makes multiple `fetch()` calls to `http://localhost:23000` (the AI Maestro API). This is not configurable via environment variable. If AI Maestro runs on a different port, the hook silently fails.

**Recommendation:** Read port from `process.env.AIMAESTRO_PORT || process.env.PORT || 23000`.

### MINOR: Path traversal risk from `cwd`

The `cwd` value comes from `input.cwd || process.cwd()` (stdin input from Claude Code). It is passed directly to `path.join(os.homedir(), '.aimaestro', 'chat-state', ...)` via `hashCwd()`, and also compared directly in agent working directory lookups. If Claude Code ever provides a malicious `cwd` value, the hash is safe (MD5 digest only), but the direct string comparisons and agent API queries use the raw value.

In practice, `cwd` is provided by Claude Code itself (trusted), so actual exploitability is minimal. Still worth noting for defense-in-depth.

### NIT: Unbounded debug logging

The hook always writes to `~/.aimaestro/chat-state/hook-debug.log` via `debugLog()` (not gated on `DEBUG` env var). Over long sessions with many hook firings, this log can grow large. Consider gating on `process.env.DEBUG` or implementing log rotation.

---

## 7. Encoding

- **41 files checked** across all plugin directories
- All files: **UTF-8 encoding, no null bytes**
- Status: **PASS**

---

## 8. Counts Summary

| Element | Declared | On Disk | Match |
|---------|---------|---------|-------|
| Skills | not declared | 11 | N/A |
| Commands | 12 | 12 | PASS |
| Bundled scripts | — | 1 | PASS |
| Hook scripts | — | 1 (referenced) | PASS |
| Hook types | — | 3 | PASS |

---

## 9. Issues Registry

| ID | Severity | Category | Description |
|----|----------|----------|-------------|
| V-01 | MAJOR | XRef / Hooks | `PermissionRequest` case in hook script is dead code — not registered in `hooks.json` |
| V-02 | MINOR | Structure | `plugin.json` does not declare a `skills` field (11 skills on disk, undeclared) |
| V-03 | MINOR | Security | `localhost:23000` hardcoded in hook — not configurable via env var |
| V-04 | MINOR | Security | Raw `cwd` from stdin used in path operations (low real-world risk) |
| V-05 | NIT | Hooks | `Notification` matcher covers `permission_prompt` but `PermissionRequest` hook not added |
| V-06 | NIT | Security | Debug log always written (not gated on `DEBUG` env var) |

---

## Recommendations

1. **[MAJOR — V-01]** Add `PermissionRequest` to `hooks.json` to activate the permission request UI feature that is already fully implemented in the hook script.

2. **[MINOR — V-02]** Add a `skills` array to `plugin.json` listing all 11 skills by directory name for explicit declaration.

3. **[MINOR — V-03]** Replace `http://localhost:23000` in `ai-maestro-hook.cjs` with `http://localhost:${process.env.AIMAESTRO_PORT || process.env.PORT || 23000}`.

4. **[NIT — V-06]** Gate `debugLog()` calls behind `if (process.env.DEBUG)` or implement log rotation to prevent unbounded log growth.

---

*Report generated by manual validation pipeline. For semantic validation (A-F grade), run `/cpv-semantic-validation /tmp/check-plugin-repo`.*
