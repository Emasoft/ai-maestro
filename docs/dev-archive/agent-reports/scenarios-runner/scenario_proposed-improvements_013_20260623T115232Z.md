# SCEN-013 (R17 Core Plugin Enforcement — Codex Client) — 11th-HOUR Proposals

**Based on report:** `reports/scenarios-runner/SCEN-013_20260623T115232Z.report.md`
**Run:** 2026-06-23T11:52:32Z | **Verdict:** PARTIAL (by design) | **App:** v0.35.54 | **Branch:** governance-rules @ f7e9de26
**Bugs found:** 0 app, 0 source edits. The findings below are improvements, not regressions.

---

## Context: what this run proves

R17 core-plugin enforcement works correctly for the **Codex** client — with a
Codex-specific install layout (`.codex/installed-plugins/`) that the prior
SCEN-013 run's PROP-P0-002 fix already taught the wake-gate to handle. The two
"PARTIAL" phases (wake-gate reconciliation) are not failures: they are a
documented UI-reachability gap shared with SCEN-012. Most proposals below
therefore target (a) closing that UI gap so the wake-gate can actually be tested
end-to-end, and (b) modernizing the scenario file so the Codex variant stops
inheriting Claude-only assumptions.

---

## P0 — High priority

### PROP-P0-001: Reconcile registry `sessions[]` with tmux-discovered sessions (unblocks Wake/Hibernate UI + the whole R17 wake-gate test surface)

**Problem.** Throughout SCEN-013 (and SCEN-012), the registry persisted
`status: offline, sessions: []` for a freshly-created agent even though a live,
attached tmux session existed and the UI Overview correctly showed
"Online — Session: scen013-codex-r17-test". Because the Wake/Hibernate buttons
are gated on the registry's `sessions[]`/`isOnline`:
- `isHibernated = !isOnline && agent.sessions.length > 0` (AgentBadge.tsx:168) is
  FALSE when `sessions: []` → "Wake Agent" never renders.
- "Hibernate" (`isOnline && onHibernate`, line 365) only renders on the sidebar
  AgentBadge MoreVertical dropdown, which is not exposed in list/profile-kebab.

The net effect: an entire class of R17 behavior — the wake-gate reconciliation
(re-enable disabled core plugin / reinstall removed core plugin on wake) — has no
UI entry point in the steady state, so SCEN-013 Phases 4 & 6 and SCEN-012 S027–S029
can never go green through the UI.

**Root cause.** `wakeAgent`/`createSession` and the tmux-discovery path do not
write the discovered session back into the registry `agent.sessions[]` array. The
UI "Online" badge is derived from a live tmux probe, but the persisted registry
state (which the lifecycle buttons read) is never reconciled.

**Concrete fix (pick one; A is cleaner):**

- **Option A — reconcile on discovery.** When the sessions poller / tmux-discovery
  detects a live session for an agent, update that agent's registry
  `sessions[index] = { index, status: 'online', workingDirectory }` and
  `status: 'online'`. Then `isOnline`/`isHibernated` resolve correctly and the
  Hibernate button appears for a genuinely-online agent; hibernating it (kill
  tmux, keep `sessions[]` non-empty, set offline) yields `isHibernated = true`,
  which renders "Wake Agent". Likely site: the `/api/sessions` discovery handler
  and/or `services/sessions-service.ts` where tmux discovery is reconciled to the
  registry.

- **Option B — derive lifecycle buttons from the UI online-state, not the registry
  array.** In `components/AgentBadge.tsx` and `components/AgentProfile.tsx`,
  compute `isHibernated`/`isOnline` from the same source the Overview header uses
  (the live status), not from `agent.sessions.length`. Lower-risk to ship but
  leaves the registry/runtime divergence (ISSUE-005) unaddressed.

**Verification.**
1. Create an agent; confirm `GET /api/agents/<id>` now reports `sessions: [{...}]`
   and `status: online` once the tmux session is live.
2. In the UI, confirm the sidebar AgentBadge dropdown (or profile) now offers
   "Hibernate".
3. Hibernate → confirm "Wake Agent" appears → Wake → confirm `[Wake] R17:` /
   `[Wake] R17-TRUST:` log line fires and the core plugin is reconciled.
4. Re-run SCEN-013 Phases 4 & 6 — they should now reach PASS instead of
   PARTIAL-by-design.

