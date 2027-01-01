# SCEN-013 — 11th-HOUR Proposed Improvements

**Source report:** `reports/scenarios-runner/SCEN-013_20260421T094457Z.report.md`
**Run ID:** 20260421T092446Z
**Scenario:** R17 Core Plugin Enforcement (Codex Client)
**Verdict:** PARTIAL (21 PASS, 8 ADAPT, 4 SKIP, 1 FIX-committed, 2 BUGS noted)

This analysis reviews SCEN-013 execution, the BUG-001 fix landed during the run, and the two unresolved bugs (BUG-002 Codex launch flag, BUG-003 R17 wake-gate Claude-only) plus UI gaps that blocked full scenario drive-through. All proposals are categorized P0-P3 with problem/root-cause/fix/verification/priority rationale.

---

## P0 — Must-fix (blocking real Codex use)

### PROP-P0-001: Remove `--name` flag from Codex CLI launch (BUG-002)

**Problem:** Every Codex agent session launched by AI Maestro immediately exits with:
```
-r17-test % codex --name scen013-codex-r17-test
error: unexpected argument '--name' found
  tip: a similar argument exists: '--enable'
```
The agent stays in zsh, never reaches the Codex idle prompt. End-to-end Codex use is currently broken.

**Root cause (hypothesis):** AI Maestro's session launch code appends `--name <persona-name>` to every client binary invocation. This flag is Claude-specific (Claude Code accepts `--agent <name>` for persona injection). Codex CLI (tested: `codex-cli 0.121.0`) does not accept `--name`.

**Proposed fix:** Introduce per-client launch argument builders. Pseudocode:

```typescript
// services/sessions-service.ts or services/agents-core-service.ts (launch path)
function buildLaunchCommand(clientType: string, agentName: string, extraArgs: string[]): string[] {
  switch (clientType) {
    case 'claude':
      return ['claude', '--agent', `${agentName}-main-agent`, ...extraArgs]
    case 'codex':
      return ['codex', ...extraArgs]  // no --name equivalent
    case 'gemini':
      return ['gemini', ...extraArgs]
    case 'opencode':
      return ['opencode', ...extraArgs]
    default:
      return [clientType, ...extraArgs]
  }
}
```

**Specific source locations to audit (pre-verified with grep):**
- `services/agents-core-service.ts` — look for `--name` in launch-command assembly around the `[Sessions] Launched program` log line.
- `services/sessions-service.ts` — the session-start path.
- `lib/client-plugin-adapters/*-adapter.ts` — per-client glue.

**Verification command:**
```bash
# Create a Codex agent, click New Session, wait 3s, check terminal.
# Expected: Codex idle prompt (">" or similar) visible within 5s.
# Expected NO occurrence of "unexpected argument '--name'" anywhere in pm2 output.
pm2 logs ai-maestro --lines 100 --nostream | grep -E "unexpected argument|codex idle"
```

**Priority rationale (P0):** This blocks ALL Codex use, not just scenarios. A user who creates a Codex agent through the UI today cannot use Codex at all — the CLI exits immediately. It also cascades into BUG-003 (wake-gate untestable), SCEN-013 Phases 4-6 (untestable), and any future Codex-centric scenario.

**Risk:** LOW — isolated change to launch argument builder. No schema changes.

---

### PROP-P0-002: Make R17 wake-gate client-aware (BUG-003)

**Problem:** The R17 wake-gate in `services/agents-core-service.ts:1589-1610` reads ONLY `.claude/settings.local.json` to determine whether `ai-maestro-plugin` is installed. For Codex/Gemini/OpenCode agents this file does not exist (their equivalent is `.codex/installed-plugins/`, `.gemini/plugins/`, etc.), so `hasPlugin=false` is always returned. Wake-gate therefore ALWAYS fires `InstallElement` on every wake, even when the plugin IS already installed at the client-native paths.

**Behavioral impact today:** Wake-gate correctness is preserved by accident ("always reinstall" is a superset of "reinstall when missing"), but:
- ~23 gate operations burned on every wake for Codex/Gemini/OpenCode agents
- Risk of side effects from unnecessary install operations (e.g., file timestamps bumped, tracking manifests rewritten)
- The semantic check `hasPlugin` is wrong — it answers "no" even when the plugin IS present

**Root cause:** Same class as BUG-001 — a Claude-only check hardcoded into a client-agnostic path. The fix for BUG-001 (`scanCodexDirectory`) in `agent-local-config-service.ts` landed in commit e73ce441 but DOES NOT help `agents-core-service.ts` because the wake-gate has its own inlined `hasPlugin` logic.

**Proposed fix:** Replace the inlined `.claude/settings.local.json` check with a call to the shared scanner (or a new `hasCorePluginInstalled(workDir, clientType)` helper), so all clients use the same truth source:

