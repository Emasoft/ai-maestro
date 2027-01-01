# SCEN-017 — 11th-HOUR Proposed Improvements

**Scenario:** SCEN-017 R17 Core Plugin UI Disable Protection (Multi-Surface)
**Source report:** [reports/scenarios-runner/SCEN-017_2026-04-21T11-45-52Z.report.md](./SCEN-017_2026-04-21T11-45-52Z.report.md)
**Run:** 2026-04-21T11:30:33Z → 2026-04-21T11:45:52Z
**Commit:** 98254149eec4db5cdb632ac92a5b8122575d0217 (feature/team-governance)
**Verdict:** PASS — 0 bugs, 5 issues noticed

---

## Priority Legend

| Priority | Meaning |
|---|---|
| **P0** | Data integrity / security bug. User confusion is measurable. Fix before next batch. |
| **P1** | Robustness / consistency fix. Fix within the next 1–2 batches. |
| **P2** | UX / correctness polish. Fix as part of next unrelated change in the file. |
| **P3** | Cosmetic / scenario authoring. Low priority. |

---

## P0-PROP-001 — User-scope `ai-maestro-plugin` shows `enabled: false` despite R17 making it always-active per agent

**File:**
- `services/element-management-service.ts` (CreateAgent Gate 12 — R17 enforcement)
- `components/settings/GlobalElementsSection.tsx:556` (Puzzle icon color based on `plugin.enabled`)
- `app/api/settings/global-plugins/route.ts` (optional: change how `enabled` is returned for R17 core plugin)

**Problem:**
`~/.claude/settings.json` currently shows:
```json
"ai-maestro-plugin@ai-maestro-plugins": false
```
while every agent's `~/agents/<name>/.claude/settings.local.json` has:
```json
"ai-maestro-plugin@ai-maestro-plugins": true
```
unconditionally via R17 CreateAgent Gate 12. The UI surface in Plugins Explorer (Plugins subtab) visually renders the core plugin in muted/gray styling (`text-gray-500`, `text-gray-600` on the Puzzle icon) because `plugin.enabled=false`. The `core` badge correctly hides the toggle, so the user cannot change this — but the visual state looks "disabled".

**Root cause:**
`GlobalElementsSection.tsx:556` uses `plugin.enabled ? 'text-emerald-400' : 'text-gray-600'` for the Puzzle icon, and `text-gray-200` vs `text-gray-500` for the name span (line 557). R17 enforcement makes the user-scope value irrelevant, but this branch doesn't know about R17.

**Proposed fix — either of the two:**
1. **Auto-enable at the settings.json layer**: When `CreateAgent` invokes R17 enforcement, ALSO ensure `~/.claude/settings.json` has the key as `true` (so user-scope and local-scope match). This makes the UI naturally render "enabled" without special-casing.
2. **Special-case R17 in UI**: At `GlobalElementsSection.tsx:556-557`, if `plugin.name === MAIN_PLUGIN_NAME`, force "enabled" styling regardless of `plugin.enabled`:
   ```tsx
   const isR17Core = plugin.name === MAIN_PLUGIN_NAME
   const effectivelyEnabled = isR17Core || plugin.enabled
   // then use effectivelyEnabled for styling
   ```

**Recommendation:** Option 1. The user-scope value SHOULD match reality. Having a "disabled" value that's actually "always-active" is a trap for future developers who read settings.json directly (scripts, backups, debugging).

**Verification:**
1. Create a test agent; verify `~/.claude/settings.json` has `"ai-maestro-plugin@ai-maestro-plugins": true`.
2. Reload Plugins Explorer; verify core plugin renders in emerald styling.
3. Delete the test agent; verify `~/.claude/settings.json` is NOT flipped back to `false` (it should stay `true` because other agents/R17 still need it).

**Priority rationale:** P0 because the current state creates silent drift between settings files and actual behavior. A user debugging why skills "sometimes don't load" would look at settings.json, see `false`, and waste time on a non-issue. Signed-ledger audit would also record false-positive "disabled" events.

---

## P1-PROP-002 — SCEN-017 `rewipe-list` missing `~/.claude/settings.json` despite scenario testing user-scope behavior

**File:** `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md` (frontmatter)

**Problem:**
The scenario's body (S002, S019, S020, S026, S033) references `~/.claude/settings.json` modifications, but the frontmatter's `rewipe-list` contains only the 4 `~/.aimaestro/*` files. If outcome (B) had materialized and the backend accepted a user-scope disable:
1. The shared setup wouldn't have backed up `~/.claude/settings.json`.
2. The shared restore wouldn't restore it.
3. The scenario would silently pollute the user's personal Claude Code config.

**Root cause:** Frontmatter-body disagreement. Per Rule 0: "A scenario may add `~/.claude/settings.json` to its rewipe-list ONLY if its explicit purpose is to test user-scope plugin install/uninstall behavior — and even then, the scenario author commits to reverting every mutation through the UI before cleanup runs." SCEN-017 DOES test user-scope plugin state — so the exception applies.

