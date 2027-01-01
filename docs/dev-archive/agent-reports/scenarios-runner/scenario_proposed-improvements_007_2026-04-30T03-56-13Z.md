---
scenario: SCEN-007 Manager Gate Team Lifecycle (Mixed Clients)
based_on_report: reports/scenarios-runner/SCEN-007_2026-04-30T03-56-13Z.report.md
generated_at: 2026-04-30T03:56:13Z
total_proposals: 9
p0: 2
p1: 4
p2: 2
p3: 1
---

# 11th-HOUR Improvement Proposals — SCEN-007 Run 4

This file is the **primary deliverable** of SCEN-007. The scenario itself produced PARTIAL verdict with 30/33 PASS, 1 PARTIAL, 2 SKIP. The deeper value is the analysis below — actionable proposals to harden the system.

## Categorization summary

| Priority | Count | Category |
|----------|-------|----------|
| P0 | 2 | Critical — UX-breaking missing functionality |
| P1 | 4 | High — User experience issues, confusing flows, performance bugs |
| P2 | 2 | Medium — Polish + scenario-test improvements |
| P3 | 1 | Low — Nice-to-have authoring improvements |

---

## P0-PROP-001: Add UI path to remove an agent from a team without deleting either

### Problem

Once a non-COS member agent is added to a team, there is **no UI mechanism** to remove that agent from the team while preserving the agent. The Title Assignment Dialog disables AUTONOMOUS with the tooltip "Remove this agent from its team first" — but no UI exists to do that. The team detail page shows agent rows with NO per-agent action buttons. The agent profile shows a "Reassign" button which only opens the same Title Dialog.

This is documented in S023 (PARTIAL): the scenario instruction "Profile -> Leave team on scen7-codex-member" cannot be executed because the UI doesn't expose this control.

### Root cause analysis

Looking at `components/agent-profile/OverviewTab.tsx` (or wherever the Team field renders), the "Reassign" button is the only team-related action. Looking at `components/teams/TeamDetailView.tsx`, agent rows are pure-display.

The pipeline `services/element-management-service.ts` has `ChangeTeam(agentId, desired)` which DOES support `desired={teamId: null}` (verified via in-page PATCH /api/agents/:id with `{teamId: null}` returning 200). The pipeline works; the UI button doesn't exist.

### Concrete fix

**Option A (preferred): Add "Remove from team" button to Agent Profile**

File: `components/agent-profile/OverviewTab.tsx` (or equivalent)

Below the "Reassign" button, when the agent has a non-null teamId AND governance title is not chief-of-staff:

```tsx
<button
  onClick={async () => {
    const ok = window.confirm(`Remove ${agent.label} from "${team.name}"?`)
    if (!ok) return
    const sudoToken = await acquireSudoToken()  // existing util
    await fetch(`/api/agents/${agent.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Sudo-Token': sudoToken },
      body: JSON.stringify({ teamId: null })
    })
    // Title will auto-revert to AUTONOMOUS via ChangeTeam pipeline (R11.5)
  }}
  className="px-3 py-1 text-xs rounded-lg border border-red-700 hover:bg-red-900/30 text-red-400"
  disabled={agent.governanceTitle === 'chief-of-staff'}
>
  Remove from team
