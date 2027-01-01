---
scenario: SCEN-024
report: reports/scenarios-runner/SCEN-024_2026-05-04T11-36-31Z.report.md
date: 2026-05-04
priorities: [P0, P1, P2, P3]
---

# 11th-HOUR Analysis: SCEN-024 DeleteTeam Revert COS Regression

This is the deep-analysis writeup of the SCEN-024 PASS run. The scenario verified the BUG-002 fix from PR #11 (`p0-001-authcontext-v2`) — the DeleteTeam revert path now correctly propagates `authContext` to `ChangeTitle`, allowing former COS and former MEMBER agents to revert to AUTONOMOUS with their role-plugins correctly swapped to ai-maestro-autonomous-agent. No new bugs were found, but several UX, automation, and architecture issues were observed during execution that warrant proposals.

## Categorization summary

| Priority | Count | Brief |
|----------|-------|-------|
| P0 | 1 | Inline confirm-pattern with onMouseLeave reset is automation-hostile and a11y-questionable |
| P1 | 3 | dev-browser timeout cap, missing Team Profile panel, helper docs gap |
| P2 | 3 | Agent label vs name disambiguation in UI, cemetery bypass on hard-delete needs documentation, auto-COS deterministic naming |
| P3 | 2 | Wizard advance arrow vs avatar pagination collision (re-reported), screenshot purge automation |

---

## P0 Proposals

### P0-PROP-001: Replace `onMouseLeave` reset on Delete-Team Confirm with timeout-based reset

**Problem:** The Delete-Team button in `components/sidebar/TeamCard.tsx:128-145` uses a 2-step click pattern (Trash icon → "Confirm" button). The `Confirm` button has `onMouseLeave={() => setConfirmDelete(false)}`, which resets the confirm state as soon as the user's pointer leaves the button. This is a poor UX pattern AND breaks all automated browser testing that uses real mouse events.

**Why it's P0 (not P1):**
1. **Automation-hostile**: Every scenario that needs to delete a team has to use direct DOM `.click()` chained in the same JS turn (no intervening mouse move). Standard `page.mouse.click(x, y)` fails because the mouse cursor moves to the coords, leaving the button area. This is a Rule 6 STICK-TO-UI risk — agents may be tempted to bypass the UI in frustration.
2. **A11y-hostile**: Screen reader users navigate by Tab+Enter, not by mouse. They can't accidentally trigger `onMouseLeave`. But sighted keyboard users who Tab to Confirm and then mouse-over a tooltip elsewhere will see the state silently reset — confusing.
3. **Inconsistent with Delete Agent**: The Delete Agent flow (Profile → Advanced → Danger Zone → Delete Agent → modal with checkbox + name + Delete Forever) uses a proper modal with explicit Cancel/Confirm buttons. Delete Team should follow the same pattern.

**Root cause:** The `onMouseLeave` was likely added as a quick UX guard against accidental clicks. The Delete Agent flow's modal is the better pattern.

**Concrete fix:**
1. **Option A (minimal change):** Replace `onMouseLeave` with a `useEffect` 5-second timeout:
```tsx
// components/sidebar/TeamCard.tsx
const [confirmDelete, setConfirmDelete] = useState(false)

useEffect(() => {
  if (!confirmDelete) return
  const t = setTimeout(() => setConfirmDelete(false), 5000)
  return () => clearTimeout(t)
}, [confirmDelete])
```
Then remove `onMouseLeave={() => setConfirmDelete(false)}` from line 132.

2. **Option B (preferred):** Open the existing DeleteTeamDialog modal directly when the user clicks the Trash icon, bypassing the inline confirm step entirely. The modal already has password + checkbox + Cancel + Delete Team buttons — that's the destructive-action pattern AI Maestro uses everywhere else.

**Verification:**
- Automated: rerun SCEN-024 S013 and confirm the standard `page.mouse.click(deleteBtn, x, y)` works without needing direct DOM `.click()`.
- Manual: hover over scen024-team card → click trash icon → modal opens directly (Option B) OR confirm button stays for 5 seconds even if mouse leaves (Option A).

**Priority rationale:** Affects every scenario that touches teams (SCEN-005, SCEN-009, SCEN-010, SCEN-014, SCEN-024). Has been encountered by every run since the pattern was added. Not catastrophic but a chronic friction point.

---

## P1 Proposals

### P1-PROP-001: Bump `aim_create_agent` helper internal timeout to 90s

**Problem:** The `aim_create_agent` helper at `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh:336` uses `--timeout 120` but the inline `await new Promise(r => setTimeout(r, 18000))` for "Create Agent! → Let's Go!" wait can push total script duration past 30s when also adding wizard step transitions. The default `--timeout 30` other helpers use FAILS for this helper. SCEN-024 S008 hit this in its first attempt and required manual recovery.

