---
scenario: SCEN-007 Manager Gate Team Lifecycle (Mixed Clients)
run_id: 20260421T020538Z
commit_start: e1f2b44a
source_report: reports/scenarios-runner/SCEN-007_20260421T020538Z.report.md
---

# 11th-HOUR Analysis: SCEN-007 Post-Run Improvement Proposals

This document is the primary deliverable of SCEN-007. It analyzes every
discrepancy, bug, and friction point observed in the scenario run and
proposes concrete, priority-ranked improvements.

## Priority Key

- **P0** — Blocker: violates a governance rule (R9.13, R4.7, R6) or leaves
  the system in a corrupt state. Must be fixed before next run of this scenario.
- **P1** — Important: breaks scenario authoring expectations or creates
  significant user/test-runner friction. Should be fixed in the next sprint.
- **P2** — Observable: known quirk that doesn't block use but degrades UX.
  Fix when touched.
- **P3** — Polish: nice-to-have documentation or wording updates.

---

## P0 Proposals (Critical — Fix Before Re-run)

### PROP-P0-001: Fix Codex role-plugin silent-skip in ChangeTitle pipeline

**Problem statement:** When a Codex agent is created with a MEMBER title (or
has its title changed to ARCHITECT/ORCHESTRATOR/INTEGRATOR via the UI), the
core plugin (`ai-maestro-plugin-codex`) is installed correctly, but the
ROLE-PLUGIN (e.g. `ai-maestro-programmer-agent-codex`) is silently skipped.

**Evidence from this run (S014, S019):**
```
~/agents/scen7-codex-member/.codex-plugin/plugin.json    → name=ai-maestro-plugin-codex  (core only)
~/agents/scen7-codex-member/.codex/installed-plugins/    → [ai-maestro-plugin.json]       (core only)
~/agents/scen7-codex-member/.agents/agents/              → DOES NOT EXIST                  (no role-plugin)
~/agents/role-plugins/codex-roles-marketplace/           → [ai-maestro-programmer-agent-codex]
                                                          (stale from 2026-04-19; no arch-codex created)
```

Title was registry-set to `architect` but no `ai-maestro-architect-agent-codex`
was ever created/installed. This is a direct **R9.13 violation** (every agent
MUST have exactly one role-plugin matching its title).

**Root cause hypothesis:**
The `ChangeTitle()` pipeline in `services/element-management-service.ts`
has Gates 15-16 that auto-install/-swap role-plugins based on
`TITLE_PLUGIN_MAP`. For a Codex target client:
1. Gate 15 should look up: "member + codex" → `ai-maestro-programmer-agent-codex`
2. Gate 16 should call `convertAndStorePlugin(name, 'claude', ['codex'])`
   if no native Codex version exists, then install it.

One of three failure modes is likely:
- **(a) `getCompatiblePluginsForTitle('member', 'codex')` returns an empty list** because the title-plugin map doesn't have per-client fallbacks for non-Claude titles, so no conversion is triggered.
- **(b) The compat lookup returns the Claude name** (e.g. `ai-maestro-programmer-agent`) and Gate 16 tries to install it into a Codex cache, fails silently.
- **(c) `convertAndStorePlugin` is called but fails at the emitter stage** and the error is swallowed.

**Proposed fix (3 redundant checks):**

1. **Primary fix — add explicit per-client title-plugin mapping in
   `lib/ecosystem-constants.ts`:**
   ```ts
   export const TITLE_PLUGIN_MAP_CODEX = {
     member: 'ai-maestro-programmer-agent-codex',
     architect: 'ai-maestro-architect-agent-codex',
     orchestrator: 'ai-maestro-orchestrator-agent-codex',
     integrator: 'ai-maestro-integrator-agent-codex',
     'chief-of-staff': 'ai-maestro-chief-of-staff-codex',
     // etc
   } as const
   ```

2. **Secondary fix — Gate 15 fallback:** if `getCompatiblePluginsForTitle(title, client)` returns empty AND `client !== 'claude'`, it should:
   - Look up the Claude default via TITLE_PLUGIN_MAP
   - Call `convertAndStorePlugin(claudeName, 'claude', [targetClient])`
   - Retry `getCompatiblePluginsForTitle(title, targetClient)`
   - Only fail if STILL no result

