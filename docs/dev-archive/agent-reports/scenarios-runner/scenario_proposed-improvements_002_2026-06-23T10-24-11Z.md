# SCEN-002 — 11th-HOUR Improvement Proposals

**Based on report:** `reports/scenarios-runner/SCEN-002_2026-06-23T10-24-11Z.report.md`
**Run:** 20260623T094045Z · branch governance-rules · v4.0.2 governance
**Verdict:** PASS (53 PASS, 4 ADAPTED, 4 DEFERRED, 1 N/A, 0 app bugs, 1 authoring bug fixed)

The scenario's primary subjects all PASS. The proposals below address the
*deviations* between the scenario's written expectations and the app's current
behavior — most are app/UX gaps or authoring drift, plus the cross-scenario
cemetery design conflict carried over from SCEN-001.

---

## P0 — none

No P0 (no data-loss, no security hole, no broken core flow). The hard-delete
"no cemetery" behavior is intentional (P0-003), not a bug.

---

## P1-001: COS-demotion is ungated at the Title Assignment Dialog (potential COS-less team)

**Problem.** S031 found that opening the Title Assignment Dialog on the team's
CHIEF-OF-STAFF (Aindrea) shows MEMBER / ORCHESTRATOR / ARCHITECT / INTEGRATOR
all ENABLED (cursor:pointer, `disabled=false`). Only AUTONOMOUS is disabled
(standalone-only). R4.7 says the COS cannot be removed while the team exists —
this is enforced for the *agentIds-removal* path (the team-edit modal keeps the
COS selected), but NOT for the *title-change* path. A user (or the runner) could
pick another team title for the COS from the dialog and vacate the COS slot.

**Root cause (hypothesis — needs verification).** The dialog's per-card disable
logic (the same logic that disables CHIEF-OF-STAFF on OTHER members and
ORCHESTRATOR when held) does not have a rule "if THIS agent is the team's
current chiefOfStaffId, disable every other team title." It disables based on
*singleton occupancy by others*, not on *self being the COS*.

**Concrete fix.** In the Title Assignment Dialog card-state computation
(the component that renders the radio cards — `components/governance/`
TitleAssignmentDialog.impl.tsx, currently a working-tree-modified file per
`git status` at run start), add a guard: when `agent.id ===
team.chiefOfStaffId`, render MEMBER/ORCHESTRATOR/ARCHITECT/INTEGRATOR as
`disabled` with the reason text "The team's Chief-of-Staff cannot be demoted
while the team exists. Delete the team or transfer COS first." Mirror the
existing singleton-disable styling (opacity 0.6, cursor not-allowed).

**Belt-and-braces (server).** Confirm `ChangeTitle` in
`services/element-management-service.ts` rejects a title change that would
vacate `team.chiefOfStaffId` without a replacement (a Gate that throws
"team would be left without a COS"). If that server gate already exists, the
dialog gap is "only" a UX defect (the user gets a 4xx instead of a disabled
card); if it does NOT exist, this is a real R3/R11 invariant hole.

**Verification.**
1. Reproduce S031: create a team, open the COS's title dialog → the 4 team
   titles must now be disabled with the new reason text.
2. (Server) Attempt `ChangeTitle(cosId, MEMBER)` directly in a unit test →
   must throw/refuse.
3. Re-run SCEN-002 S031 (rewrite it to assert the disabled state, matching
   the now-true behavior).

**Priority rationale.** P1 (not P0) because the *removal* path is gated, the
runner could not actually create a COS-less team (Rule 2/3 stopped it), and the
server may already refuse. But a path to a COS-less team is a governance
invariant risk worth closing.

---

## P1-002: Reconcile the cemetery soft-delete design conflict (SCEN-001 ↔ SCEN-002)

