# 11th-HOUR Proposals — SCEN-024 (DeleteTeam Revert COS Regression)

**Run:** SCEN-024 @ 20260422T043102Z
**Base report:** `reports/scenarios-runner/SCEN-024_2026-04-22T04-43-02Z.report.md`
**Verdict:** PASS (BUG-002 regression fix locked in)
**Commit at run:** 4627fb74 (`feature/team-governance`)

This is the primary deliverable per Rule 11 11th-HOUR. Each proposal includes
problem, root cause, concrete fix, verification, priority rationale.

---

## Summary of Proposals

| ID | Priority | Title |
|---|---|---|
| P0-PROP-001 | P0 | yq setup script STILL fails silently on frontmatter backticks — 4th run to hit this |
| P1-PROP-001 | P1 | Create Team dialog should expose COS picker (currently auto-creates random `cos-<teamslug>`) |
| P1-PROP-002 | P1 | Team `team` field should be `null` after DeleteTeam revert, not empty string `""` |
| P1-PROP-003 | P1 | Scenarios that create teams MUST document the auto-COS in prerequisites |
| P2-PROP-001 | P2 | Help panel slide-off uses `transform` — DOM text pollutes innerText-based tests |
| P2-PROP-002 | P2 | Delete team button is `hidden group-hover:flex` — forces dev-browser tests to hack visibility |
| P2-PROP-003 | P2 | Agent ID hash in path: `api/agents/[id]` response nests payload under `.agent` — easily missed |
| P3-PROP-001 | P3 | Wizard blue Next button has no text/aria-label — fragile selector requirement |

Total: 1 P0, 3 P1, 3 P2, 1 P3.

---

## P0-PROP-001 — yq setup script STILL fails silently on frontmatter backticks (4th time)

### Problem

`tests/scenarios/scripts/scenario-setup.sh` uses `yq` to parse frontmatter to get `rewipe-list`, `git-fixtures`, `dir-fixtures`. When the frontmatter contains backticks inside multiline strings (common in `prerequisites:` bullet items that reference plugin names or file paths), `yq` exits with `yaml: line NN: found character that cannot start any token`. The setup script swallows this error with `2>/dev/null || true`, the MANIFEST.sha256 is written as an empty file, and STATE-WIPE becomes a no-op.

