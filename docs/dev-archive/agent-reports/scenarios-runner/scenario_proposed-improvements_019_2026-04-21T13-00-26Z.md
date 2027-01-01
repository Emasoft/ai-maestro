---
scenario: SCEN-019
run_id: 20260421T123337Z
run_report: reports/scenarios-runner/SCEN-019_2026-04-21T13-00-26Z.report.md
base_commit: d71c02de6f6bde1e68f5fa0fe99c3eb4612a7fd9
fix_commit: 158f0442904a8e643ad9f8caaaaf71c7be9ec3bb
proposals_total: 8
p0: 2
p1: 2
p2: 3
p3: 1
---

# 11th-HOUR Proposals — SCEN-019 Marketplace + Plugin Lifecycle

Based on the SCEN-019 run on 2026-04-21. Each proposal includes problem, root cause,
proposed fix (with file:lines), verification command, and priority rationale.

---

## P0 Proposals (highest priority)

### P0-PROP-001 — Auto-reconcile pre-existing orphan marketplace keys on server startup

- **Problem:** The user's `~/.claude/settings.json` contains pre-existing orphaned keys in
  `extraKnownMarketplaces` (e.g. `claude-plugins` from an earlier buggy Add flow). These are
  never cleaned up. They carry invalid `source` entries that don't match any active Claude CLI
  marketplace. If the UI or backend ever iterates over them, they'll appear as ghost
  marketplaces.
- **Root cause:** Orphans are leftover artifacts of the Add/Delete naming mismatch (fixed in
  commit 158f0442 as BUG-001). Pre-existing orphans were not cleaned by that fix because the
  fix only addresses new Add flows, not historical data.
- **Proposed fix:** Add a reconcile-on-startup pass in `server.mjs` or a migration script:
  1. Read `~/.claude/settings.json` `extraKnownMarketplaces`.
  2. Run `claude plugin marketplace list --json` to get the CLI's canonical set.
  3. For each key in settings that doesn't match the CLI's owner-repo convention, either:
     - If a matching CLI entry exists (by checking `source.repo` → owner-repo derivation), rename the key.
     - If no matching CLI entry, delete the orphan (with a log).
- **Specific files:** New script `scripts/reconcile-marketplace-keys.mjs` + call from `server.mjs`
  before the first incoming request.
- **Verification command:**
  ```bash
  jq '.extraKnownMarketplaces | keys | map(select(. | contains("-") | not)) | length' ~/.claude/settings.json
  ```
  Should show all keys contain `-` (owner-repo form). Any basename-only key is an orphan.
- **Priority rationale:** P0 because orphan accumulation is a persistent data integrity issue.
  Users upgrade versions over time; without reconciliation, settings.json accrues cruft
  indefinitely, slowing marketplace scans and creating confusion in diagnostic reports.

### P0-PROP-002 — Fail-fast on silent yq parse errors in scenario-setup.sh

- **Problem:** `tests/scenarios/scripts/scenario-setup.sh` uses `|| true` when parsing the
  scenario frontmatter. When yq fails (for example because SCEN-019's frontmatter contains
  backticks at line 49 in `prerequisites`), the script silently proceeds with an empty
  `rewipe-list`. The MANIFEST.sha256 ends up empty, no files are backed up, and when cleanup
  runs there is NOTHING to restore. STATE-WIPE (Rule 3) is silently neutralized.
- **Root cause:** Error-suppression pattern `|| true` hides yq exit codes. The shell script
  can't distinguish "empty list on purpose" from "yq failed".
- **Proposed fix:** `tests/scenarios/scripts/scenario-setup.sh` lines 33-35:
  ```bash
  # BEFORE
  REWIPE=$(echo "$FM"  | yq e '.["rewipe-list"][]?  // ""' - 2>/dev/null || true)
  # AFTER
  REWIPE=$(echo "$FM"  | yq e '.["rewipe-list"][]?  // ""' -) || { echo "SETUP_FAIL yq parse of rewipe-list failed" >&2; exit 1; }
  ```
  Apply same pattern to `GITFIX` and `FOLDFIX`. Also add a frontmatter-linter step that
  rejects scenarios with unescaped backticks in YAML scalar values (they aren't legal YAML
  without quoting).
- **Specific files:**
  - `tests/scenarios/scripts/scenario-setup.sh:33-35`
  - New `tests/scenarios/scripts/validate-frontmatter.sh` (YAML-lint pass)
  - CI workflow step to run validate-frontmatter.sh on every scenario file
- **Verification command:**
  ```bash
  bash tests/scenarios/scripts/setup-SCEN-019.sh  # should still pass cleanly
  cat tests/scenarios/state-backups/SCEN-019_*/MANIFEST.sha256  # should be non-empty
  ```
- **Priority rationale:** P0 because silently-broken STATE-WIPE is catastrophic for the
  scenario testing framework — it can lead to data loss or invalidated test runs without any
  error signal reaching the runner.

