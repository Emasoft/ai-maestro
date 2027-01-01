# SCEN-001 — 11th-HOUR Improvement Proposals

**Based on report:** `reports/scenarios-runner/SCEN-001_2026-06-23T08-44-04Z.report.md`
**Run ID:** 20260623T084404Z
**Branch:** governance-rules @ 014fbd65
**Verdict:** PARTIAL (36/39 PASS, 1 FAIL, 1 app finding, 4 issues)

The title-change lifecycle works flawlessly, including the v4.0.2 leave-team →
AUTONOMOUS role-plugin swap. The deliverable below focuses on the cemetery/soft-delete
conflict (the one FAIL), three scenario-authoring/UX reconciliations, and one
test-infrastructure improvement.

---

## P1-001 — Reconcile the soft-delete / cemetery / orphan-folder semantics across SCEN-001 and SCEN-002

### Problem
SCEN-001 S035 expects "Delete Agent with the folder-checkbox UNCHECKED" to perform a
SOFT delete that (a) removes the agent from the active registry, (b) PRESERVES the
`~/agents/<name>/` workdir for later revive, and (c) ARCHIVES a zip to the cemetery
(so S036 can verify and S037 can purge). In practice the unchecked-folder path:
- removes the registry entry (no tombstone),
- preserves the folder, BUT
- creates NO cemetery archive.

The result is an **orphan folder** with no registry entry and no cemetery archive —
strictly worse than either a clean hard-delete (folder gone) or a true soft-delete
(folder kept + revivable from cemetery). S036 fails (agent absent from cemetery).

### Root cause (verified)
- `components/DeleteAgentDialog.tsx:42-94` `handleDelete()` hard-codes
  `params.set('hard', 'true')` at line 67. Only `deleteFolder` is checkbox-controlled.
- `app/api/agents/[id]/route.ts:160-163` reads `hard` and `deleteFolder` as separate
  query params and forwards both to `DeleteAgent`.
- `services/element-management-service.ts:6128-6147` (G03) archives to cemetery ONLY
  when `hard === false`; line 6145-6146 logs "Hard-delete — skipping cemetery archive".
- G09 folder deletion runs only when `hard && deleteFolder`.
- So every delete from this dialog is `hard=true` → cemetery is never populated, and the
  folder is kept iff the checkbox is unchecked.

The line-67 comment explicitly attributes the always-hard choice to **SCEN-002 P0-003**:
the soft path was leaving a `deletedAt` tombstone in registry.json, so the dialog was
made always-hard. Thus SCEN-001 and SCEN-002 hold genuinely conflicting expectations.

### Proposed fix (a design decision — pick ONE)
**Option A — Restore a true soft-delete for the unchecked path (matches SCEN-001):**
- `DeleteAgentDialog.tsx`: when the folder checkbox is UNCHECKED, send `hard=false`
  (soft-delete → G03 archives to cemetery, folder kept). When CHECKED, send
  `hard=true&deleteFolder=true` (permanent, folder gone, no cemetery — current behavior).
  ```ts
  // components/DeleteAgentDialog.tsx ~line 66
  const params = new URLSearchParams()
  if (deleteFolder) { params.set('hard', 'true'); params.set('deleteFolder', 'true') }
  // else: omit hard → server default hard=false → soft-delete + cemetery archive
  ```
- Then address the SCEN-002 P0-003 tombstone concern at the SOURCE: ensure
  `getAgent()`/list endpoints + sidebar filter out soft-deleted entries by default
  (`deletedAt != null` excluded unless `includeDeleted=true`). Verify
  `lib/agent-registry.ts` already does this for the active-list path; if it does, the
  tombstone is invisible in the UI and SCEN-002's concern is resolved without forcing
  always-hard.

**Option B — Keep always-hard, drop the misleading folder-preservation, update SCEN-001:**
- `DeleteAgentDialog.tsx`: when unchecked, still send `hard=true` but ALSO `deleteFolder=true`
  is NOT set — however, change the copy so the user understands the folder will be kept
  only as inert orphan, OR (cleaner) make "Delete Forever" always remove the folder and
  remove the folder checkbox entirely. Then rewrite SCEN-001 S035/S036/S037 to expect a
  hard-delete (no cemetery) and drop the cemetery-archive assertion.

