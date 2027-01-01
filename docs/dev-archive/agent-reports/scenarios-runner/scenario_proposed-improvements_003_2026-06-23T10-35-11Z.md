# SCEN-003 — 11th-HOUR Proposed Improvements

**Based on report:** `reports/scenarios-runner/SCEN-003_2026-06-23T10-35-11Z.report.md`
**Run:** 20260623T103511Z (branch governance-rules, HEAD f7e9de26 — 0 app bugs, 0 source edits)
**Verdict:** PASS (40 PASS, 3 ADAPTED, 0 FAIL)

The scenario itself is healthy and the wizard works correctly. The value here
is in (a) fixing the stale scenario file so future runs don't keep re-deriving
the same three discrepancies, (b) two real UX gaps the cleanup phase exposed,
and (c) one defense-in-depth documentation gap.

---

## P1 — DeleteTeam dialog "delete agents" is title-only; no actual cascade (real UX bug)

**Problem.** The `/teams` DeleteTeam flow's second dialog is TITLED "Delete Team
Agents?" and asks "Do you want to delete also all the agents belonging to the
team?", but provides NO control to actually delete them. Pressing the only
action button ("Delete Team" after entering the governance password) **reverts**
members to AUTONOMOUS and hibernates them — it never deletes them. The dialog's
question is unanswerable; the button label contradicts the title.

**Evidence.** S040 screenshots S040c/S040d. Body text verbatim: "Do you want to
delete also all the agents belonging to the team? (Not deleting them will leave
them as AUTONOMOUS titled agents)" + footer "Agents will be reverted to
AUTONOMOUS and hibernated." This run had to delete the orphaned auto-COS
`cos-scen-test-wizard-team` (persona "Nikolai") in a SEPARATE manual step.

**Root cause.** The dialog component appears to have lost the "delete agents too"
branch (a checkbox or a second confirm button) that older builds had — prior-run
memory (2026-04-26) documented "Delete Team + Agents" relabeling and a "Delete
member agents too" checkbox. The current v0.35.54 build collapsed it to the
revert-only path while keeping the agent-deletion COPY.

**Fix.** In the team-delete dialog component (`components/sidebar/TeamListView.tsx`
and/or the `/teams` page DeleteTeamDialog), restore an explicit option:
- Add a checkbox "Also delete member agents (and their folders)" defaulting OFF.
- When checked, relabel the action button "Delete Team" → "Delete Team + Agents"
  and cascade `DeleteAgent(alsoDeleteFolder=true)` to each member (incl. auto-COS)
  through the element-management-service pipeline.
- When unchecked, keep the current revert-to-AUTONOMOUS+hibernate behavior, and
  retitle the dialog "Disband Team?" so the copy matches the action.

**Verification.** Re-run SCEN-003 S040 with the checkbox checked → team gone AND
auto-COS gone in one flow (no separate S040b). Unchecked path → members revert to
AUTONOMOUS, dialog title reads "Disband Team?".

**Priority rationale.** P1 (not P0): the data is recoverable and no destruction
happens, but the contradiction causes operator confusion and is the direct cause
of accumulating orphan auto-COS agents (ISSUE-004 — `scen003-test-wizard-team`,
`scen8-noplugin-team` orphans + their COS still on the host). It is a recurring
finding (SCEN-001/002 cleanup phases hit the same revert-not-delete behavior).

---

## P1 — Sidebar search returns "0 results" for hibernated agents in the default ACTIVE filter

**Problem.** After an agent is hibernated (e.g. by the team-disband revert), the
sidebar search ("Search by name, label, host…") returns "0 results" while the
ACTIVE filter is selected — even when the agent definitely exists. The agent only
becomes findable after manually switching to the ALL filter, THEN searching.

**Evidence.** S040: searching "cos-scen-test-wizard-team" → 0 results; searching
"Nikolai" (the label) → still 0 results; only after clicking ALL did "Nikolai"
return 1 result. The search box scopes to the currently-selected filter bucket
instead of spanning all agents.

