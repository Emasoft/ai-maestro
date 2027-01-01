
## SCEN-001
Source: `scenario_proposed-improvements_001_20260413T214617Z.md`
Block count: 2

### P0-001-001: P0: Commit & ship the authContext fixes from this run
File:line: scenario_proposed-improvements_001_20260413T214617Z.md:25

```

### Problem

`ChangeTitle` Gate 0 enforces `options.authContext` as a "security
invariant" (see `services/element-management-service.ts:1407-1410`), but
four production code paths still call `ChangeTitle(..., ...)` with only
two positional arguments. Gate 0 rejects them all with
`"Title change failed: authContext is mandatory for ChangeTitle (security
invariant)"`. Three of the four are reachable via the UI:

| Callsite | User flow that breaks |
|---|---|
| `services/governance-service.ts` line 89, 110 in `setManagerRole()` | Every "Assign MANAGER" click in the UI |
```

### P0-001-002: P0: Fail loudly when `ChangeTitle` is called without authContext
File:line: scenario_proposed-improvements_001_20260413T214617Z.md:112

```

### Problem

Today, a `ChangeTitle` caller that forgets to pass `authContext` gets
Gate 0's error message back inside the `result.error` string. If the
caller wraps the call in `try/catch` (all 12 callers do), the failure is
silently logged as a `console.warn` and the operation appears to
succeed. This made BUG-002 invisible: adding an agent to a team worked
(team-service recorded the new `agentIds` entry) but the downstream
auto-title step no-oped silently, leaving the agent titleless and the
registry in an inconsistent state.

### Root cause
```


## SCEN-002
Source: `scenario_proposed-improvements_002_20260413T221250Z.md`
Block count: 3

### P0-002-001: P0: DeleteTeam pipeline does not persist title reversion to registry.json
File:line: scenario_proposed-improvements_002_20260413T221250Z.md:11

```

**Problem:**
After `DELETE /api/teams/{teamId}`, the team-service updates agent in-memory `governanceTitle` fields but **does not flush the changes to `~/.aimaestro/agents/registry.json`**. Post-delete, the registry file still shows `alpha=orchestrator`, `beta=member`, `cos-*=chief-of-staff`. The UI eventually shows AUTONOMOUS (after refresh from some other source), but the file-backed persistence layer is drift.

**Root cause analysis:**
`services/teams-service.ts:DeleteTeam` likely calls `TitleService.resetToAutonomous()` or similar in a loop for each team agent, but each call must go through `ChangeTitle` (the centralized element-management pipeline) to trigger the registry write via `agent-registry.ts:updateAgent()`. If the title changes are applied directly to the in-memory agent objects without going through the pipeline, the `writeRegistry()` fs.writeFile call is never triggered.

**Concrete fix:**