**Problem.** S059 expects deleted test agents to appear in the cemetery; S060
purges them. But `components/DeleteAgentDialog.tsx` ALWAYS sends `hard=true`
(SCEN-002's own P0-003 decision to avoid registry tombstones), so G03
(`if (!hard)` archive-to-cemetery in `services/element-management-service.ts`)
is skipped → zero cemetery entries. SCEN-001 just filed the same finding as
P1-001 (the unchecked-folder path also produces no cemetery AND an orphan
folder). The two scenarios + the dialog now hold three inconsistent positions:
- SCEN-001 expects soft-delete + cemetery on unchecked-folder.
- SCEN-002 expects hard-delete + no cemetery (P0-003).
- The dialog hard-codes `hard=true` always.

**Root cause.** `DeleteAgentDialog.tsx:~67` `handleDelete()` sets
`params.set('hard','true')` unconditionally; the "Also delete agent folder"
checkbox only toggles `deleteFolder`. There is no UI affordance to soft-delete
(archive to cemetery) at all, even though the server fully supports it
(`?hard=false`).

**Concrete fix (pick ONE direction — needs a product decision, hence a
proposal not an in-place fix; patching it would re-break whichever scenario
relies on the current behavior).**

- **Option A (recommended): make the dialog honor a soft/hard choice.** Add a
  second checkbox or a two-button footer ("Move to Cemetery" vs "Delete
  Forever"). "Move to Cemetery" → `hard=false` (registry tombstone + cemetery
  zip, folder preserved or removed per the folder checkbox). "Delete Forever" →
  `hard=true&deleteFolder` (current). Then update SCEN-001 to use "Move to
  Cemetery" and keep SCEN-002 on "Delete Forever". This satisfies BOTH
  scenarios and exposes the server capability.
- **Option B: keep hard=true always, and update SCEN-001 + SCEN-002.** Remove
  the cemetery expectation from SCEN-002 S059/S060 (already adapted in this
  run) and remove the soft-delete expectation from SCEN-001 S035/S036.

**Verification.** After Option A: SCEN-001's soft-delete steps produce a
cemetery entry; SCEN-002 S055/S056 (Delete Forever) produce none. After
Option B: both scenarios' .md updated; no behavior change.

**Priority rationale.** P1 — it's a cross-scenario contradiction that makes two
scenarios un-passable as-written, and the unchecked-folder orphan (SCEN-001's
finding) is a real data-hygiene defect. Coordinated with SCEN-001 P1-001.

---

## P1-003: Sidebar team-grouping does not refresh after team creation

**Problem.** S022: after CreateTeam, the Agents-tab sidebar kept the new
members under "NO-TEAM"; the "SCEN-TEST-TEAM-ALPHA" group only appeared after a
full page reload. The "Refresh agents" button refetches agents but does not
re-group by team.

**Root cause.** Team membership is stored ONLY in `team.agentIds` (no
denormalized `teamId` on the agent record — confirmed for every agent including
pre-existing ones). The sidebar's grouping derives membership by
cross-referencing the teams list, but the in-place "Refresh agents" path
re-fetches `/api/agents` (or `/api/sessions`) WITHOUT re-fetching `/api/teams`
or re-running the grouping, so the just-created team is invisible to the grouper
until a reload re-fetches both.

**Concrete fix.** In the sidebar agent-list hook (`hooks/useAgents.ts` /
wherever the grouping is computed), make the team-create success handler (or the
"Refresh agents" button) ALSO invalidate/re-fetch the teams list, OR have the
grouping subscribe to the teams store so a team mutation re-renders the groups.
The CreateTeam POST already returns the new team — push it into the teams state
optimistically and re-group.

**Verification.** Create a team via the UI → the team group header appears in
the Agents sidebar WITHOUT a manual reload. Re-run SCEN-002 S022 and drop the
"full reload" workaround.

**Priority rationale.** P1 — a real UX defect: the user reasonably concludes the
team-join failed (members still under NO-TEAM) when in fact titles + plugins
updated correctly. Affects every team-create flow.

---

## P2-001: Title Assignment "Profile" tab swallows synthetic clicks (automation + a11y signal)

**Problem.** The second-row Profile tab (at ~(356,101)) frequently did NOT
switch the main view to the Profile sub-panel when clicked via
`element.click()` inside `page.evaluate`; it reliably opened only via
`page.mouse.click(x,y)`, sometimes needing 2-3 retries. The Overview/Config/
Advanced sub-tabs only mount once the panel actually switches.

**Root cause (hypothesis).** The tab likely uses a pointer-event-only handler
(`onPointerDown` / a custom drag-aware handler) rather than a plain `onClick`,
so a synthetic `click` event (no preceding pointerdown/up) is ignored. React
Tabs built on a roving-tabindex or pointer-capture pattern show this.

**Concrete fix.** Ensure the Profile tab (and the Overview/Config/Advanced
sub-tabs) respond to a plain keyboard/`onClick` activation, not only pointer
events. This also improves keyboard accessibility (a tab that only responds to
mouse pointer events is not keyboard-operable — an a11y defect). Add
`role="tab"` + `onKeyDown` (Enter/Space) if missing.

**Verification.** `page.locator('button:has-text("Profile")').click()` opens the
panel first try; keyboard Tab+Enter onto the Profile tab activates it.

**Priority rationale.** P2 — primarily automation flakiness (worked around with
mouse-click + retry), but the underlying pointer-only handler is a genuine
keyboard-a11y gap.

---

## P2-002: Kanban github-project gate removed but S038/S039 still DEFERRED on it

**Problem.** S038 found that clicking "Add task" opens an inline new-task form
with NO "Team has no GitHub project linked" error — the gate the scenario cites
as the reason S038/S039 are deferred. If local tasks work again, those steps are
now testable without a GitHub fixture.

**Root cause.** Either the github-project gate was removed (local-task model
restored) or moved to submit-time. Not confirmed (no task submitted — scenario
defers, and submitting would create cleanup-requiring state).

**Concrete fix.**
1. Confirm the current kanban task model (local vs github-only) by reading
   `services/teams-service.ts` (the line-30 comment the scenario cites) and the
   `/api/teams/[id]/kanban/items` POST handler.
2. If local tasks work: rewrite SCEN-002 S038/S039 from DEFERRED to live steps —
   create a task in Backburner, drag it to another column, verify, then delete
   it (and add the task file to cleanup). Update the Phase 8 AUTHORING note.
3. If still github-gated at submit-time: keep DEFERRED but fix the inline-form
   premise (the form shouldn't open if creation will be rejected — show the gate
   up front).

**Verification.** Re-run with the rewritten S038/S039; the kanban CRUD path is
exercised end-to-end (or the gate is shown before the form opens).

**Priority rationale.** P2 — improves coverage (kanban CRUD is currently
untested in this scenario) and removes stale authoring assumptions.

---

## P2-003: Kanban board columns drifted from docs (TRDD-v2 14-stage)

**Problem.** S037: the board shows the TRDD-v2 14-stage pipeline
(Backburner/To Do/Design/Dispatch/Dev/Testing/AI Review/Human Review/Complete/
Publish/Published/Deploy/...) instead of the 5 columns
(Backlog/To Do/In Progress/Review/Done) the scenario and older docs reference.

**Concrete fix.** Update SCEN-002 S037's expected columns to the current
TRDD-v2 set (or assert "board loads with ≥5 columns + per-column Add task"
generically so it survives future column changes). Sweep docs/README for the
obsolete 5-column kanban description and update to the TRDD-v2 model.

**Verification.** S037 asserts the actual columns; doc grep for "Backlog.*In
Progress.*Review.*Done" finds no stale references.

**Priority rationale.** P2 — pure doc/scenario drift; the board works.

---

## P3-001: Auto-COS member count in Edit Team confuses the scenario (off-by-COS)

**Problem.** S041/S042 expected the Edit Team modal to show 2 selected
(alpha+beta) and drop to 1 after deselecting alpha. Actual: 3 selected
(alpha+beta+COS Aindrea) → 2 after deselect. The COS is a full `agentIds`
member, so the counts are correct, but the scenario was authored pre-auto-COS.

**Concrete fix.** Update SCEN-002 S041/S042/S046 expected counts to account for
the auto-COS (3→2→3). Optionally, in the Edit Team modal, visually distinguish
the COS row (a "COS" badge + non-deselectable, reinforcing R4.7's
agentIds-removal protection) so the count is self-explanatory.

**Verification.** S041/S042 assert the COS-inclusive counts; the COS row shows a
badge and resists deselection.

**Priority rationale.** P3 — cosmetic/authoring; counts are functionally correct.

---

## P3-002: Wizard launcher is the "Create Agent" TEXT button, not the "+" icon

**Problem.** S007/S010: the "+" icon button (`aria-label="Create new agent"`)
toggles the sidebar compact/normal view; the WIZARD is launched by the separate
"Create Agent" TEXT button (always present in the sidebar header, x=1,y=122).
Two buttons with near-identical `aria-label`/text intent ("Create new agent" vs
"Create Agent") is confusing for users and automation.

**Concrete fix.** Disambiguate: give the icon button a clearer label (e.g.
"Toggle compact view" — actually it already has "Switch to compact/normal view"
as a sibling, so the create-icon's `aria-label="Create new agent"` is the
misnomer). Either (a) make the "+" icon ALSO open the wizard (most users expect
"+" = new), or (b) relabel the icon so it doesn't claim to "Create new agent."

**Verification.** Clicking the "+" icon opens the wizard (option a) OR its
aria-label no longer says "Create new agent" (option b). A11y scan shows no two
controls both labeled to create an agent.

**Priority rationale.** P3 — discoverability/clarity; both paths exist and the
text button works.

---

## P3-003: Plugin install lags the title-change confirmation (async, ~6s)

**Problem.** S048: immediately after the ORCHESTRATOR title-change sudo
confirmed, `settings.local.json` briefly showed only `ai-maestro-plugin` (no
orchestrator plugin); after ~6s the orchestrator plugin appeared. The title is
set synchronously but the role-plugin install completes asynchronously.

**Concrete fix.** This is acceptable behavior (plugin install IS slow), but the
UI should signal it: show a "Installing role-plugin…" spinner in the Config tab
between title-change and install-complete, and ensure the Config/Overview
re-renders when the install finishes (don't require a tab switch to see the new
plugin).

**Verification.** After a title change, the Config tab shows an installing
state, then auto-updates to the new plugin without a manual refresh.

**Priority rationale.** P3 — minor UX polish; the install completes correctly,
just not instantly, and a user watching the Config tab might think it failed.

---

## Summary table

| ID | Title | Priority | Type |
|----|-------|----------|------|
| P1-001 | COS-demotion ungated at title dialog | P1 | app bug / governance invariant |
| P1-002 | Cemetery soft-delete design conflict (SCEN-001↔002) | P1 | cross-scenario reconciliation |
| P1-003 | Sidebar team-grouping stale after create | P1 | app UX bug |
| P2-001 | Profile tab swallows synthetic clicks (a11y) | P2 | app a11y / automation |
| P2-002 | Kanban github-gate removed; un-defer S038/S039 | P2 | coverage / authoring |
| P2-003 | Kanban columns drifted from docs | P2 | doc/scenario drift |
| P3-001 | Auto-COS member-count off-by-COS in scenario | P3 | authoring |
| P3-002 | Wizard launcher = text button, not "+" icon | P3 | UX clarity |
| P3-003 | Plugin install lags title-change (async) | P3 | UX polish |

Plus 1 authoring bug already fixed in-run (S054 → DEFERRED; the RBAC
no-self-modification probe belongs in a backend unit test, not a UI step).