```typescript
// services/agents-core-service.ts, around line 1589
const { scanAgentLocalConfig } = await import('@/services/agent-local-config-service')
const scan = scanAgentLocalConfig(agentId)
const hasPlugin = scan.data?.plugins?.some(p =>
  p.name === 'ai-maestro-plugin' && p.enabled !== false
) ?? false
```

Or, if invoking the full scanner is too expensive on every wake, a cheaper direct check:

```typescript
function hasCorePluginInstalled(workDir: string, clientType: string): boolean {
  if (clientType === 'claude') {
    const ls = readJsonSafe(path.join(workDir, '.claude', 'settings.local.json'))
    if (!ls) return false
    const plugins = (ls as any).enabledPlugins || {}
    const k = Object.keys(plugins).find(k => {
      const at = k.indexOf('@')
      return (at >= 0 ? k.substring(0, at) : k) === 'ai-maestro-plugin'
    })
    return !!k && plugins[k] !== false
  }
  if (clientType === 'codex') {
    return fs.existsSync(path.join(workDir, '.codex', 'installed-plugins', 'ai-maestro-plugin.json'))
  }
  if (clientType === 'gemini') {
    return fs.existsSync(path.join(workDir, '.gemini', 'plugins', 'ai-maestro-plugin'))
  }
  // ... other clients
  return false
}
```

**Verification command:**
```bash
# For a fresh Codex agent, trigger Wake via POST /api/agents/<id>/wake
# (requires agent to be hibernated first, which BUG-002 blocks, but a
# stand-in can delete the Codex manifest and hit wake)
rm /Users/<user>/agents/scen013-codex-r17-test/.codex/installed-plugins/ai-maestro-plugin.json
curl -X POST --cookie /tmp/auth.txt http://localhost:23000/api/agents/<id>/wake
# Log should show "[Wake] R17: ai-maestro-plugin missing — installing"
# File should re-appear: .codex/installed-plugins/ai-maestro-plugin.json
```

**Priority rationale (P0):** The wake-gate IS R17's enforcement point. If it's semantically wrong, R17 is load-bearing on a coincidence ("always reinstall"). A future optimization (e.g., "only reinstall when missing") would silently break R17 for Codex. Must be made client-aware NOW.

**Dependencies:** Best fixed alongside PROP-P0-001 since both address Codex-specific launch/wake paths. Can be merged in a single PR titled "fix: make session launch + R17 wake-gate client-aware".

**Risk:** LOW — local logic change. Tests: add an integration test per client that deletes the core plugin and verifies wake reinstalls it.

---

## P1 — Important UI gaps

### PROP-P1-001: Add Hibernate button to agent action menu

**Problem:** The agent actions menu (aria="Open agent actions menu") for an online agent offers ONLY "Delete Agent…". There is no UI path to hibernate an agent that is stuck in zsh (as happens after BUG-002) or to deliberately put the agent to sleep for plugin maintenance (scenario S022, S026).

**Root cause:** `components/agent-profile/*` — the action-menu only renders Delete Agent. No Hibernate/Stop option is wired in.

**Proposed fix:** Add Hibernate + Stop Session items to the action menu:
- **Stop Session** → `POST /api/sessions/{id}/stop` (graceful C-c + /exit + Enter). Requires sudo.
- **Hibernate** → `POST /api/agents/{id}/hibernate`. Requires sudo.

After either, the profile panel should refresh and show "Start Session" in place of "New Session / Resume Session".

**Files to modify:**
- `components/agent-profile/AgentProfileHeader.tsx` or equivalent (the component rendering the action-menu dropdown)
- Confirm `POST /api/agents/{id}/hibernate` is classified `strict` in `security-registry.json` so sudo-mode fires.

**Verification:**
- Create an online agent (any client), open action menu → should see Hibernate, Stop Session, Delete Agent.
- Click Hibernate → sudo modal → after sudo, sidebar shows agent moved to HIBER tab, Profile shows "Start Session".

**Priority rationale (P1):** UI gap that blocks scenario testability AND real-world use ("how do I put this agent to sleep without deleting it?"). But not data-destructive, and users have the /exit terminal workaround for Claude.

**Risk:** LOW — adds a menu item, calls existing endpoint.

---

### PROP-P1-002: setup-SCEN-NNN.sh should refuse to run when test remnants exist

**Problem:** During this run, `setup-SCEN-013.sh` captured a backup of `registry.json` that CONTAINED an orphan `scen013-codex-r17-test` entry from a prior incomplete run. STATE-WIPE at cleanup time correctly restored that backup, reintroducing the zombie. Runner had to perform a second UI delete to fully clean.

**Root cause:** `tests/scenarios/scripts/scenario-setup.sh` trusts the filesystem state as-is when making backups.