3. **Tertiary fix — ChangeTitle.Gate-Final verification:** after Gate 16
   install completes, verify that `.codex/installed-plugins/` (or equivalent
   for client) contains a manifest whose `name` matches the expected
   role-plugin. If not, rollback title change and return 500 with a clear
   error.

**Verification:**
```bash
# After fix, re-run SCEN-007 steps S014 and S019, then:
cat ~/agents/scen7-codex-member/.codex/installed-plugins/*.json | jq '.name'
# Expected: ["ai-maestro-plugin", "ai-maestro-programmer-agent-codex"]
# (or "ai-maestro-architect-agent-codex" after S019)

ls ~/agents/scen7-codex-member/.agents/agents/
# Expected: <role-plugin-main-agent>.md file
```

**Files:**
- `services/element-management-service.ts` (Gate 15-16 in ChangeTitle)
- `lib/ecosystem-constants.ts` (TITLE_PLUGIN_MAP per client)
- `services/plugin-storage-service.ts` (convertAndStorePlugin)

**Risk:** MEDIUM. The conversion pipeline already exists for Claude-side
tests. Adding Codex-target mapping should leverage the same emit paths.

---

### PROP-P0-002: Fix ChangeTeam silent failure at Gate-ChangeTitle (regression from SCEN-020)

**Problem statement:** Clicking "Remove from team" on a team-dashboard agent
row triggers `ChangeTeam(agentId, {team: null, ...})`. Internally ChangeTeam
calls `ChangeTitle(agentId, 'autonomous')` to revert the title. That inner
call fails silently with "authContext is mandatory for ChangeTitle (security
invariant)" because ChangeTeam doesn't thread its authContext through.

ChangeTeam only WARNs and continues. Result:
- `team.agentIds` is updated (agent removed from team)
- `agent.governanceTitle = null` (not "autonomous")
- `agent.team = "scen7-mixed-team"` (orphan pointer — team exists at this
  moment but will be deleted later, creating a stranded pointer)
- Role-plugin is uninstalled (plugin swap path worked)

**This is a regression**: SCEN-020 run (2026-04-14) reported the same
symptom and my prior MEMORY.md entry says "Fixes NOT YET applied (need
future session): 1. Add `authContext: AuthContext` (required, not
underscored) to ChangeTeam signature and thread it into both ChangeTitle
calls (line 2943 for leave team, line 2983 for add to team)." The fix
was never applied. 6+ months later, scenarios still hit it.

**Evidence from this run (S023, S025):**
```
# After "Remove from team" click on team dashboard:
cat ~/.aimaestro/agents/registry.json | jq '.[] | select(.name=="scen7-codex-member") | {title: .governanceTitle, team: .team}'
{
  "title": null,
  "team": "scen7-mixed-team"
}
```

**Proposed fix:**

In `services/element-management-service.ts`:

1. **Make `authContext` required** on `ChangeTeam`:
   ```ts
   async function ChangeTeam(
     agentId: string,
     desired: { team: string | null; /* ... */ },
     authContext: AuthContext  // REMOVE underscore prefix, remove optional marker
   ): Promise<ChangeResult>
   ```

2. **Thread `authContext` into BOTH `ChangeTitle` calls** at (current) lines
   2943 (leave-team path) and 2983 (add-to-team path):
   ```ts
   await ChangeTitle(agentId, effectiveRole, { authContext })
   ```

3. **Propagate errors** instead of WARN-and-continue:
   ```ts
   const titleResult = await ChangeTitle(agentId, effectiveRole, { authContext })
   if (!titleResult.success) {
     // Rollback team change
     await restoreTeamAgentIds(team.id, originalAgentIds)
     return { success: false, error: `ChangeTeam: inner ChangeTitle failed: ${titleResult.error}` }
   }
   ```

4. **Update all callers** (API routes: `PATCH /api/agents/[id]`,
   `PUT /api/teams/[id]`, team-dashboard trash icon, Profile → Reassign)
   to pass `authContext` from the request's AuthContext.

**Verification:**
```bash
# After fix, re-run S023:
# Remove codex-member from team via team-dashboard trash icon.
cat ~/.aimaestro/agents/registry.json | jq '.[] | select(.name=="scen7-codex-member") | {title: .governanceTitle, team: .team}'
# Expected:
# {"title": "autonomous", "team": null}
```