File: `services/teams-service.ts`
Line range: ~DeleteTeam handler (likely lines
```

### P0-002-002: P0: DeleteTeam does not uninstall role-plugins during title revert
File:line: scenario_proposed-improvements_002_20260413T221250Z.md:60

```

**Problem:**
After DeleteTeam, the affected agents' titles are reverted (in the UI) to AUTONOMOUS, but their `role-plugin` banners still show `ai-maestro-orchestrator-agent`, `ai-maestro-programmer-agent`, and `ai-maestro-chief-of-staff`. AUTONOMOUS agents should have no role-plugin — the plugin should be auto-uninstalled.

**Root cause analysis:**
Even if P0-1 is fixed (title changes go through `ChangeTitle` pipeline), the ChangeTitle gates (G15-G16 from CLAUDE.md) only install plugins on title ACQUISITION. There's no symmetric uninstall-on-title-release gate. When a title is removed, the plugin persists because `scanAgentLocalConfig()` doesn't know which plugins are "bound" to the old title.

**Concrete fix:**

File: `services/element-management-service.ts`
Line range: `ChangeTitle` function (the 23-gate pipeline)

Add a new gate G14b (between G14 and G15):
```

### P0-002-003: P0: UI Agent Delete does not persist to registry.json
File:line: scenario_proposed-improvements_002_20260413T221250Z.md:101

```

**Problem:**
`DELETE /api/agents/{id}` (triggered from Profile → Advanced → Danger Zone → Delete Agent → sudo password → Delete Forever) removes the agent from the sidebar, kills the tmux session, and deletes the agent folder on disk — BUT does NOT remove the entry from `~/.aimaestro/agents/registry.json`. After UI reports success, 4 test agents were still present in the registry file.

**Reproducer:**
```bash
```


## SCEN-003
Source: `scenario_proposed-improvements_003_20260413T223851Z.md`
Block count: 2

### P0-003-001: P0: Client name normalization missing in `getPluginsForTitle()` — wizard role-plugin step blocks all team agents from creation
File:line: scenario_proposed-improvements_003_20260413T223851Z.md:18

```

### Problem

The Agent Creation Wizard role-plugin selection step shows "No compatible plugins for INTEGRATOR" (or any other team title) when the user has correctly selected the title in the previous step. This makes it impossible to create any team-titled agent through the wizard, which is the primary agent-creation workflow.

### Root cause

In `services/role-plugin-service.ts:807-820`, the function `getPluginsForTitle(title, clientType)` filters predefined role-plugins by `compatible-clients`. The wizard sends `client=claude` (short form, set in `components/AgentCreationWizard.tsx:133` as `useState('claude')`), but every predefined plugin's `.agent.toml` declares `compatible-clients = ["claude-code"]` (canonical form). The filter:

```ts
if (lowerClient && p.compatibleClients && p.compatibleClients.length > 0) {
  if (!p.compatibleClients.includes(lowerClient)) return false  // ← excludes ALL
}
```

### P0-003-002: P0: CreateAgent G06 ChangeTitle runs before G07 ChangeTeam — team-required titles always fail
File:line: scenario_proposed-improvements_003_20260413T223851Z.md:94

```

### Problem

When the wizard requests a team-required title (`integrator`, `orchestrator`, `architect`, `chief-of-staff`) AND a `teamId` together, `CreateAgent()` rolls back with: `Title assignment failed: Title "INTEGRATOR" requires team membership. Assign the agent to a team first.` This error appears AFTER the user has clicked "Create Agent" on Summary and waited 5+ seconds, making it the worst possible UX failure mode.

### Root cause

In `services/element-management-service.ts:4544-4569` (post-fix line numbers), CreateAgent's gates run sequentially:

1. **G04** — Insert agent in registry  
2. **G06** — Apply governanceTitle via `ChangeTitle()` (BEFORE team join)  
3. **G07** — Apply teamId via `ChangeTeam()`  
4. **G07b** — Re-apply title after team join (legacy fallback for `BUG-022`)
```


## SCEN-004
Source: `scenario_proposed-improvements_004_20260413T230044Z.md`
Block count: 4

### P0-004-001: P0: HAEPH-1 — Add fallback bootstrap when `?agent=haephestos` finds no registered agent (FIXED in this run)
File:line: scenario_proposed-improvements_004_20260413T230044Z.md:18

```

### Problem
Navigating to `/agent-creation` redirects to `/?agent=haephestos`. The handler in `app/page.tsx` (pre-fix) only worked if a `_aim-creation-helper` agent already existed in the registry. Since no other code path registers this agent (the wake button is only shown by `HaephestosEmbeddedView`, which only mounts when the agent already exists), there was a permanent chicken-and-egg deadlock — Haephestos was unreachable through its only documented entry point.

### Root cause
`app/page.tsx:315-330` (pre-fix):
```tsx
useEffect(() => {
  if (haephestosQueryHandled.current) return
  if (agents.length === 0) return
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const agentParam = params.get('agent')
```

### P0-004-002: P0: HAEPH-2 — Watchdog kills Haephestos session within 2 minutes; heartbeat protocol is racey
File:line: scenario_proposed-improvements_004_20260413T230044Z.md:78

```

### Problem
`services/creation-helper-service.ts:88-99` `startWatchdog()` runs every 30s and kills the session if no heartbeat has been received in 120s. The heartbeat is sent by `HaephestosEmbeddedView.tsx:108-115` every 30s, **but only when `isOnline === true`**. The `isOnline` flag depends on the agent's session status propagating through `useAgents` polling (10s interval). There are at least 4 race windows where the watchdog can win:

1. **Cold-start race**: `createCreationHelper()` calls `startWatchdog()` immediately, but the EmbeddedView doesn't mount until `useAgents` polls (up to 10s later) AND the React reconciler renders the new agent. If anything else holds the React tree, the first heartbeat may be 30-60s after watchdog start.
2. **Re-render race**: When the agent list refreshes during a Haephestos session (e.g., another agent's status changes), the React reconciler may briefly unmount/remount the EmbeddedView, dropping the heartbeat interval. The next heartbeat doesn't fi
```

### P0-004-003: P0: HAEPH-3 — Run a smoke test for the full Haephestos pipeline in CI
File:line: scenario_proposed-improvements_004_20260413T230044Z.md:157

```

### Problem
There's no automated test that verifies the Haephestos plugin creation flow end-to-end. SCEN-004 (this scenario) is the closest thing, but it's a manual UI scenario that requires Chrome and a real Claude session — not something CI can easily run.

The bugs found in this scenario (BUG-001..BUG-004) would have been caught by even a minimal smoke test:
- BUG-001 (no bootstrap) — caught by an integration test that hits `GET /api/agents` immediately after a fresh server start, then `GET /agent-creation` and asserts the redirect lands on a working forge.
- BUG-002 (watchdog kills) — caught by a 5-minute integration test that creates Haephestos, sends a heartbeat every 15s, and asserts the session is still alive at minute 5.
- BUG-003 (kill on agent switch) — caught by a UI test that creates Haephestos, switches to another agent, then switches BACK and asserts the session is still alive.
- BUG-004 (bracketed paste) — caught by an integration test that POSTs to the inject endpoint
```

### P0-004-004: P0: HAEPH-4 — Restore HELPERS sidebar group with permanent Haephestos card
File:line: scenario_proposed-improvements_004_20260413T230044Z.md:189

```

### Problem
Scenario v2.0 says: "scroll to the bottom of the sidebar agent list. Find the HELPERS group section. Click on the Haephestos agent card." There is no HELPERS section in the current sidebar (`SessionList.tsx` / `AgentList.tsx`). Haephestos has no permanent card — it's only reachable via the `?agent=haephestos` URL parameter, and even that didn't work until the BUG-001 fix.

This makes Haephestos invisible. New users have no idea it exists. Returning users have to remember the magic URL or navigate via `/agent-creation`, which itself is undocumented in the dashboard chrome.

### Root cause
The HELPERS section was removed in commit 2bc5a6ad (2026-03-22, "Haephestos redesign") when the embedded view replaced the standalone agent-creation page. The redesign intended that Haephestos would be discoverable via the "Create new agent" wizard or a help button, but neither of those wires up to the embedded view.

### Concrete fix
1. Add a permanent "HELPERS" group to `components/sideb
```


## SCEN-005
Source: `scenario_proposed-improvements_005_2026-04-13T230708Z.md`
Block count: 3

### P0-005-001: P0: Verify the BUG-002 DeleteTeam authContext fix end-to-end with a regression scenario
File:line: scenario_proposed-improvements_005_2026-04-13T230708Z.md:9

```

### Problem

`services/element-management-service.ts` line 3803 (pre-fix) called
`await ChangeTitle(agentId, 'autonomous')` from inside DeleteTeam Gate 03
**without** passing `options.authContext`. ChangeTitle Gate 0 (line 1407)
has a hard security invariant — `if (!options?.authContext)` → return error
`'authContext is mandatory for ChangeTitle (security invariant)'`. The
DeleteTeam loop catches the failure, logs it as `G03: WARN — ChangeTitle
failed`, **continues the pipeline**, and deletes the team. The team
disappears from `teams.json` but its former COS keeps `governanceTitle:
chief-of-staff` and the `ai-maestro-chief-of-staff` plugin remains
installed forever — orphan governance state on the host.
```

### P0-005-002: P0: Add a regression scenario SCEN-NNN to lock-in BUG-002
File:line: scenario_proposed-improvements_005_2026-04-13T230708Z.md:78

```

### Problem

Bug patterns that "auto-create orphan state on team delete" are
hard to spot because the user-visible operation succeeds. Without a
regression test, the same bug pattern can re-emerge in any future
DeleteTeam refactor.

### Concrete fix

Author a new scenario `SCEN-NNN_delete-team-revert-cos.scen.md` with these
steps:

```

### P0-005-003: P0: Restore Phase 7 — Kanban access for normal teams (no meeting)
File:line: scenario_proposed-improvements_005_2026-04-13T230708Z.md:121

```

### Problem

The team kanban board is only accessible inside an **active meeting overlay
that is bound to a specific team**. The "Start a Meeting" button on
`/team-meeting` creates an ad-hoc meeting (auto-named "Hyper Squad") with
no team binding — clicking the Kanban tab in that mode silently does
nothing, and the Tasks tab opens an empty panel.

The `GET /api/teams/{id}/tasks` endpoint works (returned `{tasks:[]}` in
this run), so the back-end has team-scoped task storage, but there's no
front-end affordance to access it from a normal team in the Teams tab.

```


## SCEN-006
Source: `scenario_proposed-improvements_006_20260413T235334Z.md`
Block count: 2

### P0-006-001: P0: CCC-1 — Auto-convert role-plugin to target client during agent creation
File:line: scenario_proposed-improvements_006_20260413T235334Z.md:20

```

**Problem:** Creating a Codex (or Gemini, OpenCode, Kiro) MEMBER agent results in
"No plugin (bare agent)". The wizard's Step 5 displays "No compatible plugins for
MEMBER" even though the canonical Claude plugin `ai-maestro-programmer-agent`
exists and the cross-client conversion library was specifically designed for this.
The Codex member ends up with no role specialization, defeating the point of the
plugin system.

**Root cause:** `services/role-plugin-service.ts:getCompatiblePluginsForTitle` and
the wizard's plugin filter only return plugins whose `compatible-clients` field
already includes the target client. They do NOT preemptively trigger
`convertAndStorePlugin` from `services/plugin-storage-service.ts`. The cross-client
conversion is wired into `ChangeClient` (R18 G05 step) but not into `CreateAgent`
```

### P0-006-002: P0: DT-1 — DeleteTeam must not strip standalone-only titles
File:line: scenario_proposed-improvements_006_20260413T235334Z.md:87

```

**Problem:** When `DeleteTeam` cascades `ChangeTitle(autonomous)` over every
agent in `team.agentIds`, it indiscriminately strips MANAGER and MAINTAINER
titles even though those are global singletons, not team titles. Result: the
host MANAGER (which was added to the team as a "≥1 agent" bootstrap during
team creation) loses its title and `/api/governance.hasManager` becomes false.
Every subsequent team operation on the host is then blocked by R18.

**Root cause:** `services/element-management-service.ts:DeleteTeam` G03 loop
(around line 3801, per memory note from SCEN-005) calls
`await ChangeTitle(agentId, 'autonomous', { authContext: options.authContext })`
for every team member without checking the agent's *current* title. Team-scoped
titles (`member`, `chief-of-staff`, `orchestrator`, `architect`, `integrator`)
```


## SCEN-007
Source: `scenario_proposed-improvements_007_20260414T015913Z.md`
Block count: 3

### P0-007-001: P0: CreateAgent does not invoke cross-client conversion pipeline
File:line: scenario_proposed-improvements_007_20260414T015913Z.md:22

```

**Problem:** When the wizard creates an agent with `client=codex` and `governanceTitle=member`
(or any team-required title), `getPluginsForTitle()` returns an empty list because no
Codex-native MEMBER plugin exists in the marketplace. The agent is created as a "bare agent"
with no role-plugin. The cross-client conversion pipeline (`convertAndStorePlugin` /
`emitForClient` in `services/plugin-storage-service.ts`) is wired into `ChangeClient` (R18)
and `ChangeTitle` but NOT into `CreateAgent`.

**Root cause:** `services/element-management-service.ts:CreateAgent()` Gates G06 (ChangeTitle)
and G07 (ChangeTeam) handle the title transition correctly when called by the wizard, BUT
the Step 5 plugin filter (`getPluginsForTitle(title, client)`) returns empty when no native
plugin exists, and the wizard then defaults to "No plugin (bare agent)". CreateAgent never
gets a chance to convert.
```

### P0-007-002: P0: DeleteTeam strips MANAGER (and MAINTAINER) titles when MANAGER is in agentIds
File:line: scenario_proposed-improvements_007_20260414T015913Z.md:65

```

**Problem:** `DeleteTeam` G03 calls `ChangeTitle(autonomous)` on every agent in `team.agentIds`
without checking whether the agent's title is team-scoped (MEMBER, COS, ORCHESTRATOR,
ARCHITECT, INTEGRATOR) or global (MANAGER, MAINTAINER). Because the Create Team modal
forces `≥1 agent` selection, MANAGER is often used as the bootstrap agent. After
DeleteTeam, `hasManager: false` and every subsequent team operation is blocked.