**Proposed fix:** Before capturing the backup, grep `registry.json` / `teams.json` for the scenario's own test-prefix (derived from the scenario number, e.g. `scen013-`, `cos-scen013-`). If any match is found, exit with:
```
SETUP_FAIL SCEN-013 — prior-run remnants detected in registry.json:
  - scen013-codex-r17-test (id=f78a8369-...)
  - ...
Run the scenario's cleanup script or delete via UI before retrying.
```

**Verification:** Intentionally leave a scen013-prefixed entry in registry.json, run setup-SCEN-013.sh → expect SETUP_FAIL with the offending entries listed.

**Priority rationale (P1):** Protects future runs from the same polluted-backup → zombie-restore trap. Failure-mode-prevention class change.

**Risk:** LOW — adds a precondition check; easy to revert.

---

### PROP-P1-003: Scenario frontmatter client mismatch (SCEN-013 copy-paste from SCEN-012)

**Problem:** SCEN-013 is clearly a copy of SCEN-012 with `client: codex` substituted. But step bodies still reference `.claude/settings.local.json`, `enabledPlugins: false`, Claude-specific log lines, etc. Real Codex paths differ and many "verify" steps are non-executable as-written.

**Root cause:** The `edit-scenario` skill does not have a `convert-to-client` helper that systematically re-writes client-specific paths when re-purposing a scenario.

**Proposed fix:** Add a `edit-scenario:convert-client` step that accepts `{ from: claude, to: codex, scenario_path: ... }` and applies the substitution table:

| Claude path/concept | Codex equivalent |
|---|---|
| `.claude/settings.local.json` | `.codex/installed-plugins/ai-maestro-plugin.json` (presence check) |
| `enabledPlugins: { "...": true }` | file `.codex/installed-plugins/<name>.json` exists |
| `claude --agent <name>-main-agent` | `codex` (no persona flag) |
| R17-TRUST auto-accept log line | (Codex-specific log, if any) |
| `~/.claude/plugins/cache/` | `~/.codex/plugins/cache/` (or agent-local .codex-plugin/) |

**Files to modify:** `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md` — rewrite steps S017, S023, S024, S027, S029 with Codex-native checks.

**Verification:** Re-run SCEN-013 after edit; steps that are currently ADAPT should land PASS.

**Priority rationale (P1):** Cosmetic today, but becomes a maintenance drag as more non-Claude client scenarios are added.

**Risk:** LOW — edits the .scen.md file only.

---

## P2 — Nice to have

### PROP-P2-001: Extend scanCodexDirectory for Gemini/OpenCode/Kiro symmetrically

**Problem:** Today's BUG-001 fix handles Codex only. Gemini, OpenCode, and Kiro agents would still suffer the "Plugins 0" symptom if they install a core plugin in their native layout.

**Root cause:** Speculative — haven't tested those clients yet. But the pattern will repeat.

**Proposed fix:** Mirror `scanCodexDirectory` into:
- `scanGeminiDirectory(workDir)` — reads `.gemini/plugins/<name>/` and similar
- `scanOpenCodeDirectory(workDir)` — opencode native layout
- `scanKiroDirectory(workDir)` — kiro native layout

Consolidate into a dispatch map:

```typescript
const NON_CLAUDE_SCANNERS: Record<string, (workDir: string) => AgentLocalConfig> = {
  codex: scanCodexDirectory,
  gemini: scanGeminiDirectory,
  opencode: scanOpenCodeDirectory,
  kiro: scanKiroDirectory,
}
```

And use `agent.program` (from registry) to pick the right one when `.claude/` is missing.

**Verification:** Create one agent of each non-Claude client, check Config tab shows Plugins 1 / Skills N for each.

**Priority rationale (P2):** Not blocking today because Gemini/OpenCode scenarios aren't heavily exercised yet, but will be needed when they are.

**Risk:** MED — requires knowing each client's native layout, which may drift.

---

### PROP-P2-002: "New Session" button should call `/restart` endpoint

**Problem:** "New Session" button in Profile panel sends keystrokes via `/api/sessions/{id}/command`. This works for Claude (typing `claude --agent …` into zsh works) but is brittle (any character-level quirk — escaping, terminal state — causes silent failure). For Codex, it attempted to send `codex --name <name>` which Codex rejected.

**Root cause:** UI assumes keystroke injection is equivalent to session restart; it is not.

**Proposed fix:** Wire "New Session" to `POST /api/sessions/{id}/restart` which:
1. Sends graceful exit sequence
2. Polls until shell is detected
3. Re-launches the client with proper per-client args (connects to PROP-P0-001)

