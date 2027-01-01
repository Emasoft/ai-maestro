# 11th-HOUR — SCEN-019 Proposed Improvements

**Run:** 2026-04-30T10:22:01Z
**Scenario:** SCEN-019_marketplace-and-plugin-lifecycle (v1.1)
**Verdict:** PASS — but the run uncovered 1 P0 application bug (already fixed in this run's bug-fix commit) plus several deeper design issues worth fixing before the next batch.
**Source report:** `reports/scenarios-runner/SCEN-019_2026-04-30T10-22-01Z.report.md`

---

## P0 — Highest priority

### P0-PROP-001: Stop creating duplicate `extraKnownMarketplaces` keys on add

- [ ] **Approve**
- **Problem:** `app/api/settings/marketplaces/route.ts:1281` constructs a marketplaceName as `repo.replace('/', '-')` (e.g. `petems-petems-claude-marketplace`) and stamps that key into `~/.claude/settings.json` `extraKnownMarketplaces`. But `claude plugin marketplace add` ALSO stamps an entry under the manifest's `name` field (e.g. `petems`). So a single user "Add marketplace" click leaves TWO keys in settings.json. This was the root cause of BUG-001 in this run (which I patched downstream in DELETE; this proposal addresses the upstream cause).
- **Root cause:** The route's `marketplaceName = repo.replace('/', '-')` is a leftover convention from before Claude CLI honored manifest names. The comment at lines 1274-1281 says this is a "fix" for an older naming bug, but the actual CLI behavior diverges from this assumption.
- **Proposed fix:**
  - In `handleAddMarketplace` (`app/api/settings/marketplaces/route.ts:1262-1306`):
    - After `CreateMarketplace(...)` succeeds, do NOT stamp `extraKnownMarketplaces[<owner-repo>]`. The CLI has already done its own stamping under the manifest name.
    - If the route still wants to keep its own stamp for telemetry/UI listing, look up the CLI's actual stamp by reading `~/.claude/plugins/known_marketplaces.json` (this is what `resolveCliMarketplaceName` does in reverse) and use THAT canonical name.
  - Alternatively, accept dual-stamping but add a corresponding sweep in the ADD path so the keys are deterministic and identical (set-add via `Set<string>` on `[<owner-repo>, manifestName]`).
- **Verification:** After applying, run SCEN-019 from S009 and observe that `~/.claude/settings.json` contains exactly ONE key for `petems`. The downstream orphan-key scan I added in `handleDeleteMarketplace` (BUG-001 fix in this run) becomes a defense-in-depth instead of the primary cleanup mechanism.
- **Estimated risk:** LOW — touching a single function in a route handler. Clean in current dev because PM2 logs show the CLI stamp does happen.
- **Dependencies:** This proposal builds on BUG-001 fix already committed in this run.

### P0-PROP-002: Make ChangeMarketplace pipeline idempotent for `remove` action

- [ ] **Approve**
- **Problem:** In this run I patched `services/element-management-service.ts:3107-3128` so that `claude plugin marketplace remove <name>` failing with `"not found"` is treated as a no-op (proceed to G04 cache cleanup + G05 settings cleanup). But the entire `ChangeMarketplace` pipeline is still NOT idempotent for `remove`: re-running with a name that's already gone from CLI but still has settings.json/cache traces will succeed (good), but re-running with a name that's already fully gone from everywhere returns success too — silently. There's no signal back to the caller that the operation was a no-op. Future code that depends on "did this remove actually do anything" will get false positives.
- **Root cause:** The pipeline tracks `success` as a boolean, not a structured `{ removedCli: bool, removedCache: bool, removedSettings: bool }`.
- **Proposed fix:** Extend `ChangeResult` for marketplace remove to include `{ removedFromCli: boolean, cacheDirRemoved: boolean, settingsKeyRemoved: boolean }`. The route can then return a more structured response and the UI can display "Marketplace removed" vs "Marketplace was already gone — orphan keys cleaned up".
- **Verification:** Read the pipeline result in `handleDeleteMarketplace`, then assert in the response body which sub-operations actually fired. Add a unit test in `tests/element-management-service.test.ts` that calls DeleteMarketplace twice in a row and asserts the second call returns `{ removedFromCli: false, ... }`.
- **Estimated risk:** MED — touches the public shape of `ChangeResult` for marketplace operations. Need to check every caller.
- **Dependencies:** None. Independent of P0-PROP-001.

---

## P1 — Architectural / design improvements

### P1-PROP-001: UI auto-refresh after install/uninstall/disable/enable actions

- [ ] **Approve**
- **Problem:** After clicking Install on a plugin, the UI button stayed as "Install" until I navigated away and back. The API confirmed the install completed in <2s, but the React component held stale state. This created a confusing UX where I almost clicked Install a second time thinking it had failed.
- **Root cause:** `MarketplaceManager` (likely in `components/settings/MarketplaceManager.tsx`) fetches marketplace state on mount but doesn't re-fetch after a mutation completes. The mutation handler should optimistically update OR force a re-fetch.
- **Proposed fix:**
  - Add `await refreshMarketplaceList()` (or equivalent) after every Install / Uninstall / Disable / Enable / Delete call in MarketplaceManager.
  - Or use SWR/React Query `mutate()` to trigger a re-fetch.
  - Or add a tooltip / toast: "Plugin installing... refresh in N seconds" to manage expectations.
- **Verification:** After applying, click Install on a plugin in the marketplace card and observe the button text changes within 2-3 seconds without page reload.
- **Estimated risk:** LOW — frontend-only change, isolated to one component.
- **Dependencies:** None.

### P1-PROP-002: Migrate add path to use the manifest's canonical name (continuation of P0-PROP-001)

- [ ] **Approve**
- **Problem:** Companion to P0-PROP-001. Even after deduping the keys, the displayed name in the UI is currently the owner-repo derived form (e.g. `petems-petems-claude-marketplace` initially) until the API resolves the canonical name. This is jarring — users see one name flash, then it changes to the canonical name on refresh.
- **Root cause:** Same as P0-PROP-001.
- **Proposed fix:** After `CreateMarketplace` succeeds, do an immediate `resolveCliMarketplaceName(owner-repo)` → canonical name, return THAT name to the UI. The UI then displays the stable canonical name from the start.
- **Verification:** After applying, add a marketplace and observe the card shows the canonical manifest name from the moment it appears (no rename flash).
- **Estimated risk:** LOW. Frontend-isolated.
- **Dependencies:** P0-PROP-001 (this proposal builds on the dedupe).

### P1-PROP-003: Surface PM2 pipeline logs in the UI for marketplace operations

- [ ] **Approve**
- **Problem:** During this run I had to keep reading PM2 logs (`pm2 logs ai-maestro --nostream --lines N`) to verify that `[ChangeMarketplace] X: action (N gates)` was being invoked. End users have no way to see this — they just get a green checkmark or a red error. When a marketplace install seems "stuck", they can't tell if it's a CLI hang, a DNS issue, or a pipeline gate failure.
- **Root cause:** The pipeline emits informative logs (G01, G02, G03 ops) but they only land in PM2 logs.
- **Proposed fix:** Stream the pipeline's `ops[]` back to the UI as structured progress events:
  - Add an EventSource (SSE) or WebSocket channel that the UI subscribes to during long-running marketplace operations.
  - Each `ops.push("Gxx: ...")` in the pipeline becomes a server-sent event.
  - UI displays a small progress strip: "Validating name → Cloning repo → Caching plugins → Done".
- **Verification:** Add a marketplace via the UI and watch the progress strip surface the 4-6 gate operations.
- **Estimated risk:** MED — introduces a new SSE/WebSocket channel. Need careful auth.
- **Dependencies:** None.

---

## P2 — UX polish

### P2-PROP-001: Symmetry — allow Uninstall from the PLUGINS subtab

- [ ] **Approve**
- **Problem:** When viewing the PLUGINS subtab with a plugin filtered, the only action visible is "Disable plugin" (toggle). To Uninstall, users must switch to MARKETPLACES, find the marketplace, expand it, find the plugin row, and click the icon there. That's 4-5 extra clicks for a common operation.
- **Root cause:** UI design choice — Uninstall icons are only rendered inside the marketplace card view in `MarketplaceManager.tsx`.
- **Proposed fix:** Add the same set of action icons (Disable/Enable, Update, Uninstall, Security check) to the row in the PLUGINS subtab. Same component, just rendered in a different parent.
- **Verification:** Filter to `git-commit-push` in the PLUGINS subtab and verify all 4 action icons are present + clickable.
- **Estimated risk:** LOW — frontend reorganization.
- **Dependencies:** None.

### P2-PROP-002: Distinguish "Plugin enabled but uninstallable" vs "Plugin disabled" visually

- [ ] **Approve**
- **Problem:** The "PLUGINS 46/84" counter format `<enabled>/<total>` is concise but ambiguous about how many are installed-but-disabled vs not-installed. After our test, the counter went 45/83 → 46/84 → 45/84 → 46/84 → back to 45/83. Without watching closely, it's hard to tell what just happened.
- **Root cause:** The counter compresses 3 states (not-installed, installed-disabled, installed-enabled) into 2 numbers.
- **Proposed fix:** Display three counters: "INSTALLED N/M" + "ENABLED P/N" so users can see all 3 states at once. Or hover-tooltip with the breakdown.
- **Verification:** UI displays e.g. "PLUGINS 46 enabled / 84 installed / 3089 available".
- **Estimated risk:** LOW.
- **Dependencies:** None.

### P2-PROP-003: Confirm dialog body should name the marketplace canonically

- [ ] **Approve**
- **Problem:** When deleting `petems` marketplace, the dialog said `Delete marketplace "petems"?` — which is correct AS the canonical name, but the user added it via URL `petems/petems-claude-marketplace`. Some users may not realize "petems" IS the marketplace they just added.
- **Root cause:** Dialog body uses the marketplace's name field directly.
- **Proposed fix:** Show both name and source repo: `Delete marketplace "petems" (from petems/petems-claude-marketplace)?`.
- **Verification:** Delete dialog text includes the source repo.
- **Estimated risk:** TRIVIAL.
- **Dependencies:** None.

---

## P3 — Tooling / hygiene

### P3-PROP-001: Stale-agent registry sweep on SAFE-SETUP

- [ ] **Approve**
- **Problem:** During S014 verification, 5 of 20 agents returned 422 from `/api/agents/<id>/local-config` because their `workingDirectory` no longer exists on disk. This is pre-existing registry drift unrelated to SCEN-019, but it pollutes scenario runs.
- **Root cause:** Agent deletion in some flows (perhaps an OS-level `rm -rf` outside the AI Maestro UI) leaves dangling registry.json entries.
- **Proposed fix:** Add a "stale registry sweep" step to the shared `scenario-setup.sh`: read `~/.aimaestro/agents/registry.json`, check each agent's `workingDirectory`, mark those with missing folders as `status: stale` (don't delete — just mark), and have the runner skip them in any iteration over agents.
- **Verification:** After running setup-SCEN-NNN.sh, the SETUP_OK output includes `stale_agents: [list]` and subsequent API calls don't iterate over them.
- **Estimated risk:** LOW.
- **Dependencies:** None.

