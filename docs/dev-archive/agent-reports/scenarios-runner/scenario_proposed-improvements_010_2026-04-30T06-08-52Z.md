---
scenario: 010
based_on_report: reports/scenarios-runner/SCEN-010_2026-04-30T06-08-52Z.report.md
generated_at: 2026-04-30T06:08:52Z
total_proposals: 8
priority_breakdown: { P0: 2, P1: 3, P2: 2, P3: 1 }
---

# Proposed Improvements - SCEN-010 (R12 Partial Team Detection)

## P0 Proposals (highest priority)

### P0-PROP-001: Restore local task storage OR finish GitHub Project workflow
- **Source:** ISSUE-001 (Phase 8 DEFERRED)
- **Problem:** Phase 8 (Kanban Task Usage) of SCEN-010 cannot run because local task storage was removed in Phase 6 (`services/teams-service.ts:587, 647`) without providing a working alternative. Every task-creation API now returns 400 "Cannot create task: team has no GitHub Project linked". Multiple existing scenarios reference local kanban (SCEN-006, SCEN-007, SCEN-009, SCEN-010) and ALL of them will fail Phase 8+ as a result.
- **Root cause:** Half-finished migration. Local kanban was removed but the team-creation flow doesn't require/offer a GitHub Project link, so users can create teams that are functionally non-task-capable. The error message is helpful but the UX is broken — the team appears fully functional in the dashboard (R12 says "complete") but tasks cannot be created.
- **Proposed fix (option A — re-enable local task storage):**
  - File: `services/teams-service.ts:697-697`
  - Change: Instead of returning 400, fall back to local task storage OR detect missing Project link earlier (e.g., in Team Creation Wizard)
  - File: `lib/team-tasks-registry.ts` (presumably exists from Phase 5)
  - Change: Re-enable `createTeamTask()` for teams without `linkedProjectUrl`
- **Proposed fix (option B — make GitHub Project mandatory at create-team):**
  - File: `components/sidebar/TeamListView.tsx:387` (the simpler create-team dialog used by SCEN-010)
  - Change: Add a "GitHub Project URL" field to the dialog (currently only the wizard `components/teams/TeamCreationWizard.tsx` has Project link)
  - File: `services/teams-service.ts:170` createNewTeam
  - Change: Require non-empty linkedProjectUrl
- **Verification:** Re-run SCEN-010 Phase 8 — task creation should succeed and drag-to-complete should update status.
- **Priority rationale:** Blocks 4+ scenarios. Multiple scenarios are now PARTIAL/DEFERRED on this same root cause. Fix once, unblock everything.

### P0-PROP-002: Document and enforce Phase 6 migration completion
- **Source:** ISSUE-001
- **Problem:** Phase 6 of the AI Maestro roadmap removed local task storage (per file comments at `services/teams-service.ts:587, 647`), but no scenario was updated, no migration guide was written, and no team-side tooling was provided to link existing teams to GitHub Projects. Users who created teams BEFORE Phase 6 still have those teams but cannot create tasks for them.
- **Root cause:** Migration without coverage of dependent surface area (scenarios, dialogs, Tasks tab, Kanban tab).
- **Proposed fix:**
  - File: `docs/MIGRATION-PHASE6.md` (new) — document what changed, what users must do
  - File: `tests/scenarios/SCEN-006_*.scen.md`, `SCEN-007_*`, `SCEN-009_*`, `SCEN-010_*` — update kanban steps to reflect new flow OR mark as authoring-bug-fixed
  - Add a per-team setting "Has Project Link?" badge in the Teams sidebar
- **Verification:** New scenarios pass with explicit GitHub Project linkage.
- **Priority rationale:** Without this, every kanban scenario silently fails. The team UX is misleading users into believing teams are functional when they aren't.

## P1 Proposals (high priority)

