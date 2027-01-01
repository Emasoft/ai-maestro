# LLM Externalizer Response

- **Tool**: `code_task`
- **Model**: `ensemble: test-model + x-ai/grok-4.1-fast + qwen/qwen3.6-plus`
- **Timestamp**: 2026-04-14T19:56:21.194Z
- **Input file**: `~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_001_20260413T214617Z.md`
- **Task**: Classify every P0 item in these 22 AI Maestro scenario improvement proposal files. Mark each APPLIED_IN_RUN or PENDING. Include ALL P0 items, ignore P1/P2/P3. See instructions file for full format spec.

Context: These files came from an overnight UI scenario test batch. The Rule 4 FIX-AS-YOU-GO convention means some bugs were fixed mid-scenario (APPLIED_IN_RUN) and others were deferred (PENDING). The goal is to avoid re-implementing already-fixed code. When in doubt, mark PENDING.

# P0 Classification Task

You are analyzing SCENARIO IMPROVEMENT PROPOSAL files from the AI Maestro project. Each file documents bugs found during a UI scenario test run. Some bugs were fixed ON THE FLY during the scenario run (Rule 4 FIX-AS-YOU-GO). Others were left for follow-up implementation.

## Your job

For each P0 item in each file, determine:
1. **STATUS**: `APPLIED_IN_RUN` vs `PENDING`
2. **P0 ID**: a stable identifier (scenario number + sequential)
3. **TITLE**: the short title from the P0 heading
4. **FILES**: source files the P0 says it will modify
5. **SUMMARY**: 1-2 sentence description of the root cause + fix

## How to classify status

**APPLIED_IN_RUN** (already fixed, DO NOT re-implement):
- Heading or body contains "Fix (already applied during run)"
- Heading or body contains "already fixed"
- Heading or body contains "fixed during the run"
- Heading or body contains "Status: FIXED"
- A "Before fix" / "After fix" code example is shown WITH language like "the scenario runner applied"
- The fix is presented as a post-hoc explanation rather than a proposal

**PENDING** (still needs implementation):
- Heading or body contains phrases like "proposed fix", "needs to be", "should be added", "fix pending"
- No mention of it having been applied
- Described as a bug that blocked the scenario and was NOT resolved in-run
- Appears in a "remaining issues" or "not fixed" section

When in doubt: mark PENDING. False negatives (implementing something already done) are worse than false positives (manual review).

## Output format

For EACH proposal file, output a section like:

```markdown
## SCEN-NNN — <filename>

### P0-NNN-001: <title>
- **Status**: APPLIED_IN_RUN | PENDING
- **Files**: path/one.ts, path/two.ts
- **Summary**: <root cause> → <fix>
- **Evidence for status**: <quote a line from the file that justifies the classification>

### P0-NNN-002: <next P0>
...
```

## Additional guidance

- Process each file independently
- Include ALL P0 items (usually 1-5 per file)
- P1, P2, P3 items are OUT OF SCOPE — ignore them
- The "Wider implication" or "Priority rationale" sections often say whether the fix was applied — read them carefully
- Some files have multiple P0s that reference the same file — note this in the Summary

## Output

Produce ONE merged markdown report for all files combined. Use H2 headings to separate scenarios.

At the VERY END of the report, include a summary table:

| SCEN | Total P0 | APPLIED_IN_RUN | PENDING |
|---|---|---|---|
| 001 | 2 | 2 | 0 |
...

And a final grand total line: `TOTAL: X applied, Y pending`.


---

## Model: x-ai/grok-4.1-fast

## SCEN-001 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_001_20260413T214617Z.md

### P0-001-001: Commit & ship the authContext fixes from this run
- **Status**: APPLIED_IN_RUN
- **Files**: services/governance-service.ts, services/teams-service.ts, services/headless-router.ts, app/api/teams/[id]/chief-of-staff/route.ts
- **Summary**: ChangeTitle callers omitted options.authContext, causing Gate 0 security invariant failures that were silently caught and WARN-logged → Patched all four files live during run to pass authContext, verified by retrying UI steps.
- **Evidence for status**: "All four files were patched live during the SCEN-001 run and verified working by retrying the failed UI steps. The patches are already applied on disk."