**Concrete fix:**

In `services/element-management-service.ts:DeleteTeam` G03, before calling `ChangeTitle`:

```typescript
// Existing G03 (BUGGY)
```

### P0-007-003: P0: CreateAgent G06/G07 ordering causes title field to remain null in registry
File:line: scenario_proposed-improvements_007_20260414T015913Z.md:121

```

**Problem:** When the wizard creates an agent with a team-required title, `CreateAgent` G06
calls `ChangeTitle` BEFORE G07 (ChangeTeam) has put the agent in the team. ChangeTitle's
Gate 9 rejects team-required titles when the agent is not in a team yet. G07b is a fallback
that re-applies the title after team-add, but only fires if the title is one of the 4
non-member team titles (orchestrator/architect/integrator/cos), NOT for MEMBER.

**Result:** MEMBER agents created via wizard end up with `governanceTitle: null` in the
registry. The UI shows MEMBER via the fallback `governanceTitle ?? (team ? 'member' : 'autonomous')`.
The role-plugin install path is never invoked because ChangeTitle "succeeded with no-op"
on MEMBER (Gate 9 rejected, but the error was caught and the loop continued).

**Concrete fix:**
```


## SCEN-008
Source: `scenario_proposed-improvements_008_20260414T025337Z.md`
Block count: 1

### P0-008-001: P0: Plugin-pipeline client-capability gates — FIXED IN THIS RUN
File:line: scenario_proposed-improvements_008_20260414T025337Z.md:11

```

**Problem:** ChangeTitle and CreateAgent both blindly wrote
`.claude/settings.local.json` and installed Claude role-plugins for agents
whose client has **no plugin support** (gemini, opencode, aider). A Gemini
MEMBER agent would end up with a `.claude/` folder containing
`ai-maestro-plugin` + `ai-maestro-<title>-agent`, both useless because Gemini
reads `~/.gemini/settings.json`, not Claude's plugin manifest. This leaks
Claude-specific config into non-Claude agents, fragments the mesh, and makes
the Config-tab display lie about installed plugins.

**Root cause:** `services/element-management-service.ts` has no "does this
client support plugins?" gate. The fields exist in
`lib/client-capabilities.ts` (`capabilities.plugins` and
```


## SCEN-009
Source: `scenario_proposed-improvements_009_20260414T032646Z.md`
Block count: 4

### P0-009-001: P0: Fix CreateAgent to install role-plugin for Claude team MEMBERs (RECURRING — 4th scenario hit)
File:line: scenario_proposed-improvements_009_20260414T032646Z.md:12