**Recommendation:** Option A. The cemetery + revive feature is real, valuable, and
already implemented server-side; the always-hard UI shortcut silently disabled it. The
tombstone problem is better solved by list-filtering than by removing soft-delete.

### Verification
- After Option A: `DELETE /api/agents/<id>` (no `hard`) → agent absent from active list,
  `~/agents/<name>/` present, a `<name>-export-<ts>.zip` appears in `~/.aimaestro/cemetery/`.
  Re-run SCEN-001 S035→S036→S037: S036 finds the entry, S037 purges it.
- Confirm `GET /api/agents` (no `includeDeleted`) does NOT list the soft-deleted agent
  (closes SCEN-002 P0-003).

### Priority rationale
P1 (not P0): the lifecycle under primary test passes; this is a delete-path semantics
bug affecting the cemetery/revive feature and one cleanup step, and it requires a
cross-scenario design decision rather than a mechanical patch.

---

## P1-002 — Add (or relocate) the RBAC-403 unit test referenced by S014 and S032

### Problem
S014 and S032 both state the true post-authentication RBAC denial (a MEMBER getting 403
when trying to change another agent's title with a valid Bearer) is covered by
`tests/authorization.test.ts`. That file does not exist at that path
(`find tests -name "authorization*.test.ts"` → empty). The scenario leans on this test
to justify NOT exercising the 403 path live (the UI always sends correct auth), so the
missing test leaves the 403 path unverified anywhere.

### Root cause
Test file missing or moved; scenario reference is stale.

### Proposed fix
Add `tests/authorization.test.ts` (vitest) covering, with a real AID Bearer token:
- MEMBER → 403 when PATCHing another agent's `governanceTitle`.
- COS → 200 for own-team agent title change; 403 for out-of-team.
- MANAGER → 200 for any agent.
- The auth-layer 401 cases (no Bearer + `X-Agent-Id`; mismatched `X-Agent-Id`) already
  covered by `lib/agent-auth.ts` — assert them here too.

```bash
# Verification
yarn test tests/authorization.test.ts
```

### Priority rationale
P1: a governance/security path (wrong-role title change) is currently unverified by both
the scenario (deliberately deferred to the test) and the (missing) test.

---

## P2-001 — Update SCEN-001 wording: standalone-title dialog shows team titles DISABLED, not HIDDEN

### Problem
S015/S016 expect only AUTONOMOUS/MANAGER/MAINTAINER to be "visible" for a no-team agent.
The UI shows all 8 titles and DISABLES the team-requiring ones with helpful text
("Requires team membership. Assign this agent to a team first."). The enforcement is
correct and the UX is arguably better; only the scenario wording is stale.

### Root cause
Scenario authored against an older hide-titles UX; the UI evolved to show-with-disable.

### Proposed fix
Edit `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md` S015/S016 to expect:
"all titles shown; AUTONOMOUS and MAINTAINER selectable; MEMBER/CHIEF-OF-STAFF/
ORCHESTRATOR/ARCHITECT/INTEGRATOR disabled with 'Requires team membership'; MANAGER
disabled (singleton, names current holder)."

### Verification
Re-read the scenario; S015/S016 PASS conditions now match the show-with-disable UI.

### Priority rationale
P2: authoring-only; the app behavior is correct and superior.

---

## P2-002 — Clarify whether Create Team is a strict (sudo) route; align S017

### Problem
S017 expects a governance-password prompt during Create Team; none appeared this run
(team + auto-COS created successfully). The team-create either is not strict, or used a
cached sudo token from a prior strict op within 60s.

### Root cause
Ambiguity: `security-registry.json` lists `DELETE /api/teams/[id]` as strict but it is
unclear whether `POST /api/teams` (create) is strict.

### Proposed fix
- Decide policy: team creation is a privileged op (it auto-creates an agent + installs a
  plugin), so it SHOULD be strict. If so, ensure `POST /api/teams` is in
  `security-registry.json` and the Create Team flow always requires a fresh sudo token.
- Align SCEN-001 S017: if strict, the scenario must handle the sudo modal; if not, drop
  the password-prompt expectation.

### Verification
Create a team twice >60s apart with no other strict op between; a sudo modal should
appear each time (if strict).

### Priority rationale
P2: a governance-surface clarification; current outcome was correct.

---

## P2-003 — Anchor the Help/Assistant drawer within the viewport (or fully hide when collapsed)

### Problem
The Help/Assistant panel is a right-side slide-in drawer anchored at x=1280-1700, fully
off-screen in a 1280px viewport. Its `position:fixed` DOM leaks into full-page text
queries and shifts profile-tab x-positions, repeatedly interfering with DOM-based
automation (and would confuse a screen reader / a narrow-viewport user too).

### Root cause
Drawer positioned past the right viewport edge; collapsed state keeps the DOM mounted
and `position:fixed` rather than `display:none`.

### Proposed fix
- Clamp the drawer's left edge to `min(anchorX, viewportWidth - drawerWidth)` so it never
  renders off-screen on narrow viewports.
- When collapsed/closed, unmount it or set `display:none` (not just translate off-screen),
  so its text/DOM doesn't leak into page-level queries.

### Verification
At 1280px width, open and close the Help drawer; confirm it is fully visible when open and
absent from `document.body.innerText` when closed.

### Priority rationale
P2: mostly a test-automation + narrow-viewport-a11y improvement (the runner now works
around it via the aria-label close button + x>850 tab detection).

---

## P3-001 — Make the per-scenario restore robust against a dirty setup-time backup

### Problem
`scenario-restore.sh` restores from the MOST RECENT `state-backups/SCEN-NNN_*` dir. When
a run begins with prior-run residue present, the setup-time backup captures that DIRTY
state; a later blanket restore would re-introduce the residue into registry.json /
teams.json — directly contradicting Rule 3 ("don't restore registry/teams after UI
cleanup"). This run avoided it by manually verifying state == a fresh clean baseline and
skipping the restore, but that is fragile.

### Root cause
The restore picks "newest backup" with no notion of "clean vs dirty baseline", and Rule 3
already says UI cleanup is authoritative for registry/teams.

### Proposed fix
- Have `scenario-restore.sh` restore ONLY the config files that the UI cannot clean (e.g.
  `governance.json`, `~/.claude/settings*.json`) and EXCLUDE `registry.json` / `teams.json`
  / `groups.json` from the replay by default (a `--include-registry` opt-in for the rare
  case where UI cleanup was impossible).
- Alternatively, have the setup script tag the backup `dirty` if any `scen*` agent/team is
  present at backup time, and have restore refuse to replay registry/teams from a
  `dirty`-tagged backup.

### Verification
Run a scenario with deliberate residue present at setup; confirm cleanup + restore leaves
registry/teams in the UI-cleaned state, not the residue-present setup snapshot.

### Priority rationale
P3: infrastructure hardening; the current run handled it correctly by manual verification,
but the next runner could be bitten if it blindly runs the restore script.

---

## Summary table

| ID | Priority | Title | Type |
|----|----------|-------|------|
| P1-001 | P1 | Reconcile soft-delete/cemetery/orphan-folder across SCEN-001 & SCEN-002 | Bug fix + design decision |
| P1-002 | P1 | Add/relocate the RBAC-403 unit test (tests/authorization.test.ts) | Test coverage |
| P2-001 | P2 | Update SCEN-001 wording: titles shown-disabled, not hidden | Scenario authoring |
| P2-002 | P2 | Clarify Create Team strict-route policy; align S017 | Governance/authoring |
| P2-003 | P2 | Anchor/hide the Help drawer for narrow viewports | UX / a11y / test infra |
| P3-001 | P3 | Make scenario-restore robust against a dirty setup backup | Test infra |
