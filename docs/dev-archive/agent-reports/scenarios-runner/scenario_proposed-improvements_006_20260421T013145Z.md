# SCEN-006 — Proposed Improvements (11th-HOUR analysis)

**Scenario:** `SCEN-006_manager-gate-codex-client.scen.md` (v3.0)
**Run ID:** 20260421T013145Z
**Report:** `reports/scenarios-runner/SCEN-006_20260421T013145Z.report.md`
**Branch:** feature/team-governance (HEAD `20da2e47` — unchanged)
**Verdict:** PASS (34/34 steps, 3 scenario adaptations, 0 production-code commits)

The scenario's happy path works end-to-end. The observations below are NOT scenario failures — they are gaps between what the scenario file anticipated and what the v0.27.3 UI / APIs actually provide. Each proposal is P0/P1/P2/P3 and includes a concrete fix, verification command, and rationale.

---

## PROP-P1-001 — Scanner misses Codex/Gemini/OpenCode/Kiro plugin layouts (Config tab shows 0 plugins)

### Problem

After creating `scen006-codex-member` (Codex client, MEMBER title), the disk has:
- `~/agents/scen006-codex-member/.codex-plugin/plugin.json` (`ai-maestro-plugin-codex` v2.5.2)
- `~/agents/scen006-codex-member/.codex/installed-plugins/ai-maestro-plugin.json` (41 files, `clientType:"codex"`)
- `~/agents/scen006-codex-member/.agents/skills/*/SKILL.md` (converted skill tree)
- `~/agents/role-plugins/codex-roles-marketplace/ai-maestro-programmer-agent-codex/` (the converted role-plugin with `compatible-clients=["codex"]`)

Despite this, `GET /api/agents/<id>/local-config` returns:
```json
{
  "skills": [], "agents": [], "hooks": [], "rules": [], "commands": [],
  "mcpServers": [], "lspServers": [], "outputStyles": [],
  "plugins": [], "rolePlugin": null
}
```
and the Profile → Config tab displays `Skills 0 / Agents 0 / MCP Servers 0 / Output Styles 0 / Plugins 0` — falsely indicating nothing is installed.

### Root cause

`services/agent-local-config-service.ts::scanAgentLocalConfig(workingDirectory)` is hard-coded to read only Claude layouts:
- `<workdir>/.claude/settings.local.json`
- `<workdir>/.claude/settings.json`
- `<workdir>/.claude/plugins/cache/**`
- `<workdir>/.claude/agents/*.md`

It does not know about the `.codex/`, `.codex-plugin/`, `.agents/`, `.gemini/`, `.opencode/`, `.kiro/` layouts that the `ChangeClient` adapter-system produces for non-Claude targets. The function falls through with empty arrays.

### Proposed fix

1. In `services/agent-local-config-service.ts`, branch on the agent's `program` field (read from the registry) to dispatch to a per-client scanner:

```ts
export async function scanAgentLocalConfig(agent: Agent): Promise<AgentLocalConfig> {
  const dir = agent.workingDirectory;
  switch (agent.program) {
    case 'claude':
    case 'claude-code':
      return scanClaudeConfig(dir);
    case 'codex':
      return scanCodexConfig(dir);
    case 'gemini':
      return scanGeminiConfig(dir);
    case 'opencode':
      return scanOpenCodeConfig(dir);
    case 'kiro':
      return scanKiroConfig(dir);
    default:
      return emptyConfig(dir);
  }
}
```

2. Implement `scanCodexConfig(dir)` to read:
   - `<dir>/.codex-plugin/plugin.json` → main-client plugin
   - `<dir>/.codex/installed-plugins/*.json` → per-plugin manifest with `paths[]` and `clientType`
   - Walk the listed paths under `<dir>/.agents/**` to populate `skills[]`, `agents[]`, `commands[]`, `mcpServers[]`, `hooks[]`, `rules[]`, `outputStyles[]`.