</button>
```

**Option B: Per-agent kebab menu on Team Detail Page**

File: `components/teams/TeamDetailView.tsx` agent rows

Add a kebab menu (⋮) on hover that shows {Move to other team, Remove from team, Make Chief-of-Staff}.

### Verification

- New scenario step: navigate to a member agent's profile while in a team, click "Remove from team", confirm dialog, verify API state shows agent.teamId=null and governance auto-reverted to AUTONOMOUS.
- SCEN-007 S023 should PASS instead of PARTIAL.

### Priority rationale

P0 because: (a) UX dead-end where the system actively asks the user to "remove from team first" but provides no path, (b) blocks legitimate team rebalancing without destructive ops (delete agent or delete team), (c) the underlying API works — only UI is missing.

---

## P0-PROP-002: Wizard "Loading teams..." stalls indefinitely under certain server conditions

### Problem

When opening the Agent Creation Wizard while another agent's PTY is being evicted (default agent in this run), the Step 3 team-selection screen shows "Loading teams..." spinner indefinitely. Even though `/api/teams` returns 200 in 31ms, the wizard's React state never updates. Other in-page evaluates also hang. Page becomes unresponsive.

### Root cause analysis

In SCEN-007 the issue resolved only after `pm2 restart ai-maestro`. Server logs showed:
- `GET /api/agents/<defaultId> 200 in 16436ms` (16 seconds)
- `GET /api/sessions-browser/agents/<defaultId>/sessions 200 in 36991ms` (37 seconds)

These slow responses are because the agent's tmux PTY is being killed and the API endpoints synchronously query tmux. While the page is waiting for those, other `useEffect` hooks (including the wizard's `useEffect(step==='team')`) are queued waiting for the previous fetch to complete (browser fetch concurrency limit?).

Likely culprit: a `useEffect` somewhere up the React tree (probably `useAgents` hook based on the "[useAgents] Failed to fetch from mac.lan (same-origin): AbortError" console error seen during the run) is starting a fetch that blocks the page's network queue. When the user opens the wizard, the wizard's fetch can't get a slot until the slow one returns or aborts.

### Concrete fix

**Step 1**: In `app/api/sessions-browser/agents/[id]/sessions/route.ts`, do not block on tmux ops that may take >5s. Add a 5s timeout with fallback to last-known-state from the sessions cache.

**Step 2**: In `components/AgentCreationWizard.tsx` line 213, add an AbortController to the team-load effect with a 10s timeout:

```tsx
useEffect(() => {
  if (step !== 'team') return
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 10000)
  setTeamsLoading(true)
  fetch('/api/teams', { signal: ctrl.signal })
    .then(r => r.ok ? r.json() : { teams: [] })
    .then(data => setTeams(Array.isArray(data.teams) ? data.teams : []))
    .catch(() => setTeams([]))
    .finally(() => {
      clearTimeout(t)
      setTeamsLoading(false)
    })
  return () => { clearTimeout(t); ctrl.abort() }
}, [step])
```

**Step 3**: Show "Could not load teams. Click to retry." when teams=[] AND teamsLoading=false AND a load was attempted.

### Verification

- Trigger an agent eviction (kill its tmux session externally), then immediately open the Wizard. Step 3 should either load teams quickly OR show retry button within 10s. No infinite spinner.
- Add E2E test: mock the `/api/teams` endpoint to delay 30s and verify the spinner times out after 10s with a retry option.

### Priority rationale

P0 because: (a) blocks legitimate user creating new agents whenever an eviction is in progress, (b) the failure is silent and indefinite (no error message, no timeout), (c) caused 600s watchdog stall in run 3 of SCEN-007 according to retry instructions.

---

## P1-PROP-001: Sidebar Create Team form requires ≥1 agent — full /teams wizard supports auto-COS-only path

### Problem

The sidebar's Teams tab "Create Team" form requires at least 1 agent to be selected before submission ("No agents available" empty state, blocked submit). The /teams page's full wizard supports auto-COS-only creation (4 steps: Info, Repos, Project, Roles + Confirm) where the COS is auto-spawned by the system.

This forces users who want to create a team-with-auto-COS to navigate to /teams page instead of using the more obvious sidebar Create Team button.

### Root cause analysis

Two separate Create Team UIs exist:
- `components/sidebar/TeamListView.tsx` Create Team form: requires ≥1 agent
- `app/teams/page.tsx` Create Team wizard: supports auto-COS

The sidebar form was designed for the older "team with explicit member selection" flow. The full wizard was added for the "team with auto-COS + auto-Orchestrator" flow.

### Concrete fix

Make sidebar Create Team UX consistent with /teams wizard:
- Either redirect to /teams full wizard from the sidebar button
- Or update sidebar form to support auto-COS path (add "Auto-create COS" radio button in agent selector, allow zero member agents).

### Verification

- New scenario step: from dashboard sidebar → Teams tab → Create Team → submit team name only (no agents). Should succeed with auto-COS.

### Priority rationale

P1 — UX inconsistency, breaks discoverability. Carried from SCEN-005 P1-PROP-003.

---

## P1-PROP-002: Title Assignment Dialog has confusing tooltip + double-password modal pattern

### Problem

When changing an agent's title to a team-only role (e.g. ORCHESTRATOR, ARCHITECT), the user experiences:
1. Click title badge → Title Assignment Dialog opens (z-70)
2. Click target title → Confirm button activates
3. Click Confirm → "Enter Governance Password" modal appears (different from sudo modal)
4. Enter password → Click that modal's Confirm → wait
5. THEN sudo "Confirm with password" modal appears
6. Enter password again → Click Confirm

Two consecutive password modals with different headers. Confusing UX. Plus the dialog tooltip on disabled options ("Remove this agent from its team first") describes an action that doesn't exist (P0-PROP-001).

### Concrete fix

**Step 1**: Merge "Enter Governance Password" + sudo "Confirm with password" into a single password prompt. The first request flow should:
- Acquire sudo token first (single modal, single password entry)
- Submit ChangeTitle with the sudo token

**Step 2**: Update tooltip text on disabled AUTONOMOUS card from:
> Remove this agent from its team first.

To one of (depending on P0-PROP-001 fix):
> A) Remove from team first via Profile → "Remove from team"
> B) Use "Delete team" or transfer ownership instead

### Verification

Title swap test: click title badge → click MANAGER → click Confirm → ONE password modal → ONE submit → see new title.

### Priority rationale

P1 — annoyance for every title change, ~2x friction. Misleading tooltip. Affects scenario flow (every title-change step had to handle 2 modals).

---

## P1-PROP-003: Auto-COS persona name is random — sidebar shows label not agent name, complicating cleanup automation

### Problem

When a team is created with auto-COS, the system spawns an agent named `cos-<teamslug>` but assigns a random robot persona name as label (e.g. "Gloria", "Acacia", "Aindrea", "Lydia"). The sidebar shows the LABEL not the AGENT NAME.

For automated cleanup (scenarios), this means:
- The cleanup needs to look up `team.chiefOfStaffId` via API to get the agent ID
- Then look up that agent's persona name via API
- Then use Playwright `text=<persona name>` to find the sidebar card
- Cannot rely on `text=cos-scen7-mixed-team` because it's not displayed

For users, this is fine (better UX with personality). For test scenarios, this is friction.

### Concrete fix

Show BOTH agent name and persona label in the sidebar agent card:
```
Gloria (cos-scen7-mixed-team)
```

OR add a data attribute `data-agent-name="cos-scen7-mixed-team"` to the card so test selectors can use `[data-agent-name="cos-scen7-mixed-team"]`.

### Verification

Test the data attribute selector: `await page.click('[data-agent-name="cos-scen7-mixed-team"]')` should find the card regardless of persona label.

### Priority rationale

P1 — every scenario that creates a team has to add custom logic to find the auto-COS. Adding 1 attribute to the card would simplify dozens of scenario lines.

---

## P1-PROP-004: dev-browser viewport defaults to 1280x720, collapses sidebar agent cards to 0-width

### Problem

When dev-browser is launched without explicit viewport, the default 1280x720 viewport causes the sidebar agent cards to render at 0px width (the cards are inside a flex container that requires more space). Clicking is impossible until viewport is resized to ≥1920x1080.

### Concrete fix

**Option A (best)**: Add a default viewport override to the AI Maestro helper at `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`:

```bash
aim_login() {
  ...
  dev-browser --browser ${AIM_BROWSER} --headless --timeout 60 <<EOF
  const page = await browser.getPage("dashboard");
  await page.setViewportSize({ width: 1920, height: 1080 });  # ← ADD THIS
  ...
EOF
}
```

**Option B**: Fix the AI Maestro sidebar layout so it doesn't collapse to 0-width at 1280x720 (responsive design).

### Verification

After the fix, scenario runs without manually doing setViewportSize work first time.

### Priority rationale

P1 — affects every scenario that needs to click sidebar agent cards. Run 4 of SCEN-007 spent ~10 minutes diagnosing this.

---

## P2-PROP-001: Codex agent wizard step 4 (title) has card click issue — auto-selection works but clicking the disabled MEMBER card is no-op

### Problem

In the Codex flow at Step 4 (Title), after clicking the team in Step 3, the wizard auto-selects MEMBER but the cards display as if no selection (no visual highlight). Clicking the MEMBER card is a no-op (no clickable parent at the same level as Claude flow). Need to click "Continue" button to advance.

In the Claude flow, clicking MEMBER advances directly (no separate Continue button).

### Concrete fix

Make the title cards in step 4 clickable in both Claude and Codex flows. OR add the Continue button in both flows for consistency. OR make the Codex flow auto-advance like Claude flow.

### Verification

Both Claude and Codex agent creation reach Step 5 with one click on MEMBER card.

### Priority rationale

P2 — minor UX inconsistency. Worked around in scenario.

---

## P2-PROP-002: Sidebar default tab "ACTIVE" hides hibernated agents — confusing for cleanup

### Problem

Sidebar Agents tab defaults to ACTIVE filter. Test agents hibernate after delete in the previous step's flow becomes "OFFLINE" and disappears from ACTIVE view. User has to click "ALL" to see them.

In SCEN-007 cleanup phase, after deleting scen7-manager (which was online), the next agent (scen7-claude-member) was offline and not in ACTIVE — required tab switch.

### Concrete fix

When the user clicks an agent that's currently filtered out, auto-switch to ALL tab. OR show a "Showing 1 of 4 — click ALL to see hibernated" hint.

### Priority rationale

P2 — minor confusion during cleanup workflows.

---

## P3-PROP-001: SCEN-007 scenario step S023 needs rewording

### Problem

Scenario step S023 "Profile -> Leave team on `scen7-codex-member`" describes a UI action that doesn't exist (per P0-PROP-001).

### Concrete fix

Reword to:
> S023: Verify member-leave-team is a no-op via UI. Document UI gap as ISSUE.

OR remove S023 entirely and rely on S024 (DeleteTeam) to test the team-leave behavior.

If P0-PROP-001 is implemented (Remove from team button), update S023 to:
> S023: Click "Remove from team" on scen7-codex-member's profile. Verify AUTONOMOUS, plugin stripped, team agentIds reduced.

### Priority rationale

P3 — scenario authoring fix, not a system fix. Should be done after P0-PROP-001 lands.

---

## Cross-cutting observations

1. **Two-modal password pattern is annoying** (P1-PROP-002). Title changes, deletes, removes — all flow through the same dual-modal. This applies to many destructive operations and should be unified.

2. **dev-browser tests need a "viewport size" + "ensure logged in + sidebar settled" preflight** (P1-PROP-004). Adding this to `aim_login` would save every future scenario from the same problem.

3. **The system handles auto-COS very gracefully** — team creation auto-spawns COS, all governance gates fire correctly, R4.7 immutability is enforced. This was a strong finding.

4. **R11.5 (team membership transitions)** verified working: when team is deleted with "Keep Agents" path, all members revert to AUTONOMOUS automatically. Smooth UX.

5. **Cross-client conversion** (SCEN-007 specific test): verified via title swap — Claude got `ai-maestro-orchestrator-agent` (native), Codex got `ai-maestro-architect-agent` (Codex-converted). The system silently performs the conversion behind the scenes. Worked perfectly.

## Recommended implementation order

1. **P0-PROP-001 + P1-PROP-002** together — fixing both gives users a coherent "remove from team" UX with no double-modal.
2. **P0-PROP-002** — server timeout + UI retry button. Critical for stability.
3. **P1-PROP-001** — sidebar Create Team needs to support auto-COS or redirect to /teams.
4. **P1-PROP-003 + P1-PROP-004** — small but high-value scenario-test improvements.
5. **P2 + P3** — polish.