### P1-PROP-001: Two-stage password (inline + sudo modal) UX consolidation
- **Source:** Recurring issue from SCEN-007/008/009/010
- **Problem:** Title change requires entering the governance password TWICE: once in an inline `Enter governance password` field (on the Title Assignment Dialog Confirm), then again in a sudo modal popup (`Confirm with password`). User taxes are doubled with no security benefit (both verifications use the same governance password).
- **Root cause:** Title change pre-dates sudo-mode and uses inline password verification (legacy). Sudo-mode added on top creates a redundant second prompt. Same governance password is reused across both prompts.
- **Proposed fix:**
  - File: `components/agent-profile/TitleAssignmentDialog.tsx` (or wherever the inline password input is)
  - Change: After user enters password and clicks Confirm, the client should exchange the inline password for a sudo token via `POST /api/auth/sudo-password`, then make the PATCH request with that token in `X-Sudo-Token` — eliminating the second prompt.
  - Pattern: same approach `components/sidebar/TeamListView.tsx` uses for team deletion (which only shows ONE password prompt).
- **Verification:** Title change should pop ONE password modal, not two. SCEN-001 should run with halved password prompt count.
- **Priority rationale:** UX friction. Second password prompt is never expected by users. SCEN-007 first reported this; SCEN-008/009/010 confirm. Fix is local to one component.

### P1-PROP-002: Cemetery's relationship with hard-delete (alsoDeleteFolder)
- **Source:** ISSUE-004 (S023, S028) — confirmed across SCEN-007/008/009/010
- **Problem:** When user checks "Also delete agent folder" in the DeleteAgent dialog, the agent is permanently destroyed AND does NOT appear in cemetery. This contradicts the cemetery's purpose: "soft-deleted agents are archived here. You can revive them, transfer them to another host, or permanently purge them." The cemetery only shows soft-deletes (without folder removal). Hard-deletes have no audit trail in the cemetery UI.
- **Root cause:** Cemetery design assumed only soft-deletes are non-recoverable. Hard-delete (`alsoDeleteFolder=true`) skips cemetery archival entirely.
- **Proposed fix:**
  - File: `services/element-management-service.ts` `DeleteAgent` pipeline
  - Change: For hard-deletes, write a "tombstone" entry to cemetery (a small record indicating the agent existed, was hard-deleted, and folder is gone) — even though the data is unrecoverable, the EVENT is visible in the audit trail.
  - File: Cemetery UI
  - Change: Show tombstone entries differently (e.g., "(folder removed)" suffix, no Revive button, only a Purge button to remove the tombstone marker).
- **Verification:** Run SCEN-010 — after S022 the cemetery should show a "scen-r12-orch (folder removed)" tombstone, even though the zip archive doesn't exist.
- **Priority rationale:** Audit trail completeness. Currently agents can be deleted with no UI evidence post-fact.