### P0-001-002: Fail loudly when `ChangeTitle` is called without authContext
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: Gate 0 returns soft error on missing authContext, allowing try/catch wrappers to console.warn and no-op → Make authContext a required positional parameter (compile-time enforcement) and throw on missing (force propagation).
- **Evidence for status**: "Make `authContext` a **required parameter**, not an optional field on an options bag." (presented as proposal with BEFORE/AFTER snippets, no "applied" language)

## SCEN-002 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_002_20260413T221250Z.md

### P0-002-001: DeleteTeam pipeline does not persist title reversion to registry.json
- **Status**: PENDING
- **Files**: services/teams-service.ts
- **Summary**: DeleteTeam updates in-memory agent.governanceTitle but skips ChangeTitle pipeline → Replace direct agent.governanceTitle = 'autonomous' with await ChangeTitle to trigger registry write.
- **Evidence for status**: "Concrete fix: File: `services/teams-service.ts` Line range: ~DeleteTeam handler (likely lines 200-300) Change: Replace any direct..." (proposed BEFORE/AFTER)

### P0-002-002: DeleteTeam does not uninstall role-plugins during title revert
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: ChangeTitle lacks uninstall-on-release gate for role-plugins bound to old title → Add G14b gate to uninstall incompatible role-plugin via ChangePlugin before new title install.
- **Evidence for status**: "Concrete fix: File: `services/element-management-service.ts` Line range: `ChangeTitle` function (the 23-gate pipeline) Add a new gate G14b..." (proposed code)

### P0-002-003: UI Agent Delete does not persist to registry.json
- **Status**: PENDING
- **Files**: lib/agent-registry.ts, app/api/agents/[id]/route.ts
- **Summary**: DELETE handler kills tmux/deletes folder/updates in-memory but skips writeRegistry → Ensure removeAgent awaits writeRegistry and DELETE handler awaits removeAgent.
- **Evidence for status**: "Concrete fix: File: `lib/agent-registry.ts` Line range: `removeAgent()` function Ensure `removeAgent(id)` always awaits the registry write..." (proposed code)

## SCEN-003 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_003_20260413T223851Z.md

### P0-003-001: Client name normalization missing in `getPluginsForTitle()` — wizard role-plugin step blocks all team agents from creation
- **Status**: APPLIED_IN_RUN
- **Files**: services/role-plugin-service.ts
- **Summary**: getPluginsForTitle filters by short client names like 'claude' but .agent.toml uses canonical 'claude-code' → Add CLIENT_ALIAS_MAP to normalize short→canonical before filtering.
- **Evidence for status**: "Fix (already applied during run) Add a `CLIENT_ALIAS_MAP` that normalizes short forms to the canonical form..."

### P0-003-002: CreateAgent G06 ChangeTitle runs before G07 ChangeTeam — team-required titles always fail
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: G06 ChangeTitle for team-required titles fails Gate 9 (no team yet); G07b fallback never runs → Defer G06 if titleNeedsTeamFirst, apply at G07b after team join.
- **Evidence for status**: "Fix (already applied during run) Defer the G06 ChangeTitle for team-required titles when a teamId is also provided."

## SCEN-004 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_004_20260413T230044Z.md

### P0-004-001: HAEPH-1 — Add fallback bootstrap when `?agent=haephestos` finds no registered agent
- **Status**: APPLIED_IN_RUN
- **Files**: app/page.tsx
- **Summary**: ?agent=haephestos handler silently no-ops if no _aim-creation-helper → Bootstrap via POST /api/agents/creation-helper/session if missing.
- **Evidence for status**: "Concrete fix (applied) `app/page.tsx:315-353` — after the `agents.find(...)` returns null, call `POST /api/agents/creation-helper/session`..."

### P0-004-002: HAEPH-2 — Watchdog kills Haephestos session within 2 minutes; heartbeat protocol is racey
- **Status**: PENDING
- **Files**: services/creation-helper-service.ts, HaephestosEmbeddedView.tsx
- **Summary**: Watchdog 120s timeout too aggressive for races; heartbeat only when isOnline → Increase to 30min + visibilitychange cleanup + heartbeat retry/backoff.
- **Evidence for status**: "Concrete fix (recommended in 3 layers) **Layer 1 — Increase watchdog timeout...**" (proposed layers, no applied)

### P0-004-003: HAEPH-3 — Run a smoke test for the full Haephestos pipeline in CI
- **Status**: PENDING
- **Files**: tests/integration/haephestos-pipeline.test.ts
- **Summary**: No end-to-end test for Haephestos lifecycle → Add integration test with real session + heartbeats + cleanup.
- **Evidence for status**: "Concrete fix Add a new test file `tests/integration/haephestos-pipeline.test.ts`..." (proposed)

