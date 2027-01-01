# Batch 03 — Bug recovery scan

Scanned 12 commits from `_batch-03`. Results below.

---

## 638480cb — DOCS — applied: yes
**Title:** chore(scenarios): Phase C alignment SCEN-008..015 via git show materialization
**Files:** `tests/scenarios/NEXT_SCEN_NUMBER`, `tests/scenarios/SCEN-008_*.scen.md` … `SCEN-015_*.scen.md`, `tests/scenarios/SCENARIOS_TESTS_RULES.md`
**Spark task:** ALREADY APPLIED — skip (landed as commit `224969aa` on HEAD: `chore(scenarios): Phase C SCEN-008..015 alignment (sudo + folder checks + SCEN-013 rewrite)`)

---

## 6791f133 — BUG-FIX — applied: yes
**Title:** fix(governance): persist governanceTitle through CreateAgent + ChangeTitle
**Bug:** Three related P0 bugs (SCEN-007 P0-003, SCEN-010 P0-001, SCEN-020a BUG-001): `ChangeTeam`'s internal `ChangeTitle` calls were never receiving an `authContext`, so `ChangeTitle` Gate 0 rejected them with "authContext is mandatory". `ChangeTeam` WARN-and-continued, leaving `governanceTitle=null` in the registry. Additionally `ChangeTitle` Gate 22 was a silent WARN instead of a hard failure, masking persistence failures.
**Fix:** (1) `ChangeTeam` signature: `_authContext` → `authContext` (was unused). (2) G04d + G07 now pass `authContext` through to internal `ChangeTitle` calls. (3) G07 `effectiveRole` defensively lower-cased. (4) `ChangeTitle` Gate 22 promoted from WARN to hard failure with `result.error + return`. (5) `CreateAgent.G07` passes `desired.authContext` to `ChangeTeam`. (6) `app/api/teams/[id]/route.ts` PUT handler now builds `AuthContext` and passes it to `ChangeTeam`.
**Files:** `services/element-management-service.ts`, `app/api/teams/[id]/route.ts`
**Spark task:** ALREADY APPLIED — skip (landed as commit `8199b617` on HEAD)

---