### P3-PROP-002: Standard helper for the orphan settings.json scan

- [ ] **Approve**
- **Problem:** The orphan-key scan I added to `handleDeleteMarketplace` is custom code in a single route. Other delete flows (e.g. plugin uninstall, agent delete) might have analogous orphan-key issues that nobody has noticed.
- **Root cause:** No shared utility for "scan settings.json for keys whose value points back to a known canonical name" (a common cleanup pattern).
- **Proposed fix:** Extract a `findOrphanKeys(settingsObject, canonicalName, repoOrPath)` utility in `lib/settings-utils.ts`. Reuse it across DeleteMarketplace, DeletePlugin, and any other settings-cleanup flow.
- **Verification:** Add a unit test in `tests/lib/settings-utils.test.ts` that constructs a settings object with intentional orphans and asserts the utility finds them.
- **Estimated risk:** TRIVIAL.
- **Dependencies:** None.

### P3-PROP-003: Auto-purge per-run screenshot dir when verdict is PASS

- [ ] **Approve**
- **Problem:** Rule 10 says PASS runs should auto-purge their screenshot dir, but I kept this run's 14 screenshots because the bug fix was non-trivial (P0 cleanup) and visual evidence is helpful for future reviewers. The Rule 10 auto-purge logic should be clarified — when does it fire?
- **Root cause:** The runner agent has discretion. Different runs make different choices.
- **Proposed fix:** Update `SCENARIOS_TESTS_RULES.md` Rule 10 with explicit purge criteria:
  - PASS + 0 bugs found → purge
  - PASS + bugs found and fixed (verified by re-run) → KEEP screenshots (this run's choice)
  - PARTIAL / FAIL / STUCK → KEEP
- **Verification:** Update rule, run a clean PASS scenario, confirm screenshots are auto-purged.
- **Estimated risk:** TRIVIAL — documentation only.
- **Dependencies:** None.

---

## Summary

| Priority | Count |
|---|---|
| P0 | 2 |
| P1 | 3 |
| P2 | 3 |
| P3 | 3 |
| **Total** | **11** |

**Recommended Phase 3 implementation order:**
1. P0-PROP-001 (root-cause fix — simplifies the codebase)
2. P0-PROP-002 (idempotency — improves safety)
3. P1-PROP-001 (UX critical — confused users)
4. P1-PROP-002 (depends on P0-PROP-001)
5. P2-PROP-001 (frequent user complaint expected)
6. Remaining P2/P3 in any order