### P0-004-004: HAEPH-4 — Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: PENDING
- **Files**: components/sidebar/AgentList.tsx
- **Summary**: No permanent Haephestos card in sidebar → Add virtual HELPERS group with state-aware Haephestos card that bootstraps on click.
- **Evidence for status**: "Concrete fix 1. Add a permanent "HELPERS" group..." (proposed)

## SCEN-005 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_005_2026-04-13T230708Z.md

### P0-005-001: Verify the BUG-002 DeleteTeam authContext fix end-to-end with a regression scenario
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: DeleteTeam called ChangeTitle without authContext, orphaning COS title/plugin → Pass options.authContext to ChangeTitle in DeleteTeam G03.
- **Evidence for status**: "Concrete fix (APPLIED in this run) `services/element-management-service.ts:3801-3814` — pass `authContext` through to `ChangeTitle()`"

### P0-005-002: Add a regression scenario SCEN-NNN to lock-in BUG-002
- **Status**: PENDING
- **Files**: tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md
- **Summary**: No dedicated test for DeleteTeam COS revert → Author new scenario verifying post-delete COS title/plugin state.
- **Evidence for status**: "Concrete fix Author a new scenario `SCEN-NNN_delete-team-revert-cos.scen.md`..." (proposed new scenario)

### P0-005-003: Restore Phase 7 — Kanban access for normal teams (no meeting)
- **Status**: PENDING
- **Files**: components/sidebar/TeamListView.tsx or app/team-meeting/page.tsx
- **Summary**: No UI path to team kanban outside meeting → Add "Kanban" action to team cards or fix /team-meeting?team=<id> binding.
- **Evidence for status**: "Concrete fix Two options, both small: **Option A (preferred)**: Add a "Kanban" action..." (proposed options)

## SCEN-006 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_006_20260413T235334Z.md

### P0-006-001: CCC-1 — Auto-convert role-plugin to target client during agent creation
- **Status**: PENDING
- **Files**: services/element-management-service.ts, services/role-plugin-service.ts, app/api/agents/role-plugins/list/route.ts, lib/converter/emitters/codex.ts
- **Summary**: getCompatiblePluginsForTitle returns empty for non-Claude without triggering conversion → Add fallback to convertAndStorePlugin in CreateAgent and list endpoint.
- **Evidence for status**: "Concrete fix: 1. In `services/element-management-service.ts:CreateAgent`..." (proposed)

### P0-006-002: DT-1 — DeleteTeam must not strip standalone-only titles
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: DeleteTeam ChangeTitle('autonomous') on all agentIds strips MANAGER → Skip ChangeTitle if currentTitle not in TEAM_SCOPED_TITLES.
- **Evidence for status**: "Concrete fix: ```typescript // services/element-management-service.ts inside DeleteTeam G03 loop:..." (proposed code)

## SCEN-007 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_007_20260414T015913Z.md

### P0-007-001: CreateAgent does not invoke cross-client conversion pipeline
- **Status**: PENDING
- **Files**: services/role-plugin-service.ts, services/element-management-service.ts, components/AgentCreationWizard.tsx
- **Summary**: getPluginsForTitle returns empty for non-native clients; wizard defaults to no plugin → Add conversion fallback in getPluginsForTitle and CreateAgent G06b.
- **Evidence for status**: "Concrete fix: 1. **`services/role-plugin-service.ts:getPluginsFor

---

## Model: qwen/qwen3.6-plus

## SCEN-001 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_001_20260413T214617Z.md

### P0-001-001: Commit & ship the authContext fixes from this run
- **Status**: APPLIED_IN_RUN
- **Files**: services/governance-service.ts, services/teams-service.ts, services/headless-router.ts, app/api/teams/[id]/chief-of-staff/route.ts
- **Summary**: `ChangeTitle` Gate 0 enforces `authContext` but callers lacked it → all 4 callers were patched live during the run to pass `authContext` through.
- **Evidence for status**: "All four files were patched live during the SCEN-001 run and verified working by retrying the failed UI steps." / Summary table: "Fix **already applied** during SCEN-001 run."

### P0-001-002: Fail loudly when `ChangeTitle` is called without authContext
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `ChangeTitle` authContext check is a soft runtime error → make `authContext` a required parameter in `ChangeTitle` signature and throw on missing to force compile-time detection.
- **Evidence for status**: "Must ship together with the P0 fix above so the two can be reviewed as a single coherent change." / No indication of being applied.