**Files:**
- `services/element-management-service.ts` — ChangeTeam signature + threading
- `app/api/teams/[id]/route.ts` — PUT handler passes authContext to ChangeTeam
- `app/api/agents/[id]/route.ts` — PATCH handler passes authContext when team field changes
- `components/team-meeting/MeetingSidebar.tsx` or similar — trash-icon handler already calls API with auth, so client-side change is minimal

**Risk:** LOW-MEDIUM. The fix is mechanical type-system enforcement. The
orphan state may require a one-time migration script to fix existing agents
with `title=null` (there are likely many from prior runs in registry).

**Migration script needed:**
```ts
// scripts/fix-title-null-agents.ts
for (const agent of registry.agents) {
  if (agent.governanceTitle === null) {
    // Check if team still exists; if not, clear team field too
    if (agent.team && !teams.find(t => t.name === agent.team)) {
      agent.team = ''
    }
    agent.governanceTitle = 'autonomous'
  }
}
```

---

## P1 Proposals (Important — Fix in Next Sprint)

### PROP-P1-001: Fix `scanAgentLocalConfig` to report all enabled plugins

**Problem statement:** `GET /api/agents/{id}/local-config` returns
`plugins: []` for fresh COS and Codex agents even though:
- `settings.local.json` has the plugin enabled (Claude agents)
- `.codex-plugin/plugin.json` + `.codex/installed-plugins/` exist (Codex agents)
- The same scanner DOES detect 53 skills + 10 agents + 4 hooks from the plugin's
  cache contents

This is a pre-existing bug from SCEN-020/SCEN-021 (2026-04-14). My MEMORY
notes: "Scanner filters out entries where `~/.claude/plugins/cache/<marketplace>/<plugin>/` doesn't exist."

For the COS case, the plugin IS in the cache:
```
~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/
```
…yet `scanAgentLocalConfig()` returns `plugins: []`. The filter is broken
or the detection signal is different for role-plugins vs core.

**Proposed fix:**

In `services/agent-local-config-service.ts` (`scanAgentLocalConfig()`):

1. **Claude path:** Read `agent/.claude/settings.local.json` `enabledPlugins`
   directly. Every key that's `true` is an installed plugin. Don't filter
   by cache presence — report ALL enabled plugins, and include a `status`
   field (`"installed" | "missing-from-cache" | "unknown"`) so the UI can
   distinguish phantom entries.

2. **Codex path:** Read `agent/.codex/installed-plugins/*.json`. Every
   `name` field there is an installed plugin. Report them similarly with
   a status.

3. **Normalize output:** Both clients should return the same shape:
   ```ts
   plugins: [
     {
       name: string,
       marketplace: string,
       clientType: 'claude' | 'codex',
       enabled: boolean,
       status: 'installed' | 'missing-from-cache' | 'unknown',
       source: 'settings.local.json' | 'installed-plugins/',
     }
   ]
   ```

**Verification:**
```bash
curl -b cookies.txt http://localhost:23000/api/agents/<cos-id>/local-config | jq '.plugins'
# Expected for a working COS:
# [{"name": "ai-maestro-chief-of-staff", "marketplace": "ai-maestro-plugins", "enabled": true, "status": "installed"}]
```

**Files:**
- `services/agent-local-config-service.ts`
- `app/api/agents/[id]/local-config/route.ts`
- `components/agent-profile/ConfigTab.tsx` — render the `status` field so
  phantom entries show a warning badge

**Risk:** LOW. Observability fix. Does not change install/uninstall behavior.

---

### PROP-P1-002: Automated Codex role-plugin conversion on first need

**Problem statement:** For SCEN-007 to work end-to-end, the role-plugin source
folders need to exist at conversion time:
- `~/agents/role-plugins/codex-roles-marketplace/ai-maestro-programmer-agent-codex/` (MEMBER)
- `~/agents/role-plugins/codex-roles-marketplace/ai-maestro-architect-agent-codex/` (ARCHITECT)
- `~/agents/role-plugins/codex-roles-marketplace/ai-maestro-orchestrator-agent-codex/` (ORCHESTRATOR)
- etc.

