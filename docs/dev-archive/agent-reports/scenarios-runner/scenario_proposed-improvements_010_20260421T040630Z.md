# SCEN-010 — Improvement Proposals (Rule 11 11th-HOUR Analysis)

**Based on:** `reports/scenarios-runner/SCEN-010_20260421T040630Z.report.md`
**Run:** 2026-04-21T04:06:30Z, verdict PASS (27/30, 2 skip, 3 adapt)
**Branch:** feature/team-governance (HEAD 20da2e47 — unchanged)

## Executive Summary

SCEN-010 ran to completion with the R12 composition-check backend API functioning perfectly — all four probes (incomplete → complete → degraded) returned exactly the expected JSON. Zero regressions. The UI, however, has **no surface for the user to discover that a team is R12-incomplete**. The composition-check is an API-only feature. A user who builds a partial team gets no warning, no pill, no banner — only the API knows. This is the single highest-leverage improvement this run.

Three proposals this run (1× P1, 2× P2). No P0. No worktree work. No phase-3 code changes unless the user approves below.

---

## P1 Proposals

### PROP-P1-001 — Surface R12 composition status in the Teams UI

**Problem.** `GET /api/teams/{id}/composition-check` correctly returns `{complete:false, missingTitles:[...]}` — verified in SCEN-010 steps S013, S019, S024. BUT the UI has zero visual indication. The /teams list page shows "4 agents" on the card — no warning. The team dashboard at /teams/{id} shows "Agents (4)" in the overview — no warning. A user who is told "your team needs CHIEF-OF-STAFF, ARCHITECT, ORCHESTRATOR, INTEGRATOR, and MEMBER" by R12 has no way to realize they're missing two titles without opening devtools and calling the API themselves.

**Root cause.** R12 was implemented at the API/service layer (`services/team-service.ts` composition-check logic) but no UI consumer subscribes to the endpoint. The team card component (`components/TeamListView.tsx`) and the team dashboard (`app/teams/[id]/page.tsx`) both fetch team data from `/api/teams` but never from `/api/teams/{id}/composition-check`.

**Proposed fix.**

1. Create a thin hook `hooks/useTeamComposition.ts` that polls `/api/teams/{id}/composition-check` every 15s and returns `{complete, missingTitles, presentTitles}`.
2. In `components/TeamListView.tsx` (the /teams list page team card):
   - After the "N agents" line, render a pill. If `complete === true` show a green check + "Complete". If `complete === false` show an amber warning + "Missing: {missingTitles.join(', ')}".
   - Keep the pill `opacity-70` so it's informational, not alarming.
3. In `app/teams/[id]/page.tsx` (the team dashboard Overview tab):
   - Above "Agents (N)" heading, if `complete === false` render a top banner:
     ```
     <div class="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3">
       <AlertTriangle className="inline w-4 h-4 text-amber-400 mr-2" />
       This team is non-functional under R12. Missing titles: <strong>{missingTitles.join(', ')}</strong>.
       Add agents with these titles or use the Add Agent button above.
     </div>
     ```
   - When `complete === true` show a subtle green success pill below the heading.

**File-level changes.**
- New: `hooks/useTeamComposition.ts` (~30 LOC, mirror of `hooks/useTasks.ts` polling pattern)
- Modify: `components/TeamListView.tsx` (add 10-15 LOC to team card render)
- Modify: `app/teams/[id]/page.tsx` (add banner component, ~20 LOC)
- Import: `lucide-react` AlertTriangle (already imported elsewhere in team components)

**Verification.**
- Run SCEN-010 again after the fix. S014 should now be able to observe the warning badge directly without falling back to API call.
- Manual: create team → open /teams → confirm pill reads "Missing: orchestrator, integrator". Add ORCHESTRATOR → confirm pill updates to "Missing: integrator" within 15s.

**Estimated risk.** LOW. Additive UI — no existing behavior changes. Polling interval is 15s (lighter than the 5s used by useTasks).

**Estimated effort.** 1-2 hours including the hook + both UI surfaces + tests.

**Dependencies.** None.

---

## P2 Proposals

### PROP-P2-001 — Kanban task creation without GitHub Project

**Problem.** `POST /api/teams/{id}/tasks` returns 400 "Cannot create task: team has no GitHub Project linked" when the team has no GitHub Project. This blocks the entire kanban-task workflow in any scenario that doesn't first link a project, and it's been recurring for 4+ scenarios (SCEN-002, SCEN-003, SCEN-006, now SCEN-010). First-time users who open the kanban view and type a task get a cryptic error with no guidance.

**Root cause.** The `task-service.ts` `createTask()` function hard-requires a linked `githubProjectNumber` on the team record. No fallback to local-only tasks; no UI warning that explains *why* the modal's submit button silently does nothing.

**Proposed fix.** Two-phase.

**Phase A (quick fix, 30 min):** Show an inline banner in the kanban view when `team.githubProjectNumber == null`:
```jsx
// components/team-meeting/TaskKanbanBoard.tsx (top of component)
{!team.githubProjectNumber && (
  <div class="rounded-lg border border-blue-500/50 bg-blue-500/10 p-3 mb-4">
    <Info className="inline w-4 h-4 text-blue-400 mr-2" />
    This team has no GitHub Project linked. Tasks are disabled until you link one.
    <Link href={`/teams/${team.id}?tab=repos`} class="underline ml-1">Link a GitHub Project →</Link>
  </div>
)}
```
And disable the "Add task" buttons when the check is true. This at least tells the user *why* the feature doesn't work.

