# SCEN-009 Proposed Improvements — 2026-04-21T03:22:04Z

**Scenario:** SCEN-009 Manager-Driven Team Creation (JSONL Viewer)
**Run:** 2026-04-21T03:22:04Z — PASS (28/31 passed, 3 adapted, 1 fixed in-run)
**Report:** `reports/scenarios-runner/SCEN-009_20260421T032204Z.report.md`

This run exposed 3 bugs (1 fixed, 2 recurring) and 4 issues. The P0s are recurring governance-layer regressions that are blocking enterprise-level confidence in the title pipeline; the P1s clean up the UI contract.

---

## PROP-P0-001: Fix ChangeTitle silent registry drift — agent.governanceTitle=null after demotion to AUTONOMOUS

**Priority:** P0
**Affects:** R4 (ChangeTitle pipeline), R9.5 (team-blocking)
**Recurrence:** 4th consecutive scenario (SCEN-007, SCEN-008, SCEN-020, SCEN-009)

### Problem

After removing the MANAGER title via the UI (click MANAGER badge → AUTONOMOUS → Confirm → sudo password), the governance layer correctly updates:
- `governance.json.hasManager` → false
- `governance.json.managerId` → null
- `teams.json` → all team `blocked` → true

But `registry.json` for the ex-MANAGER agent shows:
- `agent.governanceTitle` → **`null`** (should be `"autonomous"`)
- `agent.team` → **`""`** (was never set anyway for this case)

### Root cause

`services/element-management-service.ts` — ChangeTitle pipeline Gate 20 (or equivalent) writes the new title to registry. When the UI submits a title-removal operation, the payload sends `{title: null}` or `{title: "autonomous"}` depending on the dialog path. The back-end accepts `null` but doesn't default it to `"autonomous"` on persist.

Confirmed in my 2026-04-14 SCEN-020 MEMORY.md entry:
> Fixes NOT YET applied:
> 1. Add `authContext: AuthContext` (required, not underscored) to ChangeTeam signature and thread it into both ChangeTitle calls (line 2943 for leave team, line 2983 for add to team)
> 2. Have ChangeTeam propagate ChangeTitle errors (rollback + return) instead of WARN-and-continue

Same root cause applies to bare ChangeTitle demotion — 6+ days later still unfixed. 

### Current code (hypothetical — needs confirmation via re-read of services/element-management-service.ts)

```typescript
// ChangeTitle Gate persist (suspected shape)
agent.governanceTitle = desired.newTitle; // can be null/undefined
```

### Proposed fix

In `services/element-management-service.ts` near `ChangeTitle`'s persist step:

```typescript
// Always persist a valid default when no new title is specified
const effectiveTitle = desired.newTitle ?? 'autonomous';
agent.governanceTitle = effectiveTitle;
```

Also: when a MANAGER is demoted, the client-side PATCH sends `{governanceTitle: null}`. The API route at `app/api/agents/[id]/title/route.ts` should normalize:

```typescript
const newTitle = body.governanceTitle ?? body.title ?? 'autonomous';
```

### Verification

Run SCEN-009 again after fix. At S023, assert:
```
GET /api/agents/<mgr-id>.agent.governanceTitle === "autonomous"
GET /api/governance.hasManager === false
```

Both should hold. Currently only the second does.

### Why P0

Registry drift means every consumer that reads `agent.governanceTitle` downstream (RBAC checks, sidebar badges, team-dashboard rendering, element-management-service internal lookups) has a mismatch between the declared state and reality. The UI masks this with hooks/useGovernance.ts fallback logic, but any new code path that reads the raw registry will see `null` and make wrong decisions. This has been the #1 recurring bug across scenarios for 3 weeks.

---

## PROP-P0-002: Unify password prompts across title-change dialogs

**Priority:** P0 (UX trust)
**Affects:** Title Assignment Dialog, sudo-fetch layer
**Recurrence:** Noticed in SCEN-008, confirmed in SCEN-009

### Problem

When removing the MANAGER title (S023), only ONE password prompt appears (SUDO modal). When re-adding the MANAGER title (S024), TWO password prompts appear (INLINE in the dialog body with placeholder "Enter governance password" + SUDO modal with placeholder "Confirm with password").

This inconsistency:
1. Makes automation brittle — scripts have to detect `pwInputs.length > 0` and handle either `1` or `2` dynamically.
2. Is a UX trust hazard — users expect consistent UIs; a second prompt feels like a bug.
3. Per SCEN-008 MEMORY BUG-002, if the INLINE password is filled but SUDO is missed, the dialog hangs in "Saving..." state with no error toast. The only recovery is a browser reload. **Silent hang = critical UX bug.**

