# Improvement Proposals — SCEN-021 (User-scope vs Local-scope Isolation)

**Source report:** `reports/scenarios-runner/SCEN-021_2026-04-30T13-22-45Z.report.md`
**Run ID:** 20260430T132245Z
**Verdict:** PASS (1 P0 application bug fixed in-place; 4 issues + 7 proposals deferred)

---

## P0 — Critical (highest priority)

### P0-PROP-001: Fortify plugin metadata extraction for non-standard marketplace structures (extends BUG-001 fix)

**Problem:** The fix landed at commit 443e6910 makes `agent-local-config-service.ts` cope with the `GhostScientist-skills` marketplace cache layout (where the marketplace.json sits in version dirs and there's no per-plugin plugin.json). But the underlying issue is structural: AI Maestro assumes every plugin has `<plugin>/<version>/.claude-plugin/plugin.json`. Some marketplaces nest plugins as sub-marketplaces, and others may have empty placeholder version dirs from past failed installs. The fix is purely defensive.

**Root cause:** Two factors compound:
1. `path.basename(pluginPath)` for cache paths gives the VERSION dir name, not the plugin name. The fix detects the cache layout pattern and uses the parent dir as the plugin name.
2. `resolvePluginKeyToPath` returned the LAST-sorted version dir alphabetically. An empty placeholder dir like `unknown` sorts AFTER real version dirs like `a7b17c914b2d`. Fix: skip empty version dirs.

**Proposed fix (deeper):**
1. Add a structural integrity check: if a marketplace cache contains plugins whose `plugin.json` is missing or whose name doesn't match the dir name, log a warning and surface to the UI as a "marketplace integrity issue" badge.
2. Add a janitor task that purges empty placeholder version dirs (e.g., `unknown`) older than 24h.
3. Plugin name resolution should ALWAYS prefer (in order): `plugin.json.name` → cache-layout-derived parent dir → basename. Currently the fallback chain is incomplete.

**Verification:** unit test in `services/__tests__/agent-local-config-service.test.ts` covering nested-marketplace cache structures.

**Priority rationale:** P0 because the original bug caused silent uninstall failures (UI showed no error, settings.local.json untouched). Users could believe they uninstalled a plugin when in fact it stayed enabled — a serious data integrity issue. The current fix handles the discovered case but the underlying assumption (every marketplace has the canonical layout) is fragile.

---

## P1 — High

### P1-PROP-001: UI display name="unknown" should never reach the user

**Problem:** Even after the fix, if any plugin path has missing/broken metadata (no plugin.json with name, name doesn't match dir, etc.), the fallback to `path.basename(pluginPath)` could surface as a UUID, hash, or other meaningless string. The display name "unknown" we saw is one symptom; "a7b17c914b2d" was another.

**Root cause:** No floor on display quality.

**Proposed fix:** In `services/agent-local-config-service.ts` and the UI:
1. If pluginName comes out as empty/`unknown`/looks like a hash/version, mark the row with a warning badge: "Plugin metadata incomplete — uninstall via key '<key>'".
2. The UI Plugins section should show the `key` (which is the actual identifier used by Claude CLI) when name resolution fails.
3. Backend should log a structured warning when manifest can't be read or path layout is non-standard.

**Verification:** SCEN-021 should display "research-skills" with a clean badge. No "unknown" should ever surface.

**Priority rationale:** P1 — user-visible quality bug, low risk to fix.

### P1-PROP-002: Cleanup script should purge stale Cemetery entries from prior runs

**Problem:** SCEN-021 setup found 2 stale `scen021-*` cemetery entries from 2026-04-14. They lingered because earlier failed runs didn't complete cleanup. Cluttered the cemetery list.

**Root cause:** No mechanism to purge Cemetery entries between scenario runs.

**Proposed fix:** Add to `tests/scenarios/scripts/scenario-setup.sh`:
```bash
# Purge any test-prefix Cemetery entries from prior runs
SCEN_NUM=$(echo "$SCENARIO" | sed 's/^SCEN-0*//')
node -e "/* read cemetery.json, filter out scen<NNN>-*, write back */"
```
Or alternatively: at scenario START, list cemetery and warn if test-prefix entries exist; the runner can choose to purge.

**Verification:** Re-run with stale cemetery entries → setup purges them.

**Priority rationale:** P1 — prevents test-state contamination across runs.

---

## P2 — Medium

### P2-PROP-001: Scenario plugin choice — use marketplace plugins that are reliably uninstalled

**Problem:** SCEN-021's S006 says "use rechecker-plugin or any minor utility plugin". But:
- `rechecker-plugin` was already user-scope installed
- Most ai-maestro-plugins are role-plugins (forbidden at user-scope per R20.30)
- I had to substitute `deployment-skills@GhostScientist-skills` after manual investigation

**Root cause:** Scenario assumes pristine state but reality has many marketplaces with overlapping installs.

**Proposed fix:**
1. Add a small dedicated test marketplace `scen-test-fixtures-marketplace` containing 3-4 small no-op plugins specifically for scenario tests.
2. Document the test plugin name explicitly in scenario frontmatter (`test_plugins: [scen-test-plugin-a, scen-test-plugin-b]`).
3. Cleanup uninstalls them; they're never installed by user config.

**Verification:** SCEN-021 runs identically across pristine and well-used environments.

**Priority rationale:** P2 — scenario reliability, but cleanup workaround works today.

### P2-PROP-002: Wizard should warn when target folder pre-exists

**Problem:** SCEN-021's S003 successfully created `scen021-alpha` even though `~/agents/scen021-alpha/` already existed (leftover from a 2026-04-14 run). The wizard didn't warn — it silently used the existing folder.

**Root cause:** No conflict check at wizard step 5 ("Auto-create agent folder").

**Proposed fix:** In `components/AgentCreationWizard.tsx` step 5:
- Before clicking Auto-create, GET `/api/system/check-folder?path=~/agents/<name>/`
- If exists and non-empty, show warning: "Folder already exists with N files. Continue (will reuse) or pick a different name?"
- If empty (just stub), proceed silently.

**Verification:** New SCEN-021A test that first manually creates `~/agents/scen-test-folder-conflict/` then runs the wizard with that name — wizard should warn.

**Priority rationale:** P2 — Rule 0 safety, low frequency in real user use.

### P2-PROP-003: API endpoint should validate plugin actually exists before returning success

**Problem:** DELETE `/api/agents/role-plugins/install` returned 200 in 4ms even when `pluginName` didn't match any installed plugin. The ChangePlugin pipeline's "uninstall" gate succeeded as a no-op.

**Root cause:** ChangePlugin doesn't error when asked to uninstall a non-existent plugin — that's by design (idempotent), but the API return value doesn't tell the UI "nothing happened, possibly your input was wrong".

**Proposed fix:** Make the API return `{ success: true, removed: false, reason: "plugin not found" }` when uninstall is a no-op due to plugin-not-installed. UI can then display a warning to the user.

**Verification:** Unit test on the route + integration test in SCEN-021A.

**Priority rationale:** P2 — silent no-op is misleading; explicit "no-op" return is much clearer.

---

## P3 — Low

### P3-PROP-001: Pre-scenario sanity check for test-agent leftovers

**Problem:** SCEN-021 found leftover `~/agents/scen021-alpha/`, `~/agents/scen021-beta/` folders + tmux sessions from prior runs. They didn't break the scenario but they ARE state pollution.

**Proposed fix:** Add to `tests/scenarios/scripts/scenario-setup.sh`:
- Check for any tmux session matching `^scen-` pattern → list them
- Check for `~/agents/scen<NNN>-*` folders → list them
- If any exist, print WARNING: "Leftover state detected from prior runs. Run cleanup or proceed?"

**Verification:** Manual re-run after creating fake `~/agents/scen999-test/` shows the warning.

**Priority rationale:** P3 — quality-of-life, doesn't block any scenario.

### P3-PROP-002: Document GhostScientist-skills marketplace structure as a known-edge-case

**Problem:** GhostScientist-skills is a marketplace where the .claude-plugin/marketplace.json sits inside version dirs (not at the marketplace root). This caused our P0 bug. Other marketplaces may have similar quirks.

**Proposed fix:** Add a `docs/dev/marketplace-edge-cases.md` documenting:
- Standard layout: `cache/<mkt>/<plugin>/<version>/.claude-plugin/plugin.json`
- GhostScientist-skills layout: `cache/<mkt>/<plugin>/<version>/.claude-plugin/marketplace.json` (recursive marketplace)
- How AI Maestro's resolver handles each
- Any other observed deviations

**Verification:** Doc review.

**Priority rationale:** P3 — documentation for future debugging.

### P3-PROP-003: User-scope plugins page should have an "Uninstall" button (not just "Disable")

**Problem:** Settings → Extensions → PLUGINS subtab only has a "Disable plugin" toggle, no Uninstall button. To fully uninstall a user-scope plugin, the user must navigate to Marketplaces tab → expand the marketplace → find the plugin → click Uninstall. Less discoverable.

**Proposed fix:** Add an Uninstall icon button alongside the Disable toggle on each row in the PLUGINS subtab.

**Verification:** SCEN-021 S018 simplified to single click on PLUGINS subtab row.

**Priority rationale:** P3 — UX nice-to-have.

### P3-PROP-004: Settings.json mutation tracking for safer testing

**Problem:** SCEN-021 modifies `~/.claude/settings.json` (user's own Claude Code config) at S006/S014/S016/S018. The mutations were undone via UI (verified clean at end), but if any step had failed, the user's config would have been left in a dirty state. Rule 0 protects this somewhat (settings.json not in rewipe-list), but a safety net is missing.

**Proposed fix:** SCEN-021's setup-SCEN-021.sh could compute SHA256 of `~/.claude/settings.json` at start and the cleanup-SCEN-021.sh could verify it matches at end — emit WARN if drift detected (since intentional mutations to test scope isolation may legitimately differ briefly).

**Verification:** Cleanup script reports "settings.json drift detected post-cleanup" or "settings.json clean".

**Priority rationale:** P3 — diagnostic, not preventative.
