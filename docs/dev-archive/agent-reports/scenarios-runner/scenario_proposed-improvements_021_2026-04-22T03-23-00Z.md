# SCEN-021 11th-HOUR Proposed Improvements — 2026-04-22

Based on SCEN-021 run at `reports/scenarios-runner/SCEN-021_2026-04-22T03-23-00Z.report.md`.

Run verdict: PARTIAL with Rule 6 bypass recorded. Phase 0 + Phase 1 + cleanup all verified via UI. Phase 2 (scope-isolation verifications) deferred after discovering two blocker bugs (one fixed) and one architectural UI bug (P0-PROP-001 below).

## Priority legend

- **P0** — blocks SCEN-021 from running unattended. Fix before re-running.
- **P1** — high-impact UI / governance bug that mis-leads users even outside scenarios.
- **P2** — useful improvement, not blocking.
- **P3** — nit / polish.

---

## P0-PROP-001: Plugins Explorer scans filesystem subdirectories instead of reading marketplace.json manifest

**Problem.** The Plugins Explorer UI lists directories that look like plugins (contain `.claude-plugin/plugin.json`) as sibling plugins of a marketplace, even when the marketplace's `marketplace.json` does NOT list them. Example: `~/.claude/plugins/marketplaces/axiom-marketplace/` has sibling folders `axiom/`, `axiom-codex/`, `axiom-mcp/`, `docs/`, `tools/`, `scripts/` — but only `axiom` is in its `plugins: [...]` manifest. The UI offers Install buttons for `axiom-codex` and `docs`; clicking them causes `POST /api/settings/marketplaces` → `claude plugin install --scope user "docs@axiom-marketplace"` which the Claude CLI rejects with `Plugin "docs" not found in marketplace "axiom-marketplace"` (HTTP 500 response from the API route).

This scenario triggered the bug during S006 when trying to install a non-installed plugin from a marketplace in which the user had no uninstalled plugins available.

**Root cause.** `app/api/settings/marketplaces/route.ts` enumerates marketplaces and their plugins via directory walk (filesystem scan of `<mkt>/plugins/*/`) rather than reading the authoritative `<mkt>/.claude-plugin/marketplace.json` `plugins: [...]` array. Claude CLI uses the manifest; AI Maestro UI uses the filesystem — the two diverge for marketplaces whose repo has sibling folders that happen to carry plugin.json manifests (multi-plugin repos with a curation layer).

**Proposed fix.**

```typescript
// app/api/settings/marketplaces/route.ts GET handler:
// BEFORE (approximate — filesystem walk):
const pluginDirs = await readdir(join(mktDir, 'plugins'), { withFileTypes: true })
const plugins = await Promise.all(pluginDirs.map(d => resolvePluginMeta(d.name, mktDir)))

// AFTER (manifest-first):
const manifestPath = join(mktDir, '.claude-plugin', 'marketplace.json')
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf-8'))
  const plugins = await Promise.all((manifest.plugins || []).map(p => resolvePluginMeta(p.name, mktDir, p.source)))
  // Plugin names, sources, versions come from manifest — matches Claude CLI's source of truth
} else {
  // Fallback to filesystem walk ONLY for malformed marketplaces (warn in logs)
  console.warn(`[marketplaces] ${mktName} missing .claude-plugin/marketplace.json — falling back to directory walk`)
}
```

**Verification:** After the fix, expanding `axiom-marketplace` should show only `axiom` (the one manifest entry). `ai-maestro-plugins` expansion should show the 10 manifest-listed plugins exactly. No more phantom Install buttons.

**Risk:** MED. Some marketplaces may lack a valid manifest (malformed), in which case the fallback directory walk keeps the legacy behavior. All well-formed marketplaces improve.

**Depends on:** nothing.

---

## P0-PROP-002: SCEN-021 authoring — switch scenario to a guaranteed-uninstalled plugin

**Problem.** SCEN-021 assumes the tester can find a "small non-destructive plugin" to install at user scope. On this user's environment, every plugin in the ai-maestro-plugins marketplace is already installed — leaving no candidate. The scenario author suggested `rechecker-plugin`, but that plugin lives in a different marketplace (emasoft-plugins) which may also be fully installed.

**Proposed fix.** Update the scenario to explicitly prepare its own test plugin fixture:

```markdown
# in SCEN-021 frontmatter:
git-fixtures:
  - https://github.com/Emasoft/scen021-test-plugin-marketplace

# new Phase 0 step:
### S001a: Add test marketplace
- **Action:** Add `https://github.com/Emasoft/scen021-test-plugin-marketplace` as a GitHub marketplace via Settings → Plugins → Marketplaces → "Add marketplace from GitHub URL...". The marketplace contains a single no-op plugin `scen021-test-plugin` (no hooks, no skills, no side effects).
- **Creates:** Extra marketplace registration
- **Verify:** Marketplace card appears in Marketplaces subtab.

