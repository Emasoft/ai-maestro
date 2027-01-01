# Batch 02 — Bug recovery scan

Scanned 12 commits from `_batch-02`. All commits are from stale worktree branches.

---

## 40f0bbba — DOCS — applied: N/A
**Title:** docs: TRDD inventory + SCENARIOS_TESTS_RULES audit (2026-04-17)
**Files:** `docs_dev/trdd-inventory-2026-04-17.md`, `docs_dev/scenarios-rules-audit-2026-04-17.md`
**Spark task:** N/A — docs_dev only, no code change.

---

## 489e71ef — FEATURE — applied: yes
**Title:** feat(jsonl-reader): SessionsTab orchestrator (Phase 3)
**Files:** `components/agent-profile/SessionsTab.tsx`
**Spark task:** ALREADY APPLIED — HEAD has commit `21d4701f` for this file.

---

## 4b3036e7 — DOCS — applied: N/A
**Title:** chore(scenarios): Phase C alignment — SCEN-001..007 (sudo-mode, R20, MAINTAINER, cleanup)
**Files:** `tests/scenarios/SCEN-001..007_*.scen.md`
**Spark task:** N/A — scenario definition files only (docs/test-spec). No source code.

---

## 4d87ae2c — BUG-FIX — applied: yes
**Title:** fix(marketplaces-tab): stamp marketplaceName on role-plugin install (WT-021#1)
**Bug:** `MarketplacesTab.handleInstall` called `POST /api/agents/role-plugins/install` without `marketplaceName` in the body. The API fell back to the default marketplace, so installing from a non-default marketplace silently installed the wrong plugin (or a same-named plugin from the wrong source).
**Fix:** Added `marketplaceName` as a second parameter to `handleInstall` and included it in the POST body. The Install button's `onClick` now passes `mkt.name` alongside `p.name`.
**Files:** `components/agent-profile/MarketplacesTab.tsx`
**Spark task:** ALREADY APPLIED — HEAD has `marketplaceName` threaded through `handleInstall` (verified by grep: line 64 `handleInstall(marketplaceName, pluginName)`, line 71 `body: JSON.stringify({ pluginName, marketplaceName, ... })`).

---

## 4f398981 — FEATURE — applied: yes
**Title:** feat(settings): rename Plugins Explorer → Extensions (Phase 1a)
**Files:** `app/settings/page.tsx`, `components/SettingsSidebar.tsx`, `components/settings/GlobalElementsSection.tsx`
**Spark task:** ALREADY APPLIED — HEAD has commit `ace5152d` ("batch 3: approved proposals + R6 graph v1/v2 + Extensions refactor + sudo PROP #1").

---

## 51211ce5 — BUG-FIX — applied: yes
**Title:** fix(jsonl-reader): preserve leading dash in project-dir slug (TRDD-d46b42e9 Phase 2)
**Bug:** `slugifyWorkingDirectory()` in `services/sessions-browser-service.ts` called `.replace(/^-+/, '')` after replacing `/` with `-`, stripping the leading dash. Claude Code's actual `~/.claude/projects/` directories always have a leading dash (absolute paths become `-Users-…`). Stripping it caused `getSessionsForAgent()` to build a non-existent project-dir slug, returning `sessions: []` for every agent.
**Fix:** Remove the `.replace(/^-+/, '')` step. Add a comment explaining that the leading dash must be preserved. Update unit tests to assert `'-Users-…'` (not `'Users-…'`).
**Files:** `services/sessions-browser-service.ts`, `tests/unit/sessions-browser-service.test.ts`
**Spark task:** ALREADY APPLIED — HEAD has commit `05f118e3` with the exact same fix and test updates.

---

## 550a62fa — BUG-FIX — applied: yes (both sub-bugs)
**Title:** fix(amp): preserve attachments + UUID home safety net (BUG-015-01/02)
**Bug:**
- BUG-015-01: Server `writeToAMPInbox/writeToAMPSent` did not call `initAgentAMPHome()` before `resolveAgentAMPHome()`. When the CLI had created a name-keyed AMP dir but the server held a UUID, `resolveAgentAMPHome(name, uuid)` returned a UUID-keyed path that didn't exist yet. Messages were "delivered" to the wrong (freshly created) dir and vanished from CLI's view.
- BUG-015-02: The payload object literal in `writeToAMPInbox/writeToAMPSent` was rebuilt from `type/message/context` only, silently dropping `attachments[]`. Even if metadata had been preserved, blob files were never copied from sender's AMP home to recipient's AMP home, so `amp-download.sh` always fell through to a dead HTTP route.
**Fix:**
- BUG-015-01: Call `initAgentAMPHome(agentName, agentId)` in both write functions before resolving the home path (runs auto-migration name→UUID and ensures the dir exists).
- BUG-015-02: Spread `payload.attachments` onto the serialized envelope object. In `writeToAMPInbox`, copy non-URL attachment blob files from `${senderHome}/attachments/<att_id>/` to `${recipientHome}/attachments/<att_id>/` with mode 0600. URL attachments are skipped (resolved directly by `amp-download.sh`).
**Files:** `lib/amp-inbox-writer.ts`
**Spark task:** ALREADY APPLIED — HEAD has both fixes with a slightly cleaner implementation (confirmed by grep: `initAgentAMPHome` at lines 441 and 564, `attachments` preservation at lines 453-458, blob copy code present further below).

---

## 5749b757 — BUG-FIX — applied: yes
**Title:** fix(sessions): wakeAgent atomic env injection (WT-014/WT-022 follow-up)
**Bug:** `wakeAgent` in `agents-core-service.ts` called `runtime.createSession(name, cwd)` with no env, then used `setupAMPForSession` (via `tmux set-environment` POST-create) to inject `AMP_DIR`, `AIM_AGENT_NAME`, `AIM_AGENT_ID`. `tmux set-environment` only affects future panes — the initial pane's process tree (including the `claude` process) was already running and inherited nothing. A second race existed via a `sendKeys` shell-export prefix that could be clobbered on slow boot.
**Fix:**
- `lib/agent-runtime.ts`: `AgentRuntime.createSession` and `TmuxRuntime.createSession` now accept an optional `env?: Record<string,string>`. The implementation appends `-e 'KEY=VAL'` pairs to `tmux new-session`, with key validation (`/^[A-Z_][A-Z0-9_]*$/`) and single-quote escaping.
- `services/agents-core-service.ts::wakeAgent`: build `initialEnv` with `AGENT_WORK_DIR`, `AIM_AGENT_NAME`, `AIM_AGENT_ID`, and `AMP_DIR` (after `initAgentAMPHome`) BEFORE calling `runtime.createSession`. Drop the `export AMP_DIR=…` prefix from the program-launch `sendKeys`. Keep `setupAMPForSession` post-create as belt-and-braces for future tmux panes.
**Files:** `lib/agent-runtime.ts`, `services/agents-core-service.ts`, `tests/services/agents-core-service.test.ts`
**Spark task:** ALREADY APPLIED — HEAD has commits `dcd8c870` (sessions-service path) and `c99d7880` (wakeAgent path) both landing this fix.

---

## 586a2d7c — DOCS — applied: N/A
**Title:** chore(scenarios): Phase C SCEN-019..024 alignment + SCEN-020 AUTHORING fixes
**Files:** `tests/scenarios/SCEN-019..024_*.scen.md`
**Spark task:** N/A — scenario definition files only. No source code.

---

## 58ca775e — TEST — applied: unsure
**Title:** test(jsonl-reader): unit tests for Phase 2 wrapper + service
**Bug covered:** Regression-guards for `slugifyWorkingDirectory` leading-dash bug (BUG-015-01 surface in sessions-browser-service) and the jsonl-reader lifecycle (lazy spawn, self-heal, GC, session reuse, readRange validation).
**Fix:** 26 new unit tests across `tests/unit/jsonl-reader.test.ts` (7 tests) and `tests/unit/sessions-browser-service.test.ts` (19 tests).
**Files:** `tests/unit/jsonl-reader.test.ts`, `tests/unit/sessions-browser-service.test.ts`
**Spark task:** PARTIALLY APPLIED — both test files exist on HEAD (they were updated by commit `05f118e3` for the leading-dash fix, and `8f3677b3` / `f565f579` for Phase 2 / metadata). However, the 7 jsonl-reader lifecycle tests (lazy spawn, SIGKILL respawn, GC/idle-TTL, FakeChild mocking) from `58ca775e` may be a superset of what's on HEAD. Run `yarn test --run tests/unit/jsonl-reader.test.ts` and compare test count — if < 7 lifecycle tests exist, cherry-pick these additions from `58ca775e`.

---

## 59e482cf — BUG-FIX — applied: yes
**Title:** feat(governance): add G14c role-plugin uninstall on title release
**Bug:** After `DeleteTeam` reverted team agents to `AUTONOMOUS` via `ChangeTitle`, `settings.local.json` still held the old role-plugin (e.g. `ai-maestro-chief-of-staff@ai-maestro-plugins`). `ChangeTitle`'s `G15` called `uninstallAllRolePlugins()` which hardcodes `GITHUB_MARKETPLACE_NAME` and silently no-ops for plugins under a different marketplace key. Result: AUTONOMOUS agents retained governance-scoped tools/permissions from their prior title.
**Fix:** Add Gate 14c as the symmetric counterpart to G16 plugin install. G14c reads `settings.local.json` directly, finds all role-plugins NOT compatible with the new title (using `getCompatiblePluginsForTitle()`), and routes each uninstall through `ChangePlugin` with `rolePluginSwap=true` — using the exact `name@marketplace` key from the live settings file, no hardcoded marketplace guess. G15 still runs as belt-and-braces.
**Files:** `services/element-management-service.ts`
**Spark task:** ALREADY APPLIED — HEAD has commits `13847a30` and `6d9de26e` for the G14c gate, plus `2939268d` propagating `restartNeeded`.

---

## 61ad53b2 — DOCS — applied: N/A
**Title:** docs: P0 fix coverage verification (2026-04-17)
**Files:** `reports/` (read-only audit report)
**Spark task:** N/A — documentation/audit report only.

---

## Summary

| SHA | Classification | Applied |
|---|---|---|
| 40f0bbba | DOCS | N/A |
| 489e71ef | FEATURE | yes |
| 4b3036e7 | DOCS | N/A |
| 4d87ae2c | BUG-FIX | yes |
| 4f398981 | FEATURE | yes |
| 51211ce5 | BUG-FIX | yes |
| 550a62fa | BUG-FIX | yes |
| 5749b757 | BUG-FIX | yes |
| 586a2d7c | DOCS | N/A |
| 58ca775e | TEST | unsure (verify count) |
| 59e482cf | BUG-FIX | yes |
| 61ad53b2 | DOCS | N/A |

**Totals:** 5 BUG-FIX (all applied) / 2 FEATURE (both applied) / 1 TEST (partially applied — verify) / 4 DOCS (N/A) / 0 INFRA / 0 NOISE