**Proposed fix:** Append to `rewipe-list`:
```yaml
rewipe-list:
  - ~/.aimaestro/governance.json
  - ~/.aimaestro/agents/registry.json
  - ~/.aimaestro/teams/teams.json
  - ~/.aimaestro/teams/groups.json
  - ~/.claude/settings.json          # NEW — user-scope plugin state (SCEN-017 Phase 3 may modify)
  - ~/.claude/settings.local.json    # NEW — completeness
```

**Verification:** Next SCEN-017 run: `bash setup-SCEN-017.sh` output shows 6 backups. `cleanup-SCEN-017.sh` restores all 6.

**Priority rationale:** P1 because the data-loss risk only triggers on outcome (B) (toggle rendered + clicked + accepted), and outcome (A) is the current reality. But the risk is real — a future bug that lets the toggle through would cause silent state drift without this fix.

---

## P1-PROP-003 — Add SCEN-025 Backend Enforcement Regression Test for R17

**File (new):** `tests/scenarios/SCEN-025_r17-backend-enforcement.scen.md`

**Problem:**
SCEN-017 verifies UI protection (frontend gate). SCEN-012/013 verify CreateAgent file-level enforcement. **There is no scenario that verifies the ChangePlugin Gate 7 backend rejection** — i.e., what happens if a rogue API caller or bypassed UI sends `DELETE /api/agents/role-plugins/install?pluginKey=ai-maestro-plugin@ai-maestro-plugins`?

This matters because:
1. SCEN-017 runs outcome (A) every time (UI correctly hides the button).
2. If someone accidentally removes the UI guard in `GlobalElementsSection.tsx:566` or `MarketplaceManager.tsx:605/462`, SCEN-017 would FAIL at S014/S017/S023 — but the backend might still let the uninstall through.
3. Defense-in-depth requires both layers to be tested.

**Proposed fix:** New scenario that does NOT use the UI for the disable attempt — instead uses a Node.js test harness to call `ChangePlugin` directly with intent=uninstall for the core plugin, and asserts the Gate 7 throw happens before any filesystem or registry mutation.

**Test outline (30 steps):**
1. SAFE-SETUP + create test agent.
2. Call `ChangePlugin(agent.id, { pluginName: MAIN_PLUGIN_NAME, marketplace: MARKETPLACE_NAME, action: 'uninstall' })` via a test harness in `tests/services/element-management-service.R17.test.ts`.
3. Assert: throws R17 error, `settings.local.json` unchanged, filesystem unchanged.
4. Repeat with `action: 'disable'`.
5. Attempt direct API `POST /api/settings/global-plugins {plugin: MAIN_PLUGIN_NAME, enabled: false}` via `sudoFetch`. Assert 4xx response with R17 error code.
6. Attempt direct API `DELETE /api/agents/role-plugins/install?plugin=...`. Assert 4xx response.
7. CLEANUP.

**Verification:** `yarn test tests/services/element-management-service.R17.test.ts` passes. SCEN-025 runs green.

**Priority rationale:** P1 — defense-in-depth gap. Until now, backend-only enforcement was an untested assumption.

---

## P2-PROP-004 — Scenario S025 cache-path assertion references wrong location

**File:** `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md` line 269

**Problem:**
S025 says:
```
- **Action:** `ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/` — list the plugin's cache folder
- **Verify:** Directory exists and contains at least `plugin.json`.
```
But Claude Code plugin convention puts `plugin.json` at `.claude-plugin/plugin.json`, NOT at the cache root. In my run, `ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.2/plugin.json` returned ENOENT, while `ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.2/.claude-plugin/plugin.json` returned the correct file.

**Proposed fix:** Update S025:
```
- **Action:** `ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.2/.claude-plugin/plugin.json`
- **Verify:** File exists. Directory listing has expected subdirs (skills/, commands/, hooks/).
```

**Priority rationale:** P2 — scenario authoring precision. The current phrasing caused my run to have to work around the assertion (I relaxed to "directory exists and non-empty"). Precise assertions catch regressions more reliably.

---

## P2-PROP-005 — Audit `action: security-check` behavior for R17 core plugin

**File:**
- `app/api/settings/marketplaces/route.ts` (action: security-check handler)
- `components/settings/MarketplaceManager.tsx:655-685` (the Shield button)

**Problem:**
The MarketplaceManager plugin row for `ai-maestro-plugin` still shows a "Security check" Shield button. Clicking it triggers `POST /api/settings/marketplaces` with `action: security-check` and the plugin key. SCEN-017 does NOT exercise this path. Questions:
1. What does security-check do? (Scan for malware? Check signatures? Verify the plugin cache integrity?)
2. If the check fails on the core plugin, does the UI disable the plugin? (R17 says never)
3. Does it set any flag that R17 might respect?