**Root cause.** The search filter is applied AFTER the ACTIVE/ALL/HIBER/NO-TEAM
bucket filter, so a hibernated agent is excluded from the search domain while
ACTIVE is active.

**Fix.** In the sidebar agent-list component, when a search query is non-empty,
either (a) search across the full agent set regardless of the active bucket
filter, or (b) auto-switch to ALL (and visually indicate it) when the query
yields 0 matches in the current bucket. Option (a) is the least surprising:
"search finds anything that exists."

**Verification.** With a hibernated test agent present, type its name while on
ACTIVE → it appears (option a), OR the filter auto-flips to ALL and shows it
(option b). Add a unit/UI test asserting search spans hibernated agents.

**Priority rationale.** P1: a user trying to find a just-hibernated agent (a very
common post-disband action) gets "0 results" and reasonably concludes the agent
is already gone — leading to the orphan accumulation in ISSUE-004. Compounds the
P1 above.

---

## P2 — Scenario file SCEN-003 is stale: 3 recurring discrepancies + deprecated frontmatter

**Problem.** Three step expectations in `SCEN-003_agent-creation-wizard.scen.md`
are wrong against current correct app behavior, and they have been re-discovered
on EVERY run (2026-04-19/20/27 and this one). The frontmatter also still declares
deprecated chrome-devtools tools.

**Evidence + the three fixes:**
1. **S029** says MEMBER role-plugin "allows user choice (not locked)". Actual:
   auto-LOCKED at creation (R9.13, only 1 compatible plugin); a dropdown appears
   only with ≥2 compatible plugins. Reword S029 Goal/Verify to: "verify the
   plugin is auto-locked at creation (R9.13 mandatory, single compatible plugin);
   the post-creation 'Change' affordance is checked in S033."
2. **S040** assumes a "Delete Agents Too" cascade. Reword to the actual 2-dialog
   flow (Are-you-sure → Delete; then password → Delete Team = revert+hibernate),
   and ADD an explicit **S040b** "delete the orphaned auto-COS separately" step
   (search by persona name/label in the ALL filter → Danger Zone → Delete +
   folder → sudo). [If P1#1 ships, S040 reverts to the cascade — keep both
   variants noted.]
3. **S037** expects HTTP 403. Actual is 401 (AID Bearer-auth precedes the
   no-self-mod AUTHZ rule). Change S037 Verify to accept "401 OR 403 — request
   rejected AND no mutation" as the pass condition.
   Additionally verify the target is unchanged (label not mutated) as the real
   security assertion.

**Frontmatter:** replace the `required_tools: [mcp__chrome-devtools__*]` block
with `browser_stack: dev-browser` (chrome-devtools deprecated 2026-04-15).

**Fix.** Edit `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md` per the
above (the runner rules authorize editing a scenario file with stale
expectations — Authoring-bug override). Bump version to "2.1".

**Verification.** Next SCEN-003 run produces 0 ADAPTED steps (all PASS as
written) and no "scenario expectation wrong" notes.

**Priority rationale.** P2: pure test-hygiene; the app is correct. But it costs
every run ~3 re-derivations and muddies PASS/ADAPTED accounting. Worth a 10-min
edit that pays off on every future run.

---

## P2 — Orphan `scen*` test residue accumulating on the host (teams + cemetery)

**Problem.** The host carries leftover test residue from prior runs: orphan teams
`scen003-test-wizard-team` (3 agents incl. COS) and `scen8-noplugin-team`
(2 agents incl. COS), plus ~6 cemetery entries (scen14-poet, scen14-manager,
scen022-autobot, scen020-member-test ×2, scen018-manager). These were left by
earlier incomplete cleanups — almost certainly caused by the P1 DeleteTeam
revert-not-delete behavior.

**Evidence.** Baseline API snapshot (teams) + S041 cemetery screenshot.

**Root cause.** Downstream of the two P1 bugs above: team-disband orphans the
COS, and the orphan is hard to find (search gap), so it never gets cleaned up.

