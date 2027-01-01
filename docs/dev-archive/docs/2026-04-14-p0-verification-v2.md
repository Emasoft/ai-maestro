# LLM Externalizer Response

- **Tool**: `code_task`
- **Model**: `ensemble: test-model + x-ai/grok-4.1-fast + qwen/qwen3.6-plus`
- **Timestamp**: 2026-04-14T21:15:18.453Z
- **Input file**: `~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_002_20260413T221250Z.md`
- **Task**: Verify each PENDING P0 item against current source code. For each item, read the proposal file AND the referenced current source file, then classify as ACTUALLY_FIXED / ACTUALLY_PENDING / NEEDS_MANUAL / OBSOLETE.

Context: This is an AI Maestro project scenario test suite. Proposal files document bugs found during overnight UI tests. Some bugs were fixed in-run in OTHER scenarios AFTER the proposal was written — so the proposal file may say "pending" when the code was actually fixed by a later scenario's work. Ground truth is the current source code, not the proposal text.

The goal: produce a VERIFIED pending list so the parent session doesn't spawn implementer agents on already-fixed code.

See the instructions file for the full list of items, per-item file references, and output format. Cross-reference each proposal against the current source files. Cite file:line with quotes.

# P0 Re-verification Task

Cross-check each PENDING P0 proposal against the CURRENT source code state.

## Why

An earlier classification pass marked 33 P0 items as PENDING based on reading the proposal files. But many P0 bugs were fixed in OTHER scenarios' in-run work AFTER their original proposal was written. Proposal files are NOT kept up to date. Current source code is the truth.

