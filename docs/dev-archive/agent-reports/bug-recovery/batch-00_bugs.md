# Batch 00 — Bug recovery scan

Scanned 12 commits from stale worktree branches. Analysis below.

---

## 0314b7d7 — BUG-FIX — applied: yes
**Title:** fix(governance): DeleteTeam skips global titles + UI agent delete uses hard
**Bug:** Two bugs:
1. `DeleteTeam G03` iterated every agent in a team and called `ChangeTitle(autonomous)` on all, including MANAGER-titled agents. Stripping a MANAGER title cleared `governance.json managerId` and cascaded `blockAllTeams` to every remaining team.
2. `DeleteAgentDialog.tsx` never passed `hard=true` to `DELETE /api/agents/[id]`. The API defaults to soft-delete, so "Delete Forever" only set `deletedAt` in the registry; the agent remained recoverable and the folder was never deleted (the G09 gate is guarded by `if (hard && deleteFolder)`).
**Fix:**
1. In `DeleteTeam G03` of `services/element-management-service.ts`, whitelist only team-scoped titles (`member`, `chief-of-staff`, `orchestrator`, `architect`, `integrator`) for revert; skip MANAGER and MAINTAINER.
2. In `components/DeleteAgentDialog.tsx`, always append `params.set('hard', 'true')` before constructing the query string.
**Files:** `services/element-management-service.ts`, `components/DeleteAgentDialog.tsx`
**Spark task:** ALREADY APPLIED — skip (applied via commit 4413648e with identical message)

---

## 070dfc9c — BUG-FIX — applied: yes
**Title:** fix(sidebar): HELPERS card compact-mode variant (SCEN-004 P0-004 follow-up)
**Bug:** The HELPERS Haephestos card (permanent role-plugin forge shortcut) was rendered only inside the `viewMode === 'normal'` branch of `components/AgentList.tsx`. In compact mode (sidebarWidth < 480 px) the card disappeared entirely.
**Fix:** Add a compact-mode variant with a Wrench icon-only bubble (w-8 h-8 rounded-lg) centred under the HELPERS label, mirroring the normal-mode card's purple branding.
**Files:** `components/AgentList.tsx`
**Spark task:** ALREADY APPLIED — skip (applied via commit 751059bd with identical message)

---

