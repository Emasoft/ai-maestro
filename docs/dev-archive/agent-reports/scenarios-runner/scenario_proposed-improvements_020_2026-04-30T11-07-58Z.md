# SCEN-020 — 11th-HOUR Proposed Improvements

**Source report:** `reports/scenarios-runner/SCEN-020_2026-04-30T11-07-58Z.report.md`
**Run timestamp:** 2026-04-30T11:07:58Z
**Branch:** feature/phase6-jsonl-rebase-test @ c72ba3b9
**Verdict:** PASS — R17 + ChangeTitle Gate 15 work end-to-end. 4 issues, 8 proposals.

This run was the FIRST UI test to verify the freshly-committed R17 hardening (a25cf0d0 + ef11111b). All hardening worked as intended:

- `isCorePlugin()` helper in `lib/ecosystem-constants.ts` is correctly used by Settings/MarketplaceManager/GlobalElementsSection
- "REQUIRED" badge on RoleTab is visible
- Title attributes "Core plugin — cannot be uninstalled (R17)" and "Role plugin — required for agent operation (R9.13)" are present and machine-readable for tests
- ChangeTitle Gate 15 plugin swap (autonomous-agent ↔ maintainer-agent) works correctly while preserving `ai-maestro-plugin` (R17 enforcement during title swap)

The proposals below are improvements to the platform observability + test ergonomics. None are R17-protection bugs (R17 itself is now solid).

---

## P1 proposals (high — affects ability to run unattended scenario batches)

### P1-PROP-001 — Dev-server health probe + auto-recovery for "stuck Next.js dev" state

- **Problem:** During the run start, `_next/static/chunks/main-app.js` and `app-pages-internals.js` returned HTTP 404 even though the server reported `Compiled in NNNms (1082 modules)`. The dashboard remained frozen on "Verifying session..." indefinitely. Root cause: webpack HMR stops emitting client bootstrap chunks under concurrent file edits while continuing to recompile SSR bundles.
- **Root cause analysis:** Next.js dev-server's incremental compile strategy + HMR bookkeeping breaks down when 3+ agents thrash the same import graph. `pm2 restart ai-maestro` always recovers.
- **Concrete fix:**
  - Add a probe endpoint (or use an existing health check) that fetches `/_next/static/chunks/main-app.js` and `/_next/static/chunks/app-pages-internals.js` periodically (e.g., from `scripts/dev-health-probe.sh`).
  - On 404 for either, automatically `pm2 restart ai-maestro`.
  - Wire into the per-scenario setup script: `setup-SCEN-NNN.sh` calls `bash tests/scenarios/scripts/wait-for-dev-server.sh` which probes the chunks and triggers a restart if stuck before SETUP_OK is emitted.
- **Verification:**
  - Manual: simulate by `rm .next/static/chunks/main-app*` then run setup. Should auto-recover before scenario starts.
  - Integration: SCEN-020 (this scenario) re-run should not need a manual pre-flight restart.
- **Priority rationale:** P1 because unattended overnight scenario batches (Rule 13) cannot tolerate this stuck state. The scenario runner currently has to manually restart pm2 — an unattended cron fire would simply hang.
- **Files:** new `scripts/dev-health-probe.sh`; minor edit to `tests/scenarios/scripts/scenario-setup.sh` to invoke probe before backup.
- **Estimated risk:** LOW
- **Dependencies:** none

### P1-PROP-002 — Title Assignment Dialog should preserve user input on Confirm fail

- **Problem:** When MAINTAINER title is selected, the dialog requires a `owner/repo` GitHub input but Confirm stays disabled until valid input is given. If the user clicks Confirm too early, no error is shown — Confirm just doesn't fire. The empty state is silent.
- **Root cause analysis:** Confirm `disabled` flag is the only feedback. No tooltip, no inline message.
- **Concrete fix:**
  - In `components/profile/TitleAssignmentDialog.tsx` (find the maintainer-specific block), add a `<p className="text-amber-400 text-xs mt-1">GitHub repository required</p>` below the input when MAINTAINER is selected and the input is empty.
  - Add a `title="Confirm — GitHub repository must be specified for MAINTAINER (R19.3)"` to the disabled Confirm button.