**Concrete fix:** Add an explicit comment + bump in the helper file:
```bash
# aim_create_agent helper
# NOTE: Wizard creation takes 25-35s end-to-end (avatar paginate + 18s
# creation animation + Let's Go click). Use 120s timeout, NOT the default 30.
aim_create_agent() {
  ...
  dev-browser --browser "${AIM_BROWSER}" --headless --timeout 120 <<EOF
  ...
}
```
Also document the 2-stage approach as a backup: use multiple short `dev-browser` calls with bash `sleep` in between.

**Verification:** Run SCEN-024 fresh — `aim_create_agent` should complete without timeout errors.

**Priority:** P1 — fixable, blocks autonomous batches that use the helper.

### P1-PROP-002: Add Team Profile Panel for team management actions

**Problem:** Team management is currently scattered: edit/delete via sidebar hover icons, create via top-of-sidebar button, view-only via team meeting page (deprecated). There's NO unified team profile/admin view. A user who wants to:
- Add/remove members
- Change team description
- Delete the team
- Audit team composition (R12 status, COS info, ledger)

…must hover over the sidebar card and squint at hover icons. This is inconsistent with how agents work (Profile button → 4-tab profile panel with Overview / Config / Sessions / Advanced / Danger Zone).

**Concrete fix:** Create `components/team-profile/TeamProfilePanel.tsx` modeled on `components/agent-profile/AgentProfilePanel.tsx`:
- Tabs: Overview / Members / Settings / Advanced
- Overview: name, description, COS, member count, R12 status, blocked status
- Members: list with avatars, titles, add/remove buttons (sudo-gated for destructive ops)
- Settings: GitHub project URL, kanban sync, description editing
- Advanced → Danger Zone: Delete Team button with full modal (replaces sidebar hover icon)

Trigger the panel by clicking the team card (not just hovering — clicking should select+open). Keep the Trash icon in the hover bar as a shortcut for power users.

**Files involved:**
- `components/team-profile/TeamProfilePanel.tsx` (new)
- `components/sidebar/TeamCard.tsx` (modify onClick to open profile panel)
- `app/page.tsx` (mount the panel similar to AgentProfilePanel)

**Priority:** P1 — meaningful UX uplift, no API changes needed (uses existing endpoints).

### P1-PROP-003: Document Delete-Team optimistic-confirm pattern explicitly in scenario rules

**Problem:** The 2-click confirm pattern (Trash → Confirm) is undocumented in `tests/scenarios/SCENARIOS_TESTS_RULES.md`. New scenario authors will trip on this exactly the same way SCEN-024 did. The fix (use direct DOM `.click()` chained in same JS turn) is non-obvious without source-code spelunking.

**Concrete fix:** Add to Rule 12 (SUDO-MODE) or add a new "Common UI patterns" section:

```markdown
### UI pattern: optimistic inline confirm
The Delete Team button (sidebar hover area) uses an optimistic 2-step
pattern: trash icon → "Confirm" button (replaces trash icon in-place).
The Confirm button has `onMouseLeave` reset, meaning automated tests
must:
1. Click the trash button to enter confirm state
2. IMMEDIATELY (same JS turn, no mouse move) click the Confirm button
   via direct DOM `.click()`

The standard `page.mouse.click(x, y)` pattern FAILS because moving the
mouse to the coords resets the state. Use the helper `aim_team_delete`
which encapsulates this correctly.
```

Then implement an `aim_team_delete <name> <password>` helper in `aim-helpers.sh`.

**Verification:** New scenario authors writing team-delete tests can find the rule + use the helper without source spelunking.

**Priority:** P1 — knowledge gap that costs every new author 30+ minutes.

---

## P2 Proposals

### P2-PROP-001: Show agent name AND label in agent listings (sidebar, dropdowns)

**Problem:** Agents have two identifiers — agent NAME (deterministic, kebab-case, used by API/registry) and persona LABEL (random for auto-COS, capitalized, displayed in UI). When the auto-COS is created with name `cos-scen024-team` and label `Kairo`, the sidebar shows "Kairo" and the user has no way to see the underlying name without opening the profile. This causes confusion in the Delete Agent flow ("type `cos-scen024-team` to confirm" — but the user only sees "Kairo" in the sidebar).

**Concrete fix:** In `components/SessionList.tsx` (or wherever agent cards are rendered), show both:
- Primary: persona LABEL (large)
- Secondary: agent NAME (small, gray, monospace)

Or add a tooltip on hover that shows the agent name.

**Verification:** Hover over Kairo in sidebar → tooltip says "agent name: cos-scen024-team".

**Priority:** P2 — cosmetic, but a meaningful clarity win for power users.