3. Update the `AgentLocalConfig` type (if needed) to carry `rolePlugin` when the agent's `rolePlugin` field in the registry resolves to an entry at `~/agents/role-plugins/<client>-roles-marketplace/`.
4. The React side (`hooks/useAgentLocalConfig.ts`, `components/agent-profile/*`) does not need changes — it just needs non-empty arrays from the API.

### Verification command

```bash
# Before fix: expect empty arrays
curl -s http://localhost:23000/api/agents/<codex-id>/local-config -H 'Cookie: aim_session=…' | jq '.plugins, .skills, .rolePlugin'
# [], [], null

# After fix: expect populated arrays
curl -s http://localhost:23000/api/agents/<codex-id>/local-config -H 'Cookie: aim_session=…' | jq '.plugins, .skills, .rolePlugin'
# ["ai-maestro-plugin-codex"], ["amp-send","amp-inbox",…], {"name":"ai-maestro-programmer-agent-codex",…}
```

### Priority rationale

P1. The Config tab is a primary UX surface for verifying agent state. Silently reporting "0 plugins" for the entire non-Claude ecosystem (Codex, Gemini, OpenCode, Kiro) gaslights users and hides real install problems. It does NOT break the conversion pipeline itself — plugins do convert and install correctly — but the UI lies about their presence. Not a blocker for agent functionality, but critical for observability and user trust.

### Files to edit

- `services/agent-local-config-service.ts` (+ new per-client scanner functions)
- `hooks/useAgentLocalConfig.ts` (read-only — may need a type hint)
- `types/agent-local-config.ts` (if `rolePlugin` field shape changes)
- Tests: `services/__tests__/agent-local-config-service.test.ts` (add Codex fixture)

---

## PROP-P1-002 — Add "Leave team" option to the Reassign dropdown in Profile panel

### Problem

In the Profile → Overview tab, the `Team:` row shows a "Reassign" button. Clicking it opens an inline dropdown listing OTHER teams the agent could move to, but there is no option to leave the team entirely (go to AUTONOMOUS). The only UI path to remove an agent from a team is the hover-revealed trash icon on the team-dashboard page (`/teams/<id>`). On mobile/tablet this icon is unreachable (no hover).

### Root cause

`components/agent-profile/TeamRow.tsx` (or the equivalent; actual file name to be verified) renders `teams.filter(t => t.id !== agent.teamId).map(...)` for the dropdown. It never inserts an "AUTONOMOUS / No team" sentinel.

### Proposed fix

1. Prepend an entry `{ id: null, label: 'Leave team (AUTONOMOUS)', destructive: true }` to the dropdown array.
2. On click, call the existing `removeAgentFromTeam(agentId, teamId)` service (the same one the team-dashboard trash icon calls).
3. Visually separate with a horizontal rule; style destructively (text-red-400 hover:bg-red-900/30 to match the trash icon).

### Verification command

```bash
# Behavioral test:
# 1. Open Profile panel for a MEMBER agent on a team
# 2. Click "Reassign"
# 3. Confirm dropdown has "Leave team (AUTONOMOUS)" as the first/separated entry
# 4. Click it → confirm backend removes agent from team (agentIds no longer contains it, title:null)
```

### Priority rationale

P1. Blocks the canonical user flow for a common task (remove MEMBER from team) on any device without hover. The team-dashboard hover icon is objectively a discoverability failure — Fitts's Law says "an invisible icon on hover requires the user to know where it is before they can see it". Should be paired with PROP-P2-001 if we also redesign that icon to be always-visible.

### Files to edit

- `components/agent-profile/TeamRow.tsx` (or `components/agent-profile/OverviewTab.tsx`)
- Tests: `components/agent-profile/__tests__/TeamRow.test.tsx`

---

## PROP-P2-001 — Add "Delete Agents Too" checkbox to the `/teams` page DeleteTeam dialog

### Problem

