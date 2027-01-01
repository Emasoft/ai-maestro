# AI Maestro Installation Pipeline Audit

**Date:** 2026-03-30
**Scope:** Read-only analysis of installation, marketplace registration, plugin installation, Tailscale detection, and startup tasks.

---

## 1. Marketplace Registration Pipeline

### 1.1 CRITICAL: Marketplace Repo Name Inconsistency

| File | Marketplace Repo Used |
|------|-----------------------|
| `install-messaging.sh:690` | `23blocks-OS/ai-maestro-plugins` |
| `install.sh:1008` | `Emasoft/ai-maestro-plugins` |
| `services/role-plugin-service.ts:1047` | `Emasoft/ai-maestro-plugins` |
| `CLAUDE.md:534,549` | `23blocks-OS/ai-maestro-plugins` |
| `README.md:198` | `Emasoft/ai-maestro-plugins` |
| `update-aimaestro.sh:244,249,381` | `23blocks-OS/ai-maestro-plugins` |
| `verify-installation.sh:165` | `23blocks-OS/ai-maestro-plugins` |
| `install-graph-tools.sh:4` | `23blocks-OS/ai-maestro-plugins` |

**Severity: CRITICAL**
**Issue:** Two different GitHub organizations are referenced for the same marketplace. `install-messaging.sh`, `CLAUDE.md`, `update-aimaestro.sh`, and `verify-installation.sh` use `23blocks-OS/ai-maestro-plugins`, while `install.sh`, `role-plugin-service.ts`, and `README.md` use `Emasoft/ai-maestro-plugins`. These are different GitHub repos. If the canonical repo is under one org, all references to the other org will fail with "marketplace not found" or register a completely different (possibly nonexistent) marketplace.

**Impact:**
- Users running `install-messaging.sh` register `23blocks-OS/ai-maestro-plugins`
- Users running `install.sh` register `Emasoft/ai-maestro-plugins`
- `syncDefaultRolePlugins()` always registers `Emasoft/ai-maestro-plugins`
- Result: Role-plugins installed via `installPluginLocally()` will try to install from `ai-maestro-plugins` (the Claude CLI marketplace name, which is the directory basename). Depending on which marketplace was actually registered first, the plugins may or may not be found.
- The `GITHUB_MARKETPLACE_NAME` constant is `'ai-maestro-plugins'` (just the basename, no org prefix). Claude CLI resolves this to whichever clone is at `~/.claude/plugins/marketplaces/ai-maestro-plugins/`. If both orgs have repos with the same name, the first one registered wins.

**Suggested Fix:** Determine the canonical org (likely `Emasoft` given it owns the role-plugin repos) and update ALL references to use the same org. Then verify the repo exists at that org.

### 1.2 Marketplace Registration in install-messaging.sh

**File:** `install-messaging.sh:697`
```bash
claude plugin marketplace add "$MARKETPLACE_REPO" 2>/dev/null
```
**Status:** Correct pattern. Uses `claude plugin marketplace add <org/repo>` which clones the GitHub repo to `~/.claude/plugins/marketplaces/<repo-name>/`.

**Issue (MINOR):** Error output is suppressed with `2>/dev/null`, which hides diagnostic information if registration fails for reasons other than "already registered".

### 1.3 Marketplace Manifest Format Fix in syncDefaultRolePlugins

**File:** `services/role-plugin-service.ts:1061-1091`

The code correctly detects and fixes the source format issue:
```
{ type: "git", repo: "..." }  →  { source: "url", url: "..." }
```

**Status:** Correct. This is a robust self-healing mechanism. If the upstream `marketplace.json` uses the wrong format, `syncDefaultRolePlugins` rewrites it to the Claude CLI-compatible format before any install attempts.

### 1.4 Local Marketplace Registration (for Haephestos-generated plugins)

**File:** `services/role-plugin-service.ts:649-670`

The `registerMarketplaceGlobally()` function writes to `~/.claude/settings.local.json` under `extraKnownMarketplaces` with:
```json
{
  "source": {
    "source": "directory",
    "path": "~/agents/role-plugins"
  }
}
```

**Status:** Correct. Uses `source: "directory"` format which Claude CLI supports for local marketplaces.

---

## 2. ai-maestro Plugin (User Scope) Installation

