---
scenario: SCEN-020
scenario_version: "1.1"
report_ref: SCEN-020_2026-04-22T01-18-02Z.report.md
run_id: 20260422T011802Z
generated_at: 2026-04-22T01:55:00Z
proposals_count: 8
p0: 1
p1: 3
p2: 3
p3: 1
---

# SCEN-020 — 11th-HOUR analysis: proposed improvements

This report catalogues proposals discovered during the SCEN-020 run.
P0 BUG-001 was fixed in-place as commit 33ddd0ca (Rule 4). Everything
below is **deferred** for user review (Phase 2 of Rule 13).

## Summary of findings

| Category | Count |
|---|---|
| Backend correctness bugs | 2 (1 fixed, 1 pending as P0) |
| Governance invariant gaps (R9.13) | 1 (P1) |
| UI/UX improvements | 2 (P1, P2) |
| Scenario authoring drift | 1 (P2) |
| DX / dev-loop papercuts | 1 (P2) |
| New scenario proposals | 1 (P3) |

---

## P0 — highest priority

### P0-PROP-001: Sudo-mode layer should refuse PATCH bodies containing fields that Change* pipelines own, when the corresponding Change* is not dispatched

**Problem.** SCEN-020 BUG-001 exposed a class of silent-corruption bug where the PATCH body contains a field that a Change* pipeline owns (`githubRepo` for ChangeTitle Gate 9a), but the dispatch logic fails to forward it AND fails to strip it from the generic `updateAgent(cleanBody)` path. The field gets written to the registry behind the Change* pipeline's back, corrupting invariants without any audit trail.

BUG-001 is fixed for `githubRepo` specifically, but the **architectural flaw** remains: any future pipeline-owned field added to `UpdateAgentRequest` is a latent BUG-001. There's no compile-time or runtime guard that says "if `body.X` is present, `X` MUST be in the Change* dispatch strip list OR the PATCH is rejected".

**Root cause.** `services/agents-core-service.ts::updateAgentById` has a hand-maintained `changeableFields` object + a hand-maintained `delete cleanBody.*` block. Adding a new field to `UpdateAgentRequest` requires remembering to touch BOTH lists. Forgetting either list is a silent-corruption.

**Concrete fix (file: `services/agents-core-service.ts:673-725`).**

Define a single canonical map:

```ts
// CHANGEABLE_FIELDS: the single source of truth for which body fields a
// Change* pipeline owns. Each value is the ChangeName that mutates that
// field. Any PATCH that carries a field in this map MUST be routed through
// the corresponding pipeline — the generic updateAgent path MUST NOT see it.
const CHANGEABLE_FIELDS = {
  governanceTitle: 'ChangeTitle',
  githubRepo: 'ChangeTitle',      // R19.2 — Gate 9a
  name: 'ChangeName',
  alias: 'ChangeName',            // alias collapses to name
  workingDirectory: 'ChangeFolder',
  avatar: 'ChangeAvatar',
  programArgs: 'ChangeCLIArgs',
  program: 'ChangeClient',
} as const

export async function updateAgentById(id, body, requestingAgentId, authContext) {
  // ...
  const changeableFields: Record<string, unknown> = {}
  for (const key of Object.keys(CHANGEABLE_FIELDS)) {
    changeableFields[key] = (body as Record<string, unknown>)[key]
  }
  const cleanBody = { ...body }
  for (const key of Object.keys(CHANGEABLE_FIELDS)) {
    delete (cleanBody as Record<string, unknown>)[key]
  }
  // ... dispatch each Change* using changeableFields as the source of truth.
}
```

Add a unit test that asserts every key in `CHANGEABLE_FIELDS` is also deleted from `cleanBody`. This makes forgetting-to-strip a compile-time / test-time error.

**Verification.**
1. `yarn test services/agents-core-service.test.ts` — new test passes.
2. `yarn tsc --noEmit` — clean.
3. Manual: PATCH `{ governanceTitle: 'maintainer', githubRepo: 'o/r', metadata: { x: 1 } }` — only `metadata` hits `updateAgent`, `governanceTitle + githubRepo` hit ChangeTitle.

**Priority rationale.** The class of bug it prevents (silent corruption of registry invariants via PATCH) is P0. The fix is ~30 lines of refactor + one test. High leverage.

---

## P1 — should-fix

### P1-PROP-001: Revert-to-AUTONOMOUS via Title Dialog does not re-install `ai-maestro-autonomous-agent` role-plugin (R9.13 violation)

**Problem (ISSUE-001 from the report).** When an agent transitions FROM any titled state TO AUTONOMOUS via the Title Dialog, the client sends `{ governanceTitle: null, role: 'autonomous' }`. The backend clears the title in the registry, uninstalls the old role-plugin, but does **NOT** install `ai-maestro-autonomous-agent`. Post-revert, the agent has ONLY the core plugin, violating R9.13 ("every agent must have a role-plugin").