The 2nd Delete Team dialog ("Delete Team Agents?") has:
- A governance-password input
- A single "Delete Team" button
- Copy: "Do you want to delete also all the agents belonging to the team? (Not deleting them will leave them as AUTONOMOUS titled agents)"
- Copy: "Agents will be reverted to AUTONOMOUS and hibernated."

The copy asks a question but provides no toggle — the button always invokes the "Keep Agents" path. The backend (`DELETE /api/teams/[id]`) supports `deleteAgents=true` + `alsoDeleteFolder=true` query parameters, but the UI never sends them.

### Root cause

`app/teams/page.tsx::handleDelete()` (post-SCEN-003 fix c6c39958 / PR #???) sends `DELETE /api/teams/<id>` with only `?password=...` or no query string. No client-side state holds a "delete agents too" boolean.

### Proposed fix

1. In the `handleDelete` modal state, add `deleteAgents: boolean, deleteAgentFolders: boolean` (default both false).
2. Insert two checkboxes into the 2nd dialog:
   - [ ] Delete all team agents (not just revert them to AUTONOMOUS)
   - [ ] Also delete each agent's working folder (only visible when the first is checked)
3. On submit, include `?deleteAgents=${deleteAgents}&alsoDeleteFolder=${deleteAgentFolders}` in the DELETE URL.
4. Show a red confirmation banner when `deleteAgents=true` listing the agents that will be deleted (count + names), matching the tone of the per-agent Delete dialog.

### Verification command

```bash
# UI test:
# 1. Create a test team with 2 agents (1 COS + 1 MEMBER)
# 2. Delete team via /teams → check "Delete all team agents"
# 3. Confirm both agents are removed from registry (not just reverted to AUTONOMOUS)
# 4. Confirm folders are gone if also-delete-folder was checked
```

### Priority rationale

P2. Scenario files SCEN-002, SCEN-005, SCEN-006 all assume this checkbox exists — they have been accumulating MEMORY notes about the adaptation for months. Adding the checkbox closes the scenario<->UI mismatch and reduces the "orphan COS after team delete" cleanup burden. Not P1 because a workaround exists (delete team, then delete orphan agents manually), but it's been a consistent tax on every scenario run.

### Files to edit

- `app/teams/page.tsx` (dialog state + query string)
- Tests: `app/teams/__tests__/page.test.tsx` (if present)

---

## PROP-P2-002 — Sidebar "Create Team" form should allow 0 selected agents (auto-COS path)

### Problem

The sidebar-embedded Create Team form's submit button is disabled until at least one agent is selected. For the common case of creating an empty team that will be populated by an auto-COS and later invited MEMBERs, the user must navigate to the full `/teams` page wizard.

### Root cause

`components/sidebar/TeamListView.tsx` (the small embedded Create Team form) validates `agentIds.length >= 1` before enabling Submit. It predates the auto-COS feature.

### Proposed fix

1. Drop the `agentIds.length >= 1` check from the sidebar form validator.
2. Add a checkbox "Auto-create Chief-of-Staff" (default true) matching the wizard's Team Roles step.
3. POST to the same `/api/teams/create-with-project` endpoint with `autoCreateCos: true` when no agents are selected.
4. Show the COS-picker radio only when one of the selected agents is currently AUTONOMOUS (same logic as the wizard Team Roles step).

### Verification command

```bash
# UI test:
# 1. Click Teams tab in sidebar
# 2. Click Create Team
# 3. Fill name only, governance password, leave agent list empty
# 4. Click Submit → should succeed, COS auto-created
```

### Priority rationale

P2. User has two equivalent UI paths to create a team; one of them silently refuses a common case. Not P1 because the `/teams` wizard works, but consistency matters — a user who learned the sidebar form once will be surprised every time they try to auto-COS.

### Files to edit

- `components/sidebar/TeamListView.tsx`
- Tests: `components/sidebar/__tests__/TeamListView.test.tsx`

---

## PROP-P2-003 — Scenario file should acknowledge the 3 consistently-recurring UI adaptations

### Problem

SCEN-006.scen.md v3.0 assumes:
- S014: MANAGER agent can be prompted via chat to run `aimaestro-agent.sh wake`. In practice this requires a booting MANAGER Claude Code session, which is outside the test's real goal (governance gate verification).
- S021-S022: The UI will "forbid" MEMBER from self-modifying its title. In practice the UI is for the HUMAN USER and always opens the dialog; the RBAC check is at the API layer (401 without proper auth).
- S023: A "Leave team" button exists on the Profile panel. v0.27.3 exposes the remove path only on the team dashboard (hover-revealed trash icon) — see PROP-P1-002.

Future runs will keep discovering these adaptations. Each run's MEMORY.md has to be updated.

### Proposed fix

Either:

**Option A (fastest):** Update SCEN-006.scen.md to v4.0:
- S014: rewrite to have the user directly wake the COS via "Start Session" (the scenario's real intent is to verify the COS session can be started, not to test agent-to-agent messaging).
- S021: rewrite to use the direct API probe (`fetch('/api/agents/<id>/title', { method:'PATCH', headers:{'X-Agent-Id':'<id>'} })` → expect 401) instead of the UI click, since the UI click always opens the dialog for the user. Keep the UI click as a PHOTOSTORY step but do not claim it "restricts" anything.
- S022: rewrite to remove the "MEMBER cannot access MANAGER's Danger Zone" claim — the UI is for the user, and the server-side protection is sudo-token + session cookie, not UI-hiding.
- S023: change from "click Leave team in Profile" to "hover over agent row on team dashboard, click red trash icon". Or wait for PROP-P1-002 and say "click Reassign → Leave team" once that ships.

**Option B (more work but better):** Implement PROP-P1-002 first (adds Leave team to Profile dropdown), then keep S023 text but update v4.0 to match the new path.

### Verification command

```bash
# Re-run SCEN-006 after scenario file update; should land at PASS with 0 adaptations logged.
./.claude/skills/run-scenario-test/run.sh 6
```

### Priority rationale

P2. Scenario file is the contract between scenario authors and runners. Every run that has to adapt the script is a signal the contract is stale. Cheap to fix once, saves runner time on every subsequent run. Not P1 because all adaptations are currently harmless and consistent across runs.

### Files to edit

- `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md` (bump version to 4.0, update S014/S021/S022/S023)
- `.claude/agent-memory/scenario-runner/MEMORY.md` (add a "Re-validated 2026-04-21 — SCEN-006 v4.0 zero-adaptation" entry)

---

## PROP-P3-001 — Mirror the R9.8 "no MANAGER" banner to the `/teams` page

### Problem

When `governance.hasManager === false`:
- Sidebar Teams tab: banner displayed + Create Team button disabled (correct).
- `/teams` page: NO banner; Create Team button is enabled; per-team "Delete team" icons active; per-team "Edit team" icons active.

Clicking Create Team on `/teams` still opens the wizard (the wizard itself doesn't enforce the R9.8 gate at UI level — it relies on the server rejecting). Clicking Delete Team on an existing (`blocked:true`) team also works because team-deletion is allowed without MANAGER.

### Root cause

`app/teams/page.tsx` does not read `governance.hasManager` and does not render the blocking banner. It predates R9.8.

### Proposed fix

1. `app/teams/page.tsx` fetches `/api/governance` on mount.
2. If `hasManager === false`, render the same amber banner the sidebar shows: "No MANAGER on this host. New teams would be blocked immediately (R9.8). Assign a MANAGER first via an agent's Title Assignment Dialog."
3. Disable the top "Create Team" button (grey it out with tooltip "Requires MANAGER"). Per-team actions (Edit, Delete) stay enabled — they don't require MANAGER.

### Verification command

```bash
# UI test:
# 1. Remove MANAGER from the system (PATCH agent title → AUTONOMOUS)
# 2. Navigate to /teams
# 3. Confirm the banner is visible and Create Team is disabled
# 4. Assign MANAGER
# 5. Confirm banner disappears and Create Team is enabled
```

### Priority rationale

P3. UX consistency only — no functional bug (server rejects without MANAGER either way). Low-severity polish.

### Files to edit

- `app/teams/page.tsx`
- Tests: `app/teams/__tests__/page.test.tsx` (if present)

---

## PROP-P3-002 — Emit per-client plugin-installation receipts for tester/runner scripts

### Problem

SCEN-006 and future multi-client scenarios need to verify "the Codex plugin was installed for this agent" without scanning the filesystem. Currently the only way is:
1. Read `~/agents/<agent>/.codex-plugin/plugin.json` directly (Rule 6 edge case — reads are allowed)
2. Read `~/agents/<agent>/.codex/installed-plugins/*.json`
3. Use `find`/`ls` on the role-plugins marketplace

These are all reads (Rule 6 OK), but they bypass the dashboard's own abstractions and are brittle across client layouts.

### Proposed fix

Add an optional field to `GET /api/agents/<id>` response:

```ts
{
  ...,
  "localConfig": {
    "program": "codex",
    "corePlugin": "ai-maestro-plugin-codex",
    "rolePlugin": "ai-maestro-programmer-agent-codex",
    "installedPluginCount": 1,
    "convertedFromClaude": true
  }
}
```

Populated from the scanner (PROP-P1-001) so it's just a denormalized view. This gives scenario runners a single API probe for "is this agent correctly set up?" without reading the filesystem.

### Verification command

```bash
curl -s http://localhost:23000/api/agents/<codex-id> -H 'Cookie: aim_session=…' | jq '.agent.localConfig'
# { program: "codex", corePlugin: "ai-maestro-plugin-codex", rolePlugin: "ai-maestro-programmer-agent-codex", installedPluginCount: 1, convertedFromClaude: true }
```

### Priority rationale

P3. Nice-to-have — lifts the runner out of the filesystem dependency, enables cleaner test asserts. Depends on PROP-P1-001 landing first.

### Files to edit

- `app/api/agents/[id]/route.ts` (extend GET response)
- `services/agent-local-config-service.ts` (add `summarize(agent)` helper)
- `lib/agent-registry.ts` (type extension)

---

## Summary table

| ID | Severity | Area | Effort | Blocks scenarios? |
|---|---|---|---|---|
| PROP-P1-001 | P1 | Plugin scanner | M (1-2 days) | Yes — Codex/Gemini/OpenCode/Kiro scenarios can't verify plugin state via UI |
| PROP-P1-002 | P1 | Profile UI | S (2-3 hrs) | Yes — SCEN-006 S023 and mobile-parity scenarios |
| PROP-P2-001 | P2 | Teams UI | S (3-4 hrs) | No — workaround exists |
| PROP-P2-002 | P2 | Sidebar UI | XS (1 hr) | No — `/teams` wizard works |
| PROP-P2-003 | P2 | Scenario authoring | XS (1 hr edit) | Only cosmetic |
| PROP-P3-001 | P3 | Teams UI | XS (1 hr) | No |
| PROP-P3-002 | P3 | API + runner | S (half day) | No — Rule 6 FS reads work |

## Recommendation

Implement **PROP-P1-001** (scanner) + **PROP-P1-002** (Leave team) together — they unlock multi-client scenario coverage and fix the single-most-common "I can't find how to leave a team" UX complaint. After they land, update SCEN-006 to v4.0 per **PROP-P2-003** to clean the scenario<->UI contract, and re-run.

PROP-P2-001 (Delete Agents Too) is worth doing in the same sprint because it has been recurring across SCEN-001/002/005/006 MEMORY for ~7 runs.