# Phase 2 S006 now uses the fixture:
### S006: Install scen021-test-plugin at USER scope
- **Action:** Expand `scen021-test-plugin-marketplace`, click Install on `scen021-test-plugin`. Enter governance password at sudo modal.
...
# Cleanup adds:
### S022a: Remove test marketplace
- **Action:** Settings → Plugins → Marketplaces → click trash icon on `scen021-test-plugin-marketplace` card. Confirm sudo.
```

Also create the fixture repo: a single-plugin marketplace at `github.com/Emasoft/scen021-test-plugin-marketplace` containing an empty plugin (no content, just the quad-match files). This guarantees a clean fresh-install target every run.

**Verification:** Scenario runs end-to-end without needing any pre-installed-plugin assumptions.

**Risk:** LOW. Pure scenario-authoring change.

**Depends on:** creating the GitHub fixture repo.

---

## P1-PROP-001: scenario-setup.sh should fail visibly when yq parse fails

**Problem.** The shared setup script silently swallows yq errors with `yq e '...' - 2>/dev/null || true` and `REWIPE=$(...)`. When `yq` fails to parse the frontmatter, `REWIPE` is empty and the `while IFS= read -r f; do ...` loop simply skips — producing a `SETUP_OK` result with a 0-byte MANIFEST. The test runner has no signal that STATE-WIPE will be a no-op, so the whole run is vulnerable to uncovered state drift.

**Proposed fix.**

```bash
# tests/scenarios/scripts/scenario-setup.sh around line 30:
# BEFORE:
REWIPE=$(echo "$FM"  | yq e '.["rewipe-list"][]?  // ""' - 2>/dev/null || true)

# AFTER:
YQ_ERR=/tmp/yq-err-$$
REWIPE=$(echo "$FM" | yq e '.["rewipe-list"][]? // ""' - 2>"$YQ_ERR")
if [ -s "$YQ_ERR" ]; then
  echo "SETUP_FAIL frontmatter yq parse error (rewipe-list)" >&2
  cat "$YQ_ERR" >&2
  rm -f "$YQ_ERR"
  exit 1