### P1-PROP-003: RBAC failure mode visibility
- **Source:** ISSUE-002 (S015 returns 401 not 403), ISSUE-003 (S016 returns 403 sudo_required not 403 RBAC)
- **Problem:** When the API rejects a request, the rejection reason ladder is opaque: auth → sudo → RBAC. Tests asserting "agent cannot self-modify" expected RBAC (403) but got 401 (auth) because the auth layer fires before RBAC. Tests asserting "MEMBER cannot delete" expected RBAC (403 with title-related message) but got 403 sudo_required because sudo fires first. Both are functionally correct (the action is blocked) but the error message obscures *why*.
- **Root cause:** Layered defense — each layer rejects with its own reason. The first layer to reject wins, so callers can't easily probe deeper layers.
- **Proposed fix:**
  - File: `lib/agent-auth.ts` and route handlers
  - Change: When a request fails auth/sudo, return a `next_check` field in the error body indicating what would happen IF auth/sudo passed. E.g., `{"error": "sudo_required", "next_check": "rbac:would_deny", "next_reason": "MEMBER cannot delete other agents"}`.
  - Alternatively: Add a `?dry-run=true` query param that bypasses sudo (for the user's own session) and runs all checks, returning the FIRST failing check.
- **Verification:** S015 returns 401 with `next_check: rbac:would_deny`, S016 returns 403 sudo_required with `next_check: rbac:would_deny`.
- **Priority rationale:** Helps test authoring AND helps real users understand WHY an action is denied (current 403 sudo_required hides the title-based RBAC issue from a MEMBER who would think entering the password fixes it).

## P2 Proposals (medium priority)

### P2-PROP-001: Update SCEN-010 scenario file to reflect current code paths
- **Source:** Multiple step-level mismatches
- **Problem:** SCEN-010's frontmatter still lists `mcp__chrome-devtools__*` as required tools (deprecated 2026-04-15), and Phase 8 expects local task storage that was removed in Phase 6. Steps S015 expect 403 but auth layer returns 401.
- **Root cause:** Scenario was written before Phase 6 + 2026-04-15 dev-browser migration.
- **Proposed fix:**
  - File: `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md`
  - Frontmatter: Change `required_tools` to `browser_stack: dev-browser` (per Rule 8 + 9.required_tools)
  - S015 Verify: Update from "Response 403" to "Response 401 (auth before RBAC)"
  - S016 Verify: Update from "Response 403" to "Response 403 sudo_required (sudo gate before RBAC)"
  - Phase 8 (S020/S021): Either remove (kanban not yet GitHub-Project-aware) OR add GitHub Project linkage step before S020
- **Verification:** Re-run scenario passes without DEFERRED steps.
- **Priority rationale:** Keeps scenario file accurate. Affects test result quality.

### P2-PROP-002: TeamListView.tsx (simple) vs TeamCreationWizard.tsx (advanced) duplication
- **Source:** SCEN-010 fix in BUG-001 only touched the simple dialog
- **Problem:** Two team creation paths exist: simple (Sidebar Teams tab → Create Team) at `components/sidebar/TeamListView.tsx` and advanced wizard at `components/teams/TeamCreationWizard.tsx`. They have different fields (advanced has GitHub Project, COS dropdown, Orchestrator dropdown, repos; simple has just name/description/agents). They have different validation rules. They lead to different UX outcomes.
- **Root cause:** Two separate dialogs evolved separately. No shared component.
- **Proposed fix:**
  - File: Refactor to a single `TeamCreateDialog` with `mode: 'simple' | 'advanced'` prop
  - File: `components/sidebar/TeamListView.tsx:347` — use the unified dialog with mode='simple'
  - File: `components/teams/TeamCreationWizard.tsx` — refactor to use the unified dialog with mode='advanced'
  - File: Validation rules consolidated in the dialog component itself
- **Verification:** Both create-team paths produce equivalent results (with appropriate mode-specific fields).
- **Priority rationale:** Reduces drift. Phase 6 migration would have only needed to touch one file.

## P3 Proposals (low priority / nice to have)

### P3-PROP-001: Wizard step counter inconsistency for in-team agents
- **Source:** Confirmed pattern from SCEN-008/010
- **Problem:** Wizard says "Step 4 of 7" then jumps to "Step 5 of 6" mid-flow because the folder step is skipped for in-team agents (folder is auto-determined). User sees the total denominator change.
- **Root cause:** Step 5 (folder) is skipped server-side based on TitleSelection. The total recalculates dynamically.
- **Proposed fix:**
  - File: `components/AgentCreationWizard.tsx`
  - Change: Pre-compute the total step count based on chosen client + title BEFORE displaying step 1. So the user sees "Step N of 6" consistently throughout.
- **Verification:** Step counter denominator is stable across all steps.
- **Priority rationale:** Cosmetic UX. Affects user trust in wizard flow.

## Summary table

| ID | Priority | Source | File(s) | Risk |
|----|----------|--------|---------|------|
| P0-PROP-001 | P0 | ISSUE-001 | services/teams-service.ts, lib/team-tasks-registry.ts | MED |
| P0-PROP-002 | P0 | ISSUE-001 | docs/MIGRATION-PHASE6.md (new), 4 scenarios | LOW |
| P1-PROP-001 | P1 | SCEN-007+008+009+010 | components/agent-profile/TitleAssignmentDialog.tsx | MED |
| P1-PROP-002 | P1 | ISSUE-004 | services/element-management-service.ts, Cemetery UI | MED |
| P1-PROP-003 | P1 | ISSUE-002+003 | lib/agent-auth.ts, route handlers | LOW |
| P2-PROP-001 | P2 | meta | tests/scenarios/SCEN-010_*.scen.md | LOW |
| P2-PROP-002 | P2 | duplication | TeamListView.tsx + TeamCreationWizard.tsx | HIGH |
| P3-PROP-001 | P3 | UX | components/AgentCreationWizard.tsx | LOW |
