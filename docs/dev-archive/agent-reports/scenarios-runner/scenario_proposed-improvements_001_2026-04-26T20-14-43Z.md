# SCEN-001 — 11th-HOUR Improvement Proposals

**Source report:** `reports/scenarios-runner/SCEN-001_2026-04-26T20-14-43Z.report.md`
**Run:** RUN_ID=20260426T193902Z, branch feature/phase6-jsonl-rebase-test
**Verdict:** PASS (33/39 PASS, 1 fixed in-session, 5 N/A, 0 FAIL)

This file lists post-run improvement proposals categorized P0..P3. Each proposal includes a problem description, root cause, concrete fix path, verification steps, and priority rationale.

---

## P0 — Highest priority (regression / dead UI / scenario integrity)

### P0-PROP-001 — Add a regression test for DeleteTeam + R3 Gate 9b interaction

**Problem:** The fix for SCEN-001 BUG-002 (commit 50673eac) introduced a Gate 9b in ChangeTitle that REJECTS standalone titles when the agent is still in a team. This silently broke DeleteTeam (G03 calls `ChangeTitle(agentId, 'autonomous')` BEFORE the team is removed from teams.json, so Gate 9b sees the agent in `team.agentIds` and refuses). I fixed this in this session (BUG-003 / commit 6afa73e9) but there's no automated regression test that would catch the same class of bug if either side changes again.

**Root cause:** ChangeTitle and DeleteTeam are tested in isolation (vitest unit tests for each pipeline) but the contract between them — that DeleteTeam's revert step must succeed even though the team isn't deleted yet — is enforced only by the integration scenario test (which is precisely SCEN-001 and SCEN-005, ran rarely).

**Proposed fix:**

1. Add a unit test in `tests/element-management.test.ts`:
   - Setup: create a team, add an agent as MEMBER, set a COS (Zaire-style auto-COS).
   - Call `DeleteTeam(teamId, { authContext, deleteAgents: false })`.
   - Expected: returns `{ success: true }`. The team is gone from `teams.json`. The members are AUTONOMOUS in registry. The COS workdir still exists.
   - This would have caught BUG-003 (the ChangeTitle 403 from Gate 9b).

2. Add a second test that exercises BOTH directions:
   - `DeleteTeam` with `deleteAgents: true` — verifies cascade delete.
   - `DeleteTeam` with `deleteAgents: false` — verifies revert path.

3. Add a comment in `services/element-management-service.ts` near both ChangeTitle Gate 9b AND DeleteTeam G03 cross-referencing each other:

   ```typescript
   // Gate 9b (ChangeTitle): rejects standalone titles in teams. DeleteTeam G03
   // ALWAYS pre-removes the agent from team.agentIds before calling ChangeTitle —
   // see services/element-management-service.ts DeleteTeam, lines 4744-4773.
   // Modifying either side without modifying the other will regress SCEN-001.
   ```

**Verification:** `yarn test --grep "DeleteTeam.*revert"` should produce 2 new passing tests, and these tests should FAIL without commit 6afa73e9.

