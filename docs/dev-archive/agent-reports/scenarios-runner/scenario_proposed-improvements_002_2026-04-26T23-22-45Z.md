# SCEN-002 Run 4 — Proposed Improvements

**Run ID:** 20260426T232245Z
**Verdict:** PASS (60 of 62 testable steps PASS, 2 DEFERRED, 1 N/A, 0 bugs)
**Source report:** `reports/scenarios-runner/SCEN-002_2026-04-26T23-22-45Z.report.md`

This run found ZERO new source-code bugs. The Phase 5 R4.7 authoring fix (commit
9ba6b4c7) verified working perfectly. Auto-COS persona "Aiken" used random selection
as expected. R4.7 enforcement verified bidirectionally.

## Summary

| Priority | Count |
|----------|-------|
| P0 | 1 |
| P1 | 2 |
| P2 | 3 |
| P3 | 2 |

---

## P0 (Critical — block-class regressions or security gaps)

### P0-PROP-001: Add MANAGER prerequisite to scenario file or auto-create in setup

**Problem:** SCEN-002's frontmatter does NOT declare a MANAGER prerequisite. Yet
S013 requires a MANAGER on host because R9.8 disables Create Team without one.
Every run encounters this and fixes it inline by creating `scen002-manager`.

**Root cause:** Scenario was authored before R9.8 was tightened (manager-gated
team creation). The `prerequisites:` block lists `Governance password set` but
not `MANAGER agent on host`.

**Concrete fix options:**

**Option A — make scenario explicit (recommended):**
Add new step S007a between S006 and S007:
```markdown
#### S007a: SCENARIO PREREQUISITE — Create scen002-manager
- **Action:** Open wizard (+ button → Create Agent), pick Claude Code, name `scen002-manager`, no team, MANAGER title, auto-create folder, Create Agent! Wait, Let's Go!
- **Goal:** MANAGER agent on host (required by R9.8 for team creation in S019)
- **Creates:** Agent `scen002-manager` at `~/agents/scen002-manager` with title=manager
- **Modifies:** Agent registry (1 new entry)
- **Verify:** `GET /api/agents` shows scen002-manager with governanceTitle=manager.
```

Add a corresponding cleanup step S058b (Delete scen002-manager) to the CLEANUP phase.

**Option B — auto-create in setup script:**
`tests/scenarios/scripts/setup-SCEN-002.sh` could spawn `scen002-manager` via UI
automation before the scenario starts. But this violates Rule 6 unless setup
goes through the full Wizard automation, which is overkill.

**Recommendation: Option A** — keeps the scenario self-contained and the
authoring intent explicit.

**Verification command:**
After applying, re-run SCEN-002 from clean state and confirm S013 doesn't
require inline AUTHORING-001 fix.

**Files to modify:**
- `tests/scenarios/SCEN-002_teams-groups-agents.scen.md` — insert S007a + S058b

**Priority rationale:** This authoring gap forces every run to apply an inline
fix (4+ runs in a row). The scenario file is the canonical spec — it should
match what the runner does.

---

## P1 (High — cleanup-time UX issue, recurring across runs)

### P1-PROP-001: "Delete Forever" hardcodes hard=true; cemetery archive never used by UI

**Problem:** `components/DeleteAgentDialog.tsx:65` does
`params.set('hard', 'true')` UNCONDITIONALLY. The cemetery archive code is
`if (!hard)` gated (services/element-management-service.ts DeleteAgent G07 area),
so EVERY UI-triggered delete bypasses the cemetery archive entirely.

**Root cause:** Dialog assumes "Delete Forever" === "permanent hard delete".
But the API supports a soft path (`hard=false` + `alsoDeleteFolder=false`)
that goes to cemetery for later revival, AND a hybrid path
(`hard=false` + `alsoDeleteFolder=true`) that archives the registry but
removes the folder. UI exposes none of this.

**Symptom in this run:** S059-S060 confirmed cemetery has only ONE pre-existing
entry (`scen-test-manager` from prior runs). Every test agent deleted in S055-S058b
went straight to oblivion.

**Concrete fix:**

```tsx
// components/DeleteAgentDialog.tsx
// Replace single "Also delete agent folder" checkbox with 3-way radio:

<fieldset>
  <legend>Deletion mode</legend>
  <label>
    <input type="radio" name="mode" value="soft" defaultChecked />
    <strong>Archive (revivable)</strong> — Keep folder, archive registry to cemetery
  </label>
  <label>
    <input type="radio" name="mode" value="folder" />
    <strong>Archive + remove folder</strong> — Archive registry, delete `~/agents/<name>/`
  </label>
  <label>
    <input type="radio" name="mode" value="permanent" />
    <strong>Permanent (irreversible)</strong> — Hard delete, no cemetery, remove folder
  </label>
</fieldset>

// On submit:
const mode = formData.get('mode')
const params = new URLSearchParams()
if (mode === 'permanent') params.set('hard', 'true')
if (mode === 'folder' || mode === 'permanent') params.set('alsoDeleteFolder', 'true')
```

**Verification command:**
After fix, run SCEN-002 with each mode and confirm:
- `mode=soft`: agent appears in cemetery, folder remains
- `mode=folder`: agent appears in cemetery, folder removed
- `mode=permanent`: agent NOT in cemetery, folder removed