```

**Problem**
SCEN-009 produced 2 "bare" team members (`uimate-jsonl-swift`, `datamate-jsonl-swift`) with `governanceTitle: null` and no `ai-maestro-programmer-agent` plugin installed locally. This is the 4th consecutive scenario (SCEN-006, SCEN-007, SCEN-008, SCEN-009) to hit this exact bug. Memory note from SCEN-007 states the pipeline infrastructure (`convertAndStorePlugin` / `emitForClient`) works correctly at the title-change layer — the gap is ONLY in CreateAgent.

**Root cause**
`services/element-management-service.ts:CreateAgent()` Gate 6 defers `ChangeTitle()` to Gate 7b when `desired.governanceTitle` is in `TEAM_REQUIRED_TITLES_G06` AND `desired.teamId` is provided. Gate 7b's conditional re-application of `ChangeTitle` only fires when `governanceTitle !== 'member'`. Result: for MEMBER team agents, the title is never re-applied after team join, so the role-plugin is never installed.

**Concrete fix**

File: `services/element-management-service.ts` (around line 4543, the Gate 7b
```

### P0-009-002: P0: Clear `team:` field on former team members during DeleteTeam
File:line: scenario_proposed-improvements_009_20260414T032646Z.md:58

```

**Problem**
After `DELETE /api/teams/:id`, the 6 former team agents still have `team: "jsonl-viewer-swift"` in the API response even though the team record is gone. `governanceTitle` and `chiefOfStaffId` are correctly cleared but not the `team:` string name. Result: Sidebar HIBER tab still groups these agents under the (nonexistent) team header, and subsequent scenarios see phantom team references.

**Root cause**
`services/element-management-service.ts:DeleteTeam()` Gate G03 calls `ChangeTitle(agentId, 'autonomous')` for each agent. `ChangeTitle(autonomous)` clears `governanceTitle` but does NOT touch the `team:` field (the team identity string). When the team record is removed in G04, the dangling `team:` references remain.

**Concrete fix**

File: `services/element-management-service.ts:DeleteTeam`

Option A (preferred): Call `ChangeTeam(agentId, { teamId: null })` alongside `ChangeTitle(agentId, 'autonomous')` for each former member. This is the canonical way to unassign an agent 
```

### P0-009-003: P0: Add "Delete Agents Too" checkbox to the Delete Team dialog
File:line: scenario_proposed-improvements_009_20260414T032646Z.md:90

```

**Problem**
Every team-creating scenario (SCEN-005, SCEN-006, SCEN-007, SCEN-008, SCEN-009) leaves 5-6 orphan agents after team delete. The Delete Team dialog only has a password field — no option to delete the agents along with the team. Scenarios must then individually delete 5-6 agents via Profile → Danger Zone → Delete Agent, each triggering its own sudo modal. That's 5-6 sudo modals × 5 scenarios = 25-30 modal interactions that didn't have to happen.

**Root cause**
`components/sidebar/TeamListView.tsx:DeleteTeamDialog` doesn't expose a cascade-delete option. The DELETE /api/teams/:id API endpoint likely doesn't either.

**Concrete fix**

1. **Backend**: Extend `DELETE /api/teams/:id` to accept `?deleteAgents=true` query param. When set, after the team record is deleted, iterate through `team.agentIds` and call the internal `DeleteAgent(agentId, { deleteFolder: true, authContext })` for each.

2. **Frontend**: `components/sidebar/TeamListView.tsx` — add a checkbox to the Delete T
```

### P0-009-004: P0: MANAGER skill needs "when to escalate to user" guidance
File:line: scenario_proposed-improvements_009_20260414T032646Z.md:112

```

**Problem**
When the MANAGER hit BUG-001 (CreateAgent returned success but title was null on 2 MEMBERs), it spent 15 minutes and 230k tokens investigating the codebase to try to find the "right" API pattern. It read `route.ts`, searched for `governance patterns`, read `element-management-service.ts`, checked `governance-service.ts`, etc. This is exactly the kind of behavior the MANAGER should NOT exhibit — it should file a governance request or message the user.

**Root cause**
`~/agents/role-plugins/ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md` (the MANAGER main-agent .md) has NO section on "when to escalate to the user". The skill doesn't know about `POST /api/governance/requests` or the AMP messaging flow for user escalation. It treats every encountered bug as its own debugging problem.

**Concrete fix**

File: the MANAGER main-agent .md (in the ai-maestro-assistant-manager-agent plugin repo)

Add a section:

```


## SCEN-010
Source: `scenario_proposed-improvements_010_20260414T015216Z.md`
Block count: 3

### P0-010-001: P0: ChangeTitle must store `member` literally when picking MEMBER on a team agent
File:line: scenario_proposed-improvements_010_20260414T015216Z.md:10

```

**Category:** Bug fix
**Problem:** Two coupled bugs (BUG-001 wizard, BUG-002 profile panel) make it impossible to set the `member` governance title via the UI. Both code paths store `autonomous` instead of `member`. Composition-check (R12) treats these as missing MEMBER, breaking partial-team detection.

**Root cause analysis:**
The system appears to treat `autonomous + teamId` as an implicit "MEMBER" and renders the badge as MEMBER in the UI, but does NOT write `member` to the registry. This is likely a legacy shortcut from before R12 was implemented. Evidence:
- `GET /api/agents/bfcd76fe-efb3-48a0-ae70-c3a5da6256c6` returned `role: "autonomous"` even after the wizard selected MEMBER and the badge shows MEMBER.
- The Title Assignment Dialog's Confirm button stays disabled when MEMBER is selected on an agent whose display says MEMBER (BUG-003), consistent with the dialog comparing against display, not registry.
- ChangeTitle → MEMBER on an ORCHESTRATOR actually cleared the title to au
```

### P0-010-002: P0: Title Assignment Dialog must compare against registry, not display
File:line: scenario_proposed-improvements_010_20260414T015216Z.md:41

```

**Category:** Bug fix
**Problem:** BUG-003 — the dialog's Confirm button stays disabled when the user picks the same title as the display badge, even if the underlying registry value is different. This prevents BUG-001 from being fixed manually.

**Root cause:** `components/governance/TitleAssignmentDialog.tsx` likely does something like:
```tsx
const isNoOp = selectedTitle === agent.displayTitle
<Button disabled={isNoOp}>Confirm</Button>
```
But `agent.displayTitle` is a computed display value (autonomous + teamId → "MEMBER"). The comparison should use the raw `agent.governanceTitle` field from the API.

**Concrete fix:**
1. **File: `components/governance/TitleAssignmentDialog.tsx`**
```

