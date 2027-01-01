---
scenario: SCEN-013
based_on_report: reports/scenarios-runner/SCEN-013_2026-04-30T07-22-43Z.report.md
generated_at: 2026-04-30T07:55:00Z
proposals_total: 8
p0_count: 2
p1_count: 3
p2_count: 1
p3_count: 2
---

# SCEN-013 11th-HOUR Improvement Proposals

These proposals were drafted at the end of the SCEN-013 run after all test steps and Rule 4 in-place
fixes had landed. **None of these are implemented.** Each one needs explicit user approval before
it lands. They are sorted by priority (P0 = highest) and grouped by theme.

---

## P0 proposals (highest priority — block the next Codex scenarios)

### P0-PROP-001 — Audit and fix scenario rewipe-list defaults across all scenarios

- **Problem:** Many scenarios include `~/.aimaestro/agents/registry.json` and
  `~/.aimaestro/teams/teams.json` in their `rewipe-list` frontmatter. STATE-WIPE then dutifully
  restores them at end-of-run, undoing the UI deletions performed during cleanup. The result is
  orphan registry entries and orphan team entries that reappear on the next run.
- **Root cause:** Rule 3 STATE-WIPE says explicitly "Do NOT restore registry.json or teams.json —
  the UI deletions already cleaned those." But the project's scenario templates and several
  existing scenarios still ship with these in the default rewipe-list. This is a documentation
  drift issue: Rule 3 was tightened recently but the scenario files weren't updated.