**Root cause.**
- `components/governance/TitleAssignmentDialog.impl.tsx:447` sends `governanceTitle: null` for AUTONOMOUS (legacy convention: "AUTONOMOUS = no title").
- `services/element-management-service.ts::ChangeTitle` computes `effectiveTitle = newTitle` (line 1717). For `newTitle = null`, `effectiveTitle = null`.
- Gate 3 checks `titleRequiresPlugin = newTitle ? !!getRequiredPluginForTitle(newTitle) : false` — with null, it's `false`, so Gates 15/16 skip the install.

R9.13 explicitly says AUTONOMOUS resolves to `ai-maestro-autonomous-agent` (see `lib/ecosystem-constants.ts::TITLE_PLUGIN_MAP`). The server doesn't act on that when the title is null-encoded.

**Concrete fix (two options — either works).**

**Option A (client change, minimal):** In `components/governance/TitleAssignmentDialog.impl.tsx:447`, send the explicit string `'autonomous'` instead of `null`:

```ts
body: JSON.stringify({ governanceTitle: 'autonomous', role: 'autonomous' }),
```

ChangeTitle already handles `'autonomous'` (see ecosystem-constants). Gate 3 will compute `titleRequiresPlugin = true`, Gate 16 will install `ai-maestro-autonomous-agent`. Net behavior aligns with R9.13.

Risk: anything in the stack that reads `agent.governanceTitle === null` as "autonomous" will break. Needs audit — likely `useGovernance.ts::agentTitle` fallback at line 89-92 (prior memory note).

**Option B (server change, more robust):** In `services/element-management-service.ts::ChangeTitle` around Gate 3, if `newTitle === null && (agent.role === 'autonomous' || !agent.team)`, treat it as `newTitle = 'autonomous'` and run the full install path. This preserves the "null-for-autonomous" client convention while restoring R9.13.

**Verification.**
1. Create agent with AUTONOMOUS + ai-maestro-autonomous-agent installed (baseline).
2. Change title to MAINTAINER (installs maintainer plugin).
3. Revert to AUTONOMOUS via Title Dialog.
4. Read `~/agents/<name>/.claude/settings.local.json` — MUST contain `ai-maestro-autonomous-agent@ai-maestro-plugins: true`.

**Priority rationale.** P1, not P0, because the current state isn't corruption — the agent simply has no role-plugin. But it IS a visible R9.13 invariant violation, and it's silent (no UI error). A fix is ~20 lines.

---

### P1-PROP-002: Add `CHANGEABLE_FIELDS` compile-time check for title-dialog → registry round-trip

**Problem.** The Title Dialog sends a mix of fields that belong to DIFFERENT pipelines (`governanceTitle` → ChangeTitle, `role` → generic updateAgent, `githubRepo` → ChangeTitle Gate 9a). Today the contract between the dialog and the PATCH route is implicit: the dialog author has to know which field goes where.

**Concrete fix.** Introduce a TypeScript discriminated union for title-change PATCH bodies:

```ts
// types/agent.ts — near UpdateAgentRequest
export type TitleChangeRequest =
  | { governanceTitle: 'autonomous'; role: 'autonomous' }
  | { governanceTitle: 'member'; role: 'member' }
  | { governanceTitle: 'maintainer'; role: 'maintainer'; githubRepo: string }
  | { governanceTitle: 'chief-of-staff'; role: 'chief-of-staff' }
  | { governanceTitle: 'architect' | 'integrator' | 'orchestrator' }
  | { governanceTitle: 'manager'; role: 'manager' }
  | { governanceTitle: null; role: 'autonomous' }     // legacy autonomous

// TitleAssignmentDialog.impl.tsx uses TitleChangeRequest instead of raw PATCH body.
```

This makes "you forgot `githubRepo` when setting maintainer" a compile-time error.

**Verification.** `yarn tsc --noEmit` fails before fix, passes after.

**Priority rationale.** P1 because it prevents a whole category of future "I forgot to send X" bugs, but it's a non-trivial refactor (touches every title-change call site).

---

### P1-PROP-003: `.next/` build-cache stale detection on `pm2 restart`

**Problem (ISSUE-003 from the report).** The SCEN-020 run started with the server returning HTTP 500 because `.next/static/webpack/*-SessionsTab_tsx-*.hot-update.js` referenced a file that no longer existed on disk. `pm2 restart` did not clear `.next/`. Manual intervention was required (move `.next/` → `.next.stale2-*`).

**Concrete fix.** Add to `scripts/restart-ai-maestro.sh` (or the pm2 ecosystem script) a pre-start step:

```bash
# Detect dangling hot-update refs
DANGLING=$(find .next/static/webpack -name '*.hot-update.js' 2>/dev/null | while read f; do
  FNAME=$(basename "$f" | sed -E 's/.*components_(.+)_tsx-.*/components\/\1\.tsx/; s/_/\//g')
  [ -f "$FNAME" ] || echo "$f"
done | head -1)

if [ -n "$DANGLING" ]; then
  echo "Stale .next/ detected (dangling ref: $DANGLING) — clearing build cache"
  mv .next ".next.stale-$(date +%s)"
fi
```