### P0-010-003: P0: Add R12 warning badge to team cards in sidebar
File:line: scenario_proposed-improvements_010_20260414T015216Z.md:66

```

**Category:** UI improvement
**Problem:** BUG-005 — the composition-check API works, but the UI does not surface its results. Users have no visual indication that their team is R12-incomplete. This is a high-impact UX gap: teams silently fail to function, and users will only discover the problem during workflow execution.

**Concrete fix:**
1. **File: `components/sidebar/TeamListView.tsx`**
   - For each team card, call `GET /api/teams/{id}/composition-check` on mount (or use a SWR hook).
   - If `complete === false`, render a warning icon next to the team name with tooltip showing missing titles.
   - Example:
     ```tsx
     {!composition.complete && (
       <Tooltip content={`Incomplete: missing ${composition.missingTitles.join(', ')}`}>
         <AlertTriangle className="text-amber-500 w-4 h-4" />
```


## SCEN-011
Source: `scenario_proposed-improvements_011_20260414T021819Z.md`
Block count: 1

### P0-011-001: P0: (none — no blocking bugs)
File:line: scenario_proposed-improvements_011_20260414T021819Z.md:28

```

```


## SCEN-012
Source: `scenario_proposed-improvements_012_20260414T023548Z.md`
Block count: 1

### P0-012-001: P0: Fix Delete Agent "Also delete agent folder" checkbox propagation
File:line: scenario_proposed-improvements_012_20260414T023548Z.md:24

```

**Problem:** In the Delete Agent modal, users can check "Also delete agent
folder ~/agent-name" and supply the sudo password. The API accepts
the request and soft-deletes the agent BUT does not remove the folder from
disk and keeps the agent in the registry with a `deletedAt` timestamp.

**Evidence from SCEN-012 S031:**
- Server log: `[DeleteAgent] "scen012-r17-test" deleted (hard=false, 13 gates)`
  — `hard=false` despite user checking "Also delete agent folder"
- After delete: `~/agents/scen012-r17-test/` still exists on disk
- Registry: agent entry still present with `deletedAt: "2026-04-14T02:34:49.971Z"`
- UI: agent removed from sidebar (hidden due to soft-delete filter)

```


## SCEN-013
Source: `scenario_proposed-improvements_013_20260414T025029Z.md`
Block count: 2

### P0-013-001: P0: Fix CreateAgent cross-client plugin install path (BUG-001)
File:line: scenario_proposed-improvements_013_20260414T025029Z.md:10

```

### Problem
When creating a Codex agent via the wizard, the R17 core plugin
(`ai-maestro-plugin`) is installed at `~/agents/<name>/.claude/settings.local.json`
(Claude format) instead of the correct Codex location. Result: the Codex CLI cannot
read the plugin config, and the agent is functionally bare despite the Config tab
showing "Plugins 1" with the "core" badge.

### Root cause
`services/element-management-service.ts` `InstallElement` function:

1. **Line 343**: `await mkdir(join(agentDir, '.claude'), { recursive: true })` —
   unconditionally creates `.claude/` directory regardless of client type. This
```

### P0-013-002: P0: Rewrite SCEN-013 phases 4 and 6 to test wake gate, not startup audit (BUG-002)
File:line: scenario_proposed-improvements_013_20260414T025029Z.md:97

```

### Problem
SCEN-013 steps S023, S024, S027, S028 expect `pm2 restart ai-maestro` to trigger
a startup R17 audit that re-enables or flags missing core plugins. This audit
**does not exist** — it was removed in favor of per-operation enforcement.
Confirmed by `server.mjs:1434-1438`:

> R17 compliance is enforced exclusively by the AIO Change* pipelines:
>   - InstallElement() PG01/PG02/PG05 post-gates
>   - wakeAgent() R17 gate (services/agents-core-service.ts:1530)
>   - createSession() R17 defense-in-depth (services/sessions-service.ts:631)
> No startup audit, no periodic loop.

```


## SCEN-014
Source: `scenario_proposed-improvements_014_20260414T031931Z.md`
Block count: 2

### P0-014-001: P0: BUG-014-01 (ALREADY FIXED) — Chat service must hydrate sessions live, not trust registry
File:line: scenario_proposed-improvements_014_20260414T031931Z.md:10

```

**Status:** Fixed in this run at `services/agents-chat-service.ts:266-283`. Listed here so the post-mortem is complete.

### Problem

`POST /api/agents/{id}/chat` rejected every message from `MobileChatView` with HTTP 400 `{"error":"Agent session is not online"}` even while the tmux session was alive and `GET /api/agents` showed the agent as `sessions[0].status = "online"`. The entire mobile chat pipeline (and any other feature that uses this endpoint) was effectively dead for agents created through the wizard path.

### Root Cause

The chat service read the registry record directly via `getAgent(agentId)`:

```typescript
// services/agents-chat-service.ts:276 (BEFORE)
```

### P0-014-002: P0: BUG-014-02 (NOT FIXED) — Wizard-created agents cannot Bash/Write/Edit due to directory-guard env race
File:line: scenario_proposed-improvements_014_20260414T031931Z.md:85

```

### Problem

Agents created through the modern wizard path (`CreateAgent` AIO pipeline) have their tmux session launched **before** any code sets `AGENT_WORK_DIR` in the pane's process environment. When Claude Code spawns inside that pane and tries to run any Bash/Write/Edit tool, the directory-guard hook (`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.2/scripts/directory-guard.cjs`) reads `process.env.AGENT_WORK_DIR`, finds it empty, and returns a fail-closed deny. Every Bash/Write/Edit call is blocked. The agent is effectively read-only.

### Impact

This is a **showstopper** for every test scenario that relies on agents running commands:
- SCEN-014 (AMP orchestration)
- SCEN-009, SCEN-013, SCEN-018 (anything that uses amp-send / amp-inbox / amp-download)
- Any agent that needs to edit files in its workspace
- Haephestos-created agents
- User-created agents through the wizard
```


## SCEN-015
Source: `scenario_proposed-improvements_015_20260414T035508Z.md`
Block count: 3

### P0-015-001: P0: BUG-015-01 — UUID/name directory drift in AMP per-agent home
File:line: scenario_proposed-improvements_015_20260414T035508Z.md:22

```

**Status:** Fixed during run. Verification is sufficient for the happy path
but the surrounding architecture is fragile.

**Problem:** The AMP per-agent home directory has two possible locations:

```
~/.agent-messaging/agents/<name>/     # created by amp-init.sh (CLI path)
~/.agent-messaging/agents/<UUID>/     # created by initAgentAMPHome() server-side
```

Before the fix, these were two **different directories** for the same
agent, each with its own copy of keys, config, sent, inbox. Messages
```

### P0-015-002: P0: BUG-015-02 — Attachment field stripped + file blobs never delivered
File:line: scenario_proposed-improvements_015_20260414T035508Z.md:110

```

**Status:** Fixed during run (three layers).

**Problem:** The server's `writeToAMPInbox()` reconstructed the recipient
inbox payload from `{type, message, context}` only — dropping any
`attachments` array. Separately, even if the metadata had been preserved,
the attachment **file blob** was never copied from the sender's AMP
home to the recipient's AMP home. `amp-download.sh` looks for the blob
at `$AMP_ATTACHMENTS_DIR/<att_id>/<filename>` in the recipient's own
home, finds nothing, and falls through to an HTTP path calling
`${api_url}/attachments/<att_id>/download` — **which does not exist
on the server** (there is no `app/api/v1/attachments/` route).

```

### P0-015-003: Summary of P0/P1/P2/P3 by file
File:line: scenario_proposed-improvements_015_20260414T035508Z.md:457

```

| Priority | File | Change | Blocking? |
|----------|------|--------|-----------|
| P0 | `lib/amp-inbox-writer.ts` | `initAgentAMPHome` needsUpdate guard | Yes — attachment regression until fixed properly |
| P0 | `app/api/v1/attachments/*` | Implement server-side attachment routes | Yes — current CLI fallback is fragile |
| P1 | `services/element-management-service.ts` | DeleteAgent AMP cleanup gate | No — leaks disk only |
| P1 | `services/element-management-service.ts` | G12 tenant from getOrganization() | No — local-only works |
| P1 | `~/.local/bin/amp-register.sh` | Smart URL detection | No — users can work around with --api-url |
| P1 | `~/.local/bin/amp-send.sh` | Surface auto-register errors | No — silent fallback works |
| P2 | new `SCEN-022_amp-mesh-cross-host.scen.md` | Add scenario | No — defer until P0 done |
| P2 | `docs_dev/2026-04-14-amp-attachments-api.md` | Design doc | No — informational |
| P3 | `lib/amp-inbox-writer.ts` `.index.json` atomic writes | Add locking |
```


## SCEN-016
Source: `scenario_proposed-improvements_016_20260414T041354Z.md`
Block count: 1

### P0-016-001: P0: Add unit test coverage for ChangeClient on every client target
File:line: scenario_proposed-improvements_016_20260414T041354Z.md:14

```

**Problem.** BUG-001 (broken codex-adapter) and BUG-002 (scanAgentLocalConfig is Claude-centric) both slipped through because there are NO automated tests for `services/element-management-service.ts::ChangeClient` and NO tests for the client-plugin-adapters. The only verification path is the UI scenario system, which requires a human (or Claude) to manually click through the wizard + profile panel. This is why the codex install bug lived in main for weeks undetected.

**Root cause.** `services/element-management-service.ts::ChangeClient` has 11 gates, 4 fallback strategies, per-client adapter delegation, and a rollback-safety invariant ("never uninstall old plugin before new one is ready"). That is far too much logic to verify by eye. A single unit test per client target (Claude, Codex, Gemini, OpenCode, Kiro) would have caught the codex regression in CI.

**Concrete fix.** Create `tests/services/element-management-service.ChangeClient.test.ts` with the following test matrix:

```type
```


## SCEN-017
Source: `scenario_proposed-improvements_017_20260414T044114Z.md`
Block count: 3

### P0-017-001: P0: Route `/api/settings/marketplaces` POST through the ChangePlugin pipeline
File:line: scenario_proposed-improvements_017_20260414T044114Z.md:24

```

### Problem

`app/api/settings/marketplaces/route.ts` implements `handleEnable`, `handleDisable`, `handleUninstall`, `handleInstall`, `handleUpdate`, and `handleDeleteMarketplace` by invoking `claude plugin enable/disable/uninstall/install/update` and `claude plugin marketplace remove` CLI commands directly via `execSync`. These handlers:

1. Skip the entire `ChangePlugin` pipeline in `services/element-management-service.ts`, including:
   - Gate 1 (scope validation)
   - Gate 2 (marketplace-name normalization)
   - Gate 3 (governance title check)
   - Gate 4 (agent-id resolution for local scope)
   - Gate 5 (dependency validation)
   - Gate 6 (pre-state snapshot)
   - Gate 7 (idempotency / no-op early exit)
```

### P0-017-002: P0: `CreateMarketplace` and `DeleteMarketplace` pipelines — add a first-class marketplace lifecycle
File:line: scenario_proposed-improvements_017_20260414T044114Z.md:94

```

### Problem

There is no `ChangeMarketplace` / `CreateMarketplace` / `DeleteMarketplace` function in `services/element-management-service.ts`. Marketplace lifecycle is currently scattered across:
- `handleAddMarketplace` / `handleDeleteMarketplace` in the marketplaces route
- The bespoke `guardCoreActionR17` backstop I just added
- Direct CLI invocations via `claude plugin marketplace add/remove`

This means marketplace delete cannot hold an R17 invariant the way plugin delete can, because there's no pipeline to hook into. My SCEN-017 fix adds the R17 check at the route layer, which is the right short-term solution but the wrong architecture.

### Proposed fix

Add three new pipeline functions in `services/element-management-service.ts`:
```

### P0-017-003: P0: Rule 10 scan — audit every UI surface that touches R17-protected elements
File:line: scenario_proposed-improvements_017_20260414T044114Z.md:126

```

### Problem

SCEN-017 was designed specifically because nobody did a systematic audit of UI surfaces after the R17 core plugin rule was introduced. The scenario uncovered 3 dead guards. There may be MORE unscanned surfaces:

1. **Agent Creation Wizard Step 5** — role plugin picker. Does it correctly hide/filter `ai-maestro-plugin` from the user-selectable list? If a user picks it as a "role plugin" the wizard would try to install it as local-scope role plugin, which might conflict with R17 semantics.
2. **Agent Profile → Advanced → Import/Export** — the import path unpacks a backup zip and restores plugin state. Does it validate that the core plugin is present, and refuse to import an archive that omits it?
3. **Haephestos plugin builder** — can a user-built plugin accidentally name itself `ai-maestro-plugin`? Quad-match validation (`plugin.json name === .agent.toml name === folder name === main-agent frontmatter name`) should reject the collision, but this isn't tested.
4. **`/api/ag
```


## SCEN-018
Source: `scenario_proposed-improvements_018_20260414T055722Z.md`
Block count: 5

### P0-018-001: P0 — Critical (blocks scenario completion or violates R19/R17/R15)
File:line: scenario_proposed-improvements_018_20260414T055722Z.md:12

```

```

### P0-018-002: P0: AgentProfile.tsx must display `githubRepo` for MAINTAINER agents (FIXED IN THIS RUN)
File:line: scenario_proposed-improvements_018_20260414T055722Z.md:14

```

**Problem:** The Agent Profile panel did not render the `githubRepo` field
for MAINTAINER agents. The scenario S005 "Verify" step explicitly depends
on "Profile → Overview shows the githubRepo field", and without this
display the UI is non-compliant with R19.2 (MAINTAINER-repo binding
visible in agent metadata).

**Root cause:** `components/AgentProfile.tsx` had zero references to
`githubRepo`. A grep of the entire `components/` tree for `githubRepo`
returned only 3 files (`AgentCreationWizard.tsx`, `TeamCreationWizard.tsx`,
`governance/TitleAssignmentDialog.impl.tsx`) — none of which are the
profile panel. The field was being stored to the registry correctly but
never surfaced back to the user after agent creation.
```

### P0-018-003: P0: CreateAgent pipeline must install the R17 core `ai-maestro-plugin` on MAINTAINER agents
File:line: scenario_proposed-improvements_018_20260414T055722Z.md:67

```

**Problem:** Both `scen018-maint-alpha-v2` and `scen018-maint-beta-v3`
lack the R17 core plugin. Their `~/agents/<name>/.claude/settings.local.json`
contains ONLY `"ai-maestro-maintainer-agent@ai-maestro-plugins": true`
and no `"ai-maestro-plugin@ai-maestro-plugins"`. This violates R17.17
(every agent MUST have the core plugin enabled locally). It also breaks
Phase 5 of SCEN-018: MAINTAINER → MANAGER AMP messaging depends on
`amp-send.sh` CLI, which is registered as a slash command in the core
plugin. Without it, the reporting chain is impossible.

**Root cause (hypothesized from code + memory):**
`services/element-management-service.ts:CreateAgent()` Gate G11 calls
`InstallElement('ai-maestro-plugin', ...)` but one of three things is
```

### P0-018-004: P0: CreateAgent wizard must not show "Your Agent is Ready!" celebration on failure
File:line: scenario_proposed-improvements_018_20260414T055722Z.md:124

```

**Problem:** When CreateAgent fails (e.g., R19.3 duplicate-repo rejection,
R19.1 invalid github format, R18 missing MANAGER), the wizard still
renders the celebration heading "Your Agent is Ready!" with avatar and
confetti emojis alongside the error message text. Users see a confusing
mixed success/failure state.

**Root cause:** `components/AgentCreationWizard.tsx` — the wizard's Step 7
(celebration) is rendered based on `creationCompleted` flag without
checking `creationResult.ok`. The error text is correctly surfaced via a
separate code path, but the celebratory scaffolding (heading, avatar,
confetti background) is not suppressed.

```

### P0-018-005: P0: The "Also delete agent folder" checkbox must actually delete the folder
File:line: scenario_proposed-improvements_018_20260414T055722Z.md:166

```

**Problem:** After the user checks "Also delete agent folder" in the
Delete Agent dialog, types the agent name, clicks Delete Forever, and
enters the sudo password, the agent's folder still exists on disk.
Verified at `~/agents/scen018-maint-beta-v3/` after the successful
deletion. The registry is correctly soft-deleted but the folder is leaked.

**Root cause:** This is a RECURRING BUG first documented in SCEN-012 and
still not fixed. `components/DeleteAgentDialog.tsx` does not propagate
the `deleteFolder: true` flag to the DELETE request body. Or,
`services/element-management-service.ts:DeleteAgent` does not read
`options.deleteFolder` and skips the `fs.rm()` call.

```


## SCEN-019
Source: `scenario_proposed-improvements_019_20260414T112944Z.md`
Block count: 1

### P0-019-001: P0: run-scenarios-batch must warm the CDP MCP before forking subagents
File:line: scenario_proposed-improvements_019_20260414T112944Z.md:16

```

**Problem description**

The `run-scenarios-batch` skill (and the single-scenario runner) spawn a
forked subagent with `context: fork, agent: general-purpose` and
instruct it to load CDP tools via
`ToolSearch select:mcp__chrome-devtools__*`. But MCP servers declared in
plugin `.mcp.json` files only get started when the HOST Claude Code
session physically invokes one of their tools — otherwise they remain
dormant. Forked subagents inherit the parent's tool **registry** but
cannot trigger a cold start of a dormant MCP server. When the parent
session has never touched the `cdt` MCP, the subagent sees zero CDP
tools and returns STUCK.
```


## SCEN-019
Source: `scenario_proposed-improvements_019_20260414T120547Z.md`
Block count: 1

### P0-019-001: P0: Plugin uninstall must always clean up cache dir, not just rely on Claude CLI
File:line: scenario_proposed-improvements_019_20260414T120547Z.md:16

```

**Status:** FIX APPLIED in-session to
`app/api/settings/marketplaces/route.ts` lines 946-989. Verified via
retry S017.

### Problem description

When the user clicks Uninstall on a plugin in Settings → Plugins
Explorer → Marketplaces, the backend sends `POST
/api/settings/marketplaces {action: 'uninstall', pluginKey}`. The
handler calls `claude plugin uninstall <key> --scope user`. If the CLI
returns success, the handler stops. It does NOT delete the plugin's
cache directory at `~/.claude/plugins/cache/<marketplace>/<plugin>/`.
```


## SCEN-019
Source: `scenario_proposed-improvements_019_20260414T131311Z.md`
Block count: 1

### P0-019-001: P0: Harness must expose Chrome DevTools MCP to forked scenario-runner contexts
File:line: scenario_proposed-improvements_019_20260414T131311Z.md:12

```

### Problem

When the `scenarios-autorunner:run-scenarios-batch` skill forks a scenario-runner
child context via the SDK `Agent` invocation, the child inherits only the subagent
default tool set (`ToolSearch`, `Bash`, `Read`, `Write`, `Edit`, `Grep`, `Glob`,
`TodoWrite`). Deferred MCP tools are NOT inherited. The scenario-runner system
prompt instructs the child to load chrome-devtools tools via:

```
ToolSearch select:mcp__chrome-devtools__take_snapshot,mcp__chrome-devtools__click,mcp__chrome-devtools__fill,mcp__chrome-devtools__take_screenshot,mcp__chrome-devtools__wait_for,mcp__chrome-devtools__navigate_page,mcp__chrome-devtools__evaluate_script,mcp__chrome-devtools__list_pages,mcp__chrome-devtools__select_page,mcp__chrome-devtools__press_key
```

```


## SCEN-020
Source: `scenario_proposed-improvements_020_20260414T122909Z.md`
Block count: 2

### P0-020-001: [P0] BUG-001: CreateAgent does not persist `governanceTitle` for team-required titles
File:line: scenario_proposed-improvements_020_20260414T122909Z.md:22

```

**Priority rationale:** This is a P0 because it breaks the fundamental invariant
"what the user requests in the wizard is what ends up in the database". Every
MEMBER-titled agent created through the wizard since the G07b conditional was
introduced has been silently stored without a governanceTitle field. The UI
masks this via a client-side fallback, so users never notice until they check
the registry directly or call the API.

**Problem description:**
When a user creates a MEMBER-titled agent via the wizard:
1. Wizard POSTs `{ governanceTitle: 'member', teamId: '...' }` to `/api/agents`
2. CreateAgent G06 DEFERS the title because MEMBER requires team membership
3. CreateAgent G07 calls `ChangeTeam(agentId, { teamId })` without authContext
```

### P0-020-002: [P0] BUG-002: `uninstalld` typo in R17 error message
File:line: scenario_proposed-improvements_020_20260414T122909Z.md:112

```

**Priority rationale:** User-facing error message has a grammatical error that
makes AI Maestro look unpolished. Affects every user who hits the core plugin
guard. Trivially fixable. Bumping to P0 (not P2) because it's a one-liner that
immediately improves user experience and there's no reason to defer it.

**Problem:** `services/element-management-service.ts:2036` produces the string
`"The ai-maestro-plugin is a core system plugin and cannot be uninstalld (R17)..."`
because it uses `${desired.action}d` template expansion:
- `uninstall` + `d` → `uninstalld` ❌
- `disable` + `d` → `disabled` ✓

**Fix (ALREADY APPLIED):**
```


## SCEN-021
Source: `scenario_proposed-improvements_021_20260414T125424Z.md`
Block count: 2

### P0-021-001: PROPOSAL-001 [P0] — Stop local plugin install from stamping wrong marketplace
File:line: scenario_proposed-improvements_021_20260414T125424Z.md:10

```

**Problem.** Clicking "install" on any non-role-plugin from Profile → Config →
Marketplaces writes `<name>@ai-maestro-local-roles-marketplace` into the
target agent's `settings.local.json`, regardless of which marketplace the
plugin actually comes from. The Claude Code runtime then can't find the
plugin body (it's in `~/.claude/plugins/cache/<real-marketplace>/...`),
so the install is silently broken. The UI flips the button to "installed",
the JSON claims the plugin is enabled, and nothing works.

**Root cause.**

1. `components/agent-profile/MarketplacesTab.tsx:55-75` sends only
   `{ pluginName, agentDir, scope: 'local' }` to the install endpoint.
```

### P0-021-002: PROPOSAL-002 [P0] — Null-safety in MarketplacesTab filter (RETAINED: already fixed)
File:line: scenario_proposed-improvements_021_20260414T125424Z.md:92

```

**Problem.** Filter crash `TypeError: Cannot read properties of undefined
(reading 'toLowerCase')` at `MarketplacesTab.tsx:84:61`.

**Root cause.** `m.source.toLowerCase()` unconditional — some marketplaces
in the registry have `source === undefined`.

**Fix (applied in-session).**

```tsx
const filtered = query.trim()
  ? marketplaces.filter((m) => {
      const q = query.trim().toLowerCase()
```


## SCEN-022
Source: `scenario_proposed-improvements_022_20260414T151514Z.md`
Block count: 3

### P0-022-001: PROPOSAL-001 [P0] — Agent CLI scripts never pass AID_AUTH to curl (FIXED in-run but needs commit + install-pipe audit)
File:line: scenario_proposed-improvements_022_20260414T151514Z.md:12

```

**Problem.** `scripts/agent-helper.sh:_api_request` and 10 other curl call sites
across `agent-commands.sh`, `agent-skill.sh`, `agent-session.sh` (this one was
already OK), `shell-helpers/common.sh`, and the original `agent-helper.sh`
itself all pass no `Authorization` header. Every agent-side CLI call returns
HTTP 401 from SF-058 strict mode and prints "AI Maestro is not running".

**Root cause.** A reference pattern for the fix was added in
`scripts/agent-core.sh:407` (for the `restart` command), but the fix was never
propagated to the rest of the CLI modules. Additionally,
`install-messaging.sh` was last run before the CLI modularization, so
`~/.local/bin/` still had the stale 3877-line monolithic `aimaestro-agent.sh`
(Feb 16) instead of the new 108-line router — and the supporting modules
```

### P0-022-002: PROPOSAL-002 [P0] — AID_AUTH session env does not reach already-running Claude Code process
File:line: scenario_proposed-improvements_022_20260414T151514Z.md:70

```

**Problem.** `services/sessions-service.ts:717` writes the AID session secret
via `runtime.setEnvironment → tmux set-environment -t <session> AID_AUTH <v>`.
This populates the tmux **session** environment but does NOT propagate to
existing panes. The Claude Code child process that was running at the time of
the env-set never sees the variable. All bash subshells that Claude spawns
inherit Claude's env, so they also never see it.

For `scen018-mgr-v2` in this run: Claude Code pid 73871 started at 07:02 local
(inherited a parent shell env with no `AID_AUTH`), but `tmux show-environment`
shows `AID_AUTH=mst_...` set at 15:08. The agent scenario failed because the
CLI scripts — even after PROPOSAL-001 is applied — have no token to pass.

```

### P0-022-003: PROPOSAL-003 [P0] — "Also delete agent folder" checkbox is ignored for folders containing .git
File:line: scenario_proposed-improvements_022_20260414T151514Z.md:160

```

**Problem.** S013 cleanup: user clicks Delete Agent → checks "Also delete
agent folder `~/agents/scen022-autobot`" → enters
governance password → Delete Forever. Server returns success. Agent is
gone from registry. But the folder still exists with:
```
.claude/       .git/          .gitignore     CLAUDE.md
```
No error message, no warning. The UI lies about what happened.

**Impact.** Every scenario that uses "Also delete agent folder" leaves orphan
working directories under `~/agents/`. SCEN-021 and SCEN-022 both hit this.
Without master-batch cleanup (external `rm -rf scen*`), disk usage grows
```