**Proposed fix:** Audit `app/api/settings/marketplaces/route.ts` handler for `action: security-check` when `pluginKey` matches `MAIN_PLUGIN_NAME`:
- Confirm the handler does NOT flip any `enabled` state
- Confirm the handler does NOT mark the plugin for uninstall
- Confirm the handler's failure mode is a WARNING surfaced in the UI but no mutation

If the handler has any destructive path for failure cases, add an R17 check at the top:
```ts
if (pluginKey === `${MAIN_PLUGIN_NAME}@${MARKETPLACE_NAME}`) {
  // For the core plugin, security-check is informational only — never disables/removes
  // because R17 requires the plugin to stay active
}
```

**Verification:** Write a unit test in `tests/api/settings/marketplaces.security-check.R17.test.ts` that forces a security-check failure and asserts no mutation of registry / settings / cache.

**Priority rationale:** P2 — a potential destructive path that we didn't verify is protected. Not urgent because the Shield button is far from the typical user's path, but defense-in-depth.

---

## P2-PROP-006 — Update ISSUE-001 P0 fix to include signed-ledger event filtering

**File:**
- `lib/signed-ledger.ts` (if the fix lands: filter or differentiate R17 auto-enable events)
- `app/api/settings/global-plugins/route.ts` (if the API path is used for R17 auto-enable)

**Problem:**
If P0-PROP-001 is implemented with Option 1 (auto-enable at settings.json layer via CreateAgent Gate 12), each CreateAgent call would potentially append an "Plugin enabled" event to the signed ledger. This:
- Is redundant (R17 enforcement is definitional — it SHOULD be active always)
- May cause noise in audit logs (every agent creation adds another ledger entry)

**Proposed fix:** If P0-PROP-001 Option 1 is implemented, add a conditional path in the settings-update handler that recognizes R17 auto-enable as an idempotent enforcement step (no new event) rather than a user-initiated enable:
```ts
if (reason === 'r17-core-plugin-enforcement' && pluginName === MAIN_PLUGIN_NAME) {
  // Skip ledger event — this is enforcement, not user action
} else {
  signedLedger.append({ type: 'plugin-enabled', ... })
}
```

**Verification:** After implementing P0-PROP-001 Option 1, create 5 test agents in succession and verify the signed ledger has 5 R17 enforcement entries (or zero, depending on the chosen semantic) but NOT 5 user-enable-plugin events.

**Priority rationale:** P2 — ledger hygiene, dependent on P0-PROP-001 landing first.

---

## P3-PROP-007 — SCEN-017 S018/S024/S027 "if modal appears" semantic should auto-detect strict-route status

**File:** `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md` lines 214, 262, 283

**Problem:**
S018 says "note: at v3.6.0 `POST /api/settings/global-plugins` is NOT classified strict in security-registry.json, so no modal is expected — if one appears, that is an INFO observation, not a failure." This is ambiguous with Rule 12: "If the scenario does NOT show the sudo modal appearing [for a strict route], that is a BUG". The scenario attempts to cover both cases with "if appears, ok" / "if not appears, ok" — but that's not verifiable behavior.

**Proposed fix:** Before S018 is executed, the scenario runner reads `security-registry.json` at runtime and determines whether the route IS strict:
```yaml
#### S017a: Pre-check strict-route classification
- **Action:** Read `security-registry.json` and extract `POST /api/settings/global-plugins` strict status. Store in RUN_CTX.
- **Goal:** S018's assertions adapt based on RUN_CTX.isStrict.
```

Then S018's expectations are deterministic. Additionally, propose a `security-registry.json` change: `POST /api/settings/global-plugins` with `action: enable` or `action: disable` MUST be classified strict, because both are destructive operations on user-scope plugin state.

**Verification:** Run SCEN-017 with `POST /api/settings/global-plugins` freshly marked strict; observe the modal appears on outcome (B) attempt.

**Priority rationale:** P3 — scenario authoring consistency. Only relevant when outcome (B) actually happens (UI guard fails).

---

## Summary of Proposed Changes

| Priority | Count | Areas |
|---|---|---|
| P0 | 1 | Settings drift / UI rendering consistency |
| P1 | 2 | Scenario rewipe-list + new backend-enforcement scenario |
| P2 | 3 | Security-check audit, cache path assertion, ledger hygiene |
| P3 | 1 | Scenario sudo-modal expectation logic |

**Total proposals:** 7

**Implementation order (recommended):**
1. P0-PROP-001 (settings drift) — land first so ISSUE-001 is fixed for next SCEN-017 run
2. P1-PROP-002 (rewipe-list fix) — trivial frontmatter update, makes scenario safer
3. P1-PROP-003 (SCEN-025 backend test) — complements SCEN-017 with defense-in-depth
4. P2-PROP-004 (cache path fix) — trivial, land alongside any SCEN-017 edit
5. P2-PROP-005 (security-check audit) — independent investigation
6. P2-PROP-006 (ledger hygiene) — depends on P0-PROP-001
7. P3-PROP-007 (S018 strict-route autodetect) — low priority, only matters post-outcome-B