---

## SCEN-002 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_002_20260413T221250Z.md

### P0-002-001: DeleteTeam pipeline does not persist title reversion to registry.json
- **Status**: PENDING
- **Files**: services/teams-service.ts
- **Summary**: `DeleteTeam` updates in-memory titles but doesn't flush to `registry.json` → replace direct `agent.governanceTitle` assignment with `ChangeTitle` pipeline to trigger `writeRegistry()`.
- **Evidence for status**: "Concrete fix:" provided with proposed code changes. No mention of application.

### P0-002-002: DeleteTeam does not uninstall role-plugins during title revert
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `ChangeTitle` pipeline lacks symmetric uninstall-on-title-release gate → add G14b to `ChangeTitle` to uninstall role-plugins when title changes to `autonomous`.
- **Evidence for status**: "Concrete fix:" proposes adding a new gate. No mention of application.

### P0-002-003: UI Agent Delete does not persist to registry.json
- **Status**: PENDING
- **Files**: lib/agent-registry.ts, app/api/agents/[id]/route.ts
- **Summary**: `DELETE /api/agents/{id}` removes from memory but doesn't call `writeRegistry()` → ensure `removeAgent()` awaits `writeRegistry()` and the DELETE handler awaits it.
- **Evidence for status**: "Concrete fix:" provided. No mention of application.

---

## SCEN-003 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_003_20260413T223851Z.md

### P0-003-001: Client name normalization missing in `getPluginsForTitle()` — wizard role-plugin step blocks all team agents from creation
- **Status**: APPLIED_IN_RUN
- **Files**: services/role-plugin-service.ts
- **Summary**: Wizard sends short client name `claude` but plugins expect `claude-code` → added `CLIENT_ALIAS_MAP` in `getPluginsForTitle()` to normalize short forms to canonical form.
- **Evidence for status**: "Fix (already applied during run)"

### P0-003-002: CreateAgent G06 ChangeTitle runs before G07 ChangeTeam — team-required titles always fail
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: G06 `ChangeTitle` fails for team-required titles before G07 joins team → defer G06 `ChangeTitle` when `teamId` is provided, apply at G07b after team join.
- **Evidence for status**: "Fix (already applied during run)"

---

## SCEN-004 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_004_20260413T230044Z.md

### P0-004-001: HAEPH-1 — Add fallback bootstrap when `?agent=haephestos` finds no registered agent (FIXED in this run)
- **Status**: APPLIED_IN_RUN
- **Files**: app/page.tsx
- **Summary**: Haephestos unreachable if not in registry → added bootstrap logic in `app/page.tsx` to `POST /api/agents/creation-helper/session` when agent missing.
- **Evidence for status**: "(FIXED in this run)", "Concrete fix (applied)"

### P0-004-002: HAEPH-2 — Watchdog kills Haephestos session within 2 minutes; heartbeat protocol is racey
- **Status**: PENDING
- **Files**: services/creation-helper-service.ts, HaephestosEmbeddedView.tsx
- **Summary**: 2-min watchdog timeout too short + heartbeat race conditions → increase timeout to 30m in `startWatchdog()`, add `visibilitychange` cleanup, add exponential backoff heartbeat.
- **Evidence for status**: "Concrete fix (recommended in 3 layers)" / No mention of application.

### P0-004-003: HAEPH-3 — Run a smoke test for the full Haephestos pipeline in CI
- **Status**: PENDING
- **Files**: tests/integration/haephestos-pipeline.test.ts
- **Summary**: No automated test for Haephestos pipeline → add integration test verifying session creation, heartbeats, and cleanup.
- **Evidence for status**: "Concrete fix" proposes new test file.

### P0-004-004: HAEPH-4 — Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: PENDING
- **Files**: components/sidebar/AgentList.tsx
- **Summary**: Haephestos invisible without magic URL → add permanent HELPERS group with virtual Haephestos card that triggers bootstrap.
- **Evidence for status**: "Concrete fix" proposes UI changes.

---

## SCEN-005 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_005_2026-04-13T230708Z.md

### P0-005-001: Verify the BUG-002 DeleteTeam authContext fix end-to-end with a regression scenario
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: `DeleteTeam` called `ChangeTitle` without `authContext` → patched to pass `authContext` through to `ChangeTitle()`.
- **Evidence for status**: "Concrete fix (APPLIED in this run)"