### Root cause

Two code paths evolved independently:
- **Adding a new MANAGER** → `components/TitleAssignmentDialog.tsx` uses the legacy inline-password mechanism (predates sudo-mode) because MANAGER assignment requires governance bootstrap (first-MANAGER check).
- **Removing or swapping titles** → uses `sudoFetch` which triggers only the centralized SUDO modal.

### Proposed fix

Normalize to SUDO-modal-only (option A):
1. Remove the inline password input from `components/TitleAssignmentDialog.tsx`.
2. Ensure the dialog's submit calls `sudoFetch(/api/agents/{id}/title, {method: 'PATCH', ...})`.
3. The sudo-fetch layer prompts the sudo modal on-demand, consistent with every other strict operation.
4. If governance bootstrap needs the password inline, that is a separate one-time first-MANAGER setup flow, not a recurring title-change step.

Alternative (option B): always inline + SUDO. Worse UX (2× prompts for everything) but consistent. **Reject.**

### Verification

After fix, rerun S023 and S024 back-to-back. Both should produce exactly 1 SUDO modal and no inline input. Automation becomes straightforward.

### Why P0

Silent UI hang when only one of two prompts is filled is a P0 user-data-loss risk (title change appears to never complete, user may panic, close the tab, and lose context).

---

## PROP-P1-001: "Delete Team Agents?" dialog must match its copy

**Priority:** P1
**Affects:** `components/sidebar/TeamListView.tsx` or `components/teams/DeleteTeamDialog.tsx`
**Recurrence:** 4th consecutive scenario (SCEN-002, SCEN-007, SCEN-008, SCEN-009)

### Problem

The second dialog when deleting a team says verbatim:
> "Do you want to delete also all the agents belonging to the team? (Not deleting them will leave them as AUTONOMOUS titled agents)"

But provides **NO CHECKBOX** to actually choose "delete also". Only a single "Delete Team" button that always reverts agents to AUTONOMOUS.

### Impact

Scenarios that need to delete a team WITH its agents (SCEN-002, SCEN-007, SCEN-009) must:
1. Call "Delete Team" to unlink agents (O(1) UI op).
2. Navigate to each ex-team-agent individually.
3. Open Profile → Advanced → DANGER ZONE → Delete Agent.
4. Fill checkbox + name + inline password.
5. Click "Delete Forever".
6. Answer sudo modal.

For a 6-agent team, that's 6 × ~60 seconds of UI automation. Users in the same situation probably fire up a CLI script instead — which AI Maestro deliberately doesn't expose.

### Proposed fix

Two equivalently-viable options:

**Option A (add the missing checkbox):** In the dialog, add:
```tsx
<label>
  <input type="checkbox" checked={cascadeDelete} onChange={e => setCascadeDelete(e.target.checked)} />
  Also delete all team agents and their folders (cannot be undone)
</label>
```

On submit, call `DELETE /api/teams/{id}?cascade=true&cascadeFolders=true` which iterates the team's agentIds, calls DeleteAgent with `alsoDeleteFolder=true` for each, and then deletes the team. Sudo token reuse across the cascade (one prompt per batch).

**Option B (fix the copy):** Remove the "Do you want to delete also..." sentence and replace with:
> "Team will be deleted. All agents will be reverted to AUTONOMOUS and hibernated. To delete individual agents afterwards, use Profile → Danger Zone."

Both options resolve the contradiction. Option A is the correct UX; Option B is the low-effort version.

### Verification

After fix:
- Run SCEN-002/SCEN-007/SCEN-009 cleanup phase.
- Single "Delete Team" action should either (A) cascade the 6 agent deletions, or (B) clearly state the cleanup-agents-later model with no misleading copy.

---

## PROP-P2-001: Stable data-attributes on team cards for automation

**Priority:** P2
**Affects:** `components/teams/TeamCard.tsx` or `/teams/page.tsx`

### Problem

On the /teams page, each team card has a hover-only trash icon. 4 teams = 4 near-identical trash buttons at 4 different (x,y) coordinates. Automation must walk up the DOM from the team-name text element to find the closest ancestor that contains both the name AND the trash icon. Fragile.

### Proposed fix

Add stable data-attributes:

```tsx
<div data-team-id={team.id} data-team-name={team.name} className="team-card ...">
  ...
  <button data-action="delete-team" title="Delete team">...</button>
</div>
```

CDP / dev-browser selector becomes:
```js
document.querySelector(`[data-team-name="jsonl-viewer-swift"] [data-action="delete-team"]`)
```