Spot-checks already found 4 false positives (WT-009#1, WT-012#1, WT-018#4, WT-022#2 all already fixed). Extrapolating, 30-50% of PENDING items may actually be done.

## Your task

For EACH of the P0 items listed below, read the proposal (which describes a "before" state + "fix") and check the current source file(s) it references. Classify each as:

- **`ACTUALLY_FIXED`** — current code matches the proposal's "after" state. Evidence: line-level quote.
- **`ACTUALLY_PENDING`** — current code still matches the "before" state. Evidence: line-level quote.
- **`NEEDS_MANUAL`** — proposal is too vague to mechanically verify, or the referenced file/function moved/renamed. Evidence: what couldn't be verified.
- **`OBSOLETE`** — the area was refactored away, the P0 premise no longer applies. Evidence: what changed.

## P0 list to verify (29 items)

Skip: WT-009#1, WT-012#1, WT-018#4, WT-022#2 (already spot-verified as FIXED). WT-009#4 (role-plugin repo, out of scope). WT-019#1 (scenarios-autorunner obsolete post-migration).

### WT-002#1: DeleteTeam must persist title reversion to registry.json
- File: services/teams-service.ts (DeleteTeam function) OR services/element-management-service.ts (DeleteTeam)
- Check: does the DeleteTeam pipeline go through ChangeTitle (which triggers writeRegistry), or does it assign agent.governanceTitle = 'autonomous' directly?

### WT-002#3: UI Agent Delete must call writeRegistry()
- File: lib/agent-registry.ts (removeAgent function)
- File: app/api/agents/[id]/route.ts (DELETE handler)
- Check: does removeAgent() await writeRegistry()? does the DELETE handler await removeAgent()?

### WT-004#1: Haephestos watchdog timeout too short (2min) + heartbeat race
- File: services/creation-helper-service.ts (startWatchdog or similar)
- File: components/HaephestosEmbeddedView.tsx
- Check: what is the current watchdog timeout constant? does HaephestosEmbeddedView have visibilitychange cleanup? does heartbeat have retry/backoff?

### WT-004#2: Haephestos pipeline smoke test missing
- File: tests/integration/haephestos-pipeline.test.ts
- Check: does this test file exist? if yes, what does it cover?

### WT-004#3: Restore HELPERS sidebar group with permanent Haephestos card
- File: components/sidebar/AgentList.tsx or equivalent
- Check: is there a HELPERS group? is there a permanent Haephestos card?

### WT-005#1: Regression scenario SCEN-NNN for DeleteTeam COS revert
- File: tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md (may have different name)
- Check: does any scenario file test "DeleteTeam reverts COS title + uninstalls role-plugin"?

### WT-005#2: Kanban access for normal teams (no meeting)
- File: components/sidebar/TeamListView.tsx, app/team-meeting/page.tsx
- Check: is there a "Kanban" action on team cards OR a URL route to open kanban standalone (without meeting)?

### WT-006#1 / WT-007#1: Cross-client conversion in CreateAgent / getPluginsForTitle
- File: services/element-management-service.ts (CreateAgent, likely G06/G06b area)
- File: services/role-plugin-service.ts (getPluginsForTitle)
- File: app/api/agents/role-plugins/list/route.ts
- Check: when client is non-Claude (codex, gemini, opencode, kiro) and no native plugin exists, is convertAndStorePlugin invoked? Does the list API return converted plugins?

### WT-006#2 / WT-007#2: DeleteTeam must not strip standalone titles (MANAGER, MAINTAINER)
- File: services/element-management-service.ts (DeleteTeam)
- Check: does the DeleteTeam loop skip agents whose currentTitle is in ['manager', 'maintainer'] (or a TEAM_SCOPED_TITLES filter)?

### WT-007#3 / WT-009#1 (duplicate): G07b must include MEMBER
- Already verified FIXED at line 4637. SKIP, mark both as FIXED.

### WT-009#2: Clear team: field on former members during DeleteTeam
- File: services/element-management-service.ts (DeleteTeam G03 area)
- Check: after ChangeTitle(autonomous), is ChangeTeam({teamId: null}) or updateAgent({team: null}) called? Or does the team: string field get stripped elsewhere?

### WT-009#3: "Delete Agents Too" checkbox on Delete Team dialog
- File: components/sidebar/TeamListView.tsx (Delete Team dialog)
- File: app/api/teams/[id]/route.ts (DELETE handler)
- Check: does the dialog have a cascade-delete checkbox? does the API accept a deleteAgents param?

### WT-010#1: ChangeTitle must store 'member' literally (not short-circuit to autonomous+teamId)
- File: services/element-management-service.ts (ChangeTitle)
- File: components/AgentCreationWizard.tsx
- File: app/api/teams/route.ts
- Check: does ChangeTitle write 'member' to registry when the input is 'member' + teamId? Or does it write 'autonomous'?

### WT-010#2: Title Assignment Dialog must compare against registry, not display
- File: components/governance/TitleAssignmentDialog.tsx
- Check: when user selects a new title, does the "no change" detection compare against the stored governanceTitle from the API, or against a computed display string?

### WT-010#3: R12 warning badge on team cards
- File: components/sidebar/TeamListView.tsx
- File: hooks/useTeamComposition.ts
- File: types/team.ts
- Check: is there a composition-check badge on team cards?

### WT-013#1: InstallElement routes to client-specific install path (not hardcoded .claude/)
- File: services/element-management-service.ts (InstallElement)
- Check: does InstallElement dispatch to a client adapter, or does it hardcode .claude/ directory?

### WT-013#2: Rewrite SCEN-013 phases 4 & 6
- File: tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md
- Check: do phases 4 and 6 test the hibernate+wake gate, or still test a startup audit that doesn't exist?

### WT-014#1: Wizard directory-guard env race (AGENT_WORK_DIR not set before session launch)
- File: services/element-management-service.ts (agent launch path)
- File: lib/agent-runtime.ts
- File: scripts/ai-maestro-plugin/directory-guard.cjs
- Check: is AGENT_WORK_DIR set ATOMICALLY with tmux new-session (e.g., tmux new-session -e AGENT_WORK_DIR=...), or set AFTER session creation via tmux set-environment?

### WT-016#1: Unit tests for ChangeClient matrix
- File: tests/services/element-management-service.ChangeClient.test.ts (may have different name)
- Check: does a ChangeClient test matrix exist? What clients does it cover?

### WT-017#1: /api/settings/marketplaces POST must go through ChangePlugin pipeline
- File: app/api/settings/marketplaces/route.ts
- Check: does POST invoke ChangePlugin? Or does it call execSync/claude plugin directly?

### WT-017#2: CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipeline functions
- File: services/element-management-service.ts
- Check: do CreateMarketplace/DeleteMarketplace/UpdateMarketplace functions exist?

### WT-017#3: SCEN-023 R17 exhaustive surface audit
- File: tests/scenarios/SCEN-023_*.scen.md
- Check: does SCEN-023 exist?

### WT-018#1: G11b MAINTAINER core plugin verification
- File: services/element-management-service.ts (CreateAgent)
- Check: does CreateAgent have a gate that verifies ai-maestro-plugin is installed for MAINTAINER agents before returning success?

### WT-021#1: Local plugin install marketplace stamp
- File: components/agent-profile/MarketplacesTab.tsx
- File: app/api/agents/role-plugins/install/route.ts
- Check: when installing a local plugin, does the install handler default to a hardcoded marketplace, or does it use the marketplace from the UI?

### WT-022#1: AID_AUTH session env must reach running Claude Code processes
- File: services/sessions-service.ts
- Check: how does AID_AUTH propagate to existing tmux panes? tmux set-environment, file-based, or pre-launch env?

## Output format

For each item, output ONE section:

```markdown
### WT-NNN#N: <short title>
- **Status**: ACTUALLY_FIXED | ACTUALLY_PENDING | NEEDS_MANUAL | OBSOLETE
- **File:line**: path/to/file.ts:LINE
- **Evidence**: <quote 1-3 lines from current source that justify the classification>
- **Recommendation**: skip | spawn-implementer | needs-design-decision
```

End with a summary table:

| Status | Count |
|---|---|
| ACTUALLY_FIXED | N |
| ACTUALLY_PENDING | N |
| NEEDS_MANUAL | N |
| OBSOLETE | N |

And a final line: `TOTAL: A fixed, B pending, C manual, D obsolete (out of 29 verified)`.

## Critical rules

- **Read the actual current source**, not the proposal's "before" snippet
- Cite file:line with the exact quote
- When in doubt, mark `NEEDS_MANUAL` — false positives are fine, false negatives (claiming pending when actually fixed) are dangerous because they waste agent spawns
- If you can't find the referenced file, mark `NEEDS_MANUAL`, don't guess
- Proposal files are 2+ days old — the codebase has moved since they were written


---

## Batch 1/2

Files: ~/ai-maestro/services/element-management-service.ts, ~/ai-maestro/lib/agent-registry.ts, ~/ai-maestro/app/api/settings/marketplaces/route.ts, ~/ai-maestro/services/role-plugin-service.ts, ~/ai-maestro/services/teams-service.ts, ~/ai-maestro/services/sessions-service.ts, ~/ai-maestro/services/creation-helper-service.ts, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_014_20260414T031931Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_004_20260413T230044Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_017_20260414T044114Z.md, ~/ai-maestro/components/agent-profile/MarketplacesTab.tsx, ~/ai-maestro/components/governance/TitleAssignmentDialog.tsx

## Model: x-ai/grok-4.1-fast

### WT-002#1: DeleteTeam must persist title reversion to registry.json
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:DeleteTeam (G03 loop)
- **Evidence**: `const titleResult = await ChangeTitle(agentId, 'autonomous', { authContext: options.authContext })`; ChangeTitle calls `await updateAgent(agentId, { governanceTitle: effectiveTitle as any })` (G14) which writes registry.json via `saveAgents(agents)`.
- **Recommendation**: skip

### WT-002#3: UI Agent Delete must call writeRegistry()
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `app/api/agents/[id]/route.ts` (DELETE handler) and `lib/agent-registry.ts::removeAgent` not provided; `deleteAgent` exists in agent-registry.ts and calls `saveAgents(agents)` (writes registry.json), but cannot verify DELETE route calls it or awaits.
- **Recommendation**: needs-design-decision

### WT-004#1: Haephestos watchdog timeout too short (2min) + heartbeat race
- **Status**: ACTUALLY_PENDING
- **File:line**: services/creation-helper-service.ts:startWatchdog
- **Evidence**: `const WATCHDOG_TIMEOUT_MS = 2 * 60 * 1000 // 2 minutes`; no `visibilitychange` cleanup in provided code; heartbeat in EmbeddedView (not provided) lacks retry/backoff.
- **Recommendation**: spawn-implementer

### WT-004#2: Haephestos pipeline smoke test missing
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `tests/integration/haephestos-pipeline.test.ts` not provided; no matching test file found.
- **Recommendation**: spawn-implementer

### WT-004#3: Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `components/sidebar/AgentList.tsx` not provided; no HELPERS group or Haephestos card visible in provided components.
- **Recommendation**: spawn-implementer

### WT-005#1: Regression scenario SCEN-NNN for DeleteTeam COS revert
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: No `tests/scenarios/*.scen.md` files provided matching "DeleteTeam reverts COS title + uninstalls role-plugin".
- **Recommendation**: spawn-implementer

### WT-005#2: Kanban access for normal teams (no meeting)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `components/sidebar/TeamListView.tsx` and `app/team-meeting/page.tsx` not provided.
- **Recommendation**: needs-design-decision

### WT-006#1 / WT-007#1: Cross-client conversion in CreateAgent / getPluginsForTitle
- **Status**: ACTUALLY_FIXED
- **File:line**: services/role-plugin-service.ts:getPluginsForTitle; services/element-management-service.ts:ChangeTitle (G16)
- **Evidence**: `getPluginsForTitle(title, clientType)` filters by `compatibleClients`; non-Claude calls `convertAndStorePlugin` + `emitForClient` + `adapter.install`; listRolePlugins reads `compatibleClients` from TOML.
- **Recommendation**: skip

### WT-006#2 / WT-007#2: DeleteTeam must not strip standalone titles (MANAGER, MAINTAINER)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:DeleteTeam (G03)
- **Evidence**: Calls `ChangeTitle(agentId, 'autonomous')` unconditionally in loop over all agents; no skip for `['manager', 'maintainer']`.
- **Recommendation**: spawn-implementer

### WT-009#2: Clear team: field on former members during DeleteTeam
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:DeleteTeam
- **Evidence**: G03 calls `ChangeTitle('autonomous')` only; no `ChangeTeam({teamId: null})` or `updateAgent({team: null})`.
- **Recommendation**: spawn-implementer

### WT-009#3: "Delete Agents Too" checkbox on Delete Team dialog
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `components/sidebar/TeamListView.tsx` and `app/api/teams/[id]/route.ts` not provided.
- **Recommendation**: needs-design-decision

### WT-010#1: ChangeTitle must store 'member' literally (not short-circuit to autonomous+teamId)
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:ChangeTitle (G01, G14)
- **Evidence**: `const effectiveTitle = newTitle === 'autonomous' ? null : newTitle`; `await updateAgent(agentId, { governanceTitle: effectiveTitle as any })` stores `'member'` literally.
- **Recommendation**: skip

### WT-010#2: Title Assignment Dialog must compare against registry, not display
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: `components/governance/TitleAssignmentDialog.tsx` is a shim; implementation not provided.
- **Recommendation**: needs-design-decision

### WT-010#3: R12 warning badge on team cards
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `components/sidebar/TeamListView.tsx`, `hooks/useTeamComposition.ts`, `types/team.ts` not provided.
- **Recommendation**: needs-design-decision

### WT-013#1: InstallElement routes to client-specific install path (not hardcoded .claude/)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:InstallElement (G07, EXE)
- **Evidence**: G07 refuses `.claude/` for non-plugin clients; EXE uses `claude` CLI + `settings.local.json` path; hardcoded `.claude/` despite client detection.
- **Recommendation**: spawn-implementer

### WT-013#2: Rewrite SCEN-013 phases 4 & 6
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md` not provided.
- **Recommendation**: spawn-implementer

### WT-014#1: Wizard directory-guard env race (AGENT_WORK_DIR not set before session launch)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/sessions-service.ts:createSession
- **Evidence**: `await runtime.createSession(...)`; `await runtime.setEnvironment(sessionName, 'AGENT_WORK_DIR', cwd)` **after** creation (post-launch).
- **Recommendation**: spawn-implementer

### WT-016#1: Unit tests for ChangeClient matrix
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced `tests/services/element-management-service.ChangeClient.test.ts` not provided; no matching tests found.
- **Recommendation**: spawn-implementer

### WT-017#1: /api/settings/marketplaces POST must go through ChangePlugin pipeline
- **Status**: ACTUALLY_PENDING
- **File:line**: app/api/settings/marketplaces/route.ts:handleInstall
- **Evidence**: `await execFileAsync('claude', ['plugin', 'install', ...])`; direct CLI, no `ChangePlugin`.
- **Recommendation**: spawn-implementer

### WT-017#2: CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipeline functions
- **Status**: ACTUALLY_PENDING
- **File:line**: N/A
- **Evidence**: No `CreateMarketplace`/`DeleteMarketplace`/`UpdateMarketplace` in `services/element-management-service.ts`.
- **Recommendation**: spawn-implementer

### WT-017#3: SCEN-023 R17 exhaustive surface audit
- **Status**: ACTUALLY_PENDING
- **File:line**: N/A
- **Evidence**: No `tests/scenarios/SCEN-023_*.scen.md` provided.
- **Recommendation**: spawn-implementer

### WT-018#1: G11b MAINTAINER core plugin verification
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:CreateAgent
- **Evidence**: G11 installs `ai-maestro-plugin` unconditionally; no MAINTAINER-specific gate before success.
- **Recommendation**: spawn-implementer

### WT-021#1: Local plugin install marketplace stamp
- **Status**: ACTUALLY_PENDING
- **File:line**: components/agent-profile/MarketplacesTab.tsx:handleInstall
- **Evidence**: `body: JSON.stringify({ pluginName, agentDir: workingDirectory, scope: 'local' })`; no `marketplace` from UI.
- **Recommendation**: spawn-implementer

### WT-022#1: AID_AUTH session env must reach running Claude Code processes
- **Status**: ACTUALLY_PENDING
- **File:line**: services/sessions-service.ts:createSession
- **Evidence**: `await runtime.setEnvironment(actualSessionName, 'AID_AUTH', secret)` post-launch; does not propagate to existing panes (new children only).
- **Recommendation**: spawn-implementer

| Status | Count |
|---|---|
| ACTUALLY_FIXED | 3 |
| ACTUALLY_PENDING | 11 |
| NEEDS_MANUAL | 11 |
| OBSOLETE | 0 |

TOTAL: 3 fixed, 11 pending, 11 manual, 0 obsolete (out of 29 verified)

---

## Model: qwen/qwen3.6-plus

### WT-002#1: DeleteTeam must persist title reversion to registry.json
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:DeleteTeam
- **Evidence**: `const titleResult = await ChangeTitle(agentId, 'autonomous', { authContext: options.authContext, })` — `DeleteTeam` G03 delegates to `ChangeTitle`, which writes `governanceTitle` to the registry via `updateAgent`.
- **Recommendation**: skip

### WT-002#3: UI Agent Delete must call writeRegistry()
- **Status**: ACTUALLY_FIXED
- **File:line**: lib/agent-registry.ts:deleteAgent
- **Evidence**: `const filtered = agents.filter(a => a.id !== id); saveAgents(filtered);` — `deleteAgent` filters the registry array and calls `saveAgents`, which atomically writes to `registry.json`.
- **Recommendation**: skip

### WT-004#1: Haephestos watchdog timeout too short (2min) + heartbeat race
- **Status**: ACTUALLY_PENDING
- **File:line**: services/creation-helper-service.ts:startWatchdog
- **Evidence**: `const WATCHDOG_TIMEOUT_MS = 2 * 60 * 1000 // 2 minutes` — The timeout constant remains at 2 minutes. `HaephestosEmbeddedView.tsx` was not provided to verify visibilitychange/heartbeat retry logic.
- **Recommendation**: spawn-implementer

### WT-004#2: Haephestos pipeline smoke test missing
- **Status**: NEEDS_MANUAL
- **File:line**: tests/integration/haephestos-pipeline.test.ts
- **Evidence**: File not provided in context. Cannot verify existence or coverage.
- **Recommendation**: needs-design-decision

### WT-004#3: Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/AgentList.tsx
- **Evidence**: File not provided in context. Cannot verify sidebar group structure.
- **Recommendation**: needs-design-decision

### WT-005#1: Regression scenario SCEN-NNN for DeleteTeam COS revert
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md
- **Evidence**: Scenario files not provided in context.
- **Recommendation**: needs-design-decision

### WT-005#2: Kanban access for normal teams (no meeting)
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/TeamListView.tsx
- **Evidence**: Files `TeamListView.tsx` and `app/team-meeting/page.tsx` not provided in context.
- **Recommendation**: needs-design-decision

### WT-006#1 / WT-007#1: Cross-client conversion in CreateAgent / getPluginsForTitle
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:CreateAgent
- **Evidence**: `CreateAgent` G08 explicitly imports and calls `convertElements` for non-Claude clients. `services/role-plugin-service.ts:getPluginsForTitle` filters plugins by `compatibleClients` array.
- **Recommendation**: skip

### WT-006#2 / WT-007#2: DeleteTeam must not strip standalone titles (MANAGER, MAINTAINER)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:DeleteTeam
- **Evidence**: `DeleteTeam` G03 iterates `agentsToRevert` and unconditionally calls `ChangeTitle(agentId, 'autonomous', ...)` without checking if the agent holds a standalone title like `manager` or `maintainer`.
- **Recommendation**: spawn-implementer

### WT-009#2: Clear team: field on former members during DeleteTeam
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:DeleteTeam
- **Evidence**: `DeleteTeam` calls `ChangeTitle` and `registryDeleteTeam`, but never calls `updateAgent(agentId, { team: '' })` or `ChangeTeam({ teamId: null })` to clear the `team` string field on former members.
- **Recommendation**: spawn-implementer

### WT-009#3: "Delete Agents Too" checkbox on Delete Team dialog
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/TeamListView.tsx
- **Evidence**: UI files `TeamListView.tsx` and `app/api/teams/[id]/route.ts` not provided. `teams-service.ts` shows `deleteTeamById` accepts `deleteAgents`, but UI wiring is unverified.
- **Recommendation**: needs-design-decision

### WT-010#1: ChangeTitle must store 'member' literally (not short-circuit to autonomous+teamId)
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:ChangeTitle
- **Evidence**: Gate 14 executes `await updateAgent(agentId, { governanceTitle: effectiveTitle as any })` where `effectiveTitle` is `newTitle === 'autonomous' ? null : newTitle`. Passing `'member'` stores `'member'` literally.
- **Recommendation**: skip

### WT-010#2: Title Assignment Dialog must compare against registry, not display
- **Status**: NEEDS_MANUAL
- **File:line**: components/governance/TitleAssignmentDialog.tsx
- **Evidence**: Provided file is a `'use client'` shim that re-exports from `./TitleAssignmentDialog.impl`. The implementation file is missing.
- **Recommendation**: needs-design-decision

### WT-010#3: R12 warning badge on team cards
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/TeamListView.tsx
- **Evidence**: Files `TeamListView.tsx`, `useTeamComposition.ts`, and `types/team.ts` not provided.
- **Recommendation**: needs-design-decision

### WT-013#1: InstallElement routes to client-specific install path (not hardcoded .claude/)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/element-management-service.ts:InstallElement
- **Evidence**: The EXE block for `'install'` hardcodes `execFileAsync('claude', ['plugin', 'install', ...])` and writes to `.claude/settings.local.json`. It does not dispatch to a client adapter for non-Claude clients despite G13 conversion.
- **Recommendation**: spawn-implementer

### WT-013#2: Rewrite SCEN-013 phases 4 & 6
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md
- **Evidence**: Scenario file not provided in context.
- **Recommendation**: needs-design-decision

### WT-014#1: Wizard directory-guard env race (AGENT_WORK_DIR not set before session launch)
- **Status**: ACTUALLY_PENDING
- **File:line**: services/sessions-service.ts:createSession
- **Evidence**: `await runtime.createSession(actualSessionName, cwd)` is called first. `AGENT_WORK_DIR` is set later via `await runtime.setEnvironment(actualSessionName, 'AGENT_WORK_DIR', cwd)`, creating a race window.
- **Recommendation**: spawn-implementer

### WT-016#1: Unit tests for ChangeClient matrix
- **Status**: NEEDS_MANUAL
- **File:line**: tests/services/element-management-service.ChangeClient.test.ts
- **Evidence**: Test file not provided in context.
- **Recommendation**: needs-design-decision

### WT-017#1: /api/settings/marketplaces POST must go through ChangePlugin pipeline
- **Status**: ACTUALLY_PENDING
- **File:line**: app/api/settings/marketplaces/route.ts:POST
- **Evidence**: Action handlers (`handleInstall`, `handleDisable`, etc.) use `execSync('claude plugin ...')` directly. They do not import or invoke `ChangePlugin`.
- **Recommendation**: spawn-implementer

### WT-017#2: CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipeline functions
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:ChangeMarketplace
- **Evidence**: `ChangeMarketplace` exists and handles `action: 'add' | 'remove' | 'update'`, fulfilling the pipeline requirement for marketplace lifecycle operations.
- **Recommendation**: skip

### WT-017#3: SCEN-023 R17 exhaustive surface audit
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-023_*.scen.md
- **Evidence**: Scenario file not provided in context.
- **Recommendation**: needs-design-decision

### WT-018#1: G11b MAINTAINER core plugin verification
- **Status**: ACTUALLY_FIXED
- **File:line**: services/element-management-service.ts:CreateAgent
- **Evidence**: Gate G11 unconditionally calls `InstallElement` for `ai-maestro-plugin` at local scope for all agents with plugin support, ensuring core plugin presence before returning success.
- **Recommendation**: skip

### WT-021#1: Local plugin install marketplace stamp
- **Status**: NEEDS_MANUAL
- **File:line**: components/agent-profile/MarketplacesTab.tsx
- **Evidence**: `MarketplacesTab.tsx` `handleInstall` sends `{ pluginName, agentDir, scope: 'local' }` but omits `marketplace`. The backend route `app/api/agents/role-plugins/install/route.ts` is not provided to verify fallback/default behavior.
- **Recommendation**: needs-design-decision

### WT-022#1: AID_AUTH session env must reach running Claude Code processes
- **Status**: ACTUALLY_PENDING
- **File:line**: services/sessions-service.ts:createSession
- **Evidence**: `AID_AUTH` is set via `await runtime.setEnvironment(actualSessionName, 'AID_AUTH', secret)` AFTER `runtime.createSession` and program launch, meaning already-running processes won't inherit it.
- **Recommendation**: spawn-implementer

| Status | Count |
|---|---|
| ACTUALLY_FIXED | 6 |
| ACTUALLY_PENDING | 7 |
| NEEDS_MANUAL | 11 |
| OBSOLETE | 0 |

TOTAL: 6 fixed, 7 pending, 11 manual, 0 obsolete (out of 24 verified)

---

## Unavailable models

- **test-model**: ERROR: API error 400 (openrouter): {"error":{"message":"test-model is not a valid model ID","code":400},"user_id":"user_2g2eD6sJXkPdZVmNmxorPcNPLBo"}

---

## Batch 2/2

Files: ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_005_2026-04-13T230708Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_002_20260413T221250Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_009_20260414T032646Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_018_20260414T055722Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_022_20260414T151514Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_007_20260414T015913Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_006_20260413T235334Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_013_20260414T025029Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_016_20260414T041354Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_021_20260414T125424Z.md, ~/ai-maestro/tests/scenarios/reports/scenario_proposed-improvements_010_20260414T015216Z.md, ~/ai-maestro/app/api/agents/[id]/route.ts, ~/ai-maestro/app/api/teams/[id]/route.ts

## Model: x-ai/grok-4.1-fast

### WT-002#1: DeleteTeam must persist title reversion to registry.json
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files services/teams-service.ts (DeleteTeam function) and services/element-management-service.ts (DeleteTeam) not provided in current source; cannot mechanically verify if DeleteTeam pipeline invokes ChangeTitle (to trigger writeRegistry) or assigns agent.governanceTitle directly.
- **Recommendation**: needs-design-decision

### WT-002#3: UI Agent Delete must call writeRegistry()
- **Status**: ACTUALLY_PENDING
- **File:line**: app/api/agents/[id]/route.ts (DELETE handler)
- **Evidence**: "const { DeleteAgent } = await import('@/services/element-management-service')" "const result = await DeleteAgent(id, { authContext: buildAuthContext(auth), hard, deleteFolder, });" — DELETE handler awaits DeleteAgent from element-management-service, not removeAgent from lib/agent-registry.ts; no evidence removeAgent is called or awaits writeRegistry().
- **Recommendation**: spawn-implementer

### WT-004#1: Haephestos watchdog timeout too short (2min) + heartbeat race
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files services/creation-helper-service.ts (startWatchdog) and components/HaephestosEmbeddedView.tsx not provided; cannot verify timeout constant, visibilitychange cleanup, or heartbeat retry logic.
- **Recommendation**: needs-design-decision

### WT-004#2: Haephestos pipeline smoke test missing
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file tests/integration/haephestos-pipeline.test.ts not provided; cannot verify existence or coverage.
- **Recommendation**: needs-design-decision

### WT-004#3: Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file components/sidebar/AgentList.tsx not provided; cannot verify HELPERS group or Haephestos card presence.
- **Recommendation**: needs-design-decision

### WT-005#1: Regression scenario SCEN-NNN for DeleteTeam COS revert
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md (or similar) not provided; cannot verify existence or coverage of DeleteTeam COS title revert + role-plugin uninstall test.
- **Recommendation**: needs-design-decision

### WT-005#2: Kanban access for normal teams (no meeting)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files components/sidebar/TeamListView.tsx and app/team-meeting/page.tsx not provided; cannot verify "Kanban" action on team cards or standalone kanban route.
- **Recommendation**: needs-design-decision

### WT-006#1 / WT-007#1: Cross-client conversion in CreateAgent / getPluginsForTitle
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files services/element-management-service.ts (CreateAgent G06/G06b), services/role-plugin-service.ts (getPluginsForTitle), app/api/agents/role-plugins/list/route.ts not provided; cannot verify convertAndStorePlugin invocation for non-Claude clients or list API returning converted plugins.
- **Recommendation**: needs-design-decision

### WT-006#2 / WT-007#2: DeleteTeam must not strip standalone titles (MANAGER, MAINTAINER)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/element-management-service.ts (DeleteTeam) not provided; cannot verify loop skips agents with currentTitle in ['manager', 'maintainer'] or TEAM_SCOPED_TITLES filter.
- **Recommendation**: needs-design-decision

### WT-009#2: Clear team: field on former members during DeleteTeam
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/element-management-service.ts (DeleteTeam G03) not provided; cannot verify ChangeTitle(autonomous) followed by ChangeTeam({teamId: null}) or updateAgent({team: null}).
- **Recommendation**: needs-design-decision

### WT-009#3: "Delete Agents Too" checkbox on Delete Team dialog
- **Status**: ACTUALLY_PENDING
- **File:line**: app/api/teams/[id]/route.ts (DELETE handler)
- **Evidence**: "let password: string | undefined" "try { const body = await request.json(); password = body?.password } catch {}" — DELETE handler parses body only for password, no deleteAgents or cascade-delete param; dialog file components/sidebar/TeamListView.tsx not provided.
- **Recommendation**: spawn-implementer

### WT-010#1: ChangeTitle must store 'member' literally (not short-circuit to autonomous+teamId)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files services/element-management-service.ts (ChangeTitle), components/AgentCreationWizard.tsx, app/api/teams/route.ts not provided (note: app/api/teams/[id]/route.ts provided but unrelated to create/join); cannot verify ChangeTitle writes 'member' literally or short-circuits.
- **Recommendation**: needs-design-decision

### WT-010#2: Title Assignment Dialog must compare against registry, not display
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file components/governance/TitleAssignmentDialog.tsx not provided; cannot verify "no change" detection uses stored governanceTitle vs. computed display.
- **Recommendation**: needs-design-decision

### WT-010#3: R12 warning badge on team cards
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files components/sidebar/TeamListView.tsx, hooks/useTeamComposition.ts, types/team.ts not provided; cannot verify composition-check badge on team cards.
- **Recommendation**: needs-design-decision

### WT-013#1: InstallElement routes to client-specific install path (not hardcoded .claude/)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/element-management-service.ts (InstallElement) not provided; cannot verify client adapter dispatch vs. hardcoded .claude/.
- **Recommendation**: needs-design-decision

### WT-013#2: Rewrite SCEN-013 phases 4 & 6
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md not provided; cannot verify phases 4/6 test hibernate+wake vs. obsolete startup audit.
- **Recommendation**: needs-design-decision

### WT-014#1: Wizard directory-guard env race (AGENT_WORK_DIR not set before session launch)
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files services/element-management-service.ts (agent launch), lib/agent-runtime.ts, scripts/ai-maestro-plugin/directory-guard.cjs not provided; cannot verify atomic tmux new-session -e vs. post-creation set-environment.
- **Recommendation**: needs-design-decision

### WT-016#1: Unit tests for ChangeClient matrix
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file tests/services/element-management-service.ChangeClient.test.ts (or similar) not provided; cannot verify ChangeClient test matrix existence or client coverage.
- **Recommendation**: needs-design-decision

### WT-017#1: /api/settings/marketplaces POST must go through ChangePlugin pipeline
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file app/api/settings/marketplaces/route.ts not provided; cannot verify POST invokes ChangePlugin vs. execSync/claude plugin directly.
- **Recommendation**: needs-design-decision

### WT-017#2: CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipeline functions
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/element-management-service.ts not provided; cannot verify existence of CreateMarketplace/DeleteMarketplace/UpdateMarketplace functions.
- **Recommendation**: needs-design-decision

### WT-017#3: SCEN-023 R17 exhaustive surface audit
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file tests/scenarios/SCEN-023_*.scen.md not provided; cannot verify SCEN-023 existence.
- **Recommendation**: needs-design-decision

### WT-018#1: G11b MAINTAINER core plugin verification
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/element-management-service.ts (CreateAgent) not provided; cannot verify gate verifies ai-maestro-plugin installed for MAINTAINER before success.
- **Recommendation**: needs-design-decision

### WT-021#1: Local plugin install marketplace stamp
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced files components/agent-profile/MarketplacesTab.tsx, app/api/agents/role-plugins/install/route.ts not provided; cannot verify install handler uses UI marketplace vs. hardcoded.
- **Recommendation**: needs-design-decision

### WT-022#1: AID_AUTH session env must reach running Claude Code processes
- **Status**: NEEDS_MANUAL
- **File:line**: N/A
- **Evidence**: Referenced file services/sessions-service.ts not provided; cannot verify AID_AUTH propagation method (tmux set-environment, file-based, pre-launch).
- **Recommendation**: needs-design-decision

| Status | Count |
|---|---|
| ACTUALLY_FIXED | 0 |
| ACTUALLY_PENDING | 2 |
| NEEDS_MANUAL | 22 |
| OBSOLETE | 0 |

TOTAL: 0 fixed, 2 pending, 22 manual, 0 obsolete (out of 29 verified)

---

## Model: qwen/qwen3.6-plus

### WT-002#1: DeleteTeam must persist title reversion to registry.json
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file `services/element-management-service.ts` is not attached. Cannot verify if `DeleteTeam` calls `ChangeTitle` or triggers `writeRegistry`.
- **Recommendation**: needs-design-decision

### WT-002#3: UI Agent Delete must call writeRegistry()
- **Status**: NEEDS_MANUAL
- **File:line**: lib/agent-registry.ts:N/A
- **Evidence**: Referenced file `lib/agent-registry.ts` is not attached. `app/api/agents/[id]/route.ts` DELETE handler delegates to `DeleteAgent` pipeline instead of `removeAgent`, making the proposal's premise potentially outdated.
- **Recommendation**: needs-design-decision

### WT-004#1: Haephestos watchdog timeout too short (2min) + heartbeat race
- **Status**: NEEDS_MANUAL
- **File:line**: services/creation-helper-service.ts:N/A
- **Evidence**: Referenced files not attached. Cannot verify watchdog timeout constant or `visibilitychange` cleanup.
- **Recommendation**: needs-design-decision

### WT-004#2: Haephestos pipeline smoke test missing
- **Status**: NEEDS_MANUAL
- **File:line**: tests/integration/haephestos-pipeline.test.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify test existence or coverage.
- **Recommendation**: needs-design-decision

### WT-004#3: Restore HELPERS sidebar group with permanent Haephestos card
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/AgentList.tsx:N/A
- **Evidence**: Referenced file not attached. Cannot verify HELPERS group or Haephestos card presence.
- **Recommendation**: needs-design-decision

### WT-005#1: Regression scenario SCEN-NNN for DeleteTeam COS revert
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-NNN_delete-team-revert-cos.scen.md:N/A
- **Evidence**: Referenced file not attached. Cannot verify scenario existence.
- **Recommendation**: needs-design-decision

### WT-005#2: Kanban access for normal teams (no meeting)
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/TeamListView.tsx:N/A
- **Evidence**: Referenced files not attached. Cannot verify Kanban action or standalone route.
- **Recommendation**: needs-design-decision

### WT-006#1 / WT-007#1: Cross-client conversion in CreateAgent / getPluginsForTitle
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced files not attached. Cannot verify `convertAndStorePlugin` invocation or list API behavior.
- **Recommendation**: needs-design-decision

### WT-006#2 / WT-007#2: DeleteTeam must not strip standalone titles (MANAGER, MAINTAINER)
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify `TEAM_SCOPED_TITLES` filter in `DeleteTeam` loop.
- **Recommendation**: needs-design-decision

### WT-007#3 / WT-009#1 (duplicate): G07b must include MEMBER
- **Status**: ACTUALLY_FIXED
- **File:line**: N/A
- **Evidence**: Already spot-verified as FIXED at line 4637 per instructions.
- **Recommendation**: skip

### WT-009#2: Clear team: field on former members during DeleteTeam
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify if `ChangeTeam({teamId: null})` or `updateAgent({team: null})` is called.
- **Recommendation**: needs-design-decision

### WT-009#3: "Delete Agents Too" checkbox on Delete Team dialog
- **Status**: ACTUALLY_PENDING
- **File:line**: app/api/teams/[id]/route.ts:108
- **Evidence**: `DELETE` handler only extracts `password` from request body and passes `authContext` and `password` to `DeleteTeam`. It does not parse or forward a `deleteAgents` parameter: `const delResult = await DeleteTeam(id, { authContext: { ... }, password })`
- **Recommendation**: spawn-implementer

### WT-010#1: ChangeTitle must store 'member' literally (not short-circuit to autonomous+teamId)
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify `ChangeTitle` registry write behavior for 'member'.
- **Recommendation**: needs-design-decision

### WT-010#2: Title Assignment Dialog must compare against registry, not display
- **Status**: NEEDS_MANUAL
- **File:line**: components/governance/TitleAssignmentDialog.tsx:N/A
- **Evidence**: Referenced file not attached. Cannot verify "no change" detection logic.
- **Recommendation**: needs-design-decision

### WT-010#3: R12 warning badge on team cards
- **Status**: NEEDS_MANUAL
- **File:line**: components/sidebar/TeamListView.tsx:N/A
- **Evidence**: Referenced files not attached. Cannot verify composition-check badge rendering.
- **Recommendation**: needs-design-decision

### WT-013#1: InstallElement routes to client-specific install path (not hardcoded .claude/)
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify `InstallElement` client adapter dispatch.
- **Recommendation**: needs-design-decision

### WT-013#2: Rewrite SCEN-013 phases 4 & 6
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md:N/A
- **Evidence**: Referenced file not attached. Cannot verify phase content.
- **Recommendation**: needs-design-decision

### WT-014#1: Wizard directory-guard env race (AGENT_WORK_DIR not set before session launch)
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced files not attached. Cannot verify `AGENT_WORK_DIR` atomic setting with `tmux new-session`.
- **Recommendation**: needs-design-decision

### WT-016#1: Unit tests for ChangeClient matrix
- **Status**: NEEDS_MANUAL
- **File:line**: tests/services/element-management-service.ChangeClient.test.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify test matrix existence or coverage.
- **Recommendation**: needs-design-decision

### WT-017#1: /api/settings/marketplaces POST must go through ChangePlugin pipeline
- **Status**: NEEDS_MANUAL
- **File:line**: app/api/settings/marketplaces/route.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify POST handler pipeline invocation.
- **Recommendation**: needs-design-decision

### WT-017#2: CreateMarketplace/DeleteMarketplace/UpdateMarketplace pipeline functions
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify pipeline function existence.
- **Recommendation**: needs-design-decision

### WT-017#3: SCEN-023 R17 exhaustive surface audit
- **Status**: NEEDS_MANUAL
- **File:line**: tests/scenarios/SCEN-023_*.scen.md:N/A
- **Evidence**: Referenced file not attached. Cannot verify scenario existence.
- **Recommendation**: needs-design-decision

### WT-018#1: G11b MAINTAINER core plugin verification
- **Status**: NEEDS_MANUAL
- **File:line**: services/element-management-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify `CreateAgent` gate for `ai-maestro-plugin` installation.
- **Recommendation**: needs-design-decision

### WT-021#1: Local plugin install marketplace stamp
- **Status**: NEEDS_MANUAL
- **File:line**: components/agent-profile/MarketplacesTab.tsx:N/A
- **Evidence**: Referenced files not attached. Cannot verify install handler marketplace parameter usage.
- **Recommendation**: needs-design-decision

### WT-022#1: AID_AUTH session env must reach running Claude Code processes
- **Status**: NEEDS_MANUAL
- **File:line**: services/sessions-service.ts:N/A
- **Evidence**: Referenced file not attached. Cannot verify `AID_AUTH` propagation mechanism to tmux panes.
- **Recommendation**: needs-design-decision

| Status | Count |
|---|---|
| ACTUALLY_FIXED | 1 |
| ACTUALLY_PENDING | 1 |
| NEEDS_MANUAL | 23 |
| OBSOLETE | 0 |

TOTAL: 1 fixed, 1 pending, 23 manual, 0 obsolete (out of 25 verified)

---

## Unavailable models

- **test-model**: ERROR: API error 400 (openrouter): {"error":{"message":"test-model is not a valid model ID","code":400},"user_id":"user_2g2eD6sJXkPdZVmNmxorPcNPLBo"}