**Files:**
- `components/agent-profile/WorkConfigurationSection.tsx` (or wherever the New Session button is) — replace the `/command` POST with `/restart` POST.
- `components/agent-profile/WorkConfigurationSection.tsx` — same for Resume Session, but restart with `--continue` flag appended.

**Verification:**
- Click New Session → tmux should show a clean `C-c`, then `/exit`, then re-launch client. No "unexpected argument" errors.
- Click Resume Session → same, but with `--continue` for Claude (or equivalent for Codex).

**Priority rationale (P2):** Not blocking today because people don't click New Session often, but fixes a source of silent bugs.

**Risk:** MED — changes the frontend-to-backend contract.

---

## P3 — Housekeeping

### PROP-P3-001: Clean up stale `.next.stale-*` directories

**Problem:** Project root has 5 untracked `.next.stale-*` directories from prior scenario runs (2026-04-20 and 2026-04-21 SCEN-009, SCEN-011). Each is ~10-100 MB. These accumulate across runs and aren't cleaned up.

**Root cause:** Earlier scenarios renamed `.next/` to `.next.stale-<run-id>` as a workaround for a stale-cache issue (see SCEN-011 MEMORY.md entry) but never deleted the renamed dir.

**Proposed fix:**
1. Add a cleanup step to `tests/scenarios/scripts/cleanup-overnight-batch.sh` or `kill-orphans.sh` that deletes `.next.stale-*` older than 24h.
2. Add to `.gitignore` if not already (`.next.stale-*`).
3. Delete the current 5 stale dirs manually (user approval required per Rule 0 since they're untracked).

**Verification:** After cleanup, `ls /Users/<user>/ai-maestro/.next.stale-*` returns "no such file or directory".

**Priority rationale (P3):** Disk-space cleanup, not correctness.

**Risk:** NONE — untracked scratch dirs.

---

### PROP-P3-002: Update MEMORY.md with Codex-specific patterns

**Problem:** My runner's MEMORY.md has detailed patterns for Claude scenarios (SCEN-010, SCEN-012 R17) but no Codex-specific patterns. SCEN-013 is the first Codex R17 test — future runs should not have to re-discover these:
- Codex has no `.claude/settings.local.json` — use `.codex/installed-plugins/` + `.codex-plugin/plugin.json`
- Codex plugin install produces 41 paths, 25 skills
- Profile action menu for Codex agents is Delete-only (no Hibernate)
- `codex --name <name>` fails — don't attempt New Session on Codex until PROP-P0-001 lands
- R17 wake-gate "hasPlugin" check is Claude-only — see BUG-003

**Proposed fix:** Add an entry to `.claude/agent-memory/scenario-runner/MEMORY.md`:

```markdown
## SCEN-013 run 2026-04-21 — PARTIAL (21 pass, 8 adapt, 4 skip, BUG-001 fixed in-place)

**Codex-specific patterns discovered:**
- No .claude/settings.local.json for Codex — use .codex/installed-plugins/<name>.json
- Codex plugin manifest path: <workdir>/.codex/installed-plugins/ai-maestro-plugin.json
- Core plugin manifest path: <workdir>/.codex-plugin/plugin.json (name: "ai-maestro-plugin-codex")
- Skills at <workdir>/.agents/skills/<name>/SKILL.md (25 skills for ai-maestro-plugin)
- Profile action menu for Codex: Delete Agent only (no Hibernate) — PROP-P1-001 filed
- New Session button sends `codex --name <name>` which Codex rejects — PROP-P0-001 filed
- R17 wake-gate only checks .claude/settings.local.json — always fires for Codex (PROP-P0-002)

**BUG-001 fix landed in commit e73ce441:** scanAgentLocalConfig now routes to
scanCodexDirectory when .codex/installed-plugins/ exists.
```

**Priority rationale (P3):** Runner's own memory — helps the next run; no user impact.

**Risk:** NONE.

---

### PROP-P3-003: Reports + screenshots folder auto-purge policy

**Problem:** `reports/scenarios-runner/screenshots/SCEN-013_20260421T092446Z/` contains ~35 JPEGs from this single run. No auto-purge logic kicked in (Rule 10 says purge only on full PASS with all bugs verified-fixed — this run is PARTIAL so screenshots are retained as evidence, correctly).

**Root cause:** Not a bug — Rule 10 intentional. But accumulated runs will fill disk.

**Proposed fix:** Add to janitor plugin: weekly sweep of `reports/scenarios-runner/screenshots/` to move anything older than 14 days to `reports_dev/` (gitignored) regardless of PASS/PARTIAL verdict. Maintains recent-run evidence while preventing indefinite accumulation.

**Verification:** Run janitor, check SCEN-002 (>14 days old) screenshots moved; SCEN-013 (today) still in place.

**Priority rationale (P3):** Maintenance.

**Risk:** NONE — moves to gitignored dir, reversible via git history.