- **Concrete fix:**
  1. `tests/scenarios/SCEN-013_*` — already fixed in this run (AUTHORING-BUG-002).
  2. `tests/scenarios/SCEN-001..SCEN-024` (excluding 013) — grep for `registry.json` and
     `teams/teams.json` in `rewipe-list:` blocks; remove those lines.
     ```bash
     grep -rln '~/.aimaestro/agents/registry.json' tests/scenarios/SCEN-*.scen.md
     grep -rln '~/.aimaestro/teams/teams.json' tests/scenarios/SCEN-*.scen.md
     ```
     Edit each match to remove only those two lines from the YAML list.
  3. `tests/scenarios/scripts/scenario-setup.sh` — add a warning if registry.json or teams.json
     is present in the resolved rewipe-list (prints "WARN: rewipe-list includes registry.json —
     this re-creates orphans on STATE-WIPE; see Rule 3").
- **Verification command:**
  ```bash
  for f in tests/scenarios/SCEN-*.scen.md; do
    yq e '.rewipe-list[]' "$f" 2>/dev/null | grep -E '(registry|teams)\.json' && echo "BAD: $f"
  done
  # Expect: no output (no scenario lists registry.json or teams.json in rewipe-list).
  ```
- **Priority rationale:** P0 because every Codex/multi-client scenario after this one will hit
  the same orphan-recreation issue if their rewipe-list isn't fixed first. Without this fix,
  the next overnight batch will leave a trail of orphan registry entries that pollute future
  runs and consume cleanup time on each one.
- **Estimated risk:** LOW. Static text edits to YAML frontmatter; no runtime behavior change.
- **Dependencies:** none.

### P0-PROP-002 — Make `POST /api/sessions/[id]/stop` client-aware everywhere (not just one route)

- **Problem:** Five other code paths still hardcode the Claude-only `C-c + /exit + Enter`
  sequence. The route I fixed (`app/api/sessions/[id]/stop/route.ts`) is the one the UI's
  Stop button calls, but the same hardcoded sequence appears in:
  - `app/api/sessions/[id]/restart/route.ts:145`
  - `services/agents-core-service.ts:1946`
  - `services/headless-router.ts:662`
  - `services/headless-router.ts:695`
  Any non-UI path that wants to gracefully stop a Codex agent will fail just like the original
  Stop endpoint did, leaving Codex orphaned.
- **Root cause:** The exit-sequence assumption was baked in when only Claude Code was supported,
  and it was never lifted to a shared helper when Codex shipped.
- **Concrete fix:**
  1. Create `lib/session-exit-sequence.ts` exporting `getExitSequence(program: string): string[][]`.
     Returns the array-of-arg-arrays for `tmux send-keys`. For `claude`: `[['C-c'], ['-l', '/exit'], ['Enter']]`.
     For `codex`: `[['C-c'], ['__SLEEP_400__'], ['C-c']]` (the consumer interprets `__SLEEP_400__`
     as a 400ms sleep). Default fallback: claude sequence.
  2. Update each of the 5 locations to import + use the helper. Each call site looks up the
     agent's `program` field (most already have a `targetAgent` lookup nearby) and runs the
     sequence in a small loop.
  3. Add a unit test in `tests/unit/session-exit-sequence.test.ts` covering claude/codex/unknown.
- **Verification command:**
  ```bash
  yarn test --grep session-exit-sequence
  # And: pick a Codex agent in the UI, click Restart, verify Codex actually exits and relaunches.
  ```
- **Priority rationale:** P0 because the bug I fixed is local to the Stop button, but the same
  pattern is broken in Restart and in the headless router. Any user who tries Restart on a
  Codex agent will hit the same dead-end I hit at S022.
- **Estimated risk:** MEDIUM (touches 5 files, but the helper is small and the call sites are
  near-identical). MUST be tested with both Claude and Codex agents before merge.
- **Dependencies:** none.

---

## P1 proposals (architectural — needed for proper SCEN-013 coverage of Codex)

### P1-PROP-001 — Redesign SCEN-013 Phase 4-6 for Codex (or split into SCEN-013b)

- **Problem:** SCEN-013 Phases 4-6 (wake-gate reconciliation when an agent's plugin is
  disabled/missing) are fundamentally Claude-specific in their current form. They edit
  `settings.local.json`, which Codex doesn't use. The wake-gate logic in
  `services/agents-core-service.ts` reads Claude's enabledPlugins map; it does NOT currently
  reconcile Codex's `.codex/installed-plugins/` directory.
- **Root cause:** SCEN-013 was authored as a near-copy of SCEN-012 (the Claude version), with
  the assumption that the file paths and UI surfaces would translate 1:1 to Codex. They don't.
- **Concrete fix:** Two viable paths. Recommend **path A** for clarity:
  - **Path A (split)**: Keep SCEN-013 as Phases 1-3 only (the parts that DO work for Codex).
    Author SCEN-013b that tests Codex-specific wake-gate reconciliation by:
    1. Hibernating the Codex agent (requires P1-PROP-002 first to give the UI a Hibernate button).
    2. Editing `.codex/installed-plugins/ai-maestro-plugin.json` (delete the file or rename).
    3. Waking the agent.
    4. Verify the wake-gate detects the missing install marker and re-installs the plugin in
       Codex format. This requires extending `wakeAgent` in `services/agents-core-service.ts`
       to ALSO check Codex install state, not just Claude's. That extension is itself a separate
       implementation task.
  - **Path B (client-agnostic)**: Replace the Claude-specific verification with calls to
    `GET /api/agents/<id>/local-config` which returns a normalized view across clients.
    Hibernate/wake stays UI-only. Edit nothing on disk; instead test the wake-gate by toggling
    plugin state via the API (which routes through the AIO pipeline and triggers the same
    wake-time reconciliation).
- **Verification command:**
  ```bash
  ./tests/scenarios/scripts/setup-SCEN-013b.sh && ... # for path A
  # Expected: Phase 4-6 of SCEN-013b run cleanly on a Codex agent.
  ```
- **Priority rationale:** P1 because without this, SCEN-013 can never PASS as a complete
  scenario for Codex — only a PARTIAL. Multi-client R17 coverage depends on it.
- **Estimated risk:** MEDIUM (path A) or HIGH (path B). Path A is additive; path B touches the
  wake-gate logic in services/agents-core-service.ts and risks regressions in Claude flows.
- **Dependencies:** P1-PROP-002 (Hibernate button) for both paths.

### P1-PROP-002 — Hibernate button for Codex (and any future client) when program has exited

- **Problem:** When a Codex agent's CLI has exited but the tmux session is still alive (the
  state I landed in after Stop), the UI shows "New Session" / "Resume Session" but no Hibernate
  button. The user has no UI path to fully hibernate (kill the tmux session). Killing tmux from
  shell would violate Rule 6 STICK-TO-UI.
- **Root cause:** The Hibernate button visibility is gated on `programRunning === true` in the
  current UI. The case "tmux alive, program exited" is unhandled — the current options are
  Start (relaunch program in same tmux) or Resume (re-attach), neither of which kills the tmux
  session.
- **Concrete fix:**
  1. `components/AgentProfile.tsx` (or wherever the session controls live) — add a Hibernate
     button when `programRunning === false && session?.status === 'online'`. Make it look the
     same as the Hibernate that appears when `programRunning === true`.
  2. The button calls `POST /api/agents/<id>/hibernate` which kills the tmux session and clears
     the registry's session list.
  3. Optionally: add a small "(program exited)" hint next to the buttons so users understand
     why they're seeing both Start and Hibernate options.
- **Verification command:**
  ```bash
  # Manual: create a Codex agent, click Stop (after P0-PROP-002 lands so Codex actually exits),
  # then verify a Hibernate button appears and clicking it kills the tmux session.
  tmux list-sessions | grep codex-test  # should be empty after click
  ```
- **Priority rationale:** P1 because it's a Rule 6 unblocker for SCEN-013 Phase 4 (and any
  similar codex/gemini/opencode/kiro scenario).
- **Estimated risk:** LOW. UI-only change with an existing API endpoint.
- **Dependencies:** none.

### P1-PROP-003 — Wake-gate R17 reconciliation for Codex install marker