### P0-005-002: Add a regression scenario SCEN-NNN to lock-in BUG-002
- **Status**: PENDING
- **Files**: tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md
- **Summary**: Bug pattern auto-creates orphan state on team delete → author new regression scenario to verify COS title/plugin revert after team delete.
- **Evidence for status**: "Concrete fix" proposes new scenario.

### P0-005-003: Restore Phase 7 — Kanban access for normal teams (no meeting)
- **Status**: PENDING
- **Files**: components/sidebar/TeamListView.tsx, app/team-meeting/page.tsx
- **Summary**: Kanban only accessible in active meeting overlay → add "Kanban" action to team card or fix URL param binding to open standalone kanban.
- **Evidence for status**: "Concrete fix" proposes UI changes.

---

## SCEN-006 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_006_20260413T235334Z.md

### P0-006-001: CCC-1 — Auto-convert role-plugin to target client during agent creation
- **Status**: PENDING
- **Files**: services/element-management-service.ts, services/role-plugin-service.ts, app/api/agents/role-plugins/list/route.ts, lib/converter/emitters/codex.ts
- **Summary**: Wizard shows no compatible plugins for non-Claude clients → invoke `convertAndStorePlugin` in `CreateAgent` and return converted plugins in wizard API.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-006-002: DT-1 — DeleteTeam must not strip standalone-only titles
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `DeleteTeam` strips MANAGER/MAINTAINER titles → check current title before reverting, only revert team-scoped titles.
- **Evidence for status**: "Concrete fix:" proposes changes.

---

## SCEN-007 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_007_20260414T015913Z.md

### P0-007-001: CreateAgent does not invoke cross-client conversion pipeline
- **Status**: PENDING
- **Files**: services/role-plugin-service.ts, services/element-management-service.ts, components/AgentCreationWizard.tsx
- **Summary**: `CreateAgent` doesn't convert plugins for non-Claude clients → add fallback in `getPluginsForTitle`, new G06b gate to convert before install, update wizard UI.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-007-002: DeleteTeam strips MANAGER (and MAINTAINER) titles when MANAGER is in agentIds
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `DeleteTeam` calls `ChangeTitle(autonomous)` on all agents → only revert team-scoped titles, leave global titles alone, clear legacy `team` field.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-007-003: CreateAgent G06/G07 ordering causes title field to remain null in registry
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: G06 `ChangeTitle` fails before G07 joins team, G07b skips MEMBER → defer G06 for team-required titles, update G07b to include MEMBER.
- **Evidence for status**: "Concrete fix:" proposes changes.

---

## SCEN-008 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_008_20260414T025337Z.md

### P0-008-001: Plugin-pipeline client-capability gates — FIXED IN THIS RUN
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: Pipelines blindly wrote Claude config for non-plugin clients → added client capability checks in `ChangeTitle` and `CreateAgent` to skip plugin install for unsupported clients.
- **Evidence for status**: "FIXED IN THIS RUN", "Fix (applied in this run, services/element-management-service.ts)"

---

## SCEN-009 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_009_20260414T032646Z.md

### P0-009-001: Fix CreateAgent to install role-plugin for Claude team MEMBERs (RECURRING — 4th scenario hit)
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: Gate 7b skips re-applying title for MEMBER → remove `desired.governanceTitle !== 'member'` check so `ChangeTitle` runs and installs role-plugin.
- **Evidence for status**: "Concrete fix" proposes removing the check.

### P0-009-002: Clear `team:` field on former team members during DeleteTeam
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `DeleteTeam` clears `governanceTitle` but not `team:` string → call `ChangeTeam` or `updateAgent` to clear `team`/`teamId` fields.
- **Evidence for status**: "Concrete fix" proposes changes.

### P0-009-003: Add "Delete Agents Too" checkbox to the Delete Team dialog
- **Status**: PENDING
- **Files**: components/sidebar/TeamListView.tsx, app/api/teams/[id]/route.ts
- **Summary**: Delete Team dialog lacks cascade-delete option → add checkbox to UI and extend API to delete agents when checked.
- **Evidence for status**: "Concrete fix" proposes backend/frontend changes.

### P0-009-004: MANAGER skill needs "when to escalate to user" guidance
- **Status**: PENDING
- **Files**: ~/agents/role-plugins/ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md
- **Summary**: MANAGER debugs bugs instead of escalating → add escalation guidance to main-agent persona file.
- **Evidence for status**: "Concrete fix" proposes updating MANAGER main-agent .md.

