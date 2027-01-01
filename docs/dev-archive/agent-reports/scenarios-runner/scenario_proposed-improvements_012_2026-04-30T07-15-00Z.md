# SCEN-012 — 11th-HOUR Proposed Improvements

**Source report:** [SCEN-012_2026-04-30T07-15-00Z.report.md](./SCEN-012_2026-04-30T07-15-00Z.report.md)
**Run date:** 2026-04-30
**Verdict:** PARTIAL (no application bugs; 1 authoring bug fixed in scenario file; 6 issues noticed)

---

## Summary

The scenario verified the most important R17 invariants:
- **R17.3 (G11 auto-install at creation):** PASS — `ai-maestro-plugin@ai-maestro-plugins: true` was written into `settings.local.json` when the wizard finished
- **R17.16 (UI core label, no uninstall button):** PASS — SPAN labeled "core" with title "Core plugin — cannot be uninstalled (R17)" exists at the plugin entry; no uninstall X button found

But the scenario was originally written against an architecture that no longer exists:
- The R17 startup audit was removed (server.mjs:1529-1534)
- The R17 periodic enforcement loop was removed
- R17 is now wake-time-only enforcement (wakeAgent gate at agents-core-service.ts:1703 + InstallElement post-gates)

The Phase 4-6 expectations had to be adapted on the fly. The scenario file was edited (Rule 4 authoring-bug fix) to match the current architecture.

The work below identifies 8 concrete improvements grouped by priority. P0 items address architectural gaps that could let R17 silently fail. P1 items address UX issues that prevent triggering the wake gate from the UI. P2/P3 items are quality-of-life polish.

---

## P0 (highest priority, immediate fix)

### P0-PROP-001: Add startup R17 audit OR document its absence

**Problem:** R17 (core plugin enforcement) is currently enforced ONLY at wake time and in InstallElement post-gates. If a user (or an automated process — git revert, file restore, manual edit) disables `ai-maestro-plugin` in `settings.local.json`, the disabled state persists across server restarts and across the agent's idle period. The R17 wake gate ONLY fires when wakeAgent is called, which only happens when there's no existing tmux session for the agent. Once an agent is "online" and the user clicks Restart or New Session (without hibernating first), the R17 gate is BYPASSED.

**Root cause:** The 2026-04-15 architectural cleanup intentionally removed the startup audit (server.mjs:1529-1534 comment: "No startup audit, no periodic loop"). This was the right call to avoid stale-registry mutations. But the result is that R17 is silently violated for the duration of the agent's online lifetime.

**Concrete fix (option A, preferred):**
- File: `server.mjs`
- Lines: replace lines 1529-1534 with a startup compliance check that ONLY READS the agent's settings.local.json and EMITS A WARNING (does NOT mutate). Example:
  ```javascript
  // R17 startup compliance check — read-only, emits WARN log if any agent
  // has the core plugin disabled or missing. The check does NOT auto-fix
  // (mutations happen exclusively via AIO Change* pipelines), but the
  // WARN log gives the user a clear signal that a wake-time fix is needed.
  for (const agent of getAllAgents()) {
    const settingsPath = join(agent.workingDirectory, '.claude', 'settings.local.json')
    if (existsSync(settingsPath)) {
      const cfg = JSON.parse(readFileSync(settingsPath, 'utf-8'))
      const key = 'ai-maestro-plugin@ai-maestro-plugins'
      if (cfg.enabledPlugins?.[key] === false || !(key in (cfg.enabledPlugins || {}))) {
        console.warn(`[Startup] R17 WARN: ${agent.name} has core plugin disabled or missing — will be repaired on next wake`)
      }
    }
  }
  ```
- This preserves the architectural decision (no mutation outside Change*) while still surfacing R17 violations to the operator at startup.

**Concrete fix (option B):**
- Update `docs/GOVERNANCE-RULES.md` R17 section to explicitly state: "R17 is enforced ONLY at agent wake time. Disabling the core plugin in settings.local.json takes effect until the agent's next wake. Operators monitoring core plugin state must rely on the InstallElement audit log, not on automatic correction."