- **Problem:** The wake-gate logic in `services/agents-core-service.ts:wakeAgent()` checks
  Claude's enabledPlugins map for missing/disabled core plugin and reinstalls. Codex agents
  do not have an equivalent check — if a Codex agent's `.codex/installed-plugins/ai-maestro-plugin.json`
  is missing or corrupted, waking the agent does nothing to repair it.
- **Root cause:** R17 was implemented for Claude first; the Codex adapter was added later but
  the wake-gate was not updated. R17.18 says "wake-gate reconciles core plugin" — it just
  doesn't actually do that for Codex yet.
- **Concrete fix:**
  1. Extract the per-client check into `lib/r17-reconciler.ts` with `checkAndRepair(agentDir, program)`.
  2. The Codex variant reads `.codex/installed-plugins/ai-maestro-plugin.json`; if missing,
     re-runs the install-for-codex pipeline.
  3. The Claude variant does what wakeAgent already does.
  4. wakeAgent() calls `checkAndRepair(agent.workingDirectory, agent.program)` instead of the
     inline Claude-only logic.
- **Verification command:** SCEN-013b run (after P1-PROP-001 path A), specifically the Phase 4-6
  steps, must PASS for a Codex agent.
- **Priority rationale:** P1 because R17.18 is a documented governance rule; not honoring it
  for Codex is a silent governance gap that will only be discovered when an agent breaks.
- **Estimated risk:** MEDIUM. Touches wake-gate logic which is critical-path; needs careful
  testing across both Claude and Codex agents.
- **Dependencies:** P1-PROP-002 (so SCEN-013b can hibernate before testing wake).

---

## P2 proposals

### P2-PROP-001 — `program` field validation when adapter is added

- **Problem:** The `agent.program` field is a free string today (`'claude' | 'codex' | 'gemini' | 'opencode' | 'kiro'`).
  No exhaustiveness check, so adding a new client (e.g. `cursor`) means hunting for switch
  statements that need updating. SCEN-013 surfaced this for the stop endpoint; the same pattern
  exists for restart, install, uninstall, etc.
- **Concrete fix:** Define `type AgentProgram = 'claude' | 'codex' | 'gemini' | 'opencode' | 'kiro'`
  in `types/agent.ts` (already exists per CLAUDE.md mention) and use TypeScript's exhaustive-switch
  pattern (`case 'codex': ...; default: const _: never = program; throw ...`). All client-conditional
  paths (stop, restart, install, etc.) are then compile-time-verified to handle every client.
- **Verification:** `npx tsc --noEmit` after the change must catch any unhandled program in any
  switch — try adding `'cursor'` to the union and see TypeScript flag every switch that needs
  attention.
- **Priority rationale:** P2 because this is a maintainability nice-to-have. Doesn't fix any
  existing bug, but prevents the next "we forgot to handle codex in path X" from happening.
- **Estimated risk:** LOW.
- **Dependencies:** P0-PROP-002 (which would naturally put one of the switches in place).

---

## P3 proposals

### P3-PROP-001 — Display "12 skills (24 elements)" or dedupe in Config tab

- **Problem:** Codex inflates skill count because reference files are counted as separate
  skill items. Config tab shows "Skills 24" for Codex's ai-maestro-plugin while Claude shows
  "Skills 12". Confusing if a user compares clients side-by-side.
- **Fix:** Either (a) dedupe by skill folder when counting (so reference files don't bump),
  or (b) display "12 skills, 24 files" to make the distinction explicit.
- **Verification:** Click Config tab on a Claude agent and a Codex agent that both have the
  ai-maestro-plugin installed. The skill count should match (or be displayed in a way that
  makes the difference clear).
- **Priority rationale:** P3 cosmetic. Doesn't break anything; just confusing.

### P3-PROP-002 — Cemetery auto-purge or bulk-purge UI

- **Problem:** Cemetery accumulates archived agents indefinitely (24 entries before this run,
  including a 4/14/2026 scen013 from 16 days ago). No bulk purge or auto-purge UI exists.
- **Fix:** Add a "Purge older than [30] days" button in Settings → Cemetery. Optional:
  configurable auto-purge after N days, off by default.
- **Verification:** Manual: with multiple cemetery entries of varying ages, click Purge older
  than 30 days; entries older than 30 days are gone, newer ones remain.
- **Priority rationale:** P3 housekeeping. Cemetery doesn't hurt anything functionally; it's
  just clutter.

---

## Summary

| Priority | Count |
|---|---|
| P0 | 2 |
| P1 | 3 |
| P2 | 1 |
| P3 | 2 |
| **Total** | **8** |

The two P0 proposals are the unblockers for the next Codex/multi-client scenario batch. The
three P1 proposals are needed for SCEN-013 to ever PASS as a complete scenario for Codex (rather
than just PARTIAL). The P2 proposal is a maintainability win. The P3 proposals are housekeeping.