**Fix.** (a) Land the two P1 fixes so future runs cascade-delete cleanly. (b) A
one-time manual cleanup pass (via UI, Rule 6) to delete the `scen*` orphan teams,
their orphaned COS agents, and purge the stale `scen*` cemetery entries — to
restore a clean baseline for the scenario suite. This run did NOT touch them
(Rule 2 — they are not THIS run's artifacts).

**Verification.** Post-cleanup baseline: only the user's real teams remain
(Test Kanban Team is the user's; verify with the user before deleting it), zero
`scen*` orphans, zero `scen*` cemetery entries.

**Priority rationale.** P2: clutter, not a functional defect. Best done after the
P1 fixes so it doesn't immediately re-accumulate.

---

## P3 — Document that AID Bearer-auth precedes the no-self-mod RBAC check

**Problem.** `PATCH /api/agents/[id]` with an `X-Agent-Id` self-claim and no
Bearer token returns 401 (auth), not 403 (authz). A reader of the governance
docs / a plugin author expecting a 403 "you cannot modify yourself" signal will
be surprised.

**Evidence.** S037 response: `{"error":"Agent identity requires authentication.
Include Authorization: Bearer <api-key> header."}` status 401. No mutation
occurred (verified: label unchanged).

**Root cause.** Correct, intentional defense-in-depth — AID proof-of-possession
gates the route before the self-modification AUTHZ rule runs. It's a doc gap, not
a code gap.

**Fix.** Add a short note to `docs/GOVERNANCE-RULES.md` (the no-self-modification
rule) and/or the `agent-identity` skill: "An unauthenticated self-modification
attempt is rejected at the AUTH layer with 401 (Bearer token required) before the
no-self-mod AUTHZ rule (403) is reached. Both outcomes block the mutation."

**Verification.** Doc renders; the agent-identity skill mentions the 401-precedes-403
ordering.

**Priority rationale.** P3: documentation clarity only; the security control is
working correctly.

---

## P3 — (test-infra) Codify the wizard/Profile coordinate-click quirks

**Problem.** Two controls reliably swallow Playwright `.filter({hasText}).click()`
(wizard client cards select a wrapper; Profile sub-tab is pointer-only) and need a
`page.mouse.click(x,y)` on the element center. This is documented in scenario-runner
memory but not in any shared test helper.

**Fix.** Add helpers to `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`:
- `aim_wizard_select_card "<text>"` — finds the matching button, clicks its center
  via coordinates.
- `aim_open_profile_tab "<Overview|Config|Advanced>"` — selects an agent's Profile
  sub-tab with the coordinate fallback + retry loop.
Use `page.getByText(name,{exact:true})` for sidebar agent cards (auto-scrolls).

**Verification.** A SCEN-003 re-run using the helpers needs no inline coordinate
math.

**Priority rationale.** P3: reduces per-run fragility; no product impact.

---

## Summary table

| # | Title | Priority | Type | Recurring? |
|---|-------|----------|------|-----------|
| 1 | DeleteTeam dialog: no real agent-delete cascade (revert-only) | P1 | App UX bug | Yes (SCEN-001/002) |
| 2 | Sidebar search misses hibernated agents in ACTIVE filter | P1 | App UX bug | New (surfaced by P1#1) |
| 3 | SCEN-003 scenario file stale (S029/S040/S037 + frontmatter) | P2 | Test hygiene | Yes (every run) |
| 4 | Orphan scen* teams/agents/cemetery residue | P2 | Cleanup | Yes |
| 5 | Doc: AID 401-precedes-403 self-mod ordering | P3 | Docs | Yes |
| 6 | Test-infra: codify wizard/Profile coord-click helpers | P3 | Test infra | Yes |

**Highest-leverage:** P1#1 (fix DeleteTeam cascade) — it is the root cause of
P1#2's pain, P2#4's residue, and the recurring S040 adaptation. Fixing it makes
team cleanup correct, findable, and one-step.