**Priority rationale.** This single fix unblocks the testability of the R17
wake-gate for BOTH clients and removes the standing "PARTIAL-by-design" caveat on
SCEN-012/SCEN-013. It also fixes a real user-facing oddity (a running agent that
the UI won't let you hibernate).

---

## P1 — Medium priority

### PROP-P1-001: Make SCEN-013 client-aware (stop inheriting Claude-only assumptions)

**Problem.** SCEN-013 was forked from the Claude SCEN-012 without adapting the
client-specific bits. Three steps assert Claude paths/counts that do not match
Codex:
- S017/S023/S027 read/edit `~/agents/<name>/.claude/settings.local.json` — which
  **does not exist for a Codex agent**. The Codex install record is
  `.codex/installed-plugins/ai-maestro-plugin.json` (and the converted manifest is
  `.codex-plugin/plugin.json`).
- S018 expects "Skills 12 and Commands 12" — actual is "Skills 34", no Commands
  count for Codex.
- S013/S014 wording ("no role plugin for AUTONOMOUS / Continue") predates R9.13,
  which mandates the auto-assigned `ai-maestro-autonomous-agent` role-plugin.

**Fix (edit `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md`):**
- S017/S023/S027: change the verification target to the Codex install record:
  read `~/agents/<name>/.codex/installed-plugins/ai-maestro-plugin.json` (presence
  = installed; for "disable/remove" simulations, document that the Codex disable
  representation differs — see PROP-P2-002). Keep the wording generic: "verify the
  core plugin is installed at the client-native path".
- S018: drop the hardcoded counts; assert only "Plugins 1" and the core label.
- S013/S014: reword to "confirm the wizard's auto-assigned
  `ai-maestro-autonomous-agent` role-plugin (R9.13: mandatory) and click Continue".
- Add a pre-flight cleanup note: a leftover registry-only orphan from a prior run
  must be deleted via the UI before the wizard will accept the name (this run hit
  exactly that).

**Verification.** Re-read the scenario; each step's `Verify:` line matches the
Codex install model. `grep -n "settings.local.json" SCEN-013_*.scen.md` returns 0.

**Priority rationale.** The scenario currently only passes because the runner
manually adapts every Codex/Claude divergence. A correct scenario file makes the
test self-documenting and prevents a future runner from mis-flagging the Codex
paths as bugs.

### PROP-P1-002: Surface "Hibernate" in the agent profile panel (not only the sidebar badge dropdown)

**Problem.** The only Hibernate affordance is the sidebar AgentBadge `MoreVertical`
dropdown (AgentBadge.tsx:365), which is gated by `showActions` and is not exposed
in the list-row or profile-panel contexts. The profile-panel kebab (top-right of
the agent header) offers only "Delete Agent…". A user looking at an online agent's
profile has no way to hibernate it from there.

**Fix.** Add a "Hibernate" action to the profile-panel kebab menu (and an explicit
"Wake" when hibernated), reusing the same `onHibernate`/`onWake` handlers. Site:
`components/AgentProfile.tsx` (the kebab menu that currently renders only "Delete
Agent…") + wherever the profile receives the hibernate/wake callbacks.

**Verification.** Open an online agent's profile → kebab → "Hibernate" present;
hibernate → kebab shows "Wake". Pairs with PROP-P0-001 (which makes `isOnline`
resolve correctly).

**Priority rationale.** Even after PROP-P0-001 fixes the gating, the profile panel
is the natural place a user manages a single agent's lifecycle; today it can only
delete.

---

## P2 — Lower priority

### PROP-P2-001: Add a startup R17 reconciliation pass for the core plugin (defense-in-depth)

**Problem.** server.mjs:1698-1700 is explicit that R17 compliance is "enforced
exclusively by the AIO Change* pipelines" (InstallElement, wakeAgent gate) — there
is intentionally NO startup audit. The consequence (confirmed in S028 + SCEN-012):
if an agent's core plugin is disabled/removed in its config while the agent is
asleep, a server restart will NOT repair it, and `corePluginMissing` stays false
(it's only set by InstallElement PG02). Repair only happens on the next wake — but
the wake-gate UI is unreachable (PROP-P0-001). So a tampered/broken core install
can persist indefinitely with no automated repair surface.

**Fix.** Add an OPTIONAL, low-cost startup reconciliation: for each non-deleted
agent, scan the client-native plugin path via `scanAgentLocalConfig` + `isCorePlugin`;
if the core plugin is missing/disabled, set `corePluginMissing=true` (so the UI can
surface a "core dependency missing" banner) and, if the agent has a live session,
queue an InstallElement reconcile. Keep it behind a feature flag if the team wants
to preserve the "pipelines-only" purity for the default path. Site: server.mjs
startup block near line 1610–1700 (alongside the existing R17.17 user-scope guard +
marketplace registration).

**Verification.** Disable the core plugin in a Codex agent's
`.codex/installed-plugins/` → restart server → `GET /api/agents/<id>` reports
`corePluginMissing: true` and the UI shows a remediation banner (and, if online,
the plugin is reinstalled).

**Priority rationale.** Closes the "broken-while-asleep + unreachable wake" gap,
but it's lower priority because PROP-P0-001 alone restores the wake repair path.

### PROP-P2-002: Define and document the Codex "disabled core plugin" representation

**Problem.** SCEN-013 S023 ("disable the plugin in settings.local.json") has no
direct Codex analogue. The Claude model toggles a boolean in
`settings.local.json`; Codex uses a file-based `installed-plugins/` record + (per
CLAUDE.md) `enabled=true` in `~/.codex/config.toml`. It's unclear which artifact
the Codex scanner treats as "disabled", and the scenario can't simulate the
broken-pre-wake state without that definition.

**Fix.** Document (in `docs/GOVERNANCE-RULES.md` near R17/R18 and in the Codex
adapter under `lib/client-plugin-adapters/`) exactly how a Codex core plugin is
represented as "disabled" vs "removed", and ensure `scanAgentLocalConfig`'s Codex
scanner reports `enabled: false` for the disabled representation (so the
client-aware wake-gate's `p.enabled !== false` check (agents-core-service.ts:1930)
works symmetrically with Claude). Then PROP-P1-001 can give S023/S027 a concrete
Codex edit.

**Verification.** Craft the documented "disabled" state on a Codex agent →
`scanAgentLocalConfig` reports the core plugin with `enabled: false` → wake-gate
re-enables it.

**Priority rationale.** Needed for a fully end-to-end Codex S023/S027, but only
matters once PROP-P0-001 makes wake reachable.

### PROP-P2-003: Auto-clean registry-only orphans (tombstone-less remnants) on startup

**Problem.** This run hit a leftover `scen013-codex-r17-test` registry entry from a
2026-04-21 PARTIAL run whose folder + tmux were already gone (a registry-only
remnant with `status: offline, sessions: []`, no `deletedAt`). It blocked
re-creating the agent by name and required manual UI deletion during setup. Such
remnants accumulate from interrupted/partial runs.

**Fix.** On startup (or in the existing janitor sweep), detect registry entries
whose `workingDirectory` no longer exists on disk AND that have no live tmux
session AND no `deletedAt`, and either (a) flag them in a "stale agents" surface
for one-click cleanup, or (b) auto-mark them deleted. Be conservative — only act on
entries whose folder is genuinely absent (don't touch hibernated agents whose
folder still exists). Site: a startup health-check or the janitor plugin.

**Verification.** Create an agent, delete its folder out-of-band (simulating a
crashed partial run), restart → the orphan is flagged/cleaned; re-creating the same
name succeeds without a manual UI delete.

**Priority rationale.** Quality-of-life for the test harness and for users whose
agent folders get moved/deleted; low risk if scoped to folder-absent entries only.

---

## P3 — Nice to have

### PROP-P3-001: Headless-friendly hover-reveal for AgentBadge actions menu

**Problem.** The AgentBadge `MoreVertical` actions button is hover/`showActions`-
gated and did not reveal reliably under dev-browser headless (the menu trigger
never appeared in the list-row DOM). This makes any future scenario that needs the
badge dropdown (Wake/Hibernate/Rename/Send Message) fragile to automate.

**Fix.** Either render the actions trigger always-visible (it already claims "always
visible" in the comment but is gated by `showActions`), or expose a stable
`data-testid` on the trigger and menu items so automation can target them without
relying on CSS hover. Site: `components/AgentBadge.tsx` lines 291–306.

**Verification.** A dev-browser snapshot finds `[data-testid="agent-actions-menu"]`
without a hover, and the menu items are clickable headless.

**Priority rationale.** Pure test-infra ergonomics; doesn't affect users.

### PROP-P3-002: Show the client (Codex/Claude) badge in the Config "Plugins" rows

**Problem.** The Config tab plugin row reads `ai-maestro-plugin 2.7.14 34 core`
identically for Claude and Codex, even though the Codex install is the
converted `ai-maestro-plugin-codex` variant. A user can't tell from the row that
the installed artifact is the Codex emit (only the top-of-tab "Codex CLI" badge
hints at it).

**Fix.** Optionally annotate the plugin row with the converted variant name or a
small client glyph for converted plugins. Site: `components/agent-profile/PluginsTab.tsx`.

**Verification.** Codex agent's Config → Plugins row shows a Codex indicator on the
core plugin entry.

**Priority rationale.** Minor clarity improvement.

---

## Summary table

| ID | Priority | Title | Primary file(s) |
|----|----------|-------|-----------------|
| PROP-P0-001 | P0 | Reconcile registry `sessions[]` with tmux-discovered sessions | services/sessions-service.ts, /api/sessions, components/AgentBadge.tsx |
| PROP-P1-001 | P1 | Make SCEN-013 client-aware (Codex paths/counts/R9.13) | tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md |
| PROP-P1-002 | P1 | Surface Hibernate/Wake in the profile panel kebab | components/AgentProfile.tsx |
| PROP-P2-001 | P2 | Optional startup R17 reconciliation pass | server.mjs (~1610–1700) |
| PROP-P2-002 | P2 | Define/document Codex "disabled core plugin" representation | docs/GOVERNANCE-RULES.md, lib/client-plugin-adapters/ |
| PROP-P2-003 | P2 | Auto-clean registry-only orphans on startup | startup health-check / janitor |
| PROP-P3-001 | P3 | Headless-friendly AgentBadge actions menu (data-testid) | components/AgentBadge.tsx |
| PROP-P3-002 | P3 | Show client badge in Config plugin rows | components/agent-profile/PluginsTab.tsx |