---

## SCEN-010 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_010_20260414T015216Z.md

### P0-010-001: ChangeTitle must store `member` literally when picking MEMBER on a team agent
- **Status**: PENDING
- **Files**: services/element-management-service.ts, components/AgentCreationWizard.tsx, app/api/teams/route.ts
- **Summary**: System treats `autonomous+teamId` as implicit MEMBER but doesn't write `member` to registry → remove short-circuit, always write title literally.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-010-002: Title Assignment Dialog must compare against registry, not display
- **Status**: PENDING
- **Files**: components/governance/TitleAssignmentDialog.tsx
- **Summary**: Dialog compares selected title against computed display title → fetch actual title from API and compare against stored `governanceTitle`.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-010-003: Add R12 warning badge to team cards in sidebar
- **Status**: PENDING
- **Files**: components/sidebar/TeamListView.tsx, hooks/useTeamComposition.ts, types/team.ts
- **Summary**: Composition-check API works but UI doesn't surface results → add warning badge to team cards showing missing titles.
- **Evidence for status**: "Concrete fix:" proposes UI changes.

---

## SCEN-011 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_011_20260414T021819Z.md

*(No P0 items reported in this file)*

---

## SCEN-012 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_012_20260414T023548Z.md

### P0-012-001: Fix Delete Agent "Also delete agent folder" checkbox propagation
- **Status**: PENDING
- **Files**: components/AgentProfile.tsx, app/api/agents/[id]/route.ts, services/element-management-service.ts
- **Summary**: UI checkbox state not serialized into DELETE request → wire checkbox boolean to request body and respect in `DeleteAgent`.
- **Evidence for status**: "Expected fix:" proposes changes.

---

## SCEN-013 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_013_20260414T025029Z.md

### P0-013-001: Fix CreateAgent cross-client plugin install path (BUG-001)
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: `InstallElement` unconditionally creates `.claude/` dir and ignores `convertedDir` → route to client-specific install path or delegate to client adapter.
- **Evidence for status**: "Proposed fix" provides options.

### P0-013-002: Rewrite SCEN-013 phases 4 and 6 to test wake gate, not startup audit (BUG-002)
- **Status**: PENDING
- **Files**: tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md
- **Summary**: Scenario expects startup R17 audit that doesn't exist → replace phases with hibernate+wake cycle to test wake gate.
- **Evidence for status**: "Proposed fix" edits scenario file.

---

## SCEN-014 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_014_20260414T031931Z.md

### P0-014-001: BUG-014-01 (ALREADY FIXED) — Chat service must hydrate sessions live, not trust registry
- **Status**: APPLIED_IN_RUN
- **Files**: services/agents-chat-service.ts
- **Summary**: Chat service trusts stale `registry.sessions` array → check live tmux runtime `sessionExists` instead.
- **Evidence for status**: "Status: Fixed in this run", "Concrete Fix (APPLIED)"

### P0-014-002: BUG-014-02 (NOT FIXED) — Wizard-created agents cannot Bash/Write/Edit due to directory-guard env race
- **Status**: PENDING
- **Files**: services/element-management-service.ts, lib/agent-runtime.ts, scripts/ai-maestro-plugin/directory-guard.cjs
- **Summary**: tmux session launched before `AGENT_WORK_DIR` env set → create session atomically with env vars, add marker file fallback, update wizard UX.
- **Evidence for status**: "Concrete Fix (THREE-LAYER)" proposes changes.

---

## SCEN-015 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_015_20260414T035508Z.md

### P0-015-001: BUG-015-01 — UUID/name directory drift in AMP per-agent home
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts, lib/amp-inbox-writer.ts
- **Summary**: Server and CLI used different directory keys (UUID vs name) → pass UUID to `amp-init`, update `index.json`, ensure `initAgentAMPHome` runs before resolve.
- **Evidence for status**: "Status: Fixed during run.", "Fix applied (hot-fix during run):"

### P0-015-002: BUG-015-02 — Attachment field stripped + file blobs never delivered
- **Status**: APPLIED_IN_RUN
- **Files**: lib/amp-inbox-writer.ts, ~/.local/bin/amp-send.sh
- **Summary**: Server dropped attachments from payload and didn't copy blobs → preserve attachments in inbox/sent, copy blobs locally, update CLI fallback.
- **Evidence for status**: "Status: Fixed during run (three layers).", "Fix applied (three layers, all defensive):"