Or simpler: delete `.next/static/webpack/*.hot-update.js` on every `pm2 restart`.

**Verification.** Delete `components/agent-profile/SomeFile.tsx`, run `pm2 restart` → server comes up HTTP 200 (currently fails with 500).

**Priority rationale.** P1 because it turns a 10-minute debug session (what I just did) into an invisible auto-fix. DX impact is high; implementation is ~15 lines of bash.

---

## P2 — nice-to-have

### P2-PROP-001: Update SCEN-020.scen.md to match the two-section Config layout

**Problem (ISSUE-002 from the report).** The scenario's Phase 2 + Phase 3 steps talk about finding the role-plugin row "in the Plugins section". The current UI splits this into TWO distinct sections — a **Role section** at the top (no collapse, always expanded) and a **Plugins section** at the bottom (collapsible, core-only). This mismatch was already flagged in a prior SCEN-020 run's memory; it still isn't fixed.

**Concrete fix.** Edit `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md`:
- S005 → "Open Agent Profile → Config tab. Verify **TWO** sections exist: Role section (top) and Plugins section (bottom, click to expand)."
- S009 → "Locate the Role section at the top of the Config tab (no collapse)."
- S010 → "Inspect the Role section for any uninstall affordance. Goal: Role section has 0 uninstall buttons."

**Verification.** Next run of SCEN-020 reads as-written without needing runner to reinterpret.

**Priority rationale.** P2 — this is documentation debt, not functional. But it creates runner friction every single run.

---

### P2-PROP-002: Config tab "Plugins" header should show an explicit "core-plugin-count" + tooltip

**Problem.** Currently the Plugins section header shows "Plugins 1" (just the count). A new user clicking into the section expects to see ALL plugins. Seeing only `ai-maestro-plugin` with a "core" badge is correct but confusing — a user might think "only 1? where's my role-plugin?".

**Concrete fix.** In `components/agent-profile/PluginsTab.tsx` header, show:

```
Plugins (1 user, 1 core)
ⓘ Role plugin shown in the Role section above
```

Or similar wording. The goal is to make the split architecture legible without opening the help panel.

**Verification.** Visual inspection + a11y audit.

**Priority rationale.** P2 — low-effort UX polish. Improves first-run comprehension.

---

### P2-PROP-003: Normalize governance-password modal + sudo modal as a single "confirmation chain" component

**Problem.** SCEN-020 S012 revealed that some destructive ops present TWO password prompts in succession — first "Enter Governance Password" (for the dialog), then "Confirm with password" (sudo mode). Today these are two separate components that stack visually, and each is driven by independent React state. The runner sees both as modal password prompts but has to carefully distinguish them by the header text.

**Concrete fix.** Consolidate into a single `<ConfirmationChain>` component that:
1. Presents one password prompt.
2. On submit, exchanges it once for a sudo token (valid 60s, one-shot per route) via `POST /api/auth/sudo-password`.
3. The token then flows into the destructive PATCH automatically, no second modal.

This is the architecture `sudoFetch` already implements — but the dialog has its own pre-flight "Enter Governance Password" prompt that predates sudoFetch. Removing the pre-flight and relying only on sudoFetch's modal should work.

**Verification.** Change title to MAINTAINER — only ONE password modal appears, not two. All destructive ops remain gated.

**Priority rationale.** P2 — UX polish. The current two-modal flow works but is confusing on mobile and slows automation.

---

## P3 — future-looking

### P3-PROP-001: New scenario SCEN-NNN — "PATCH field-ownership matrix enforcement"

**Problem.** There's no scenario that systematically tests every combination of PATCH field + dispatch path. BUG-001 existed for ~8 days (since R19 shipped) without being caught because no scenario sent `{governanceTitle, githubRepo}` together and inspected the registry after.

**Proposed scenario.** For every field in `UpdateAgentRequest`:
- Send it alone via PATCH.
- Send it in every two-field combination with every other changeable field.
- For each combination, assert:
  - Intended Change* pipeline ran (`pm2 log` matches).
  - No unintended writes to the registry (diff registry before/after).
  - Return status = 200 and response `{agent}` reflects the change.

This is a large scenario (~50 combinations × 3 assertions = 150 steps) but it's the kind of thing a scenario runner excels at. Could be split into SCEN-NNN and SCEN-(NNN+1) by "simple" vs "MAINTAINER-specific" fields.

**Priority rationale.** P3 because P0-PROP-001's refactor + unit test covers most of the same ground cheaply. A full scenario is a belt-and-suspenders check for PRODUCTION invariants.

---

## What the next run should expect

After P0-PROP-001 lands:
- SCEN-020 S012 will pass on the first attempt (no Rule 4 trigger).
- Any future PATCH carrying a new Change*-owned field is automatically wired in.

After P1-PROP-001 lands:
- SCEN-020 S013 will pass fully (not partial) — `ai-maestro-autonomous-agent` will be re-installed on revert.

After P1-PROP-003 lands:
- No more "server 500 because stale `.next/`" at the top of any scenario run.
