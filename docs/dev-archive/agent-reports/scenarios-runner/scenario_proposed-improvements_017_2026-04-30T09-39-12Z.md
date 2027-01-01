# SCEN-017 11th-HOUR Proposed Improvements

**Run ID:** 20260430T093912Z
**Source report:** `reports/scenarios-runner/SCEN-017_2026-04-30T09-39-12Z.report.md`
**Run verdict:** PASS — zero application bugs. R17 protection is more
thorough than the scenario authors expected (UI hides destructive controls
in all 3 surfaces, instead of relying on backend rejection only).

This document analyzes the run's findings and proposes follow-up work for
each surface and orthogonal angle the scenario surfaced. Priorities use the
P0-P3 scale per Rule 11. Each proposal includes a problem description, a
root-cause analysis, a concrete fix proposal with file/line targets, and a
verification recipe.

Because the run passed cleanly, **no P0 (critical) proposals** are filed
against the application code itself. All P0 proposals are scenario-authoring
improvements (which prevent false-failure in future runs). P1-P3 proposals
are application enhancements that go beyond what SCEN-017 verified.

---

## P0-PROP-001: Fix authoring bug — S005 cache path is missing version subdirectory

**Priority:** P0 (scenario-authoring fix; prevents future runs from failing
S005 with a "file not found" error and stopping the scenario before any UI
work happens).

**Problem:** SCEN-017 step S005's literal action is:

```
ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/plugin.json
```

That path does not exist on disk because Claude Code caches plugins under a
**versioned** subdirectory layout:

```
~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/.claude-plugin/plugin.json
```

For ai-maestro-plugin v2.5.7 the actual file is at
`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.7/.claude-plugin/plugin.json`.

**Root cause:** The scenario was written with a flat-cache assumption (matching
either an older Claude Code release or matching the role-plugin marketplace
flat layout under `~/agents/role-plugins/`). Cache layouts diverged.

**Concrete fix:** Edit `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md`
step S005 from:

```
ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/plugin.json
```

to:

```
find ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/ -name 'plugin.json' | head -1
```

This handles any version subdirectory that happens to be installed. Update
the **Verify** clause to match — "any `plugin.json` found under the plugin's
cache root counts as cached". Update the surrounding prose accordingly.

**Verification:** Re-run SCEN-017 — S005 should pass without the runner
needing to translate the path manually.

---

## P1-PROP-001: Add MAIN_PLUGIN_NAME core-plugin guards in MarketplaceManager.tsx (defense-in-depth)

**Priority:** P1 — the UI currently hides Uninstall/Delete buttons through
some mechanism (verified empirically), but if that mechanism is incidental
(e.g., a CSS condition or a server-side filter), a future refactor could
re-expose the buttons. An explicit MAIN_PLUGIN_NAME-comparison guard is
defense in depth.

**Problem:** The scenario author noted in Phase 4 prose: "MarketplaceManager.tsx
has per-plugin Uninstall (Trash2) and Update (RefreshCw) buttons AND a
delete-marketplace button. None of these have a core-plugin guard in the
current code. R17 enforcement depends entirely on the backend rejecting
these requests."

**Empirical finding from this run:** The Uninstall button IS in fact already
hidden for the core plugin row in MarketplaceManager (verified at S023 — only
"Security check" button rendered). The delete-marketplace button is also
hidden for the `ai-maestro-plugins` marketplace card (verified at S027). So
SOME guard is in place. But the author's note suggests the guard may be
implicit (maybe based on `compatible-clients` filtering, maybe based on
`installScope`, maybe based on a server-side flag) rather than explicit.

**Root cause:** Without reading the source carefully, this run cannot tell
whether the hide is from an explicit `name === MAIN_PLUGIN_NAME` check or
from a coincidental side-effect (e.g., the row goes through a different
render path because `installScope === 'local'` or because `compatible-clients`
is empty for this marketplace card). A future refactor that changes any of
those incidental conditions could re-expose the destructive button.

**Concrete fix:** In `components/settings/MarketplaceManager.tsx`, add an
explicit import:

```tsx
import { MAIN_PLUGIN_NAME } from '@/lib/ecosystem-constants'
```

and at the per-plugin row's render, add a conditional that explicitly
suppresses the Uninstall, Update, and Toggle buttons when
`plugin.name === MAIN_PLUGIN_NAME` AND the marketplace name is the canonical
ai-maestro-plugins (use `MARKETPLACE_NAME` from the same module).