Currently only `ai-maestro-programmer-agent-codex` exists (from a one-off
creation 2026-04-19). If Codex ARCHITECT/ORCHESTRATOR is requested, the
conversion has to happen JIT — and per PROP-P0-001 it currently doesn't.

**Proposed fix:**

Add a startup or first-request warm-up task that triggers
`convertAndStorePlugin(claudeName, 'claude', ['codex', 'gemini', 'opencode', 'kiro'])`
for all 8 predefined role-plugins. This is a ~5-minute one-time cost,
cached forever, and eliminates the JIT conversion failure path.

**Alternative:** Add an admin UI under Settings → Plugins that shows
"Conversion Status" per client, with a "Convert Now" button to pre-warm.

**Files:**
- New: `scripts/prewarm-role-plugin-conversions.ts`
- Optional: `app/settings/plugins/ConversionStatus.tsx`

**Risk:** LOW. All automation.

---

### PROP-P1-003: Auto-COS agent sidebar label should fall back to name, not persona, for automation

**Problem statement:** Auto-COS agents have a random persona-name label
(e.g., "Malakai", "Jairus", "Zaire") but their agent.name is deterministic
(`cos-scen7-mixed-team`). The sidebar shows the persona (label), not the
name. Scenario automation that searches sidebar by name fails.

**This is especially dangerous for Rule 0 safety** — I noted in MEMORY that
the blacklist check depends on name prefix matching. If auto-generated
personas ever collide with real user agent names, safety could be
compromised.

**Proposed fix:**

In `components/SessionList.tsx` (or sidebar rendering):
- Show **both** the persona (primary) AND the agent name (secondary, smaller font)
- Make both searchable via Ctrl+F / agent filter
- Add a `data-agent-name="<name>"` attribute on the row for automation to target

Alternative: auto-COS agents should have their persona label match the name
exactly (disable randomization for auto-spawned COS).

**Files:**
- `components/SessionList.tsx`
- `services/element-management-service.ts` — auto-COS spawn: set `label = name` (or add a flag)

**Risk:** MEDIUM-LOW. UI regression risk only.

---

## P2 Proposals (Medium — Fix When Touched)

### PROP-P2-001: Update scenario SCEN-007 v2.0 → v3.0 for current UI reality

**Problem statement:** The scenario file embeds assumptions that are no longer
true in v0.27.3+:

| Step | Scenario says | Reality |
|------|--------------|---------|
| S010 | "Teams tab → Create Team → `scen7-mixed-team` → submit" | Dialog requires selecting at least 1 agent; can't create empty team |
| S021 | "Task created in Backlog" | Blocked: "team has no GitHub Project linked" |
| S023 | "Profile → Leave team on `scen7-codex-member`" | No such button. Use team-dashboard hover → trash icon |
| S024 | "check 'Delete Team Agents Too'" | No such checkbox. Dialog only lets you Keep Agents (default) |
| S025 | "All AUTONOMOUS, no plugins" | MANAGER (host-wide) survives; team-level titles revert |
| CLEANUP order | Suggests purging cemetery | Hard-delete (folder checkbox) skips cemetery — no-op |

**Proposed fix:** Rewrite the scenario file as SCEN-007 v3.0 with:
- Team creation step includes selecting MANAGER as seed member (acknowledged adaptation)
- Kanban section marked SKIP with explicit "Requires GitHub project link (added 2026-03-27)"
- S023-S024 use the correct UI paths
- S025 expects MANAGER to be preserved and team-level titles to revert (clarifies which agents become AUTONOMOUS)
- Cleanup phase acknowledges hard-delete bypasses cemetery

**Files:**
- `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md`

**Risk:** NONE. Scenario authoring update only.

---

### PROP-P2-002: Add `authContext` requirement / contract check to ChangeTeam/ChangeTitle at compile time

**Problem statement:** PROP-P0-002 removes the `_authContext?` underscore
prefix. But nothing prevents a developer from re-introducing it. A TypeScript
type-level guard could catch this at compile time.

**Proposed fix:** Add a mandatory `AuthContext` branded type that requires
explicit construction, e.g.:
```ts
type AuthContext = {
  readonly __brand: 'AuthContext'
  readonly userId?: string
  readonly agentId?: string
  // ...
}

function AuthContext(params: Omit<AuthContext, '__brand'>): AuthContext {
  return Object.freeze({ ...params, __brand: 'AuthContext' as const })
}
```