- **Verification:**
  - Re-run SCEN-020 S012 — should see the inline hint after selecting MAINTAINER, before filling repo.
- **Priority rationale:** P1 because the silent disable wastes scenario-runner time chasing "why won't this Confirm?" The existing `Requires team membership` text on team-only titles is the model — extend the same pattern to MAINTAINER's `Requires GitHub repository`.
- **Files:** `components/profile/TitleAssignmentDialog.tsx` (or wherever the maintainer-specific block lives — search for `R19.3` or `One MAINTAINER per repository`).
- **Estimated risk:** LOW
- **Dependencies:** none

---

## P2 proposals (medium — UX improvements + test ergonomics)

### P2-PROP-001 — Help panel content should NOT remain in DOM when collapsed (z=50 noise)

- **Problem:** The "AI Maestro Help" panel (z-index=50) keeps all its content in the DOM ("Ask anything or browse tutorials / Assistant / Tutorials / Press ESC to close / Full Documentation") even when collapsed. Tests using `bodyText.includes(X)` for some keyword can match against this hidden content.
- **Root cause analysis:** The HelpPanelContext provider mounts the panel content unconditionally; only its `visibility` is toggled.
- **Concrete fix:**
  - In `contexts/HelpPanelContext.tsx`, return `null` (or use `display: none`) when `!helpOpen` instead of always rendering with `visibility: hidden`.
  - Or: wrap the panel body in `{helpOpen && (...)}`.
- **Verification:**
  - Re-run SCEN-020 — `document.body.innerText.length` should drop by ~200 chars (the help panel text) when collapsed.
  - No functional change to help panel UX.
- **Priority rationale:** P2 — improves test ergonomics + tiny perf win. Not user-visible.
- **Files:** `contexts/HelpPanelContext.tsx`
- **Estimated risk:** LOW
- **Dependencies:** none

### P2-PROP-002 — Document MAINTAINER GitHub repo requirement in SCEN-020 scenario file (authoring fix)

- **Problem:** SCEN-020 step S012 says "Pick MAINTAINER" but doesn't mention the GitHub repo input. Future runs of this scenario will hit the same disabled-Confirm surprise.
- **Root cause analysis:** Authoring oversight — R19.3 "One MAINTAINER per repository per host" was added after the scenario was first written.
- **Concrete fix:** Edit `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md` step S012 Action to add: "Fill the GitHub Repository field with `Emasoft/scen020-test-repo` (any owner/repo string is accepted — local validation only, no network call)."
- **Verification:** Re-running SCEN-020 with the updated scenario should show no surprises at S012.
- **Priority rationale:** P2 — affects scenario authoring quality, not platform behavior.
- **Files:** `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md`
- **Estimated risk:** LOW (test file only, no code change)
- **Dependencies:** none

### P2-PROP-003 — Add machine-readable data-testid attributes for R17-protected elements

- **Problem:** SCEN-020 verified R17 by reading `title=""` attributes. While these work, they're documentation-aimed (visible on hover) and may be edited for UX reasons. Tests would benefit from a stable `data-testid="r17-core-plugin-row"` on `ai-maestro-plugin` rows and `data-testid="role-plugin-row"` on the role-plugin section.
- **Root cause analysis:** No data-testid convention exists on these protection-related elements.
- **Concrete fix:**
  - In `components/agent-profile/PluginsTab.tsx`, add `data-testid="r17-core-plugin-row"` on the `ai-maestro-plugin` row when `isCorePlugin(p.name, p.marketplace)` is true.
  - In `components/agent-profile/RoleTab.tsx`, add `data-testid="role-plugin-section"` on the section wrapper, and `data-testid="role-plugin-required-badge"` on the new "REQUIRED" badge.