## 08b00433 — BUG-FIX — applied: yes
**Title:** feat(governance): make authContext mandatory positional arg on ChangeTitle/ChangeTeam (P0-001)
**Bug:** `ChangeTitle` accepted `authContext` inside an optional `options` bag; `ChangeTeam` accepted `_authContext` but silently ignored it. When `ChangeTeam` called `ChangeTitle` without auth, Gate 0 soft-returned "authContext is mandatory" and the caller's try/catch swallowed it. Result: adding an agent to a team wrote to `teams.json` but the downstream auto-title step was a silent no-op, leaving the registry inconsistent.
**Fix:** Made `authContext` a required positional argument on both `ChangeTitle` (arg 3) and `ChangeTeam` (arg 3); added a hard-throw fallback for runtime missing-arg detection via `if (!authContext) { throw new Error('[ChangeTitle] FATAL: authContext is required') }`.
**Files:** `services/element-management-service.ts`, `services/governance-service.ts`, `services/teams-service.ts`, `services/agents-core-service.ts`, `services/headless-router.ts`, `app/api/teams/[id]/route.ts`, `app/api/teams/[id]/chief-of-staff/route.ts`, `tests/integration/governance-title-auth.test.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD already has authContext as required positional arg on ChangeTitle@line 1706 and ChangeTeam@line 3699; tests applied via commit 4c20a5f6; refactored further in b5d27678)

---

## 0d53533b — TEST — applied: yes
**Title:** test(governance): regression test for SCEN-001 P0-001 authContext propagation
**Bug:** (covered by 08b00433 — this is the regression test for that fix)
**Fix:** Adds 261 lines to `tests/integration/governance-title-auth.test.ts` to lock in `setManagerRole` passing a system-owner `authContext` to `ChangeTitle` on both promotion and demotion paths.
**Files:** `tests/integration/governance-title-auth.test.ts`
**Spark task:** ALREADY APPLIED — skip (file created/expanded via commit 4c20a5f6 which includes a superset of this test)

---

## 0f7c6c97 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): add aim-jsonl-reader Rust streaming crate
**Files:** `aim-jsonl-reader/` crate (Cargo.toml, src/main.rs, src/protocol.rs, src/index.rs, src/reader.rs, src/search.rs, src/context.rs)
**Spark task:** ALREADY APPLIED — skip (applied via commit c003168f with identical message)

---

## 100b44b6 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): SessionsTab orchestrator (Phase 3)
**Files:** `components/agent-profile/SessionsTab.tsx`
**Spark task:** ALREADY APPLIED — skip (applied via commit 21d4701f with identical message)

---

## 10907b5d — FEATURE — applied: yes
**Title:** feat(settings): per-client capability matrix drives Extensions tabs (Phase 2)
**Files:** `components/settings/GlobalElementsSection.tsx`, `lib/client-capabilities.ts`
**Spark task:** ALREADY APPLIED — skip (applied via commit ace5152d batch PR #28)

---

## 1875c57b — TEST — applied: yes
**Title:** test(jsonl-reader): unit tests for useJsonlSession helpers (Phase 3)
**Files:** `tests/unit/useJsonlSession.test.ts`
**Spark task:** ALREADY APPLIED — skip (applied via commit c27c9339 with identical message)

---

## 1b3c4694 — BUG-FIX — applied: yes
**Title:** fix(scen-013): rewrite phases 4 and 6 around wake-gate path (WT-013#2)
**Bug:** SCEN-013 phases 4 and 6 verified `[Startup] R17:` log lines that no longer exist — R17 enforcement was moved from startup audit to the `wakeAgent` Change* pipelines. The test was permanently failing against the correct implementation.
**Fix:** Rewrite Phase 4 ("Verify Wake-Gate Re-Enables Disabled Plugin") and Phase 6 ("Verify Wake-Gate Reinstalls Missing Plugin") to hibernate the agent via the UI, then wake it and observe the wake-gate repair in logs (`[Wake] R17:` or `[Wake] R17-TRUST:`).
**Files:** `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md`
**Spark task:** ALREADY APPLIED — skip (a superset of this rewrite was applied via commit 224969aa + subsequent commits 4f543da2, e1a66f71 which further updated SCEN-013)

---

## 1de93e0c — DOCS — applied: yes
**Title:** docs(trdd): downstream sync for R6 communication graph tightening
**Files:** `design/tasks/TRDD-80557822-comm-graph-downstream-sync.md`
**Spark task:** ALREADY APPLIED — skip (applied via commit ace5152d batch PR #28)

---

## 20836ec1 — DOCS — applied: yes
**Title:** docs: apply CLAUDE.md drift remediation (25 fixed)
**Files:** `CLAUDE.md`
**Spark task:** ALREADY APPLIED — skip (applied via commit 54a08377 with identical message)

---

## 209e24a2 — BUG-FIX — applied: yes
**Title:** fix(marketplaces): route add/update/delete via ChangeMarketplace pipeline (WT-017#1)
**Bug:** `POST /api/settings/marketplaces` route called `claude plugin marketplace add/remove/update` directly via `execSync`, bypassing the element-management-service Change* pipeline. This violated the Plugin Abstraction Principle and skipped all gates (R17, sudo guard, auth check).
**Fix:** Route `handleAddMarketplace`, `handleUpdateMarketplace`, `handleDeleteMarketplace` through `ChangeMarketplace` function in `services/element-management-service.ts` (which already contained the same CLI invocations plus the gates).
**Files:** `app/api/settings/marketplaces/route.ts`
**Spark task:** ALREADY APPLIED — skip (applied via a better/expanded commit a2f90e0e which additionally routes through first-class `CreateMarketplace`/`DeleteMarketplace`/`UpdateMarketplace` pipeline functions; HEAD has `import { CreateMarketplace, DeleteMarketplace, UpdateMarketplace }` at line 26 of the route file)

---

## Summary

| SHA | Classification | Applied |
|-----|---------------|---------|
| 0314b7d7 | BUG-FIX | yes |
| 070dfc9c | BUG-FIX | yes |
| 08b00433 | BUG-FIX | yes |
| 0d53533b | TEST | yes |
| 0f7c6c97 | FEATURE | yes |
| 100b44b6 | FEATURE | yes |
| 10907b5d | FEATURE | yes |
| 1875c57b | TEST | yes |
| 1b3c4694 | BUG-FIX | yes |
| 1de93e0c | DOCS | yes |
| 20836ec1 | DOCS | yes |
| 209e24a2 | BUG-FIX | yes |

**All 12 commits already applied to HEAD** (some via identical commits, some via superset commits that expanded the same fix). No re-application needed for batch-00.