**Impact:** If the scenario corrupts config files during the run and UI cleanup misses any, STATE-WIPE cannot restore them because the manifest is empty. The scenario-runner has to manually regenerate the backup at runtime (a workaround I've been applying for the 4th time now — SCEN-019, SCEN-021, SCEN-022, SCEN-024).

**SCEN-024 specific trigger:** line 49 of `SCEN-024_delete-team-revert-cos.scen.md` — ``hosts `ai-maestro-chief-of-staff` role-plugin``. The inline-code backticks inside a multi-line string literal are valid YAML but yq's parser rejects them.

### Root cause

`scripts/scenario-setup.sh` at lines 28-30:
```bash
REWIPE_LIST=$(yq eval '.rewipe-list[]' "$SCEN_FILE" 2>/dev/null || true)
GIT_FIXTURES=$(yq eval '.git-fixtures[]' "$SCEN_FILE" 2>/dev/null || true)
DIR_FIXTURES=$(yq eval '.dir-fixtures[]' "$SCEN_FILE" 2>/dev/null || true)
```

The `2>/dev/null || true` suppresses errors and the script continues with empty arrays. A downstream sanity check (comparing manifest line count to rewipe-list count) doesn't exist, so setup proudly reports `SETUP_OK` even though the backup is garbage.

### Concrete fix

**File:** `tests/scenarios/scripts/scenario-setup.sh`

**Current (lines 28-30):**
```bash
REWIPE_LIST=$(yq eval '.rewipe-list[]' "$SCEN_FILE" 2>/dev/null || true)
GIT_FIXTURES=$(yq eval '.git-fixtures[]' "$SCEN_FILE" 2>/dev/null || true)
DIR_FIXTURES=$(yq eval '.dir-fixtures[]' "$SCEN_FILE" 2>/dev/null || true)
```

**Proposed:**
```bash
# yq failures must NOT be silently swallowed — empty rewipe-list means the
# STATE-WIPE safety net is GONE for this scenario. Fail loud, fail fast.
REWIPE_LIST=$(yq eval '.rewipe-list[]' "$SCEN_FILE" 2>&1) || {
  echo "SETUP_FAIL: yq failed to parse rewipe-list — check scenario frontmatter for unescaped backticks, colons, or other YAML-special chars" >&2
  echo "yq error: $REWIPE_LIST" >&2
  exit 1
}
GIT_FIXTURES=$(yq eval '.git-fixtures[]' "$SCEN_FILE" 2>&1) || {
  echo "SETUP_FAIL: yq failed to parse git-fixtures — check scenario frontmatter" >&2
  echo "yq error: $GIT_FIXTURES" >&2
  exit 1
}
DIR_FIXTURES=$(yq eval '.dir-fixtures[]' "$SCEN_FILE" 2>&1) || {
  echo "SETUP_FAIL: yq failed to parse dir-fixtures — check scenario frontmatter" >&2
  echo "yq error: $DIR_FIXTURES" >&2
  exit 1
}

# Sanity: if rewipe-list has entries but none match existing files, WARN
if [[ -n "$REWIPE_LIST" ]]; then
  FOUND_COUNT=0
  EXPECTED_COUNT=$(echo "$REWIPE_LIST" | wc -l | xargs)
  while IFS= read -r f; do
    f_expanded="${f/#\~/$HOME}"
    [[ -f "$f_expanded" ]] && FOUND_COUNT=$((FOUND_COUNT + 1))
  done <<< "$REWIPE_LIST"
  if [[ "$FOUND_COUNT" -lt "$EXPECTED_COUNT" ]]; then
    echo "SETUP_WARN: rewipe-list has $EXPECTED_COUNT entries but only $FOUND_COUNT files exist" >&2
  fi
fi
```

**Also needed:** remove the unescaped backticks from every scenario that has them. Scenarios to check/fix:
- SCEN-019 (prerequisites line 49)
- SCEN-021 (various)
- SCEN-022 (line 59)
- SCEN-024 (line 49) — this run
- any future scenario

Use `grep -l '\`' tests/scenarios/SCEN-*.scen.md` to enumerate.

### Verification

```bash
# 1. Add a test scenario with a deliberate backtick in frontmatter, confirm SETUP_FAIL:
cat > /tmp/test-backtick.scen.md <<'EOF'
---
rewipe-list:
  - ~/.aimaestro/governance.json
prerequisites:
  - a `backtick` in string
---
EOF
bash tests/scenarios/scripts/scenario-setup.sh 999  # should print SETUP_FAIL

# 2. Remove the backticks, confirm SETUP_OK:
sed -i.bak 's/`//g' /tmp/test-backtick.scen.md
bash tests/scenarios/scripts/scenario-setup.sh 999  # should print SETUP_OK

# 3. Re-run SCEN-022, SCEN-024 after fix — MANIFEST.sha256 should be populated
```

### Priority rationale

**P0** because:
- This is the **4th consecutive scenario run** to hit this bug (SCEN-019, SCEN-021, SCEN-022, SCEN-024).
- Current workaround requires every scenario-runner to manually regenerate the backup at runtime — fragile, error-prone, time-consuming.
- If a scenario DOES corrupt a config file AND the runner forgets the workaround, STATE-WIPE fails silently → permanent state corruption that survives into the next batch.
- The fix is ~20 lines in one bash script. Low risk, high impact.

**Already proposed in SCEN-022 run 2026-04-22T03:26:29Z** as P0-PROP-001. Re-confirming here with the same severity. Please prioritize this for the next implementation session.

---

## P1-PROP-001 — Create Team dialog should expose COS picker

### Problem

The Create Team dialog in the sidebar has no way to specify which existing AUTONOMOUS agent should be the team's Chief-of-Staff. The user can only select team members; whoever is first in the `agentIds` array becomes a MEMBER, and the system silently CREATES a NEW agent `cos-<teamslug>` with a random robot persona name (Tatiana, Aria, Mia, etc. from `lib/agent-registry.ts:44`) and assigns it as COS.

**User impact:**
- A MANAGER who wants to appoint a specific trusted agent as COS of a new team has no UI path.
- The user ends up with an extra agent (the auto-COS Tatiana) that they didn't ask for, with a random persona name.
- To make their preferred agent the COS, the user must: (1) create the team, (2) delete the auto-COS Tatiana, (3) promote their chosen agent to CHIEF-OF-STAFF via Title Assignment Dialog. That's 3 steps for what should be 1.

**SCEN-024 impact:** The scenario was authored assuming "create a team with scen024-cos-01 as COS". With no UI COS picker, the scenario had to be rewritten to accept the auto-COS (Tatiana) as the COS under test.

### Root cause

`components/sidebar/TeamListView.tsx` (Create Team modal) only exposes:
- Team name input
- Team description input
- Agents checkbox list (multi-select)

It never calls the `chiefOfStaffId` field of the teams-service API even though that field is validated and honored in `services/teams-service.ts:193-210` (the API checks that the supplied `chiefOfStaffId` is an AUTONOMOUS agent not already in any team).

### Concrete fix

**File:** `components/sidebar/TeamListView.tsx` (Create Team modal component)

**Add:** after the Agents checkbox list, a new UI section:

```tsx
<div className="mt-4">
  <label className="text-sm text-gray-400">
    Chief-of-Staff (optional)
  </label>
  <select
    value={selectedCosId}
    onChange={(e) => setSelectedCosId(e.target.value)}
    className="mt-1 w-full rounded bg-gray-800 border border-gray-700 text-sm p-2"
  >
    <option value="">Auto-create a new COS agent</option>
    {selectedAgentIds
      .map(id => agents.find(a => a.id === id))
      .filter(a => a && (a.governanceTitle === 'autonomous' || !a.governanceTitle))
      .map(a => (
        <option key={a.id} value={a.id}>{a.name} (currently AUTONOMOUS)</option>
      ))}
  </select>
  <p className="mt-1 text-xs text-gray-500">
    Pick which selected agent should be the team's COS. If left blank, a new
    COS agent will be auto-created with a random persona name.
  </p>
</div>
```

**And pass it in the POST body:**
```tsx
const body = {
  name: teamName,
  description: teamDescription,
  agentIds: selectedAgentIds,
  chiefOfStaffId: selectedCosId || undefined,  // NEW
};
```

### Verification

1. Open Create Team dialog.
2. Select 2+ AUTONOMOUS agents.
3. Pick one from the new COS dropdown.
4. Click Create Team → verify the selected agent becomes COS (no auto-created Tatiana).
5. Leave COS empty → verify the auto-COS is still created (backward compat).

### Priority rationale

**P1** because this is a real UX pain point that surfaces in AT LEAST one scenario (SCEN-024) and is likely to surface whenever a user wants to form a team from existing agents. But it's not a SHOW-STOPPER — the auto-COS path still works, and a 3-step workaround exists. Should be fixed before the next scenario batch but doesn't block the current batch's verdict.

---

## P1-PROP-002 — Team field should be `null` after DeleteTeam revert, not empty string

### Problem

After DeleteTeam reverts agents to AUTONOMOUS, all former team members have `team: ""` (empty string) instead of `team: null` or the field being absent.

```json
{"name":"cos-scen024-team","title":"autonomous","team":""}
{"name":"scen024-cos-01","title":"autonomous","team":""}
{"name":"scen024-mbr-01","title":"autonomous","team":""}
```

**Impact:**
- UI code that uses truthy check (`if (!agent.team)`) works correctly.
- Strict-equality code (`agent.team === null`) fails silently.
- `hasOwnProperty('team')` returns true when users expect false.
- TypeScript code that models `team: string | null` will surface type errors downstream.

### Root cause

In the ChangeTitle revert path inside `services/element-management-service.ts` (or the team-membership-clearing path in DeleteTeam pipeline), the `team` field on agent records is being set to `""` instead of `null`. Need to grep for the exact line but likely one of:
```typescript
agent.team = ''  // WRONG — should be null
```

### Concrete fix

**File:** `services/element-management-service.ts` (inside DeleteTeam's G03 revert phase, or ChangeTitle's Gate 11 that clears agents from teams)

**Find:** any assignment like `agent.team = ''` or `{ team: '' }` or the field being left falsy-empty.

**Replace:** `agent.team = null` and `{ team: null }`, or completely remove the field if the registry accepts absence.

**Secondary fix:** In `types/agent.ts` or equivalent, change `team?: string | ''` to `team?: string | null`. This forces all consumers to handle `null` explicitly.

### Verification

1. Create a team with members.
2. Delete the team.
3. `GET /api/agents/<former-member-id>` → verify `data.agent.team === null` or field is absent.
4. Run all existing tests to confirm no regressions.

### Priority rationale

**P1** because it's a correctness issue that can bite downstream consumers in subtle ways (type mismatch, strict-eq failures). Low risk to fix. Should happen before the next batch.

---

## P1-PROP-003 — Scenarios that create teams MUST document the auto-COS in prerequisites

### Problem

The SCEN-024 scenario file assumed "create a team, the COS role is given to one of the members". In reality the team creation pipeline auto-creates a NEW agent as COS. This is an authoring trap — every future scenario that creates a team and expects a specific COS identity will hit the same problem.

### Root cause

Documentation gap. The auto-COS behavior is documented in `services/teams-service.ts:222-254` and `MEMORY.md`, but NOT in:
- `tests/scenarios/SCENARIOS_TESTS_RULES.md` (should have a paragraph on auto-COS)
- The scenario template authoring guide
- The `CLAUDE.md` governance section

### Concrete fix

**File:** `tests/scenarios/SCENARIOS_TESTS_RULES.md`

**Add** new section under Rule 7 (SAFE-SETUP) or Rule 0 (Who you are):

```markdown
## Auto-COS creation on team creation (authoring note)

When you create a team via the UI Create Team dialog and do NOT specify a
`chiefOfStaffId`, the CreateTeam pipeline auto-creates a NEW agent named
`cos-<teamslug>` with a random robot persona name (Tatiana, Aria, Mia, etc.).
This agent:

- Lives at `~/agents/cos-<teamslug>/` (Rule 0 hard invariant satisfied)
- Has `governanceTitle = chief-of-staff`
- Is added to `team.agentIds` alongside the members you selected
- Has the `ai-maestro-chief-of-staff@ai-maestro-plugins` role-plugin installed

**Implications for scenarios:**
1. Every team created via the UI has 1 extra agent (the auto-COS) that you
   must include in cleanup.
2. Your test verifications for "COS" should target this auto-COS, NOT a
   named agent you created yourself (unless you explicitly promote one of
   yours to COS — which first requires demoting the auto-COS).
3. The persona NAME of the auto-COS is RANDOM. Do not hardcode "Tatiana"
   in verifications — use `team.chiefOfStaffId` to look it up by id.
4. The FOLDER NAME of the auto-COS is `cos-<teamslug>` (deterministic). Use
   that for fs-level verifications.

See `services/teams-service.ts:222-254` for the implementation.
```

**File:** `tests/scenarios/SCEN-024_delete-team-revert-cos.scen.md` — already updated in this run to reflect the auto-COS. Use it as a template example.

### Verification

1. New scenarios created after this rule land in their `prerequisites` section a line mentioning "This scenario creates a team, so an auto-COS will be created".
2. Scenario template (if any) references this rule.

### Priority rationale

**P1** because without this, every future team-creating scenario will hit the same authoring trap I hit today. Fixing at the authoring level avoids N runtime workarounds.

---

## P2-PROP-001 — Help panel slide-off uses `transform` — DOM text pollutes innerText-based tests

### Problem

The Help side panel in AI Maestro uses `transform: translateX(420px)` to slide off-screen when "closed", but the DOM content (including "Press ESC to close" text) remains fully rendered at `display: block; visibility: visible; opacity: 1`. `document.body.innerText` still reports this text as visible, causing false positives in tests that check for help-panel-closed state.

### Root cause

`components/Help*Panel.tsx` or equivalent uses CSS transform for the slide animation:
```css
transform: matrix(1, 0, 0, 1, 420, 0)  /* closed: translated 420px right */
transform: matrix(1, 0, 0, 1, 0, 0)    /* open: translated 0 */
```

### Concrete fix

At the end of the slide-off transition, additionally apply `visibility: hidden` or `pointer-events: none; aria-hidden="true"` to the panel. This makes `innerText` skip it and prevents accidental tabstops/screen-reader announcements.

```tsx
<div
  className={clsx(
    'fixed top-0 right-0 h-full w-[420px] z-50 transform transition-transform duration-300',
    isOpen ? 'translate-x-0' : 'translate-x-full'
  )}
  style={{
    visibility: isOpen ? 'visible' : 'hidden',  // NEW
    pointerEvents: isOpen ? 'auto' : 'none',    // NEW
  }}
  aria-hidden={!isOpen}                          // NEW
  onTransitionEnd={(e) => {
    // Only apply visibility: hidden AFTER the transition ends
    // to not interrupt the animation
  }}
>
  {/* ... */}
</div>
```

### Verification

1. Open help panel.
2. Close it.
3. Check `document.body.innerText` — should NOT contain "Press ESC to close".
4. Screen reader should NOT announce the panel content when closed.

### Priority rationale

**P2** because this is a testing-DX pain point but doesn't affect functionality. Nice-to-have for both accessibility AND automation.

---

## P2-PROP-002 — Delete team button `hidden group-hover:flex` breaks dev-browser tests

### Problem

Each team card in the sidebar has Edit/Delete buttons wrapped in a `hidden group-hover:flex` container. This means the buttons have `display: none` (width=0, height=0) UNTIL the parent card is `:hover`ed by a real mouse cursor. dev-browser / Playwright tests that use synthetic MouseEvents can't trigger the CSS `:hover` pseudo-class, so the buttons remain invisible and the click targets rect=(0,0).

My workaround: force the CSS `display: flex` via JS, then find the button and dispatch React-safe click events. This works but is fragile — it depends on finding the `.hidden` container by class name.

### Root cause

Using `:hover` as the SOLE mechanism to show contextual buttons is a pure-CSS solution that doesn't integrate with JS-driven visibility.

### Concrete fix

Replace the `hidden group-hover:flex` pattern with a JS-driven state:

```tsx
// components/sidebar/TeamCard.tsx
const [isHovered, setIsHovered] = useState(false);

return (
  <div
    className="cursor-pointer group ..."
    onMouseEnter={() => setIsHovered(true)}
    onMouseLeave={() => setIsHovered(false)}
    onFocus={() => setIsHovered(true)}       // a11y
    onBlur={() => setIsHovered(false)}
  >
    {/* ... card content ... */}
    {(isHovered || focusWithin) && (
      <div className="flex items-center gap-1 flex-shrink-0">
        <button title="Edit team">...</button>
        <button title="Delete team">...</button>
      </div>
    )}
  </div>
);
```

This has the bonus of working with keyboard focus-within, which `:hover` doesn't.

Alternative: keep CSS but add `@supports selector(:has())` fallback that keys off `aria-expanded` or a state class that JS tests can toggle.

### Verification

1. dev-browser test: query `button[title="Delete team"]` without force-hovering → should find a visible button with width > 0.
2. Keyboard-focus a team card → Delete button becomes visible.

### Priority rationale

**P2**. Cosmetic/testing-DX. Doesn't affect end-user functionality.

---

## P2-PROP-003 — `/api/agents/[id]` response nests payload under `.agent` — easily missed

### Problem

From my MEMORY.md (and reconfirmed this run): `GET /api/agents/{id}` returns `{ agent: { ... } }` — the data is NESTED under `.agent`. If you do `data.governanceTitle`, you get `undefined` silently. The correct access is `data.agent.governanceTitle`. I'd hate to count how many times this has caused bugs.

### Root cause

Inconsistent API response shape. List endpoint `GET /api/agents` returns `{ agents: [...] }` (plural, list at key). Detail endpoint `GET /api/agents/[id]` returns `{ agent: {...} }` (singular, object at key). Both are "correct" REST patterns but the asymmetry surprises users.

### Concrete fix — two options

**Option A (preferred, breaking change):** Flatten the detail response to return the agent object directly:
```typescript
// Current:
GET /api/agents/[id] → { agent: { id, name, ... } }
// Proposed:
GET /api/agents/[id] → { id, name, ... }
```

**Option B (non-breaking, add convenience wrapper):** Keep the current shape but add a response interceptor in the hooks (`useAgents`, `useGovernance`) that unwraps `.agent` and returns the flat object.

**My recommendation:** Option A, gated behind a v2 API path (`/api/v2/agents/[id]`) so existing clients still work.

### Verification

1. Grep `data\.agent\?\.` across the codebase → verify hook unwrapping works after change.
2. Run full test suite.

### Priority rationale

**P2** because it's a long-standing quirk that's been memorized by developers. Fixing it now costs some churn but prevents future bugs.

---

## P3-PROP-001 — Wizard blue Next button has no text/aria-label — fragile selector

### Problem

The Agent Creation Wizard step 2 (Persona Name) has a blue "Next" button that is identified ONLY by CSS classes `bg-blue-600 px-4` and having an empty `textContent`. No `aria-label`, no `data-testid`, no `title`. Automation tests find it with:

```javascript
btns.find(b => /bg-blue-600/.test(b.className) && /px-4/.test(b.className) && b.textContent.trim() === '')
```

Breakage modes:
- Tailwind utility renaming in v4.
- New button added with similar classes but different purpose.
- Multiple empty-text buttons present (would match the wrong one).

### Root cause

`components/AgentCreationWizard.tsx` renders a chevron icon inside a button without text or aria.

### Concrete fix

Add `aria-label="Next step"` (and `title="Next step"` for hover tooltip) to the Next button on every wizard step:

```tsx
<button
  aria-label="Next step"
  title="Next step"
  className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded"
  onClick={handleNext}
>
  <ChevronRight className="w-4 h-4" />
</button>
```

### Verification

Automation can then use `page.getByRole('button', { name: 'Next step' })` — robust and accessible.

### Priority rationale

**P3** because it's a minor a11y + testability improvement. Not blocking.

---

## Appendix — Screenshots referenced

Every proposal above can be verified against the per-run screenshot archive at:
`reports/scenarios-runner/screenshots/SCEN-024_20260422T043102Z/`

| Screenshot | Relevance |
|---|---|
| S010_*.jpg | Shows team created with 3 agents (2 members + 1 auto-COS Tatiana) |
| S011_*.jpg | Auto-COS Tatiana visible in title=chief-of-staff state |
| S013_*.jpg | Delete Team dialog with inline password + "Delete Agents Too" checkbox |
| S014_*.jpg | Post-DeleteTeam state: all agents reverted to AUTONOMOUS |

---

**End of proposals.**
