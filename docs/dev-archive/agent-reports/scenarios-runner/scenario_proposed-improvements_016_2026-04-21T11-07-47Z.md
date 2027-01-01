# SCEN-016 11th-HOUR Analysis — Proposed Improvements

**Based on:** `reports/scenarios-runner/SCEN-016_2026-04-21T11-07-47Z.report.md`
**Scenario:** R18 Plugin Continuity on Client Change
**Run ID:** `20260421T110652Z`
**Verdict:** PASS (27/28 + 1 deferred, 0 bugs, 3 issues → 7 proposals)

## Overview

The R18 pipeline itself worked perfectly: 2 plugins converted, Universal IR
reused from an existing emission, Codex files installed in the agent dir,
Claude settings.local.json uninstalled, registry updated, restart flag set.
The bugs are around the periphery — stale scenario paths, scanner not
keeping up with non-Claude clients, UI/storage disconnects in the Cemetery,
and a missing unit test for the abort-before-uninstall path.

Priorities:
- **P0 (2)**: scanAgentLocalConfig role-plugin blind spot for Codex; missing R18.4 abort unit test
- **P1 (2)**: Scenario file references out-of-date paths; Cemetery UI stale state
- **P2 (2)**: UI affordance for Program change (sudo clarity); Universal IR re-emit on version bump
- **P3 (1)**: Architectural-paths doc cross-link

---

## P0 Proposals

### PROP-P0-001: `scanAgentLocalConfig` must populate `rolePlugin` for Codex / Gemini / OpenCode / Kiro agents

**File:** `services/agent-local-config-service.ts` (and its `scanClaudeDirectory` / `scanCodexDirectory` siblings that SCEN-013 added).

**Problem**

After R18 Claude → Codex conversion, the agent has a correctly-installed role
plugin (`ai-maestro-autonomous-agent`) at
`.codex/installed-plugins/ai-maestro-autonomous-agent.json` with all 7 paths
present and its skills materialized under `.agents/skills/ai-maestro-autonomous-*/`.
But `GET /api/agents/{id}/local-config` returns:

```json
{
  "pluginsCount": 2,
  "plugins": [
    {"name": "ai-maestro-autonomous-agent", "enabled": true},
    {"name": "ai-maestro-plugin", "enabled": true}
  ],
  "skillsCount": 26,
  "skillsBySource": {"ai-maestro-autonomous-agent": 2, "ai-maestro-plugin": 24},
  "rolePlugin": null              // ← should be populated
}
```

The `rolePlugin` field is the canonical source for: (a) Agent Profile → Role
section display, (b) Title Assignment Dialog's compatible-plugin dropdown,
(c) ChangeTitle's Gate 15-16 plugin-swap decision. Returning `null` for Codex
agents means the UI shows "No role plugin" right after a successful client
change — it LOOKS broken even though the agent is fine.

**Root cause**

`scanClaudeDirectory` resolves the role plugin by quad-matching `.agent.toml`
+ main-agent.md + plugin.json `name` + folder-name against the global cache
at `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`. The Codex
scanner added in SCEN-013 only reads `.codex/installed-plugins/*.json`
install manifests to populate the `plugins` array — it doesn't distinguish
role plugins from the core plugin.

**Fix**

1. In `scanCodexDirectory(workDir)`:
   - After scanning `.codex/installed-plugins/*.json`, identify which one is
     the role plugin by reading the CORRESPONDING source folder's
     `.agent.toml` (it lives in one of the 3 source marketplaces:
     `~/agents/role-plugins/<marketplace>/<name>/<name>.agent.toml`, the
     marketplace cache, or the Codex emission at
     `~/agents/role-plugins/<marketplace>/<name>-codex/<name>-codex.agent.toml`).
   - Quad-match succeeds if `[agent].name === pluginName` AND the main-agent
     .md exists at the expected path.
   - Build the `rolePlugin` object with the same shape as Claude:
     `{ name, profilePath, mainAgentName, mainAgentPath, marketplace,
        compatibleTitles, compatibleClients }`.
2. Add equivalent branches in `scanGeminiDirectory`, `scanOpenCodeDirectory`,
   `scanKiroDirectory` (stubs acceptable until those clients are tested).
3. Add a smoke test in `tests/services/agent-local-config-service.test.ts`
   asserting `rolePlugin.name === 'ai-maestro-autonomous-agent'` for a fixture
   Codex workdir with only the two plugins installed.

**Estimated risk: LOW** — read-only expansion of an existing scanner.

**Verification command:**

```bash
# After fix, re-run SCEN-016 and inspect:
curl -sb "$cookie" "http://localhost:23000/api/agents/<id>/local-config" | jq '.rolePlugin.name'
# Expected: "ai-maestro-autonomous-agent"
```

---