- **Verification:** Re-run SCEN-020 querying `[data-testid="r17-core-plugin-row"]` instead of walking the DOM by text content.
- **Priority rationale:** P2 — improves test stability against UX iteration, but title attributes work today.
- **Files:** `components/agent-profile/PluginsTab.tsx`, `components/agent-profile/RoleTab.tsx`
- **Estimated risk:** LOW
- **Dependencies:** none

---

## P3 proposals (low — cosmetic / nice-to-have)

### P3-PROP-001 — Collapse single-option Create-Agent dropdown into direct click

- **Problem:** The "+" button in the sidebar opens a dropdown that contains exactly one option ("Create Agent" with a Plus icon). The dropdown step is a UX redundancy — clicking the "+" button could go directly to the wizard.
- **Root cause analysis:** Originally there were two options (Create Agent + Advanced Wizard). The advanced wizard was removed (per the comment at `components/AgentList.tsx:663` — "Advanced wizard removed — Haephestos creates role-plugins, not agents"), but the dropdown wrapper stayed.
- **Concrete fix:**
  - In `components/AgentList.tsx`, change the `onClick` handler for the "+" button from `setShowCreateDropdown(!showCreateDropdown)` to `setShowWizardModal(true)`.
  - Remove the dropdown div + `showCreateDropdown` state + the chevron.
  - Keep the `Plus` icon and the `aria-label="Create new agent"`.
- **Verification:** Manual click on "+" should open the wizard immediately, no dropdown step.
- **Priority rationale:** P3 — minor UX improvement; current behavior is functional.
- **Files:** `components/AgentList.tsx`
- **Estimated risk:** LOW (state cleanup, no semantic change)
- **Dependencies:** none

### P3-PROP-002 — Add "REQUIRED" badge tooltip explaining R9.13 to the user

- **Problem:** The new "REQUIRED" badge from a25cf0d0 is great UX, but a hover-tooltip explaining "Why required?" would help users understand R9.13.
- **Concrete fix:** In `components/agent-profile/RoleTab.tsx` where the badge is added, add `title="Required by R9.13: every persisted agent must carry exactly one role-plugin."`
- **Verification:** Hover the badge to see the tooltip.
- **Priority rationale:** P3 — purely educational.
- **Files:** `components/agent-profile/RoleTab.tsx`
- **Estimated risk:** LOW
- **Dependencies:** none

---

## P0 proposals (critical — none)

R17 enforcement is solid in this run. The 3 verification surfaces (Settings → Plugins, Settings → Marketplaces, Agent Profile → Config) all enforce R17 correctly. ChangeTitle Gate 15 plugin swap works cleanly. No P0 proposals.

---

## Summary

- **0 P0** — R17 protection is correct everywhere it was checked
- **2 P1** — dev-server stuck state recovery; MAINTAINER Confirm-disabled silent feedback
- **3 P2** — DOM hygiene, scenario authoring, data-testid additions
- **2 P3** — UX cleanups
- **Total: 7 proposals**

## Cross-references

- **a25cf0d0** introduced the "REQUIRED" badge + isCorePlugin helper used here
- **ef11111b** hardened R17.17 (enable-at-user-scope refusal) — not exercised by this scenario but verified by the surrounding state (no user-scope `ai-maestro-plugin` keys appeared in pre/post run snapshots)
- **SCEN-017** previously verified R17 from the Settings tab side; SCEN-020 is the agent-profile-side companion
- **R9.13** "every persisted agent MUST carry exactly one role-plugin" — verified by ChangeTitle Gate 15 keeping plugin count at exactly 1 across the AUTONOMOUS↔MAINTAINER swap
- **R19.3** "One MAINTAINER per repository per host" — surface visible at S012, owner/repo input enforced (P1-PROP-002 covers UX feedback for this rule)