Same for the marketplace card's Delete button: conditional on
`marketplace.name === MARKETPLACE_NAME` AND the marketplace contains
MAIN_PLUGIN_NAME, suppress the Delete button and render the
"Protected — hosts the core ai-maestro-plugin (R17)" badge in its place
(this badge already exists in the DOM — verified at e226 in S021).

**Verification:** SCEN-017 already verifies the user-facing outcome of this
guard. Add a unit test in `tests/components/MarketplaceManager.test.tsx`
that renders the component with a synthetic `ai-maestro-plugins` marketplace
containing the core plugin and asserts the Trash2 / Delete buttons are
absent in the DOM. Re-run SCEN-017 to verify no behavioral regression.

---

## P1-PROP-002: Extend R17 to refuse new user-scope installs of ai-maestro-plugin

**Priority:** P1 — closes a Rule 0 / IRON-rule loophole revealed by ISSUE-001.

**Problem:** ISSUE-001 (see report) shows the user's `~/.claude/settings.json`
has `"ai-maestro-plugin@ai-maestro-plugins": false`. This entry is
pre-existing and was NOT created by SCEN-017. It exists because the user (or
a past version of AI Maestro before R17 hardening) once installed
ai-maestro-plugin at user scope. The current R17.17 IRON rule prohibits
AI Maestro pipelines from installing at user scope, but does not actively
**reject** user-scope installs initiated by the human via Claude CLI or
Settings → Plugins Explorer.

**Root cause:** R17.17 enforces the negative invariant ("we don't install at
user scope") but doesn't enforce the positive invariant ("user-scope installs
of THIS plugin are forbidden"). Users CAN therefore manually re-add the
plugin to user scope via:
- `claude plugin install ai-maestro-plugin ai-maestro-plugins --scope user`
- Settings → Plugins Explorer → some Install button (verify if exists)

**Concrete fix:**

1. In `services/element-management-service.ts` `ChangePlugin` Gate 7, add
   a sub-check: if the request is `op = 'install' | 'enable'`, the plugin is
   `MAIN_PLUGIN_NAME`, AND the scope is `'user'`, reject with
   `"R17 violation: ai-maestro-plugin must NOT be installed at user scope"`.

2. In the Settings UI (`components/settings/GlobalElementsSection.tsx`),
   never render an "Install" button for the core plugin in the user-scope
   plugin list. Instead, show the "core" badge and a tooltip explaining R17.

3. (Cleanup helper, optional) Add a `/api/governance/r17-fixup` endpoint that
   detects the legacy user-scope key for ai-maestro-plugin and deletes it on
   demand, with sudo. Document in `docs/GOVERNANCE-RULES.md`.

**Verification:**

- Add SCEN-026 (or extend SCEN-017) to attempt `claude plugin install
  ai-maestro-plugin ai-maestro-plugins --scope user` via the Plugin Builder
  UI and assert it fails with a visible R17 error.
- Verify the existing user-scope `false` entry remains untouched (not all
  pre-existing keys should be auto-deleted; let the user opt in via the
  cleanup helper).

---

## P1-PROP-003: Surface "core" protection on the agent's role-plugin row too

**Priority:** P1 — UX consistency; today the role-plugin row in Agent Profile
→ Config does not show any "core / required" badge even though R9.13 makes
the role-plugin equally non-removable (every persisted agent MUST have
exactly one role-plugin).

**Problem:** Agent Profile → Config → Plugins shows `ai-maestro-plugin v2.5.7
core` with the R17 badge. But the same panel's Role-Plugin section (showing
`ai-maestro-autonomous-agent`) has NO badge or visual indicator that the
role-plugin is also non-removable. The user can't tell from the UI which
plugins are protected by which rule.

**Root cause:** R9.13 ("every agent has exactly one role-plugin") is a
backend invariant; the UI surfaces it only as the absence of an "uninstall"
button on the role-plugin row, but doesn't explain *why*.

**Concrete fix:** In `components/agent-profile/RoleTab.tsx` (or wherever the
role-plugin is rendered), add a badge similar to the R17 one:

```tsx
<span title="Role plugin — required for agent operation (R9.13)" className="text-[9px] text-amber-400/70">
  required
</span>
```