---

## SCEN-016 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_016_20260414T041354Z.md

### P0-016-001: Add unit test coverage for ChangeClient on every client target
- **Status**: PENDING
- **Files**: tests/services/element-management-service.ChangeClient.test.ts
- **Summary**: `ChangeClient` pipeline untested → add unit test matrix for all client targets to catch regressions in CI.
- **Evidence for status**: "Concrete fix." proposes new test file.

---

## SCEN-017 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_017_20260414T044114Z.md

### P0-017-001: Route `/api/settings/marketplaces` POST through the ChangePlugin pipeline
- **Status**: PENDING
- **Files**: app/api/settings/marketplaces/route.ts, services/element-management-service.ts
- **Summary**: Settings route invokes CLI directly bypassing `ChangePlugin` pipeline → migrate handlers to call `ChangePlugin` instead of `execSync`.
- **Evidence for status**: "Proposed fix" suggests short-term and medium-term.

### P0-017-002: `CreateMarketplace` and `DeleteMarketplace` pipelines — add a first-class marketplace lifecycle
- **Status**: PENDING
- **Files**: services/element-management-service.ts, app/api/settings/marketplaces/route.ts, lib/ecosystem-constants.ts
- **Summary**: Marketplace lifecycle scattered across routes → add `CreateMarketplace`, `DeleteMarketplace`, `UpdateMarketplace` pipeline functions.
- **Evidence for status**: "Proposed fix" suggests adding new pipeline functions.

### P0-017-003: Rule 10 scan — audit every UI surface that touches R17-protected elements
- **Status**: PENDING
- **Files**: tests/scenarios/SCEN-023_r17-exhaustive-surface-audit.scen.md
- **Summary**: R17 bypass bugs found in multiple surfaces → create exhaustive audit scenario to test every mutation endpoint for core plugin protection.
- **Evidence for status**: "Proposed fix" suggests new scenario.

---

## SCEN-018 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_018_20260414T055722Z.md

### P0-018-001: AgentProfile.tsx must display `githubRepo` for MAINTAINER agents (FIXED IN THIS RUN)
- **Status**: APPLIED_IN_RUN
- **Files**: components/AgentProfile.tsx
- **Summary**: Profile panel didn't render `githubRepo` field → added conditional render for MAINTAINER agents with `GitBranch` icon and external link.
- **Evidence for status**: "(FIXED IN THIS RUN)", "Concrete fix (applied in-run):"

### P0-018-002: CreateAgent pipeline must install the R17 core `ai-maestro-plugin` on MAINTAINER agents
- **Status**: PENDING
- **Files**: services/element-management-service.ts
- **Summary**: MAINTAINER agents lack core plugin → add G11b verification gate to ensure `ai-maestro-plugin` installed, propagate errors if not.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-018-003: CreateAgent wizard must not show "Your Agent is Ready!" celebration on failure
- **Status**: PENDING
- **Files**: components/AgentCreationWizard.tsx
- **Summary**: Wizard shows celebration heading on failure → gate celebration on `creationResult.ok`, show error UI otherwise.
- **Evidence for status**: "Concrete fix:" proposes changes.

### P0-018-004: The "Also delete agent folder" checkbox must actually delete the folder
- **Status**: PENDING
- **Files**: components/DeleteAgentDialog.tsx, app/api/agents/[id]/route.ts, services/element-management-service.ts
- **Summary**: Checkbox state not propagated to DELETE request → wire `deleteFolder` flag to body, pass to route, implement `fs.rm` in `DeleteAgent`.
- **Evidence for status**: "Concrete fix:" proposes changes.

---

## SCEN-019 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_019_20260414T131311Z.md

### P0-019-001: Harness must expose Chrome DevTools MCP to forked scenario-runner contexts
- **Status**: PENDING
- **Files**: ~/.claude/plugins/marketplaces/<scenarios-autorunner-plugin>/skills/run-scenarios-batch/SKILL.md, services/scenario-runner-forker.ts
- **Summary**: Forked child contexts don't inherit chrome-devtools MCP → add pre-flight gate to SKILL.md, explicitly pass MCP tools in `spawnScenarioRunner`.
- **Evidence for status**: "Concrete fix" proposes changes to SKILL.md and forker.

---

## SCEN-020 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_020_20260414T122909Z.md