**Verification command:**
1. Disable the core plugin in `~/agents/<agent>/.claude/settings.local.json`
2. Restart the server
3. Confirm one of: (option A) WARN log appears in PM2 logs, (option B) docs explicitly state the new behavior

**Priority rationale:** This is P0 because R17 is a security/stability invariant (agents without the core plugin have no hooks, no state detection, no messaging — they cannot function). A user who disables the plugin has no feedback that anything is wrong until they hibernate-then-wake the agent. The current scenario file's expectation matched user intuition; the new architecture violates that intuition.

### P0-PROP-002: Wizard input ambiguity — sidebar search field gets the typed name

**Problem:** When test automation (or even a real user using keyboard navigation) runs Step 2 of the agent creation wizard, typing the persona name can land in the sidebar's "Search by name, label, host..." input instead of the wizard's "Persona Name" field, because both inputs are visible at the same time and have similar dimensions. The wizard does not auto-focus its name input on Step 2 transition.

**Root cause:** The wizard modal does not focus its primary input on step transitions. The sidebar search input remains tab-able and selectable.

**Concrete fix:**
- File: `components/AgentCreationWizard.tsx`
- Add `useEffect` on step change that calls `inputRef.current?.focus()` for the primary input of each step (Persona Name on Step 2, etc.).
- Add `data-testid` attributes to all wizard inputs:
  - `data-testid="wizard-persona-name"` on the name input
  - `data-testid="wizard-folder-path"` on the folder input
  - etc.

**Verification command:**
- Open wizard, advance to Step 2, look at `document.activeElement` — should be the Persona Name input
- Inspect DOM: each wizard input should have a unique `data-testid`

**Priority rationale:** P0 because this affects ALL automated scenario tests that create agents, plus real users who tab through the form. Caused 1 retry in this run. Will cause flakiness in every future scenario that creates agents.

---

## P1 (high priority, fix soon)

### P1-PROP-001: Hibernate/Wake buttons should appear when tmux session is gone but registry sessions[] is empty

**Problem:** AgentList.tsx:493-494 conditions:
```javascript
const isOnline = sessionStatus === 'online'
const isHibernated = !isOnline && agent.sessions && agent.sessions.length > 0
```
When the agent's tmux session is killed (e.g. by `pm2 restart`), the registry's `sessions[]` becomes `[]` and `status` becomes `'offline'`. Both `isOnline` and `isHibernated` evaluate to false, so NEITHER the Hibernate nor Wake button is shown. The agent appears in the sidebar in a "limbo" state with no clickable action.

**Root cause:** The `isHibernated` predicate requires `agent.sessions.length > 0`, treating "no sessions ever existed" the same as "sessions array empty after cleanup". These are different states.

**Concrete fix:**
- File: `components/AgentList.tsx`
- Lines: 493-494, 1046-1047, 1186-1187
- Change:
  ```javascript
  const isOnline = sessionStatus === 'online'
  const isHibernated = !isOnline  // any non-online state is "wakeable"
  ```
- This treats `sessions: []` the same as `sessions: [{status: 'offline'}]` — both reachable via the wake API.

**Verification command:**
- Create an agent
- `pm2 restart ai-maestro`
- Re-login to dashboard
- Hover over the agent card → Wake button should be visible