## 695883ba — FEATURE — applied: yes
**Title:** feat(team-card): surface R12 composition warning badge (WT-010#3)
**Files:** `components/sidebar/TeamCard.tsx`, `lib/team-composition.ts`
**Spark task:** ALREADY APPLIED — skip (landed as commit `63c6f95f` on HEAD; the same fix is also incorporated in `2b8d1158`)

---

## 69920347 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): wire Sessions tab into AgentProfilePanel (Phase 3)
**Files:** `components/AgentProfilePanel.tsx`
**Spark task:** ALREADY APPLIED — skip (landed as commit `e69c39f1` on HEAD)

---

## 71967386 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): session list + context breakdown + search bar (Phase 3)
**Files:** `components/agent-profile/sessions/ContextBreakdownPanel.tsx`, `components/agent-profile/sessions/SessionList.tsx`, `components/agent-profile/sessions/SessionSearchBar.tsx`
**Spark task:** ALREADY APPLIED — skip (landed as commit `e86e5b16` on HEAD — confirmed by presence of all 3 files on disk)

---

## 73512ba6 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): Phase 2 — Node wrapper + 4 API routes
**Files:** `lib/jsonl-reader-protocol.ts`, `lib/jsonl-reader.ts`, `services/sessions-browser-service.ts`, `types/sessions-browser.ts`, `app/api/sessions-browser/**` (4 routes), `services/headless-router.ts` (append), `tests/unit/jsonl-reader.test.ts`, `tests/unit/sessions-browser-service.test.ts`
**Spark task:** ALREADY APPLIED — skip (landed as commit `8f3677b3` on HEAD — confirmed by `lib/jsonl-reader.ts` existing on disk)

---

## 75d09213 — BUG-FIX — applied: yes
**Title:** fix(title-dialog): compare against registry, not computed display title (WT-010#2)
**Bug:** `TitleAssignmentDialog` compared `selectedTitle` against `currentTitle` (the derived display value from `useGovernance.agentTitle`). When the derived value diverged from the registry (e.g. registry says `member` but the agent no longer belongs to a team, so derivation returns `autonomous`), the "no change" check silently disabled Confirm on title assignments that would have fixed the stale registry state.
**Fix:** Added optional `registryTitle` prop (raw registry value). The confirm-enabled check now compares against `registryTitle ?? currentTitle`. `AgentProfile.tsx` passes `registryTitle={agent?.governanceTitle ?? null}`.
**Files:** `components/AgentProfile.tsx`, `components/governance/TitleAssignmentDialog.impl.tsx`
**Spark task:** ALREADY APPLIED — skip (a semantically equivalent fix landed as commit `2b8d1158` on HEAD — implemented via a `storedTitle` state fetched from `GET /api/agents/{id}` on dialog open, achieving the same comparison-against-registry-value goal with a slightly different mechanism)

---

## 7a3d4672 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): session list + context breakdown + search bar (Phase 3) [duplicate of 71967386]
**Files:** Same 3 component files as 71967386
**Spark task:** ALREADY APPLIED — skip (exact duplicate of 71967386, same content, same files on HEAD)

---

## 7ac3049c — BUG-FIX — applied: yes
**Title:** fix(extensions): Codex supports marketplaces — flip capability flag
**Bug:** Phase 2's capability matrix in `lib/client-capabilities.ts` incorrectly marked Codex as `marketplaces: false`. Codex does have a working marketplace spec, and the Extensions page MARKETPLACES subtab was therefore hidden behind the capability gate for Codex users.
**Fix:** `CAPABILITIES.codex.marketplaces` flipped from `false` → `true`. Updated inline comment documenting the Codex marketplace spec and the known path-migration gap (`<root>/marketplace.json` vs `.agents/plugins/marketplace.json`).
**Files:** `lib/client-capabilities.ts`
**Spark task:** ALREADY APPLIED — skip (landed as part of commit `ace5152d` on HEAD — confirmed by `marketplaces: true` for Codex in `lib/client-capabilities.ts` line 132)

---

## 7d95bb4b — BUG-FIX — applied: yes
**Title:** refactor(agents): CHANGEABLE_FIELDS as the single source of truth (PROP #3)
**Bug:** `updateAgentById()` maintained two parallel lists of Change*-owned fields — one as an object literal and another as a sequence of `delete cleanBody.<field>` calls. Adding a new field required editing both, and forgetting the delete allowed the generic `updateAgent` path to silently leak-write the field behind the Change* pipeline. This was the root cause of SCEN-020 BUG-001 (githubRepo leaked past ChangeTitle Gate 9a).
**Fix:** Introduced `CHANGEABLE_FIELDS` as a `readonly` tuple annotated with `satisfies readonly (keyof UpdateAgentRequest)[]`. TS compile-time guarantees: typos fail the build, element type narrows to literal-string union, tuple is const-assertable. Runtime: `delete cleanBody.<field>` loop driven by `CHANGEABLE_FIELDS` — one place to edit when adding a Change*-owned field.
**Files:** `services/agents-core-service.ts`
**Spark task:** ALREADY APPLIED — skip (landed as part of commit `ace5152d` on HEAD — confirmed by `CHANGEABLE_FIELDS` present in `services/agents-core-service.ts` at line 656)

---

## 7fb3f341 — TEST — applied: yes
**Title:** test(scen-024): DeleteTeam revert COS regression scenario (WT-005#1)
**Files:** `tests/scenarios/NEXT_SCEN_NUMBER`, `tests/scenarios/SCEN-024_delete-team-revert-cos.scen.md`
**Spark task:** ALREADY APPLIED — skip (landed as commit `0053c73c` on HEAD)

---

## 83a74ae3 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): add aim-jsonl-reader Rust streaming crate (Phase 1)
**Files:** `rust-tools/aim-jsonl-reader/` (full crate: Cargo.toml, Cargo.lock, README.md, src/*.rs, tests/integration.rs, tests/fixtures/generate-big.sh)
**Spark task:** ALREADY APPLIED — skip (landed as commit `c003168f` on HEAD — confirmed by `rust-tools/aim-jsonl-reader/` presence)

---

## Summary

| SHA | Classification | Applied |
|-----|---------------|---------|
| 638480cb | DOCS | yes |
| 6791f133 | BUG-FIX | yes |
| 695883ba | FEATURE | yes |
| 69920347 | FEATURE | yes |
| 71967386 | FEATURE | yes |
| 73512ba6 | FEATURE | yes |
| 75d09213 | BUG-FIX | yes |
| 7a3d4672 | FEATURE | yes (dup of 71967386) |
| 7ac3049c | BUG-FIX | yes |
| 7d95bb4b | BUG-FIX | yes |
| 7fb3f341 | TEST | yes |
| 83a74ae3 | FEATURE | yes |

**Totals:** 4 BUG-FIX, 6 FEATURE, 1 TEST, 1 DOCS — **all 12 already applied to HEAD**.
No pending re-application tasks.