Position it next to the role-plugin name. Optionally use a different color
than the R17 "core" badge to signal a different rule (R17 amber, R9.13 blue?).

**Verification:** Add a step to SCEN-020 (which already covers Agent Profile
role-plugin surface) that verifies the badge exists. Take a snapshot
screenshot and visually verify.

---

## P2-PROP-001: Add a single source-of-truth helper for "is this the core plugin"

**Priority:** P2 — code quality / refactor opportunity.

**Problem:** The codebase has multiple ad-hoc string comparisons to detect
the core plugin:
- `lib/ecosystem-constants.ts` defines `MAIN_PLUGIN_NAME = 'ai-maestro-plugin'`.
- `services/element-management-service.ts` Gate 7 likely matches by name.
- The UI rendering layer hides destructive buttons, presumably also by name.
- `components/settings/GlobalElementsSection.tsx` has the comment from the
  scenario prose: `plugin.name !== 'ai-maestro'` — a stale string from an
  older naming.

These should converge to a single helper.

**Concrete fix:** In `lib/ecosystem-constants.ts`, add:

```ts
export function isCorePlugin(pluginName: string, marketplaceName?: string): boolean {
  return pluginName === MAIN_PLUGIN_NAME && (marketplaceName === undefined || marketplaceName === MARKETPLACE_NAME);
}
```

Then audit all string-equality checks in:
- `components/settings/GlobalElementsSection.tsx` (the stale `plugin.name !== 'ai-maestro'` guard from the scenario prose)
- `components/settings/MarketplaceManager.tsx` (per P1-PROP-001)
- `services/element-management-service.ts` Gate 7
- `services/plugin-storage-service.ts` (if applicable)

…and replace each with `isCorePlugin(plugin.name, marketplace.name)`.

**Verification:** Type-check (`npx tsc --noEmit`) — should pass. Re-run
SCEN-017 — should pass identically. Re-run SCEN-012 / SCEN-013 / SCEN-020
which test the same surfaces — should all pass.

---

## P2-PROP-002: Document the "Plugins 1" naming convention in the Agent Profile panel

**Priority:** P2 — clarity / discoverability fix for ISSUE-003.

**Problem:** The agent's Config tab shows `Plugins 1` even when the agent
has TWO plugins enabled in `.claude/settings.local.json` (the role-plugin
and the core plugin). The role-plugin is shown separately under "ROLE
PLUGIN" but a casual reader might think the agent is missing a plugin.

**Concrete fix:** In `components/agent-profile/ConfigTab.tsx`, change the
label from "Plugins" to "Other Plugins" or add a tooltip:
`title="Plugins beyond your role plugin"`. Alternatively, change the count
to `"1 + role"`.

**Verification:** Add a step to SCEN-012/SCEN-017 that asserts the heading
text matches the expected wording.

---

## P2-PROP-003: Surface a "trust" tooltip on the Update marketplace button for the core marketplace

**Priority:** P2 — UX clarity.

**Problem:** The `ai-maestro-plugins` marketplace card has the "Update
marketplace (git pull)" button enabled (verified S027). This makes sense —
updating the marketplace fetches the latest core plugin version. But the
button doesn't communicate that this Update is the ONLY safe destructive
operation on the protected marketplace.

**Concrete fix:** Add a `title` attribute on the Update button for the
ai-maestro-plugins marketplace specifically:

```tsx
title="Update the ai-maestro-plugins marketplace (the core plugin will be re-fetched and re-installed if a new version is published)"
```

Consider also adding an info icon next to the marketplace's "core" badge
that opens a popover explaining R17 protection in user-readable terms.

**Verification:** Add a step to SCEN-017 that hovers over the Update button
and asserts the tooltip text.

---

## P3-PROP-001: Auto-purge stale `scen-*` Cemetery entries in setup-overnight-batch.sh

**Priority:** P3 — environment hygiene; not a blocker for any scenario.

**Problem:** ISSUE-002 (see report) discovered a stale `scen017-ui-test`
Cemetery entry from a 2026-04-14 prior run. This run's S031 had to clean it
up as a side effect. Other scenarios may also leave stale Cemetery entries
if their cleanup phase is interrupted.

**Concrete fix:** Add to `tests/scenarios/scripts/setup-overnight-batch.sh` a
pre-flight that calls `GET /api/agents/cemetery`, finds any entry with
`name` starting with `scen` AND `Archived` date older than 1 hour, and
purges them via `DELETE /api/agents/cemetery/[id]` (with sudo).