**Priority:** P0. The bug went out in 50673eac and shipped to main without anyone noticing (the SCEN-005 test would have caught it had it been run, but the cron batch hasn't run since).

---

### P0-PROP-002 — Restore soft-delete-with-cemetery as a UI option (BUG-004)

**Problem:** The "Delete Forever" UI button in `components/DeleteAgentDialog.tsx` always sends `?hard=true`. The "Also delete agent folder" checkbox only adds `&deleteFolder=true`. There is NO UI path to soft-delete an agent (registry entry removed, but cemetery archive created and folder preserved).

**Code reference (current behaviour):**

```typescript
// components/DeleteAgentDialog.tsx:62-65
const params = new URLSearchParams()
params.set('hard', 'true')                     // ← unconditional
if (deleteFolder) params.set('deleteFolder', 'true')
```

**Impact:**
- Cemetery feature is dead UI. The Settings → Cemetery tab only shows entries from prior pipelines or API tests — no fresh user-triggered entries.
- Agent revival has no input source other than legacy entries.
- SCEN-001 S035 expectation ("DO NOT check folder; soft-delete + cemetery archive") cannot be met from the UI.

**Proposed fix:** Two options:

**Option A (recommended):** Repurpose the existing checkbox into a 3-way mode:
1. Default (no checkbox): Soft-delete with cemetery archive, folder preserved (`hard=false`, `deleteFolder=false`).
2. Checkbox "Also delete agent folder": Hard-delete + folder removed (`hard=true`, `deleteFolder=true`).
3. (Optional) Add a second checkbox "Skip cemetery archive (faster, irreversible)": `hard=true`, `deleteFolder=false` — registry-only fast-path.

**Option B (no UI change):** Make `hard=true` send the cemetery archive as a side-effect — that is, change the DeleteAgent pipeline G03 so the `if (!hard)` gate becomes `if (!hardSkipArchive)` where the API sets `hardSkipArchive=false` by default. The UI keeps "always hard=true" but the pipeline still archives.

**My recommendation:** Option A. The UX is clearer: "Delete (default = soft, recoverable)" is what most apps mean by "Delete", and "Also delete folder" naturally pairs with "Delete forever / hard delete".

**Code change for Option A** (DeleteAgentDialog.tsx around line 62-65):

```typescript
// SCEN-001 BUG-004 fix: restore soft-delete as the default. The
// "Also delete agent folder" checkbox now signals BOTH hard-delete
// AND folder removal (these are inseparable per the DeleteAgent
// pipeline contract: hard=true + deleteFolder=false leaves an
// orphan folder; hard=false + deleteFolder=true skips the
// cemetery archive but tries to write to a registry that's still
// alive — incoherent. So the checkbox is now a single "permanent
// deletion" toggle.)
const params = new URLSearchParams()
if (deleteFolder) {
  params.set('hard', 'true')
  params.set('deleteFolder', 'true')
}
// Otherwise: no params → soft-delete with cemetery archive
// (registry entry removed, folder preserved, archive created)
```

**Verification:**
1. `yarn test --grep "DeleteAgent.*soft"` — add a unit test that verifies (1) cemetery archive exists on disk and (2) registry entry is gone after soft-delete.
2. SCEN-001 S035 + S036 should PASS without authoring patches.
3. The existing 31 cemetery entries stay where they are.

**Priority:** P0. The cemetery feature is currently a non-functional UI surface from the user's perspective.

---

### P0-PROP-003 — Add an explicit MANAGER-creation step to SCEN-001 (AUTHORING-002)

**Problem:** SCEN-001 prerequisites do NOT mention that a MANAGER must exist on the host before S017 (Create Team), but `Create Team` is gated on `governance.managerId !== null` (R9.8 enforcement). On a clean state-wiped host, no MANAGER exists, so the scenario fails at S017 unless the runner improvises an authoring patch (as I did this run).

**Proposed fix:** Update `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md`:

1. Add to `data_produced`:
   ```yaml
   - 1 test MANAGER agent (temporary, created in S017 prep, deleted in cleanup)
   ```

2. Insert a new step before S017:
   ```markdown
   #### S017a-prep: Create scen001-manager (MANAGER on host) via Wizard
   - **Action:** Click "Create new agent" → "Create Agent" → Claude Code → name `scen001-manager` → No team (Autonomous) → MANAGER → Auto-create folder → Continue → Create Agent! → Let's Go.
   - **Goal:** A MANAGER exists on the host (governance.managerId set), enabling Create Team in S017.
   - **Creates:** Agent `scen001-manager` (MANAGER, AUTONOMOUS-mode, no team).
   - **Modifies:** Agent registry, governance.json (managerId set).
   - **Verify:** `GET /api/governance` returns `{ hasManager: true, managerId: <id>, managerName: "scen001-manager" }`. Wizard's MANAGER card was selectable.
   ```

3. Update S034 cleanup to include scen001-manager deletion (after the test agent is cleaned).

**Priority:** P0. Without this, every scenario run wastes 5 minutes on the same authoring patch.

---

## P1 — Important workflow / UX

### P1-PROP-001 — UI orphan-folder cleanup helper (BUG-004 follow-up)

**Problem:** When BUG-004 is fixed (P0-PROP-002), there will still be old orphan folders from past runs in `~/agents/` whose registry entries were soft-deleted but who never got a cemetery archive (because the UI always hard-deletes). The Cemetery tab should show these as "Lost archives" or offer a Janitor sweep.

**Proposed fix:** Add a Settings → Cemetery → "Detect orphans" button that scans `~/agents/*` for folders whose names DON'T match any current registry entry AND don't have a cemetery archive. Lists them with options: "Archive now" (run zip + manifest) or "Delete" (rm -rf with confirm).

**Priority:** P1 (after P0-PROP-002 is fixed).

---

### P1-PROP-002 — Hidden hover-revealed buttons make Test scenarios brittle (ISSUE-003)

**Problem:** `class="hidden group-hover:flex"` is used in TeamListView's Edit/Delete buttons. Synthetic mouseenter/mouseover events do NOT trigger CSS `:hover` in headless Chromium, and Playwright's `locator.hover()` is unreliable for these elements. SCEN-001 had to inject a CSS override (`<style>.hidden.group-hover\\:flex { display: flex !important; }</style>`) to make S034b work.

**Proposed fix:** Replace `hidden group-hover:flex` with `opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto`. This keeps the buttons in the DOM (so they're locatable) and only hides them visually. The `pointer-events-none` makes them inactive when not hovered.

**File:** `components/sidebar/TeamListView.tsx` — every `hidden group-hover:flex` and `hidden group-hover:block` instance.

**Priority:** P1 (impacts every Team Delete scenario test).

---

### P1-PROP-003 — Wizard step 4 should NOT show transient incomplete title list (ISSUE-001)

**Problem:** Wizard step 4 (title selection) for an agent in scen001-title-team initially showed only "ORCHESTRATOR" then expanded to all team titles. This appears to be a race between fetching team data and computing `availableTitles`.

**Proposed fix:** In `components/AgentCreationWizard.tsx` (or wherever step 4 lives), compute `availableTitles` AFTER the team data is loaded. Add a loading skeleton if needed.

**Priority:** P1.

---

## P2 — Nice-to-have

### P2-PROP-001 — Replace ALL `hidden group-hover:*` patterns project-wide

**Problem:** P1-PROP-002 fixes the team list, but the same pattern is used elsewhere: agent cards, profile panels, kanban cards, plugin lists. Same testing brittleness applies.

**Proposed fix:** Repository-wide grep + replace `hidden group-hover:flex` → `opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto`. Same for `hidden group-hover:block`.

**Verification:** Visual: hover over any card → buttons appear. Test: dev-browser's `evaluate(() => btn.click())` works without CSS override.

**Priority:** P2.

---

### P2-PROP-002 — Reassign dropdown should show "No team (Autonomous)" as a top-level choice

**Problem:** Currently the Reassign dropdown lists OTHER teams. To leave the team and become AUTONOMOUS, the user must hover the CURRENT team in the dropdown (which is in a different visual style: no avatar, just the team name) and click a tiny X icon that's revealed only on hover. This is undiscoverable.

**Proposed fix:** Add "No team (Autonomous)" as the first option in the Reassign dropdown (mirroring the Wizard's team-selection step). When clicked, it should run the same flow as the X icon — leave the current team, revert title to AUTONOMOUS.

**Priority:** P2.

---

### P2-PROP-003 — Settings → Cemetery should show the deletion type (soft vs hard)

**Problem:** Once P0-PROP-002 lands, both soft-deleted and hard-deleted agents will appear in the cemetery view (well, actually only soft-deleted will, since hard-deleted skip the archive). But users may want to know "I want to revive this — was it soft-deleted or did the folder get nuked?".

**Proposed fix:** Add a small badge "soft" / "hard (folder gone)" to each cemetery row. The cemetery zip already contains a manifest with deletion metadata; just surface it in the API response.

**Priority:** P2.

---

## P3 — Polish / cosmetics

### P3-PROP-001 — Document the auto-COS persona-name lottery in scenario authoring guidelines

**Problem:** Every scenario that creates a team gets a randomly-named auto-COS (Zaire / Tatiana / Aria / Mia / etc.). Scenario authors must NEVER hardcode that name in verification steps; they must look it up via `team.chiefOfStaffId`. This fact is buried in the README but should be explicit in `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 7 ("Auto-COS authoring note").

**Proposed fix:** Add a new sub-section in SCENARIOS_TESTS_RULES.md Rule 7 — already partially there, but make it more prominent. Include the canonical scen-prefix convention `cos-<teamslug>` and the random label-name pool.

**Priority:** P3.

---

## Summary table

| ID | Pri | Title | Effort | Risk |
|----|-----|-------|--------|------|
| P0-PROP-001 | P0 | Regression test for DeleteTeam ↔ ChangeTitle Gate 9b | 1-2h | LOW |
| P0-PROP-002 | P0 | Restore soft-delete cemetery path in DeleteAgentDialog | 2-4h | MED (UX change) |
| P0-PROP-003 | P0 | Add MANAGER-creation step to SCEN-001 | 30min | LOW |
| P1-PROP-001 | P1 | Cemetery orphan-folder janitor | 4-6h | LOW |
| P1-PROP-002 | P1 | Replace `hidden group-hover:flex` in TeamListView | 30min | LOW |
| P1-PROP-003 | P1 | Wizard step 4 race condition fix | 1-2h | LOW |
| P2-PROP-001 | P2 | Replace `hidden group-hover:*` repo-wide | 1-2h | LOW |
| P2-PROP-002 | P2 | Reassign dropdown — "No team" first option | 1-2h | LOW |
| P2-PROP-003 | P2 | Cemetery shows deletion type | 1h | LOW |
| P3-PROP-001 | P3 | Document auto-COS authoring rule | 15min | NONE |
