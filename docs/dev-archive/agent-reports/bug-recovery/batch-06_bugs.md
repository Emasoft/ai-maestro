# Batch 06 — Bug recovery scan

Scanned: 2026-05-05
Source batch: `~/ai-maestro/reports/bug-recovery/_batch-06`
Commits: 12

---

## ab856418 — BUG-FIX — applied: yes

**Title:** fix(marketplaces): route add/update/delete via CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipelines + stamp correct marketplace on local install

**Bug:** Three related issues in marketplace management:
1. `handleAddMarketplace`, `handleDeleteMarketplace`, `handleUpdateMarketplace` in `app/api/settings/marketplaces/route.ts` called `claude plugin marketplace add/remove/update` via `execSync` directly instead of going through the pipeline functions in `element-management-service.ts`, bypassing all pipeline gates.
2. `MarketplacesTab.tsx` accordion install button called `handleInstall(p.name)` without passing the enclosing marketplace context, causing the install endpoint to default to `ai-maestro-local-roles-marketplace` for every plugin regardless of which marketplace it actually came from. This caused wrong `@marketplace` stamps in `settings.local.json` that Claude Code runtime couldn't resolve.
3. `app/api/agents/role-plugins/install/route.ts` did not enforce `marketplaceName` for non-role plugins, allowing silent default to wrong marketplace.

**Fix:**
- Added `CreateMarketplace`, `DeleteMarketplace`, `UpdateMarketplace` named pipeline wrappers in `services/element-management-service.ts`.
- Rewired the three handlers in `app/api/settings/marketplaces/route.ts` to call the pipeline functions.
- `MarketplacesTab.tsx`: changed `onClick={() => handleInstall(p.name)}` to `onClick={() => handleInstall(mkt.name, p.name)}` and updated `handleInstall` signature to accept `(marketplaceName, pluginName)`.
- `app/api/agents/role-plugins/install/route.ts`: now rejects non-role plugin installs that omit `marketplaceName`.

**Files:** `services/element-management-service.ts`, `app/api/settings/marketplaces/route.ts`, `components/agent-profile/MarketplacesTab.tsx`, `app/api/agents/role-plugins/install/route.ts`

**Spark task:** ALREADY APPLIED — skip

---

## b385f7a9 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): wire aim-jsonl-reader into yarn build

**Files:** `.gitignore`, `package.json`, `scripts/build-jsonl-reader.sh`

**Spark task:** N/A (feature — `scripts/build-jsonl-reader.sh` exists on HEAD)

---

## b482e8a9 — DOCS — applied: yes

**Title:** docs(gov): persistent user-maintained S->R communication-graph bridge

**Files:** `docs/COMMUNICATION-GRAPH.md`

**Spark task:** N/A (docs — `docs/COMMUNICATION-GRAPH.md` exists on HEAD)

---

## b5507b4d — TEST — applied: yes

**Title:** test(jsonl-reader): SCEN-027 + docs + README link (Phase 4)

**Files:** `README.md`, `docs/SESSIONS-BROWSER.md`, `tests/scenarios/SCEN-027_jsonl-session-browser.scen.md`, `tests/scenarios/scripts/setup-SCEN-027.sh`, `tests/scenarios/scripts/cleanup-SCEN-027.sh`, `tests/scenarios/NEXT_SCEN_NUMBER`

**Spark task:** N/A (test/docs — all files exist on HEAD)

---

## b96c4a84 — BUG-FIX — applied: yes