This prevents implicit `{}` or `undefined` from being passed.

**Files:**
- `lib/auth-context.ts` (new or existing)
- All callers of ChangeTitle / ChangeTeam

**Risk:** LOW.

---

### PROP-P2-003: Deep-lint scenario files against current UI semantics

**Problem statement:** Many scenarios have stale assertions (Team Create
empty dialog, Kanban without GitHub, etc.). These are discovered run-by-run
at significant cost.

**Proposed fix:** Create a lint tool `scripts/scenario-lint.sh` that:
- Reads each `SCEN-NNN_*.scen.md`
- Cross-references against a YAML file of "known UI realities" (maintained manually per version)
- Flags outdated steps with line references

This isn't fully automatable (some assertions need human judgment), but
half the drift could be caught automatically.

**Files:**
- New: `scripts/scenario-lint.sh`
- New: `tests/scenarios/KNOWN_REALITIES.yaml`

**Risk:** LOW.

---

## P3 Proposals (Polish)

### PROP-P3-001: Better Rule-0 audit logging at server startup

**Problem statement:** Before SCEN-007 ran, I verified via API that 17 user
agents exist, all outside `~/agents/` except for the expected ones. This
manual audit is brittle.

**Proposed fix:** Server startup emits a one-line summary to console:
```
[SAFETY] 17 agents found. 10 under ~/agents/ (scenario-eligible), 7 outside (user-real, blacklist).
```

Plus a `/api/safety/audit` endpoint that returns the same breakdown for
programmatic verification.

**Risk:** NONE.

---

### PROP-P3-002: Button "Confirm" in DeleteAgent dialog should not be affected by Playwright's "outside viewport" rejection

**Problem statement:** During the DeleteAgent sudo modal handling and also
in S019's title Confirm, page.click() sometimes reports "element is outside
of the viewport" despite being visible. Workaround via `button.click()` in
page.evaluate bypasses the check but is clunky.

**Proposed fix:** Add `position: sticky` or `margin-bottom` to the dialog
footer so the Confirm button is always comfortably within the viewport.

Alternative (cheaper): update `aim-helpers.sh` to always use JS-dispatched
clicks for Confirm buttons, documented as the preferred path.

**Files:**
- `components/agents/DeleteAgentDialog.tsx` (UI fix)
- `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` (helper fix)

**Risk:** NONE.

---

## Summary Table

| Proposal | Priority | Effort | Risk | Files |
|----------|----------|--------|------|-------|
| PROP-P0-001: Fix Codex role-plugin silent-skip | P0 | MEDIUM | MEDIUM | element-management-service, ecosystem-constants, plugin-storage-service |
| PROP-P0-002: Fix ChangeTeam silent failure (regression) | P0 | LOW | LOW | element-management-service, API routes |
| PROP-P1-001: Fix scanAgentLocalConfig plugins=[] | P1 | LOW | LOW | agent-local-config-service, ConfigTab |
| PROP-P1-002: Pre-warm Codex role-plugin conversions | P1 | LOW | LOW | scripts/prewarm, Settings UI |
| PROP-P1-003: Auto-COS sidebar label+name display | P1 | LOW | LOW-MED | SessionList |
| PROP-P2-001: SCEN-007 v3.0 rewrite | P2 | LOW | NONE | tests/scenarios/SCEN-007 |
| PROP-P2-002: Branded AuthContext type | P2 | MEDIUM | LOW | lib/auth-context + callers |
| PROP-P2-003: Scenario lint tool | P2 | MEDIUM | LOW | scripts/, tests/scenarios/ |
| PROP-P3-001: Rule-0 audit logging | P3 | LOW | NONE | server.mjs, new API |
| PROP-P3-002: DeleteAgent viewport + helper | P3 | LOW | NONE | DeleteAgentDialog, aim-helpers |

## Closing Note

The recurring nature of BUG-003 (ChangeTeam silent failure from SCEN-020, still
present 6+ months later) suggests the fix-and-forget workflow is allowing
critical regressions to slip. **Recommend a "recurring bug" badge in the
bug tracker** so recurring issues get extra code-review attention and a
scheduled re-verification pass in each sprint.