**Priority rationale:** P1 because this prevents users from triggering the wake gate (the canonical R17 enforcement path) from the UI. Without this fix, the only way to wake an agent in this state is to restart the server (which doesn't always re-create sessions) or call the API directly (Rule 6 violation).

### P1-PROP-002: Stop+New Session should also call wakeAgent (or at least InstallElement)

**Problem:** The "New Session" button in the agent profile calls `POST /api/sessions/[id]/command` (which sends `claude --name X` to the existing tmux session). This bypasses `wakeAgent` and its R17 gate. A user who has manually tampered with the core plugin's settings can re-launch Claude with the plugin disabled — Claude will start without the AI Maestro hooks (no state detection, no messaging).

**Root cause:** `handleNewSession` at AgentProfile.tsx:363 only does `sendCommandToSession(cmd)`, not a wake/install flow.

**Concrete fix:**
- File: `components/AgentProfile.tsx`
- Lines: 363-370 (handleNewSession)
- Before sending the command, call `POST /api/agents/[id]/wake` with `startProgram: true`. The server's wakeAgent will:
  1. Run the R17 gate (install core plugin if missing)
  2. Create a session (already running, so this is a no-op or reattach)
  3. Launch the program with the correct flags
- OR: explicitly call `InstallElement(name=ai-maestro-plugin, action=install)` before `sendCommandToSession`.

**Verification command:**
- Create agent
- Manually edit `settings.local.json` to set `ai-maestro-plugin@ai-maestro-plugins: false`
- Click Stop, then click New Session
- Verify `settings.local.json` shows the plugin set to `true` (R17 gate fired)

**Priority rationale:** P1 because this closes a hole where the R17 wake gate can be bypassed without explicit hibernation. Users naturally use Stop+New Session as their "restart" workflow.

### P1-PROP-003: pm2 restart should not kill agent PTYs without re-creating sessions[]

**Problem:** When `pm2 restart ai-maestro` runs, the server kills all PTYs but doesn't repopulate the registry's `sessions[]` with the still-active tmux sessions. Result: tmux session exists at OS level but registry says `sessions: []`. This puts the agent into the limbo state (P1-PROP-001).

**Root cause:** The PTY kill on shutdown doesn't update the registry, and the startup tmux discovery only finds sessions whose names match the registry's session names — but it doesn't write back to `sessions[]`.

**Concrete fix:**
- File: `server.mjs`
- Add a startup task that, AFTER agent registry initialization, runs `tmux list-sessions` and for each agent in registry, if a matching tmux session exists at OS level, populates `agent.sessions[0] = { index: 0, status: 'offline' (or 'online' if Claude is still running), workingDirectory: agent.workingDirectory }`.

**Verification command:**
1. Create agent, verify `sessions: [{...}]` in registry
2. `pm2 restart ai-maestro`
3. Read registry: `sessions: [{...}]` should still be present (with `status: 'offline'` if Claude exited)

**Priority rationale:** P1 because this combined with P1-PROP-001 closes the limbo-state issue completely. Without this, users see "ghost" agents in the sidebar that they can't interact with.

---

## P2 (medium priority)

### P2-PROP-001: Add `data-testid` to all wizard inputs and buttons

**Problem:** Test automation has to use ad-hoc DOM heuristics (cursor:pointer + bg-blue-600 + svg + type=submit) to find wizard buttons. This is fragile and breaks when the styling changes.

**Concrete fix:**
- File: `components/AgentCreationWizard.tsx`
- Add `data-testid` to:
  - Each step's primary action button: `wizard-step1-claude`, `wizard-step1-codex`, `wizard-step1-gemini`, `wizard-step1-opencode`
  - Step 2 input: `wizard-persona-name`, Step 2 next: `wizard-step2-next`
  - Step 3 team options: `wizard-team-none`, `wizard-team-{teamId}`
  - Step 4 title options: `wizard-title-autonomous`, `wizard-title-manager`, etc.
  - Step 5 folder options: `wizard-folder-auto-create`, `wizard-folder-browse`
  - Step 6 plugin: `wizard-plugin-{pluginName}`
  - Step 7 confirm: `wizard-create-agent`
  - Final dismiss: `wizard-lets-go`

**Verification command:**
- Open wizard, run `document.querySelectorAll('[data-testid^="wizard-"]').length >= 15`

**Priority rationale:** P2 because while it doesn't fix any current bug, it dramatically reduces flakiness for future scenarios (SCEN-013, SCEN-014, etc. all use the wizard).

### P2-PROP-002: Wizard step counter shows "Step N of 7" but plugin step skipped for AUTONOMOUS in some flows

**Problem:** The current scenario shows "Step N of 7" but for some title combinations the plugin step (Step 6) is auto-filled (just click the plugin card, no Continue). For AUTONOMOUS title with no plugin needed, the Continue button doesn't appear because clicking the plugin advances directly. This is inconsistent with other steps that have explicit Next/Continue buttons.

**Concrete fix:**
- File: `components/AgentCreationWizard.tsx`
- Either:
  - (a) Add an explicit Continue button to Step 6 that becomes enabled after a plugin is selected, for consistency
  - (b) Update Step 6 to auto-advance instantly when only one plugin matches the title (R9.13 mandatory plugins)

**Verification command:**
- Create wizard, advance to Step 6, observe whether explicit click on plugin card advances OR whether a Continue button appears

**Priority rationale:** P2 — UX consistency, doesn't block anything.

---

## P3 (low priority, nice-to-have)

### P3-PROP-001: Migrate scenario expectation language away from "startup audit" terminology

**Problem:** Multiple scenario files (SCEN-012, possibly others) reference "startup R17 audit" or "periodic R17 enforcement" — both of which were removed in 2026-04-15. The terminology is misleading.

**Concrete fix:**
- File: `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md` (already updated in this run)
- Audit other scenario files for similar references:
  ```bash
  grep -l 'periodic R17\|startup R17\|R17 audit' tests/scenarios/SCEN-*.scen.md
  ```
- Update any matches to use "wake-time R17 enforcement" or "InstallElement post-gates" instead.

**Verification command:**
- `grep -c 'periodic\|audit' tests/scenarios/SCEN-012_*.md` returns 0 mentions of stale terminology

**Priority rationale:** P3 because the canonical scenario is already fixed, and this is a one-time cleanup of similar drift in other files.

### P3-PROP-002: Document the cemetery hard-delete bypass in DELETE_AGENT documentation

**Problem:** When an agent is deleted with "Also delete folder" checked, the cemetery does NOT receive an archive entry (verified pattern across SCEN-008, SCEN-009, SCEN-010, SCEN-011, SCEN-012). This is intentional but undocumented in the user-facing UI text.

**Concrete fix:**
- File: `components/agent-profile/DangerZone.tsx` (or wherever the delete dialog is)
- Add a small info text below the "Also delete folder" checkbox: "Note: Hard-deleting (with folder) bypasses the cemetery. To preserve a recoverable archive, leave this unchecked."

**Verification command:**
- Open delete dialog, check that the info text is present

**Priority rationale:** P3 because users who use the dialog learn the behavior empirically, but explicit documentation would help.

---

## Cross-cutting observations

1. **R17 architectural drift across multiple scenarios.** SCEN-012 is one of multiple scenarios written against the old "startup audit + periodic enforcement" model. The 2026-04-15 cleanup removed those mechanisms, but the scenarios were never audited for the change. P3-PROP-001 starts that audit; the broader fix is to add a "scenario-architecture-audit" task to the per-quarter testing maintenance.
2. **R17.17 user-scope guard is the ONLY startup R17 mutation.** Per server.mjs:1457-1490, the only startup-time plugin mutation that exists is the user-scope guard (forces ai-maestro-plugin OFF in `~/.claude/settings.json` if a previous version installed it user-scope). This is well-tested and worked correctly during the run.
3. **The dashboard's session model is loosely coupled to OS tmux state.** This caused a UX bug in this run (P1-PROP-001 / P1-PROP-003). The ideal fix is making registry's `sessions[]` strictly mirror `tmux list-sessions` output at startup.
4. **Hard-delete hides the cemetery archive.** This is consistent across all recent scenarios. Either embrace it (document P3-PROP-002) or change the policy (P3 follow-up: emit a tombstone entry to cemetery even on hard-delete).
