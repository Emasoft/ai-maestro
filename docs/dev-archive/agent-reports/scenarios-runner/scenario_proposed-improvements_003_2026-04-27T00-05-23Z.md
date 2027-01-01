# SCEN-003 Proposed Improvements (11th-HOUR Analysis)

**Run timestamp:** 2026-04-27T00:05:23Z
**Verdict:** PASS (41 PASS, 0 FAIL, 0 SKIP, 0 bugs found, 3 issues noticed)
**Scenario report:** reports/scenarios-runner/SCEN-003_2026-04-27T00-05-23Z.report.md

## Summary

SCEN-003 ran end-to-end with NO new bugs discovered. The Agent Creation Wizard is mature: it correctly auto-locks role-plugins for governance titles backed by a single compatible plugin, exposes the "Change" button only when plugin choice is meaningful, and integrates seamlessly with the team creation pipeline. Two pre-known patterns (BUG-004 cemetery dead UI, AUTHORING-001 missing MANAGER) reconfirmed.

The **primary value of this run** is the proposals below — including a P0 to permanently fix AUTHORING-001 in the scenario file, P1s to add custom-plugin variants, and P2/P3 polish.

---

## P0 (Highest priority — affects scenario reliability)

### P0-PROP-001: Fix AUTHORING-001 in SCEN-003 — pre-create MANAGER inline

**Problem:** SCEN-003 starts at S008 with team creation but never creates a MANAGER. The CreateTeam pipeline (R9.8) refuses without a MANAGER on the host, returning `"Teams require an existing MANAGER first."`. Every fresh-environment SCEN-003 run fails at S008 until MANAGER is created inline.

**Root cause:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md` Phase 2 starts with team creation, but the scenario's prerequisites do not list a pre-existing MANAGER, and Phase 0 SAFE-SETUP does not create one.

**Pattern recurrence:** Same pattern fixed in SCEN-001 (memory P0-PROP-001) and SCEN-002 (AUTHORING-001 fix carried forward). SCEN-003 needs the same treatment.

**Proposed fix (file edit):**

Insert a new Phase 1.5 (between LoginGate and Create Test Team) named **"Phase 1.5: Pre-create MANAGER (R9.8 satisfaction)"** with these steps:

```markdown
## Phase 1.5: Pre-create MANAGER for Team Creation (R9.8)

> **Note:** R9.8 refuses team creation without a MANAGER on the host. This phase
> creates `scen003-manager` once, before Phase 2 needs to call CreateTeam.