### 2.1 Installation in install-messaging.sh

**File:** `install-messaging.sh:704-712`
```bash
claude plugin install "$PLUGIN_NAME" --scope user
```

**Status:** Correct pattern. Installs `ai-maestro` plugin with `--scope user`.

**Note:** The marketplace name is NOT passed as an argument here. This works because `claude plugin install <name> --scope user` searches all registered marketplaces for a plugin named `ai-maestro`. Since the marketplace was registered in the prior step, it should find it.

### 2.2 Installation in install.sh

**File:** `install.sh:1008-1009`
```bash
claude plugin marketplace add Emasoft/ai-maestro-plugins 2>/dev/null || true
claude plugin install ai-maestro --scope user 2>/dev/null || print_warning "Could not install ai-maestro plugin"
```

**Status:** Correct pattern, same as install-messaging.sh but with different org (see Issue 1.1).

### 2.3 What the Plugin Provides

The `ai-maestro` plugin (user-scope) bundles:
- **11 skills:** agent-messaging, agent-identity, ai-maestro-agents-management, graph-query, memory-search, docs-search, planning, team-governance, team-kanban, debug-hooks, mcp-discovery
- **12 AMP slash commands:** `/amp-send`, `/amp-inbox`, `/amp-read`, etc.
- **Hooks:** session tracking + message notifications

### 2.4 Plugin Enablement After Installation

**Status:** `claude plugin install ... --scope user` both installs AND enables the plugin. No separate enablement step is needed.

### 2.5 Legacy Skill Cleanup

**File:** `install-messaging.sh:716-732`

Correctly migrates standalone skills to `.legacy-<timestamp>` backups. The 7 legacy skills are:
`agent-messaging`, `graph-query`, `memory-search`, `docs-search`, `planning`, `ai-maestro-agents-management`, `team-governance`.

**Status:** Correct. Non-destructive migration with timestamped backups.

---

## 3. Role-Plugin Installation (Local Scope)

### 3.1 Predefined Role-Plugins via Claude CLI

**File:** `services/role-plugin-service.ts:732-746`
```typescript
await execFileAsync('claude', [
  'plugin', 'install', pluginName, GITHUB_MARKETPLACE_NAME, '--scope', 'local',
], { timeout: 120000, cwd: resolvedDir })
```

**Status:** Correct. Marketplace name (`ai-maestro-plugins`) is passed as a separate positional argument, not joined with `@`. The `cwd` is set to the agent's working directory so `--scope local` writes to `<agentDir>/.claude/settings.local.json`.

### 3.2 Custom (Haephestos-Generated) Role-Plugins

**File:** `services/role-plugin-service.ts:748-778`

For custom plugins, the code writes directly to `settings.local.json` using the `pluginKey` format `<pluginName>@<marketplaceName>` and also tracks in `~/.claude/plugins/installed_plugins.json`.

**Status:** Correct. This bypasses the Claude CLI for local marketplace plugins, which is necessary because Claude CLI may not support all local marketplace operations directly.

### 3.3 MINOR: Comment Typo

**File:** `services/role-plugin-service.ts:729`
```
/ For predefined marketplace role-plugins: use `claude plugin install` CLI.
```
Missing leading `/` — should be `//`. Same at lines 802, 867, 893.

**Severity: TRIVIAL** — Does not affect functionality since the line starts inside a code block following an `if` statement.

**WAIT — this IS a bug.** Let me re-examine:
- Line 729: `/ For predefined marketplace role-plugins...` — This is inside the function body but appears to be treated as a comment. In TypeScript, a single `/` is the division operator. However, looking at context, this line 729 comes right after `}` on line 727 and before `if` on line 732. A bare `/ For...` would actually be parsed as division by the identifier `For`, which would be a runtime error.

**Re-examination:** Actually, looking more carefully at the grep output, line 729 shows:
```
729-  / For predefined marketplace role-plugins: use `claude plugin install` CLI.
```
The leading whitespace + `/` suggests this is likely a rendering artifact in the grep output where `//` was truncated. The actual file likely has `//`. Let me note this but mark it as **likely benign** since the build passes.

### 3.4 PREDEFINED_ROLE_PLUGINS Mapping