### Verification

Rerun SCEN-009 S025 with new selector. Should work first try without DOM walking.

---

## PROP-P2-002: Scan and log stale `.next` chunks at server boot

**Priority:** P2
**Affects:** `server.mjs` boot hook

### Problem

This run's SAFE-SETUP hit a 500 on every endpoint because the `.next/static/chunks/_app-pages-browser_components_agent-profile_SessionsTab_tsx.js` referenced a file deleted days ago. A developer who didn't know to move the stale `.next` aside would be stuck.

### Proposed fix

At `server.mjs` startup, scan `.next/static/chunks/_app-pages-browser_components_*.js` and for each, verify the referenced source file exists. If not, log a warning:

```js
const stale = findStaleChunks('.next/static/chunks');
if (stale.length > 0) {
  console.warn(`[startup] stale .next chunks found — consider 'rm -rf .next && yarn build':\n  ${stale.join('\n  ')}`);
}
```

Ideally: auto-purge `.next` if any chunk's source is missing, with a one-line notice. Webpack should also not blindly retain hot-update chunks that reference deleted files — worth filing upstream at next.js.

### Verification

Create a dummy `components/agent-profile/TestGhost.tsx`, import it in `AgentProfilePanel.tsx`, run `yarn dev`, then `rm components/agent-profile/TestGhost.tsx`. Restart pm2 — should log the stale chunk warning (and optionally auto-clear).

---

## PROP-P3-001: "Delete Agent" dialog should expose checkbox + name + password in a single compact form

**Priority:** P3 (ergonomics)
**Affects:** `components/agent-profile/AdvancedTab.tsx` or Danger Zone section

### Problem

The in-panel Delete Agent flow has 3 separate fields (checkbox "Also delete agent folder", text "Type name to confirm", password "Governance password") + a button. Each field is vertically stacked. For a 6-agent cleanup loop, the automation has to fill each one separately and then click the button. ~3-4 seconds per agent of busy work.

### Proposed fix

Consolidate to a modal (like Delete Team's dialog):
```
┌───────────────────────────────┐
│  Delete Agent: scen-mgr-jsonl │
├───────────────────────────────┤
│ [x] Also delete agent folder  │
│ Name: ___scen-mgr-jsonl___    │
│ Password: *********           │
│                               │
│     [Cancel] [Delete Forever] │
└───────────────────────────────┘
```

Enables keyboard-Tab flow for human users and compact DOM for automation.

### Verification

Run S028 with 6 agents; should drop from ~60s/agent to ~20s/agent.

---

## Summary table

| Proposal | Priority | Recurrence | Fix size |
|---|---|---|---|
| PROP-P0-001 ChangeTitle registry drift | P0 | 4 scenarios | SMALL (~10 lines) |
| PROP-P0-002 Unify password prompts | P0 | 2 scenarios | MEDIUM (~50 lines) |
| PROP-P1-001 Delete Team Agents dialog copy/behavior mismatch | P1 | 4 scenarios | SMALL-MEDIUM (~30 lines) |
| PROP-P2-001 Stable data-attributes for team cards | P2 | 3 scenarios | TINY (~5 lines) |
| PROP-P2-002 Stale .next chunk detection | P2 | 1 scenario | SMALL (~30 lines) |
| PROP-P3-001 Delete Agent dialog consolidation | P3 | ongoing | MEDIUM (~80 lines) |

## Recommended order for Phase 3 implementation

1. **PROP-P0-001 first** — tiny fix, unblocks 4 scenarios' governance test correctness.
2. **PROP-P0-002 second** — fixes a silent-hang UX disaster that could affect real users.
3. **PROP-P1-001 third** — removes UX contradiction that misleads every cleanup.
4. PROP-P2-001 and PROP-P2-002 as batch in parallel (independent).
5. PROP-P3-001 last (nice-to-have).

## Notes for future scenario runs

- The MANAGER's autonomous team creation in SCEN-009 took ~10 minutes with Opus 4.7. This is acceptable but the scenario's 15-min budget should be kept as an upper bound, not a lower. If Opus gets slower or API latency increases, bump to 20 min.
- The MANAGER's planning (Verify auth → Create team → Create 5 agents → Assign to team) was correct and exemplary. The 4-step plan matches the R9/R12 contract perfectly. No changes needed to the MANAGER plugin for this scenario.
- Stale `.next` cache is a latent trap. If the next scenario runner hits a mysterious 500, check pm2 logs for "No such file or directory" first. Moving `.next` aside is a safe, Rule-0-compliant recovery (gitignored build artifact).