**Files to modify:**
- `components/DeleteAgentDialog.tsx` (lines ~30-100, dialog UI)
- Possibly `app/api/agents/[id]/route.ts` to confirm DELETE handler accepts both
  `hard` and `alsoDeleteFolder` params correctly (it does, per current code).

**Priority rationale:** This dialog is the ONLY way users delete agents via UI.
Hardcoding hard=true defeats the cemetery feature entirely. Recurring observation
across 5+ runs.

### P1-PROP-002: hidden group-hover buttons unreliable for headless tests

**Problem:** "Remove from team" buttons (and many other team-action buttons)
use Tailwind `opacity-0 group-hover:opacity-100`. In headless mode,
`page.locator(...).hover()` sometimes fails to trigger CSS :hover state. Every
run requires injecting a CSS override:
```css
.opacity-0.group-hover\\:opacity-100 {
  opacity: 1 !important;
  pointer-events: auto !important;
}
```

**Concrete fix:** Replace `opacity-0 group-hover:opacity-100` with a more
test-friendly pattern that doesn't rely on synthetic hover events. Two options:

**Option A** — show the button on focus too:
```tsx
className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 ..."
```

**Option B** — keep buttons visible but with subtle muted color:
```tsx
className="opacity-30 hover:opacity-100 transition-opacity"
```

**Verification command:**
After fix, run any scenario that uses "Remove from team" without CSS injection
and confirm the click works.

**Files to modify:** All `.tsx` files using `opacity-0 group-hover:opacity-100`.
Approximate scope: 15-20 files in `components/`.

**Priority rationale:** Affects every scenario that uses hidden-on-hover buttons.
Long-standing UX pattern that's technically OK for human users but breaks headless
testing. Lower than P0 because the workaround (CSS injection) is reliable.

---

## P2 (Medium — UX polish + scenario authoring)

### P2-PROP-001: Sidebar search bar collides with dialog "Type the name to confirm" inputs

**Problem:** The sidebar search bar (`input[placeholder="Search by name, label, host..."]`)
is `[active]` whenever the user is searching, and Playwright's
`input[type="text"]` first-match returns it when a Delete dialog is open.
Test scripts must manually clear the search before filling dialog inputs.

**Concrete fix:** Either:
- Auto-clear sidebar search when any modal opens (UX nicety)
- Add a stable `data-testid="delete-confirm-name-input"` to the dialog input

**Priority rationale:** Test ergonomics, not a user-facing bug.

### P2-PROP-002: Delete Team submit button label changes dynamically

**Problem:** When the "Delete member agents too" checkbox is checked, the submit
button label changes from "Delete Team" → "Delete Team + Agents". Tests using
text-based locators must use multi-candidate selectors:
```js
await page.locator('button:has-text("Delete Team"), button:has-text("Delete Team + Agents")').elementHandles()
```

**Concrete fix:** Add a stable `data-testid="delete-team-submit"` attribute that
doesn't change with state. Keeps the label dynamic for users (it's a useful
visual cue) but stable for automation.

**Files to modify:** `components/sidebar/TeamListView.tsx` (Delete Team modal)

### P2-PROP-003: Profile panel toggle behavior is confusing

**Problem:** Clicking sidebar agent + clicking Profile button is sometimes
required twice — first click selects agent, second click toggles Profile open.
But sometimes the panel is already open from a prior agent. Tests must check
state via `Overview` text presence and re-toggle if needed.

**Concrete fix:** Make Profile button always-on when an agent is selected, OR
make sidebar agent-click ALWAYS open the Profile panel (not just toggle to selected).

---

## P3 (Low — nice-to-have)

### P3-PROP-001: Add scenario step for kanban GitHub project linkage

**Problem:** S038-S039 are DEFERRED because team has no GitHub project. A future
scenario could pre-link a fixture GitHub project (via the new `git-fixtures`
mechanism) to exercise the full kanban CRUD path.

**Concrete fix:** Create a new SCEN-NNN scenario:
- Use `git-fixtures: [https://github.com/<test-org>/scen-fixture-kanban]`
- Setup script links the fixture to a test team
- Cleanup unlinks before deletion

**Priority rationale:** Coverage gap, but kanban CRUD is exercised by SCEN-009/010.

### P3-PROP-002: Phase 11 S052 expected behavior comment outdated

**Problem:** Scenario S052 says: "Beta IS the COS". But beta is NEVER the COS in
the current flow — auto-COS Aiken takes the slot. The verification adapts but
the scenario text is stale.

**Concrete fix:** Update S052's `Goal` and `Verify` text to:
```
- **Goal:** CHIEF-OF-STAFF DISABLED — auto-COS holds the slot
- **Verify:** CHIEF-OF-STAFF card is grayed out with text mentioning Aiken (or whatever the auto-COS persona name is, never hardcoded). Card is NOT shown as active.
```

**Files to modify:**
- `tests/scenarios/SCEN-002_teams-groups-agents.scen.md` line 499-505

---

## End

This run was clean. The Phase 5 R4.7 fix (committed at 9ba6b4c7) works as designed.
The 2 DEFERRED steps and 1 N/A step are all expected based on prior runs and
accommodate the post-2026-03-27 governance simplification + cascade behavior.

The recurring authoring gaps (P0-PROP-001, P3-PROP-002) and dialog UX gap
(P1-PROP-001) are the most important items to address before the next batch.