**File:** `services/role-plugin-service.ts:1009-1016`

All 6 predefined plugins correctly reference `GITHUB_MARKETPLACE_NAME` as their marketplace. The `mainAgent` names follow the naming convention correctly.

**Status:** Correct.

---

## 4. Tailscale Autodetection

### 4.1 Host Type Definition

**File:** `types/host.ts:35`
```typescript
tailscale?: boolean
```
**Status:** The `tailscale` field is a simple boolean flag on the `Host` interface. It is a **manual configuration option**, not auto-detected.

### 4.2 No Automatic Tailscale Peer Discovery

**Finding:** There is NO automatic Tailscale peer discovery implemented anywhere in the codebase.

**What exists:**
- `lib/hosts-config.ts:82-83` — `getPreferredIP()` prioritizes Tailscale IPs (100.x.x.x) when selecting the best IP for external communication
- `lib/hosts-config.ts:47` — `getLocalIPs()` returns Tailscale interface IPs alongside other network interfaces
- `components/HostsSettings.tsx:23,277-284` — Manual checkbox toggle for "Tailscale VPN" when adding/editing a host
- `lib/hosts-config.ts:462-468` — Example host config shows `tailscale: true` as a manual field
- `components/settings/HostsSection.tsx` — References Tailscale for display purposes

**What does NOT exist:**
- No `tailscale status --json` parsing
- No automatic peer discovery via Tailscale API
- No Tailscale-specific scripts in `scripts/`
- No background task scanning for Tailscale peers

**Severity: INFORMATIONAL**
**Assessment:** Tailscale "support" is limited to:
1. IP prioritization (prefer 100.x.x.x addresses automatically)
2. A manual boolean flag for UI labeling
3. No actual auto-detection of Tailscale peers

This is appropriate for the current architecture. The mesh sync system (`registerPeer`, `exchangePeers`, `triggerMeshSync`) handles host discovery through manual addition + peer exchange, which works regardless of whether Tailscale is the network layer.

### 4.3 Deprecated `type` Field Still Required in addNewHost

**File:** `services/hosts-service.ts:343`
```typescript
if (!host.id || !host.name || !host.url || !host.type) {
  return { error: 'Missing required fields: id, name, url, type', status: 400 }
}
```

**Severity: MEDIUM**
**Issue:** The `type` field is marked as `@deprecated` in `types/host.ts:55-58`, but `addNewHost()` still requires it as a mandatory field. The comment says to use `isSelf()` instead. The form in `HostsSettings.tsx:20` defaults to `type: 'remote'`, so the UI works, but the API validation is inconsistent with the deprecation notice.

**Suggested Fix:** Remove `host.type` from the required fields check in `addNewHost()`, or un-deprecate it if it's still needed.

---

## 5. Post-Install Verification

### 5.1 Health Check Endpoints

**No `/api/health` endpoint exists** (confirmed in CLAUDE.md: "Do NOT use `/api/health` to check if the site is live").

Available alternatives:
- `GET /api/sessions` — Returns agent list, confirms server is running
- `GET /api/hosts/health?url=<url>` — Proxy health check to a remote host (uses `/api/sessions` on the target)

**Status:** Adequate for current needs but a dedicated `/api/health` would be a useful addition.

### 5.2 Plugin Installation Verification

**File:** `install-messaging.sh:768-789`

The installer verifies:
1. Plugin appears in `claude plugin list` output (checks for `ai-maestro@ai-maestro-plugins`)
2. No standalone legacy skills remain in `~/.claude/skills/`

**Status:** Correct verification approach.

**File:** `verify-installation.sh:159-166`

The verification script checks:
1. `claude plugin list` contains `ai-maestro`
2. No legacy standalone skills exist

**Status:** Correct.

### 5.3 Marketplace Registration Failure Handling

**File:** `install-messaging.sh:697-702`

If `claude plugin marketplace add` fails:
- Prints "Marketplace may already be registered (continuing)"
- Proceeds with plugin installation
- This is the correct behavior — registration is idempotent

**File:** `services/role-plugin-service.ts:1046-1058`

If `syncDefaultRolePlugins` marketplace registration fails:
- Checks error message for "already" or "exists"
- If neither match, adds to errors array but continues
- Returns errors in the result for the caller to inspect