**Title:** fix(wake-dialog): default program picker to agent.program (PROP #13)

**Bug:** `WakeAgentDialog` hardcoded `selectedProgram` state to `'claude'` regardless of the agent's actual configured program. This caused the Wake dialog's program picker to show the wrong default for non-Claude agents. `AgentList.tsx` was also not passing `wakeDialogAgent.program` to the dialog.

**Fix:**
- Added optional `agentProgram?: string` prop to `WakeAgentDialogProps`.
- Computed `defaultProgram` by validating `agentProgram` against `CLI_OPTIONS`; falls back to `'claude'` if absent or unknown.
- `useState<string>(defaultProgram)` replaces the hardcoded `'claude'`.
- `useEffect` reset on close now uses `defaultProgram` instead of `'claude'` so reopening the dialog for a different agent gets the correct default.
- `AgentList.tsx` now passes `wakeDialogAgent.program` as the `agentProgram` prop.

**Files:** `components/WakeAgentDialog.tsx`, `components/AgentList.tsx`

**Spark task:** ALREADY APPLIED — skip

---

## b9d9a1eb — FEATURE — applied: yes

**Title:** feat(gov): tighten R6 communication graph — COS team-only, governance layer = MANAGER-gated

**Files:** `CLAUDE.md`, `docs/GOVERNANCE-RULES.md`, `lib/communication-graph.ts`

**Spark task:** N/A (governance policy feature — graph changes confirmed on HEAD at `lib/communication-graph.ts` lines 134/154/171)

---

## bc8d950e — BUG-FIX — applied: yes

**Title:** fix(delete-team): verify ChangeTitle persistence before claiming success

**Bug:** `DeleteTeam` reported success while agents' `governanceTitle` stayed on the pre-delete value in `registry.json`. Three defects combined:
1. `ChangeTitle.G14` never checked `updateAgent()`'s return value — silent write failures went undetected.
2. `ChangeTitle.G22` (final-state verify) was `WARN`-only; drift went undetected while `result.success` stayed `true`.
3. `DeleteTeam.G03` logged `WARN` on per-agent `ChangeTitle` failures and kept going, deleting the team from `teams.json` while leaving `registry.json` inconsistent with ghost titles.

**Fix:**
- `G14` now captures `updateAgent`'s return, compares in-memory `governanceTitle`, AND re-reads `registry.json` directly via `fs` (bypassing the cache) to confirm the write landed. Any mismatch fails the pipeline with an explicit error.
- `G22` now fails (not warns) on in-memory drift AND on a second direct `fs` read.
- `DeleteTeam.G03` collects `revertFailures[]` from `ChangeTitle` results and aborts BEFORE `registryDeleteTeam()`. The team stays in `teams.json` when any agent fails to revert, preserving consistency and allowing operator retry.

**Files:** `services/element-management-service.ts`

**Spark task:** ALREADY APPLIED — skip (verified: `revertFailures` array exists at line 4738)

---

## bee85024 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): virtualized ChatTranscript (Phase 3)

**Files:** `components/agent-profile/sessions/ChatTranscript.tsx`

**Spark task:** N/A (feature — file exists on HEAD)

---

## bf63c208 — BUG-FIX — applied: yes

**Title:** fix(haephestos): harden client heartbeat + HELPERS sidebar card (WT-004#1/#4)

**Bug (HAEPH-2):** `HaephestosEmbeddedView` heartbeat had a 30s interval with `catch(() => {})` silently swallowing failures. A single server hot-reload could eat 4 heartbeat cycles within the 120s watchdog window and trigger a false-positive kill. First heartbeat was also delayed 30s from mount.

**Bug (HAEPH-4):** The HELPERS card (Haephestos) was accessible only via the undocumented `?agent=haephestos` URL param — not discoverable in the sidebar.

**Fix:**
- Heartbeat interval halved 30s → 15s; first heartbeat fires on mount.
- Failed heartbeats retry with exponential backoff (1s, 2s, 4s, 8s) via a `cancelled` flag pattern — transient blips don't consume full interval cycles.
- Added `visibilitychange`/5-minute timer via `sendBeacon('/api/agents/creation-helper/kill')` for zombie detection when tab is hidden.
- `AgentList.tsx`: permanent HELPERS sidebar card at bottom of agent list with states: offline (wake button), online (active), creating (progress).

**Files:** `components/AgentList.tsx`, `components/HaephestosEmbeddedView.tsx`, `services/creation-helper-service.ts`

**Spark task:** ALREADY APPLIED — skip (verified: 15s interval at line 144, `hiddenTimer` present, HELPERS card in `AgentList.tsx`)

---

## c188e6cd — TEST — applied: yes

**Title:** fix(scen-023): rewrite Phase 4/5 + drop dead S023 per Rule 6 (PROP #15 + #17)

**Files:** `tests/scenarios/SCEN-023_r17-exhaustive-surface-audit.scen.md`

**Spark task:** N/A (scenario fix — `[DELETED]` placeholder confirmed at line 185)

---

## c19c5aaf — TEST — applied: yes

**Title:** test(change-client): add R18 decision matrix tests (WT-016#1)

**Files:** `tests/integration/change-client-matrix.test.ts`

**Spark task:** N/A (test — file exists on HEAD)

---

## c90506b3 — BUG-FIX — applied: yes

**Title:** fix(title): normalize null→'autonomous' in ChangeTitle Gate 1 (R9.13)

**Bug:** `TitleAssignmentDialog` sends `{governanceTitle: null, role: 'autonomous'}` when the user reverts to AUTONOMOUS. `ChangeTitle.G03` computed `titleRequiresPlugin = false` for `null`, which skipped Gates 15/16 entirely. Result: the current role plugin was uninstalled and registry entry cleared, but `ai-maestro-autonomous-agent` was never installed — violating R9.13 (every agent must carry exactly one role plugin) silently. Also affected: `teams-service.ts` member removal, `governance-service.ts` manager demote, and the COS replace route, all of which pass `null` to mean "revert to AUTONOMOUS".

**Fix:** Gate 1 captures `rawTitle` and normalizes `null → 'autonomous'` into `effectiveTitle`. All downstream gates operate on `effectiveTitle`. Non-null inputs pass through unchanged. Gate 14 now persists `'autonomous'` instead of `null`. Gate 3 correctly resolves `ai-maestro-autonomous-agent` for null input. Gates 15/16 install the autonomous role plugin. Result API response reflects `effectiveTitle` (not raw `null`).

**Files:** `services/element-management-service.ts`

**Spark task:** ALREADY APPLIED — skip (verified: `rawTitle`/`effectiveTitle` normalization at lines 1759-1760)

---

## Summary

| SHA | Classification | Applied |
|---|---|---|
| ab856418 | BUG-FIX | yes |
| b385f7a9 | FEATURE | yes |
| b482e8a9 | DOCS | yes |
| b5507b4d | TEST | yes |
| b96c4a84 | BUG-FIX | yes |
| b9d9a1eb | FEATURE | yes |
| bc8d950e | BUG-FIX | yes |
| bee85024 | FEATURE | yes |
| bf63c208 | BUG-FIX | yes |
| c188e6cd | TEST | yes |
| c19c5aaf | TEST | yes |
| c90506b3 | BUG-FIX | yes |

**Totals:** 5 BUG-FIX (all applied), 3 FEATURE (all applied), 1 DOCS (applied), 3 TEST (all applied) — **12 already applied, 0 pending re-application.**