---

## P1 Proposals

### P1-PROP-003 — Add `data-plugin-key` / `aria-label` to plugin action buttons

- **Problem:** Plugin Install/Uninstall/Toggle buttons only carry `title="Install"` /
  `title="Uninstall"` — no plugin-identity attribute. Scenario runners and assistive tech must
  walk up 3+ DOM parents and string-match plugin names in innerText. This is fragile and can
  misfire (cf. my S015 misclick that accidentally toggled `ai-maestro-maintainer-agent`).
- **Root cause:** `components/settings/MarketplaceManager.tsx:632-637` renders the uninstall
  button with only `title="Uninstall"`.
- **Proposed fix:** Add `data-plugin-key={plugin.key}` and `aria-label={`Uninstall ${plugin.name} from ${mkt.name}`}` to every
  Install / Uninstall / Toggle button.
- **Specific files:**
  - `components/settings/MarketplaceManager.tsx:632-637` (Uninstall Trash button)
  - `components/settings/MarketplaceManager.tsx:642-646` (Install button)
  - `components/settings/MarketplaceManager.tsx:~570-580` (Toggle enable/disable)
  - `components/settings/GlobalElementsSection.tsx:825-856` (Remove standalone elements)
- **Verification command:** dev-browser script:
  ```js
  const labels = Array.from(document.querySelectorAll("button[data-plugin-key]"))
    .map(b => ({ key: b.dataset.pluginKey, label: b.getAttribute("aria-label") }))
  console.log(labels.length >= 3)
  ```
- **Priority rationale:** P1 because fragility of test automation is a growing pain as
  scenario coverage expands. Every scenario touching plugins has to re-implement the fragile
  walk-up logic.

### P1-PROP-004 — Sudo-token TTL bump for rapid-sequence destructive operations

- **Problem:** Uninstalling 2 plugins + removing 1 marketplace = 3 consecutive sudo modals
  (one-shot tokens). For test scenarios AND real user cleanup flows, this is high friction.
- **Root cause:** Sudo tokens are intentionally one-shot for security (SEC-PHASE-3..5). No
  batch affordance exists in the UI.
- **Proposed fix:** Two complementary changes:
  1. **Backend:** Allow a sudo token to authorize multiple consecutive calls within a
     short window (e.g. 10 seconds) from the SAME originating session cookie, as long as all
     operations are within the same strict-route family. This is NOT a general "sudo TTL
     increase" — only a same-session same-family window. Implement at
     `lib/sudo-fetch.ts` and the validation side at `lib/agent-auth.ts` / security-registry.
  2. **UI:** Add a "Uninstall all plugins in this marketplace" button on the marketplace
     header when plugins are installed. Chains internal gates with one sudo approval.
- **Specific files:**
  - `lib/agent-auth.ts` (sudo token validation)
  - `app/api/auth/sudo-password/route.ts` (token issuance with batch-op claim)
  - `components/settings/MarketplaceManager.tsx` (new batch-uninstall button on header)
- **Verification command:** SCEN-019 re-run should show 1 sudo modal for S017 (uninstall) +
  1 for S018 (remove marketplace). Today: 3 modals.
- **Priority rationale:** P1 because user friction directly affects adoption. Power users
  doing marketplace cleanup will resent the 3-modal dance.

---

## P2 Proposals

### P2-PROP-005 — Add visible "clear filter" X button inside filter inputs

- **Problem:** `components/settings/MarketplaceManager.tsx:349-360` renders a Search icon on
  the LEFT of the filter input but no X button on the right to clear. Users must select-all +
  Backspace to reset. Also the scenario S007 assumes an ✕ button exists.
- **Root cause:** UI design didn't include a clear affordance.
- **Proposed fix:** Add a conditional right-aligned X button that appears only when
  `filter.trim() !== ''`. Similar UI pattern used in most modern search inputs.
- **Specific files:**
  - `components/settings/MarketplaceManager.tsx:349-360` (marketplace filter)
  - `components/settings/MarketplaceManager.tsx` (plugin filter — similar structure)
  - `components/settings/GlobalElementsSection.tsx` (plugins subtab filter)
- **Verification command:** dev-browser: type in filter → observe X button visible →
  click X → input clears.
- **Priority rationale:** P2 because it's a polish-level UX issue. Users can still clear via
  keyboard. But the scenario author expected a clear button, indicating drift between spec and
  implementation.

### P2-PROP-006 — Scenario file update: reflect correct marketplace naming

- **Problem:** SCEN-019's scenario file (lines 140, 153, 164, 238, 250) refers to the
  marketplace as `claude-plugins`. After my BUG-001 fix, the actual name is
  `cblecker-claude-plugins`. The scenario was written against the old buggy behavior.