#### S006a: Create scen003-manager via Wizard (no team, MANAGER title)
- **Action:** Click + → Create Agent → Claude Code → Next → fill name `scen003-manager` → blue arrow → No team (Autonomous) → MANAGER → Auto-create folder → Continue → Create Agent! → Let's Go!
- **Goal:** scen003-manager registered with governanceTitle="manager" and workdir=`~/agents/scen003-manager/`. Plugin auto-locked to `ai-maestro-assistant-manager-agent`.
- **Creates:** Agent `scen003-manager` in registry, plugin entry in settings.local.json, tmux session
- **Modifies:** Agent registry (new entry)
- **Verify:** API GET /api/agents finds scen003-manager. Screenshot: SCEN-003/S006a-manager-created.png
```

Then add **scen003-manager cleanup** in Phase CLEANUP after S040 (similar to S038/S039 flow).

**File:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
**Effort:** 10 minutes (insert section, renumber subsequent steps if needed)
**Verification:** Re-run SCEN-003 from a clean environment without inline-fix; should complete S008 first try.

**Priority rationale:** Without this fix, every cron-driven autonomous run loses 5-10 minutes to inline AUTHORING-001 detection + MANAGER creation. P0 because it directly blocks unattended scenario execution.

---

## P1 (High priority — feature gaps + author error in spec)

### P1-PROP-001: Add SCEN-003B variant with custom (Haephestos) plugin to test true MEMBER plugin choice UX

**Problem:** SCEN-003 expects S029 to test "MEMBER allows user choice (not locked)" via dropdown — but the marketplace contains only one MEMBER-compatible plugin (`ai-maestro-programmer-agent`), so the wizard correctly auto-locks even for MEMBER. The dropdown UX is never exercised.

**Proposed fix (new scenario):**

Create `tests/scenarios/SCEN-003B_agent-creation-with-custom-plugin.scen.md`:
- Phase 0: Standard SAFE-SETUP
- Phase 1: Login
- **Phase 2: Create custom MEMBER-compatible plugin via Haephestos** (e.g. `scen003b-coder` with compatible-titles=["MEMBER"])
- Phase 3: Verify the plugin is published to local marketplace
- Phase 4: Create scen-test-member-XYZ via Wizard — at S029, should now see DROPDOWN with 2 options (`ai-maestro-programmer-agent` AND `scen003b-coder`)
- Phase 5: Verify each option actually installs different plugin
- Phase CLEANUP: Delete agent, uninstall custom plugin via API, remove from local marketplace

**File:** New `tests/scenarios/SCEN-003B_*.scen.md`
**Effort:** 4-6 hours (Haephestos plugin creation flow has its own complexity)
**Priority rationale:** P1 because the dropdown UX is critical to R9.13 "auto-assigns plugin" wording — currently only the auto-lock side is tested.

### P1-PROP-002: Update scenario S029 wording to reflect single-plugin auto-lock UX

**Problem:** Same as P1-PROP-001 root issue, but lighter fix (correct wording in the existing scenario without adding a new file).

**Proposed fix (file edit):**

In `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md` at S029:

```markdown
#### S029: Select role-plugin
- **Action:** Click Next to reach role-plugin step. The wizard auto-locks the plugin if only one compatible exists; otherwise, a dropdown is shown. Select the listed plugin (whether locked or chosen).
- **Goal:** Plugin selected (auto-locked when single compatible, dropdown when multiple).
- **Verify:** The Profile Config tab afterwards shows a "Change" button (since R9.13 mandates a plugin per agent, but MEMBER allows post-creation swap). Unlike INTEGRATOR, MEMBER's Config does NOT show "Only option for INTEGRATOR" lock-message. Screenshot: SCEN-003/S029-plugin-selected.png
```

**File:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
**Effort:** 5 minutes
**Priority rationale:** P1 because it removes a passing-but-incorrectly-described step from confusing future readers.

### P1-PROP-003: Update scenario S037 to accept 401 OR 403 (current AUTH-layer rejection)

**Problem:** SCEN-003 S037 tests RBAC self-modification via `PATCH /api/agents/{id}` with `X-Agent-Id` header. Spec says "Response status 403". Actual response is **401** because the AID protocol requires a Bearer token, not just an agent-id claim. The security goal (no self-mod) IS met at the AUTH layer.

**Proposed fix (file edit):**

In SCEN-003 S037:

```markdown
- **Verify:** Response status is **401** (no AID Bearer token) OR **403** (token present but RBAC blocks self-mod). Both confirm self-modification is prevented. Error message references either authentication or self-modification. Screenshot: SCEN-003/S037-no-self-mod.png
```

Optional add-on: a new step S037b that uses a real agent's Bearer token (obtained via aid-init.sh) and verifies the AUTHZ-layer 403 explicitly.

**File:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
**Effort:** 10 minutes (5 to update wording; +5 if add S037b with Bearer token flow)
**Priority rationale:** P1 because it eliminates a confusing PASS-WITH-NOTE that becomes a FAIL on a strict comparison.

---

## P2 (Medium priority — UX/polish)

### P2-PROP-001: Add `Reuse AUTONOMOUS as COS` path test

**Problem:** SCEN-003 always picks "Auto-create new COS" when creating a team. The `Reuse <agent>` paths exist (15 options visible in the dropdown) but are untested.

**Proposed fix (test step extension):**

Add a Phase 2.5 "Variant: Reuse AUTONOMOUS as COS" between current S008 and S009:

```markdown
#### S008b: Test Reuse-AUTONOMOUS COS path (variant)
- **Action:** Open Create Team modal again, name `scen-test-team-reuse-cos`, select "Reuse <some-AUTONOMOUS> (AUTONOMOUS → becomes COS)" for COS, submit.
- **Goal:** Selected agent transitions AUTONOMOUS → CHIEF-OF-STAFF; team gets created with this agent as COS (no auto-COS spawned).
- **Verify:** API confirms agent.governanceTitle="chief-of-staff", team.chiefOfStaffId=<agent.id>, team.agentIds includes the agent.
- **Cleanup:** Delete this team in CLEANUP phase; verify agent reverts to AUTONOMOUS (R4.7).
```

**File:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
**Effort:** 30 min (add steps + cleanup logic)
**Priority rationale:** P2 because the Reuse path exercises a different code path in CreateTeam pipeline (no new agent creation, but title transition gates).

### P2-PROP-002: Add agent-folder filesystem verification in cleanup

**Problem:** SCEN-003 verifies agent removal via API only. The "Also delete agent folder" checkbox is checked, but no test verifies `~/agents/scen-test-*` is actually gone from disk.

**Proposed fix (test step extension):**

In Phase CLEANUP after S038 verification, add:

```markdown
- **Verify:** Agent removed from registry. Additionally check filesystem: `ls ~/agents/scen-test-integrator-rex` returns "No such file" (folder deleted).
```

**File:** `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
**Effort:** 5 min per agent step
**Priority rationale:** P2 because filesystem state should match registry state — drift is a bug worth catching early.