This must NOT touch entries with non-scen prefixes (Rule 2 0-IMPACT).

**Verification:** After implementing, run a no-op overnight batch with one
intentionally-stale Cemetery entry pre-seeded; confirm setup-overnight-batch
purges only the stale entry and not real user entries.

---

## P3-PROP-002: Add SCEN-026 — R17 protection on Codex client (analog of SCEN-017 for converted core plugin)

**Priority:** P3 — coverage gap; SCEN-017's prose explicitly suggests this.

**Problem:** SCEN-017 covers the Claude UI surfaces only. After R18
ChangeClient is exercised (per SCEN-016), the same agent has its core plugin
emitted into `~/agents/core-plugins/codex-core-marketplace/<plugin>-codex/`.
The Settings → Plugins Explorer surface for Codex agents (when the user
has any Codex agent) would show a `ai-maestro-plugin-codex` row. SCEN-017
does not test that surface.

**Concrete fix:** Author SCEN-026 with the same 4-phase structure but with:

- Phase 1: create a Codex agent (not Claude).
- Phase 2-4: verify the Codex-emitted core plugin (`ai-maestro-plugin-codex`)
  shows the same "core" R17 badges and absent destructive buttons in the
  Codex-specific Settings tab.
- Phase CLEANUP: standard.

**Verification:** SCEN-026 itself.

---

## P3-PROP-003: Add SCEN-027 — R17 protection on Haephestos publish path

**Priority:** P3 — coverage gap; SCEN-017's prose explicitly suggests this.

**Problem:** Haephestos can author and publish role-plugins to the local
`ai-maestro-local-roles-marketplace`. If a user attempts to author a NEW
role-plugin and accidentally names it `ai-maestro-plugin`, what happens?
Or, if the user tries to add `ai-maestro-plugin` to the same local
marketplace (uninstalling the cached one), what happens? These edge cases
are not covered by SCEN-017.

**Concrete fix:** Author SCEN-027 with phases:

- Phase 1: open Haephestos, attempt to create a role-plugin named
  `ai-maestro-plugin`. Expect refusal at quad-match validation.
- Phase 2: attempt to install a converted Haephestos plugin into the local
  roles marketplace under the name `ai-maestro-plugin`. Expect refusal.
- Phase 3: attempt to delete the local roles marketplace if it has the
  cached core plugin AS A SOURCE STORAGE entry (per R20.29 — sources are
  preserved but the marketplace itself can be deleted). Expect refusal at
  the marketplace deletion gate.

**Verification:** SCEN-027 itself.

---

## P3-PROP-004: Add a unit test for `isCorePlugin()` once P2-PROP-001 lands

**Priority:** P3 — follow-up to P2-PROP-001.

**Problem:** Once a centralized `isCorePlugin()` helper exists (per
P2-PROP-001), it should have direct unit tests rather than relying on
end-to-end scenario coverage.

**Concrete fix:** Add `tests/lib/ecosystem-constants.test.ts`:

```ts
describe('isCorePlugin', () => {
  it('returns true for ai-maestro-plugin in canonical marketplace', () => {
    expect(isCorePlugin('ai-maestro-plugin', 'ai-maestro-plugins')).toBe(true);
  });
  it('returns true when marketplace is omitted', () => {
    expect(isCorePlugin('ai-maestro-plugin')).toBe(true);
  });
  it('returns false for role-plugin', () => {
    expect(isCorePlugin('ai-maestro-architect-agent', 'ai-maestro-plugins')).toBe(false);
  });
  it('returns false for ai-maestro-plugin in a different marketplace', () => {
    expect(isCorePlugin('ai-maestro-plugin', 'some-other-marketplace')).toBe(false);
  });
});
```

**Verification:** `yarn test`.

---

## Summary

- **P0:** 1 proposal (scenario-authoring fix only — no app bugs found).
- **P1:** 3 proposals (defense-in-depth UI guards, R17 user-scope enforcement, role-plugin badge UX).
- **P2:** 3 proposals (code quality `isCorePlugin` helper, label clarity, tooltip).
- **P3:** 4 proposals (Cemetery hygiene, 2 new scenarios for Codex/Haephestos coverage, unit tests).

**Total: 11 proposals.** All are deferred per Rule 11 — none implemented in this run.