fi
rm -f "$YQ_ERR"
```

Apply same treatment for git-fixtures and dir-fixtures yq invocations (lines ~32-33).

**Verification:** Re-run setup against a scenario with deliberately-bad YAML → gets `SETUP_FAIL` instead of silent empty MANIFEST.

**Risk:** LOW. Makes failures louder; surfaces author bugs earlier.

**Depends on:** nothing.

---

## P1-PROP-002: Fix upstream yq 4.45.4 quirk — sequence items must not contain `<key>:` at deeper indent

**Problem.** yq v4.45.4 interprets `Suggested:` at deeper indent as a NESTED mapping inside the list item, producing `yaml: line N: mapping values are not allowed in this context`. The scenario frontmatter fix (commit 23cf96e0) addressed SCEN-021 specifically, but the same bug lurks in any scenario where a prerequisites item or ui_sections item wraps across lines.

**Proposed fix (two layers):**

1. **Documentation layer**: Add to `SCENARIOS_TESTS_RULES.md` under "Scenario File Format → Field rules":
   > **WARNING — YAML sequence items must fit on one line.** Do NOT wrap a prerequisites or ui_sections item onto multiple lines with a colon-separated sub-phrase like `Suggested:` — yq v4 will interpret the wrap as a nested mapping and reject the file. If you need to annotate a prerequisite, put the annotation in parentheses on the same line: `- Plugin available (suggested: rechecker-plugin)`.

2. **Validator layer**: Add a pre-commit check (or lint-scenarios.sh tool):
   ```bash
   # scripts/lint-scenarios.sh
   for scen in tests/scenarios/SCEN-*.scen.md; do
     fm=$(awk '/^---$/{c++; if(c==2) exit; next} c==1' "$scen")
     if ! echo "$fm" | yq e 'true' - >/dev/null 2>&1; then
       echo "LINT_FAIL $scen — yq parse error"
       echo "$fm" | yq e 'true' - 2>&1 | head -3
       exit 1
     fi
   done
   echo "LINT_OK all scenarios parse"
   ```
   Wire this into the scenario-authoring skill's pre-publish check and into CI.

**Verification:** Run `bash scripts/lint-scenarios.sh` against current scenarios → should pass for all 24. Deliberately break one → should fail loudly.

**Risk:** LOW. Pure CI/docs addition.

**Depends on:** nothing.

---

## P1-PROP-003: Sudo modal doesn't appear per-action when token is cached — user may unintentionally install wrong plugin

**Problem.** Rule 12 says sudo tokens are "one-shot per strict operation". But empirically (during this scenario's S006 install attempt then subsequent install), clicking Install on a second plugin within ~60s of the first sudo entry performed the install WITHOUT re-prompting for password. This is by design (token cached), but in practice it enables "rapid mis-click" scenarios — e.g. if the UI re-sorts the plugin list between a first-click and second-click, the second click may land on a different plugin than intended, and the install proceeds silently.

During this run, `accessibility-expert@cc-marketplace` was installed despite me never intending to — most likely because the UI reflowed the row listing alphabetically when `2-commit-fast` moved from "Install" to "Uninstalled" state and my next click landed on the row above.

**Proposed fix.** Require per-action sudo re-entry for destructive install/uninstall operations (don't cache the token across installs). Keep the caching for same-plugin multi-step operations (e.g. install + enable in one flow) but reset on plugin-key change.

```typescript
// lib/sudo-fetch.ts or equivalent:
// Track last-action's pluginKey; invalidate token on mismatch.
const lastPluginKey = sudoTokenContext.lastPluginKey
if (lastPluginKey && body.pluginKey && body.pluginKey !== lastPluginKey) {
  sudoTokenContext.clear()  // force re-prompt
}
sudoTokenContext.lastPluginKey = body.pluginKey
```

OR: add a small transient banner below the plugin row that says "Using cached sudo token (expires in 58s)" so the user knows the next destructive click won't prompt.

**Verification:** Install plugin A, then within 60s click Install on plugin B. New sudo modal should appear.

**Risk:** MED. Changes a sudo-mode invariant — needs governance review.

**Depends on:** decision from security-team on the Rule 12 design intent.

---

## P2-PROP-001: Keep the two Rule 4 commits from this run on feature/team-governance; do NOT push

The Rule 4 fixes in this run are:
- 23cf96e0 fix(scen-021): normalize wrapped prerequisites item
- bd1683e8 fix(scen-021): generalize installPluginLocally/uninstallPluginLocally

Both should remain local on `feature/team-governance` per the run protocol. When this branch is next reviewed/merged to main, verify both changes were kept; bd1683e8 in particular will unblock SCEN-021 S011 for future runs.

---

## P2-PROP-002: Add a "pre-install scope audit" CLI for scenario authors

**Problem.** The SCEN-021 authors had no way to check "which plugins in `ai-maestro-plugins` marketplace are currently uninstalled on this host?" before writing the scenario. The plugin choice was `rechecker-plugin` which turned out to be either in a different marketplace or already installed.

**Proposed fix.** Add a small helper script:

```bash
# tests/scenarios/scripts/audit-plugin-pool.sh
# Prints, for each registered marketplace, the plugins that are currently NOT installed at user scope.
# Output: "<marketplace>/<plugin>    NOT_INSTALLED"
for mkt_json in ~/.claude/plugins/marketplaces/*/.claude-plugin/marketplace.json; do
  mkt=$(basename "$(dirname "$(dirname "$mkt_json")")")
  jq -r ".plugins[].name" "$mkt_json" 2>/dev/null | while read p; do
    key="${p}@${mkt}"
    installed=$(jq --arg k "$key" '.enabledPlugins[$k] // empty' ~/.claude/settings.json 2>/dev/null)
    [ -z "$installed" ] && echo "$mkt/$p	NOT_INSTALLED"
  done
done | sort
```

Scenario authors run this before picking a test plugin.

**Verification:** Script lists eligible fresh-install candidates.

**Risk:** LOW.

---

## P2-PROP-003: DEAD SESSIONS badge deserves a way to clear from the UI

**Problem.** After the previous runner's ConnectionRefused event killed 2 scen021 tmux sessions uncleanly, the sidebar shows `DEAD SESSIONS (2)` with no obvious way to dismiss/purge. Left unchecked, this count accumulates over multiple test runs.

**Proposed fix.** Add a click-to-expand DEAD SESSIONS row that lists the dead session names and offers a "Clear all" button. Clearing invokes the existing kill-orphans cleanup path via API (same POST the /api/sessions/[id]/kill route uses). Persist the cleared-at timestamp so future runs don't see pre-cleared entries.

**Risk:** LOW, pure UI addition.

---

## P3-PROP-001: Scenario should include screenshot list in frontmatter

Every scenario currently specifies `data_produced` but not the expected screenshot list. A frontmatter field like:

```yaml
expected_screenshots:
  - S000_baseline
  - S003_alpha-created
  - S004_beta-created
  ...
  - S023_final
```

Would let the cleanup/summary script verify Rule 10 PHOTOSTORY compliance (file-count matches expectation). Nice-to-have; LOW priority.

---

## Summary proposal counts

- 2 × P0 (blocker fixes — one filed as Rule 4 fix already, one deferred)
- 3 × P1 (yq safety + sudo-cache semantics + lint CI)
- 3 × P2 (audit helper + dead-sessions UX + Rule 4 commit discipline)
- 1 × P3 (screenshot manifest)

## End of proposals