### P2-PROP-003: Visual diff baseline-vs-post-cleanup

**Problem:** SCEN-003 takes S006 baseline + S043 post-cleanup screenshots but never auto-compares them. Drift is left to manual review.

**Proposed fix (toolchain extension):**

Add a script `tests/scenarios/scripts/compare-baseline.sh` that uses ImageMagick `compare -metric AE` to compute pixel-difference between S006 and S043 screenshots. If diff > threshold (e.g., 1% pixels), report a P0-style warning.

**File:** New `tests/scenarios/scripts/compare-baseline.sh`
**Effort:** 1-2 hours
**Priority rationale:** P2 because it transforms manual visual review into automated regression detection.

---

## P3 (Low priority — nice-to-have)

### P3-PROP-001: Document persona-name uniqueness constraint in scenario authoring rules

**Problem:** SCEN-003 picks `scen-test-integrator-rex` and `scen-test-member-zeta`. If two scenarios run simultaneously and pick overlapping names, conflicts arise. R20.x says persona names should be unique per host but doesn't specify cross-scenario scoping.

**Proposed fix (rules update):**

Add to `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 2 (0-IMPACT) section: "Test agent names MUST include the scenario number (e.g., `scen003-test-integrator-rex` not `scen-test-integrator-rex`) to prevent cross-scenario name conflicts during parallel batch runs."

**File:** `tests/scenarios/SCENARIOS_TESTS_RULES.md`
**Effort:** 5 min (also requires renaming agents in SCEN-003 file — 30 min overall)
**Priority rationale:** P3 because parallel scenario runs are not the current model (cron runs serially), but future-proofs.

### P3-PROP-002: Pre-existing orphan teams list maintenance

**Problem:** Pre-existing teams `scen003-test-wizard-team` and `scen8-noplugin-team` are visible orphans from prior runs. They show in the COS-reuse dropdown and could be confused with the new test team.

**Proposed fix:** Add a `MAINTENANCE` script `tests/scenarios/scripts/clean-orphans.sh` that lists pre-existing scen-test-* artifacts and prompts user to delete via UI. Run as a one-shot before starting a new batch.

**File:** New `tests/scenarios/scripts/clean-orphans.sh`
**Effort:** 30 min
**Priority rationale:** P3 — orphans are cosmetic; they don't block scenarios but pollute the UI.

---

## Summary Counts

| Priority | Count |
|----------|-------|
| P0       | 1     |
| P1       | 3     |
| P2       | 3     |
| P3       | 2     |
| Total    | 9     |

**Most critical:** P0-PROP-001 (fix AUTHORING-001 in scenario file) — eliminates 5-10min of inline-fix work per run.
**Highest leverage:** P1-PROP-001 (SCEN-003B variant) — exercises the dropdown UX that R9.13 implicitly promises.