### P0-020-001: BUG-001: CreateAgent does not persist `governanceTitle` for team-required titles
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: G07b conditional skipped `member` title re-application → remove member exclusion so `ChangeTitle` runs after team join.
- **Evidence for status**: "Concrete fix (ALREADY APPLIED in this session):"

### P0-020-002: BUG-002: `uninstalld` typo in R17 error message
- **Status**: APPLIED_IN_RUN
- **Files**: services/element-management-service.ts
- **Summary**: Error message used `${desired.action}d` producing "uninstalld" → use explicit `pastTense` mapping for uninstall/disable.
- **Evidence for status**: "Fix (ALREADY APPLIED):"

---

## SCEN-021 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_021_20260414T125424Z.md

### P0-021-001: PROPOSAL-001 [P0] — Stop local plugin install from stamping wrong marketplace
- **Status**: PENDING
- **Files**: components/agent-profile/MarketplacesTab.tsx, app/api/agents/role-plugins/install/route.ts
- **Summary**: Install handler defaults to wrong marketplace → pass `marketplaceName` from UI, require it in API for non-role plugins.
- **Evidence for status**: "Fix." proposes changes.

### P0-021-002: PROPOSAL-002 [P0] — Null-safety in MarketplacesTab filter (RETAINED: already fixed)
- **Status**: APPLIED_IN_RUN
- **Files**: components/agent-profile/MarketplacesTab.tsx
- **Summary**: Filter crashed on undefined `source` → added null-coalescing to lowercase conversion.
- **Evidence for status**: "Fix (applied in-session)."

---

## SCEN-022 — ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_022_20260414T151514Z.md

### P0-022-001: PROPOSAL-001 [P0] — Agent CLI scripts never pass AID_AUTH to curl (FIXED in-run but needs commit + install-pipe audit)
- **Status**: APPLIED_IN_RUN
- **Files**: scripts/agent-helper.sh, scripts/agent-commands.sh, scripts/agent-skill.sh, scripts/shell-helpers/common.sh
- **Summary**: CLI scripts lacked Authorization header → added `_build_auth_args` helper and propagated to all curl call sites.
- **Evidence for status**: "Fix applied in-run."

### P0-022-002: PROPOSAL-002 [P0] — AID_AUTH session env does not reach already-running Claude Code process
- **Status**: PENDING
- **Files**: services/sessions-service.ts, CLI scripts
- **Summary**: `tmux set-environment` doesn't propagate to existing panes → store AID secret in file, read from CLI, or pre-launch env in create flow.
- **Evidence for status**: "Proposed fixes (ordered by robustness)."

### P0-022-003: PROPOSAL-003 [P0] — "Also delete agent folder" checkbox is ignored for folders containing .git
- **Status**: PENDING
- **Files**: app/api/agents/[id]/route.ts, services/agents-core-service.ts, services/element-management-service.ts
- **Summary**: Delete Agent leaves folder on disk → investigate and fix `fs.rm` call, ensure recursive force delete, log results.
- **Evidence for status**: "Fix (hypothesized)."

---

| SCEN | Total P0 | APPLIED_IN_RUN | PENDING |
|---|---|---|---|
| 001 | 2 | 1 | 1 |
| 002 | 3 | 0 | 3 |
| 003 | 2 | 2 | 0 |
| 004 | 4 | 1 | 3 |
| 005 | 3 | 1 | 2 |
| 006 | 2 | 0 | 2 |
| 007 | 3 | 0 | 3 |
| 008 | 1 | 1 | 0 |
| 009 | 4 | 0 | 4 |
| 010 | 3 | 0 | 3 |
| 011 | 0 | 0 | 0 |
| 012 | 1 | 0 | 1 |
| 013 | 2 | 0 | 2 |
| 014 | 2 | 1 | 1 |
| 015 | 2 | 2 | 0 |
| 016 | 1 | 0 | 1 |
| 017 | 3 | 0 | 3 |
| 018 | 4 | 1 | 3 |
| 019 | 1 | 0 | 1 |
| 020 | 2 | 2 | 0 |
| 021 | 2 | 1 | 1 |
| 022 | 3 | 1 | 2 |

TOTAL: 14 applied, 31 pending

---

## Unavailable models

- **test-model**: ERROR: API error 400 (openrouter): {"error":{"message":"test-model is not a valid model ID","code":400},"user_id":"user_2g2eD6sJXkPdZVmNmxorPcNPLBo"}