### P2-PROP-002: Document hard-delete-with-folder bypass of Cemetery

**Problem:** The Delete Agent dialog has "Also delete agent folder" checkbox. When this is checked, the agent is removed from registry AND from disk. **The cemetery is bypassed entirely** — no archive entry is created. This has been observed consistently across SCEN-009, SCEN-010, SCEN-011, SCEN-012, SCEN-013, SCEN-015, SCEN-016, SCEN-017, SCEN-019, SCEN-020, SCEN-021, SCEN-022, SCEN-023, and SCEN-024 cleanup phases.

This is reasonable behavior (folder is gone, no point archiving registry entry pointing to a missing folder), but it's UNDOCUMENTED. The Cemetery purge step in scenario cleanup phases is "always N/A" when hard-delete-with-folder is used.

**Concrete fix:** 
1. Add a comment in `services/element-management-service.ts` near the DeleteAgent pipeline about this design decision.
2. Update `tests/scenarios/SCENARIOS_TESTS_RULES.md` Phase CLEANUP section to note that the Cemetery purge step is conditional — only applies when "Also delete agent folder" was UNCHECKED.
3. Update the Cemetery UI to show a banner when 0 entries: "No archived agents. Soft-deleted agents (without folder removal) appear here."

**Priority:** P2 — documentation clarity, no behavior change needed.

### P2-PROP-003: Auto-COS could use a deterministic-but-readable name (e.g., "Chief-<TeamName>")

**Problem:** The auto-COS `cos-<teamslug>` (technical name) gets a random robot persona label like "Kairo", "Tatiana", "Aria", "Mia", etc. This makes scenario authoring harder (cannot hardcode the label) and confuses users who see "Kairo" as a team's COS without context.

**Concrete fix (controversial — user discretion):**
Rename the auto-COS to use a more identifiable LABEL:
```typescript
// services/teams-service.ts:222-254
const cosLabel = `Chief-of-${team.name}`  // e.g. "Chief-of-scen024-team"
// or
const cosLabel = `${team.name} COS`  // e.g. "scen024-team COS"
```
Keep the agent NAME deterministic as `cos-<teamslug>` for API stability.

**Why P2 (not P1):** This changes user-facing UX. Some users prefer the random-persona-name flair (it gives team agents personalities). Discuss before implementing.

**Priority:** P2 — pure UX preference, no functional change.

---

## P3 Proposals

### P3-PROP-001: (Re-reported) Wizard advance arrow vs avatar pagination collision

**Problem (already documented in SCEN-020/022/023):** The wizard's forward-advance arrow at coords ~(943, 329) collides with the avatar pagination "Next →" button at ~(948, 563). My runs have to find the LARGEST SVG-only button to avoid clicking the wrong one.

**Status:** Already filed in prior scenarios. Re-emphasizing here.

**Concrete fix:** Increase the avatar pagination button size or move it to the bottom-left/right margin of the avatar grid, away from the wizard advance arrow's vertical track.

**Files:** `components/AgentCreationWizard.tsx` (or whichever component renders the wizard step 2 avatar grid)

**Priority:** P3 — workaround exists (use largest-SVG selector), but it's a chronic test-author trap.

### P3-PROP-002: Auto-purge per-run screenshot directories ONLY when verdict==PASS AND zero issues

**Problem:** Rule 10 says "delete screenshots if verdict==PASS AND every bug found was fixed AND verified". My run had 0 bugs but 4 ISSUES. Strictly per rule, screenshots are deletable. BUT — issues are evidence too, even non-blocking ones. A future P0/P1 promotion of an issue may need the screenshot evidence.

**Concrete fix:** Tighten Rule 10 to require BOTH (PASS AND zero issues). Currently SCEN-024's screenshots are kept (`screenshots_purged: false` in report frontmatter) which is the correct behavior given 4 ISSUEs were noticed.

OR: Tag the rule with "auto-purge if zero ISSUE entries OR if explicitly marked `keep_screenshots: false`".

**Priority:** P3 — minor disk usage tradeoff. Default-keep is safer.

---

## Summary

SCEN-024 is a CLEAN PASS — the BUG-002 regression is locked in, the DeleteTeam revert path correctly propagates authContext, and all standalone-title invariants (R18 — MANAGER preserved across team deletion) hold. No code changes were needed; this is purely a regression-verification run.

The proposals above (1 P0, 3 P1, 3 P2, 2 P3) target UX, automation friction, and documentation gaps — not bugs. They are ready for user review at the next batch consolidation.

The most valuable single change would be **P0-PROP-001** (replace onMouseLeave reset with timeout-based reset). It eliminates the most common automation friction point in team-related scenarios and improves a11y at zero functional cost.