- **Root cause:** Scenario authored before the owner-repo naming convention was enforced.
- **Proposed fix:** Update `tests/scenarios/SCEN-019_marketplace-and-plugin-lifecycle.scen.md`:
  - Line 153-156: `Creates: cblecker-claude-plugins marketplace registered globally...`
  - Line 164: `Action: Click the card for cblecker-claude-plugins.`
  - Line 181: `Modifies: ~/.claude/settings.json plugins field (adds github@cblecker-claude-plugins key)`
  - Line 238, 250: `cblecker-claude-plugins` instead of `claude-plugins`
- **Specific files:** `tests/scenarios/SCEN-019_marketplace-and-plugin-lifecycle.scen.md` (6 replacements)
- **Verification command:** Re-run SCEN-019 with updated file. No more naming-mismatch confusion.
- **Priority rationale:** P2 because scenario drift causes reviewer confusion but doesn't
  block the test. The test still PASSED using the correct CLI-derived name.

### P2-PROP-007 — Document the pre-existing `/settings` hard-refresh behavior

- **Problem:** When I navigated directly to `/settings` after a server restart, the page
  rendered a weird inline "Enter governance password" form instead of the full login flow at
  `/`. The root `/` URL correctly shows the login form. The `/settings` route seems to render
  an incomplete auth-required shell.
- **Root cause:** Likely in middleware or a Settings page layout component, session check
  doesn't redirect to `/` cleanly when missing cookie. Instead it renders a partial page.
- **Proposed fix:** Either (a) always redirect `/settings` to `/?redirect=/settings` when
  session is invalid, or (b) render the FULL login form consistently on any protected route
  when auth fails.
- **Specific files:**
  - `middleware.ts` (if applicable)
  - `app/settings/layout.tsx` or `app/settings/page.tsx` (auth guard)
- **Verification command:** `curl http://localhost:23000/settings` with no cookie → expect
  302 redirect to `/`.
- **Priority rationale:** P2 because it's a minor UX inconsistency that doesn't prevent use.
  But for scenario automation, the recovery path after server restart is non-obvious.

---

## P3 Proposals

### P3-PROP-008 — Add `PRE_RUN_SNAPSHOT` step in the scenario report template

- **Problem:** Before a scenario runs, the runner takes many snapshots of pre-test state
  (agent counts, marketplace counts, plugin counts, orphan keys, etc.) for Rule 2 compliance.
  These snapshots are valuable for the report but currently live scattered across the runner's
  working notes. The report template doesn't have a dedicated section for them.
- **Root cause:** Rule 9 REPORT-FORMAT template is well-specified but doesn't include a
  "Pre-test state observations" section.
- **Proposed fix:** Add a required section `## Pre-test state observations` in the Rule 9
  template between `## Environment` and `## Steps`. Include:
  - Pre-existing agent enumeration (names from registry.json)
  - Pre-existing marketplaces count + any suspect orphans
  - Pre-existing plugins installed
  - Rule 0 blacklist: names the runner has verified are NOT going to be touched
- **Specific files:**
  - `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 9 template (add new section)
  - Update all per-scenario report templates
- **Verification command:** Check reports after 2-3 scenario runs include the section.
- **Priority rationale:** P3 because it's a documentation/process improvement. My run already
  included this section ad-hoc; codifying it spreads the practice.

---

## Summary

| ID | Priority | Title | Files | Risk |
|-----|----------|-------|-------|------|
| P0-PROP-001 | P0 | Auto-reconcile orphan extraKnownMarketplaces keys | server.mjs + new script | LOW |
| P0-PROP-002 | P0 | Fail-fast on yq parse errors in scenario-setup.sh | scenario-setup.sh + linter | LOW |
| P1-PROP-003 | P1 | data-plugin-key on plugin action buttons | MarketplaceManager.tsx + GlobalElementsSection.tsx | LOW |
| P1-PROP-004 | P1 | Sudo-token TTL bump for batch destructive ops | agent-auth.ts + sudo-password + MarketplaceManager.tsx | MED |
| P2-PROP-005 | P2 | Visible X clear button in filter inputs | MarketplaceManager.tsx + GlobalElementsSection.tsx | LOW |
| P2-PROP-006 | P2 | Update SCEN-019 scenario file to use owner-repo naming | SCEN-019_*.scen.md | LOW |
| P2-PROP-007 | P2 | /settings route auth-fail redirect | middleware.ts or layout.tsx | LOW |
| P3-PROP-008 | P3 | Add Pre-test state section to Rule 9 template | SCENARIOS_TESTS_RULES.md | LOW |

**Approved implementation order if the user triggers Phase 3:**
1. P0-PROP-002 first (fixes silent data loss in test framework)
2. P0-PROP-001 next (requires careful testing but safe — read-then-reconcile pattern)
3. P1-PROP-003 + P2-PROP-005 (UI improvements, can be batched together)
4. P2-PROP-006 (scenario file update, trivial)
5. P1-PROP-004 (touches security layer — requires the most careful review)
6. P2-PROP-007 + P3-PROP-008 (polish, lowest priority)