**Phase B (longer-term, 4-6 hours):** Allow local-only tasks. Add a `storageMode: "github" | "local"` field on the team record. Local-mode tasks live only in `tasks-{teamId}.json` and never sync to GitHub. The existing `task-service.ts` logic branches on this field. The UI gets a toggle in the team Settings page.

**File-level changes (Phase A only, recommended first):**
- Modify: `components/team-meeting/TaskKanbanBoard.tsx` (add banner + disable buttons, ~20 LOC)
- Modify: `components/team-meeting/TaskCreateForm.tsx` (show informative error if 400 fires anyway, ~10 LOC)

**Verification.** Run SCEN-010 S020 — quick-add textarea should be visibly disabled, user sees an informative link to link a project.

**Estimated risk.** LOW for Phase A. MED for Phase B (touches server + client + team schema).

**Dependencies.** None for Phase A. Phase B depends on settling the design (GitHub is part of the team abstraction by prior design decisions — may want user conversation before implementing).

### PROP-P2-002 — Cemetery skipped by hard-delete should be discoverable

**Problem.** When a user clicks "Also delete agent folder" in the Delete Agent dialog, the deletion is HARD — the registry entry is removed AND the cemetery is skipped entirely (no archive entry). This is the correct behavior (hard delete means permanent), but it's not documented anywhere and it surprises both scenario runners and real users who expect "all deletions go to cemetery for possible revive". In SCEN-010 S023, this became an ADAPTED step because the scenario author assumed cemetery would always have an entry.

**Root cause.** The DeleteAgent pipeline in `services/element-management-service.ts` has two paths:
- `alsoDeleteFolder === true` → hard delete, `services/cemetery-service.ts` is NEVER called
- `alsoDeleteFolder === false` → soft delete, cemetery entry created

The dialog itself (`components/agent-profile/DangerZone.tsx` or similar) does not explain this distinction. The checkbox label "Also delete agent folder" implies file deletion, not "skip cemetery archive entirely".

**Proposed fix.** Expand the delete-dialog UX.
1. When the checkbox is checked, show a secondary warning line:
   ```
   ⚠️ Hard delete: this agent will NOT be archived to the cemetery. Reviving will not be possible — you will have to re-create the agent from scratch.
   ```
2. Also update the scenario authoring guide (`SCENARIOS_TESTS_RULES.md`?) to note this semantic: "S025/S028-type cemetery-check steps should use soft-delete OR expect an empty cemetery when hard-delete is used".

**File-level changes.**
- Modify: delete-agent confirmation dialog component (~10 LOC)
- Modify: `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md` S023 to explicitly handle both paths (authoring fix)

**Verification.** Run SCEN-010 S023 again after scenario text is updated; it should PASS directly without adaptation.

**Estimated risk.** LOW. Pure text + warning-line addition.

**Dependencies.** None.

---

## Proposals NOT Pursued

Things I noticed but chose not to propose because they'd be over-engineering for a PASS run:

1. **401 vs 403 on RBAC probes.** S015/S016 expected 403 (role-based denial), got 401 (auth-required denial). 401 is stronger defense-in-depth (rejects before RBAC even runs). Scenario text outdated, not a bug. I could propose updating the scenario text to match — but same fix already applies in SCEN-003 memory, so it's a generic scenario-authoring pattern to fix across scenarios (not SCEN-010-specific).
2. **Scenario's Delete Team dialog description ("Delete Agents Too" checkbox).** The current dialog only offers a password + single "Delete Team" button, which reverts agents to AUTONOMOUS. There is no "Delete Agents Too" checkbox anymore. The scenario S025 text says "Delete Agents Too" but the real flow is "Revert to AUTONOMOUS + user must delete each agent separately". Could propose adding a proper "Delete Agents Too" button, but I'm not sure it's the desired UX (the MANAGER + some team agents shouldn't be deleted without explicit per-agent confirmation). Defer to user decision.
3. **MANAGER inclusion in team agentIds.** The team created in S009 has MANAGER in its agentIds because I selected MANAGER as the seed agent (dialog requires at least 1). Composition-check reports 4 agents (MGR, COS, architect, member) but MANAGER is a host-wide singleton that conceptually shouldn't count toward team composition. Could argue for "filter out MANAGER from team.agentIds at display time", but this would require deeper design discussion — not a quick fix.

---

## Phase 3 Implementation Recommendation

All three proposals (PROP-P1-001, PROP-P2-001, PROP-P2-002) are additive / low-risk / contained. If you approve them during Phase 2 review, Phase 3 implementation should take 3-5 hours total across three worktrees (one per proposal). None of them interact with the others.

**Recommended order:**
1. PROP-P1-001 first (highest user-visible value, shortest ROI)
2. PROP-P2-001 Phase A (quick UX win for kanban users)
3. PROP-P2-002 (documentation + tiny UI warning)

PROP-P2-001 Phase B should be deferred to a separate design conversation — probably a TRDD discussing "local-only tasks" as a first-class concept.