### PROP-P0-002: Add unit test for R18.4 abort-before-uninstall (covers the S023 deferred case)

**File (new):** `tests/services/element-management-service.ChangeClient.test.ts`

**Problem**

SCEN-016 S023 was deferred because there is no UI affordance to "hide" a
plugin from disk for the purpose of testing the R18.4 invariant
("abort before any uninstall if resolution fails"). The scenario file
explicitly defers this to a unit test, but the unit test was never written.

If the resolver returns an unresolvable plugin (e.g. a custom Haephestos
plugin no longer on disk), and the pipeline doesn't abort at G05, the
sequence G06 (uninstall old) → G07 (install new fails) leaves the agent
with NO plugins — violating the "never leave agent without core plugin"
R18 safety invariant.

**Fix**

Write a test that:
1. Stubs `scanAgentLocalConfig` to return 2 plugins (1 core + 1 missing).
2. Stubs `resolveConversionSource` to succeed for the core plugin but throw
   for the missing one.
3. Invokes `ChangeClient(agentId, 'codex')`.
4. Asserts:
   - ChangeClient threw before Gate G06 ran.
   - No filesystem I/O happened (spy on adapter.uninstall / adapter.install).
   - Agent registry `program` field UNCHANGED.
   - Agent's `.claude/settings.local.json` UNCHANGED.
5. Matching test for the succeeding path: all 2 plugins resolve, G06 runs,
   G07 runs, registry updates, `.claude/settings.local.json` becomes `{}`,
   `.codex/installed-plugins/*.json` created.

**Estimated risk: LOW** — pure unit test with mocks, no live app touch.

**Verification:**

```bash
yarn test tests/services/element-management-service.ChangeClient.test.ts
# Expected: all pass
```

---

## P1 Proposals

### PROP-P1-001: Update SCEN-016 to reflect `core-plugins/` vs `custom-plugins/` split (R20.28)

**File:** `tests/scenarios/SCEN-016_r18-change-client-plugin-continuity.scen.md`

**Problem**

The scenario was authored 2026-04-14 and references:
- `~/agents/custom-plugins/.abstract/ai-maestro-plugin/plugin-universal-ir.yaml`
- `~/agents/custom-plugins/codex/ai-maestro-plugin-codex/`

These paths correspond to the OLD (pre-R20.28) architecture where all
non-Claude emissions landed under `custom-plugins/`. Per R20.28/R20.29
(clarified 2026-04-20), the current structure is:

- `~/agents/core-plugins/` — Home of the core `ai-maestro-plugin` and its
  per-client emissions. Split into `.abstract/`, `claude-core-marketplace/`,
  `codex-core-marketplace/`, etc.
- `~/agents/role-plugins/` — Home of ALL role plugins (including the
  mandatory `ai-maestro-autonomous-agent`). Same per-client split.
- `~/agents/custom-plugins/` — Home of USER-AUTHORED plugins (Haephestos
  builds, custom role plugins authored by the user). Unchanged.

**Fix**

Edit `SCEN-016_r18-change-client-plugin-continuity.scen.md`:
1. S017 path: `~/agents/custom-plugins/.abstract/ai-maestro-plugin/plugin-universal-ir.yaml`
   → `~/agents/core-plugins/.abstract/ai-maestro-plugin/plugin-universal-ir.yaml`
2. S018 path: `~/agents/custom-plugins/codex/ai-maestro-plugin-codex/`
   → `~/agents/core-plugins/codex-core-marketplace/ai-maestro-plugin-codex/`
3. Update `data_produced:` frontmatter block with the new paths.
4. Add a note under Phase 2 acknowledging the architecture change and linking to R20.28.

**Estimated risk: LOW** — documentation change only.

---

### PROP-P1-002: Cemetery UI should refetch on Purge click (no stale state)

**File:** `components/settings/CemeterySection.tsx` (or equivalent), plus the
API handler `app/api/agents/cemetery/route.ts`.

**Problem**

In S025 I clicked Purge → Purge Forever → sudo confirmed on a cemetery
entry. The UI didn't refresh — the entry remained in the list. Hard-reload
didn't help. `GET /api/agents/cemetery` confirms the zip IS still on disk
(predates this run), but the Purge button should either delete it or make
clear it doesn't delete the archive zip.

**Fix**

Option A (cleanest): After a successful Purge, re-fetch `/api/agents/cemetery`
and update the list via the existing hook, OR rely on React Query / SWR
cache invalidation if one is wired up.

Option B (UX): Rename "Purge" to "Delete archive zip" and require a separate
confirmation. The current "Purge" label suggests a destructive, irreversible
operation — users expect the entry to vanish immediately.

Option C (scope clarity): Add a visible timestamp on each archive entry so
users understand "this is from 2026-04-14, last week's test" — the current
UI shows only the agent name, not the archive date.