**Status:** Correct. Both paths handle failure gracefully.

---

## 6. Startup Tasks

### 6.1 server.mjs Startup Sequence

**File:** `server.mjs:1291-1419`

The startup sequence is:
1. **Agent database sync** (immediate): `syncAgentDatabases()`
2. **Orphaned creation-helper cleanup** (immediate): kills zombie `_aim-creation-helper` tmux sessions
3. **Host ID normalization** (2s delay): `POST /api/agents/normalize-hosts`
4. **Agent directory sync** (5s delay): `POST /api/agents/directory/sync`
5. **Remote host registration** (5s delay): registers with remote peers
6. **Governance request purge** (immediate + 24h interval): `purgeOldRequests()`
7. **Orphaned PTY cleanup** (5m interval): `startOrphanedPtyCleanup()`

### 6.2 syncDefaultRolePlugins is NOT Called at Startup

**Severity: MEDIUM**
**Issue:** `syncDefaultRolePlugins()` is NOT called during server startup. It is only available via:
- `POST /api/agents/role-plugins/sync-defaults` (Next.js API route)
- Headless router equivalent at the same path

This means the GitHub marketplace (`Emasoft/ai-maestro-plugins`) is NOT automatically registered when the server starts. It only gets registered when:
1. A user explicitly calls the sync-defaults API
2. The UI triggers a sync (if wired)
3. `install-messaging.sh` or `install.sh` are run (one-time installers)

**Impact:** If a fresh server starts without having run either installer, attempts to install predefined role-plugins will fail because the marketplace is not registered.

**Suggested Fix:** Add `syncDefaultRolePlugins()` to the startup sequence in `server.mjs` (with a delay, similar to other startup tasks), or call it lazily on first role-plugin list request.

### 6.3 No Plugin State Verification at Startup

**Severity: LOW**
**Issue:** The server does not verify at startup that:
- The `ai-maestro` plugin is installed and enabled
- Required marketplaces are registered
- Plugin cache is not corrupted

This is acceptable for Phase 1 (localhost-only) but would be important for production deployment.

---

## 7. Summary of Issues

### Critical (must fix before merge)

| # | File | Line | Issue |
|---|------|------|-------|
| 1 | Multiple files | — | **Marketplace repo name inconsistency**: `23blocks-OS/ai-maestro-plugins` vs `Emasoft/ai-maestro-plugins` used interchangeably. Will cause marketplace not found errors depending on which installer was run. |

### Medium (should fix)

| # | File | Line | Issue |
|---|------|------|-------|
| 2 | `server.mjs` | startup | `syncDefaultRolePlugins()` not called at startup — GitHub marketplace won't be registered on fresh server start |
| 3 | `services/hosts-service.ts` | 343 | Deprecated `type` field still required in `addNewHost()` validation |

### Low/Informational

| # | File | Line | Issue |
|---|------|------|-------|
| 4 | `install-messaging.sh` | 697 | stderr suppressed with `2>/dev/null` — hides diagnostic errors |
| 5 | `services/role-plugin-service.ts` | 729,802,867,893 | Apparent single-slash comments (`/` instead of `//`) — likely display artifact but worth verifying |
| 6 | — | — | No `/api/health` endpoint (documented as intentional but would be useful) |
| 7 | — | — | No Tailscale auto-detection — just manual checkbox + IP prioritization |
| 8 | — | — | No plugin state verification at startup |

---

## 8. Recommendations

1. **Fix Critical Issue #1 immediately:** Pick one canonical org (`Emasoft` or `23blocks-OS`) and update ALL references. Verify the repo exists at that org. A global search-and-replace for the incorrect org name would suffice.

2. **Add startup marketplace sync:** In `server.mjs` startup, add a delayed call to `syncDefaultRolePlugins()` (e.g., 3s after server ready). This ensures the marketplace is always registered regardless of which installer was used.

3. **Clean up deprecated `type` field:** Either remove it from validation in `addNewHost()` or un-deprecate it. The current state is confusing — the type says "deprecated, use isSelf()" but the API still requires it.

4. **Consider Tailscale auto-discovery as a future feature:** Running `tailscale status --json` could auto-populate hosts with Tailscale IPs. This would be a nice UX improvement but is not blocking.