**Estimated risk: LOW-MED** — single component change + optional API tweak.

---

## P2 Proposals

### PROP-P2-001: Make the Program-field edit flow self-explanatory (ChangeClient UX)

**Files:** `components/agent-profile/WorkConfigurationSection.tsx` (or equivalent),
plus copy in docs/GOVERNANCE-RULES.md.

**Problem**

The Program field in Profile → Work Configuration is a plain text input
that accepts any string ("claude", "codex", "gemini", ...). Users discover
it by clicking the "claude" text (which has `cursor-text`). On Tab, a sudo
modal fires and R18 runs — a potentially 10-second, 11-gate, filesystem-heavy
pipeline that uninstalls + reinstalls + re-emits plugins. But there's no
pre-flight confirmation telling the user:

- "You are about to convert 2 plugins from claude format to codex format.
  The agent's session will be relaunched. Continue? [Confirm / Cancel]"

Currently the only gate is the generic sudo-mode modal — the user doesn't
know this one keystroke triggers 11 gates.

**Fix**

Add a pre-sudo modal with:
- Current program → new program
- Number of plugins that will be converted (from snapshot)
- Explicit warning about session relaunch
- "Convert" / "Cancel" buttons

If the user clicks "Convert", THEN show the sudo modal. This respects the
security boundary (sudo still required) but adds transparency.

**Estimated risk: LOW-MED** — component change; no pipeline changes.

---

### PROP-P2-002: Universal IR should re-emit on plugin version bump (current IR cached indefinitely)

**File:** `services/plugin-storage-service.ts::getUniversalIR()` + `convertAndStorePlugin`.

**Problem**

My test today reused the Universal IR from 2026-04-09 even though
`ai-maestro-plugin@2.5.2` might have been published later. The R18.3d
priority order says "Emit from existing Universal IR" step 4 comes before
"Fresh conversion" step 5. This is correct for the happy path but:

- If a plugin's VERSION in the source marketplace has changed since the
  last IR emission, we're running OLD skills/commands on a new client. The
  next time R18 runs for that plugin, we should check IR's cached version
  tag against the source's current version and re-emit on mismatch.

Today the IR at `core-plugins/.abstract/ai-maestro-plugin/plugin-universal-ir.yaml`
has `meta.version: 2.5.2`. If the plugin in the cache is `2.5.3`, the
cached IR is stale but will be reused silently.

**Fix**

1. Add a VERSION check in `getUniversalIR(name, sourceClient)`:
   - Read the source plugin's current `plugin.json` version.
   - Compare to the IR's `meta.version`.
   - If mismatch, invalidate and re-emit.
2. Store the source commit hash in the IR (if the plugin came from Git)
   for an even stricter staleness check.

**Estimated risk: LOW** — additive, with a fallback to current behavior if
version info can't be read.

---

## P3 Proposals

### PROP-P3-001: Cross-link R20.28 in CLAUDE.md "Plugin Architecture" section

**File:** `CLAUDE.md` (this project's, not the global user one).

**Problem**

The plugin architecture section references `~/agents/role-plugins/`, `~/agents/custom-plugins/`, and `~/agents/core-plugins/` but doesn't explicitly cite the R20.28/R20.29 rules that define the split. Future agents running SCEN-016 (or any client-change scenario) need to know that `core-plugins/` holds the authoritative home for `ai-maestro-plugin` emissions.

**Fix**

Add a one-line cross-reference under "Plugin Architecture":

> **Layout reference:** The 3-way split between `core-plugins/`, `role-plugins/`,
> and `custom-plugins/` is governed by R20.28 and R20.29 — see
> `docs/GOVERNANCE-RULES.md` for the canonical wording.

**Estimated risk: ZERO** — doc change.

---

## Summary Table

| ID | Priority | Title | Area | Est. effort |
|----|----------|-------|------|-------------|
| PROP-P0-001 | P0 | scanAgentLocalConfig blind to Codex role plugins | Backend (service) | 2-4h |
| PROP-P0-002 | P0 | R18.4 abort unit test | Test infra | 1-2h |
| PROP-P1-001 | P1 | Update SCEN-016 path refs to R20.28 split | Scenario docs | 15min |
| PROP-P1-002 | P1 | Cemetery UI refetch on Purge | Frontend | 1-2h |
| PROP-P2-001 | P2 | Pre-sudo modal for Program-field change | Frontend UX | 2-3h |
| PROP-P2-002 | P2 | Universal IR re-emit on version bump | Backend (service) | 2-4h |
| PROP-P3-001 | P3 | Cross-link R20.28 in CLAUDE.md | Docs | 5min |

Total: 7 proposals (2 P0, 2 P1, 2 P2, 1 P3).
