# SCEN-016 Proposed Improvements (11th-HOUR Analysis)

Based on SCEN-016 RE-RUN completed 2026-04-21T12:25:00Z. Report: `SCEN-016_2026-04-21T12-25-13Z.report.md`.

This run found and FIXED one P0 regression bug mid-scenario (BUG-001 → commit f2ec509d). The following proposals capture additional observations for future review/implementation.

---

## P0 Proposals (Highest Priority)

### PROP-P0-001: Add a unit test for `resolveRolePluginForCodex` candidate paths
**Problem:** The prior fix 37e9425c for BUG-001 (scanCodexDirectory returns rolePlugin:null) used the deprecated `getLocalMarketplacePath()` which returns the role-plugins CONTAINER (not a plugin folder). This regression was silently merged without a test — the R18 unit tests in `element-management-service.ChangeClient.test.ts` exercise the ChangeClient pipeline but do NOT exercise `scanCodexDirectory`'s quad-match resolution. The SCEN-016 runtime check caught it only because the scenario runs a full end-to-end verification.

**Root cause:** Missing test coverage for `resolveRolePluginForCodex`. The function has 4 distinct candidate paths (Claude cache, Codex cache, .abstract hub, legacy container) and the fall-through priority MUST be tested with mocks.

**Proposed fix:** Add tests in `tests/services/agent-local-config-service.test.ts`:
```typescript
describe('resolveRolePluginForCodex (PROP-P0-001)', () => {
  test('finds canonical source in Claude cache first', async () => {
    // mock ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-autonomous-agent/1.0.2/
    //   - ai-maestro-autonomous-agent.agent.toml with [agent].name = "ai-maestro-autonomous-agent"
    //   - agents/ai-maestro-autonomous-agent-main-agent.md with frontmatter name=same
    // call scanAgentLocalConfig() for a fake Codex agent
    // assert rolePlugin.name === "ai-maestro-autonomous-agent"
    // assert rolePlugin.profilePath starts with ~/.claude/plugins/cache/
  });
  test('falls through to Codex cache when Claude cache missing', async () => { ... });
  test('falls through to .abstract/ IR hub', async () => { ... });
  test('falls through to legacy container path', async () => { ... });
  test('returns null when no candidate satisfies quad-match', async () => { ... });
});
```

**Verification command:** `yarn test tests/services/agent-local-config-service.test.ts`

**Priority rationale:** Without tests, the deprecated-path regression can reappear at any time when ecosystem-constants changes. This is load-bearing production code for every Codex agent.

---

### PROP-P0-002: Extend `resolveRolePluginForX` to Gemini, OpenCode, and Kiro clients
**Problem:** `scanCodexDirectory` was added to fix the "null rolePlugin" issue for Codex. But `scanGeminiDirectory`, `scanOpenCodeDirectory`, `scanKiroDirectory` do not exist at all — meaning Gemini/OpenCode/Kiro agents fall through to a degraded code path (either scanClaudeDirectory returns empty, or they show `rolePlugin: null` permanently). The comment at `agent-local-config-service.ts:335-340` acknowledges this gap but no follow-up has shipped.

**Root cause:** Cross-client conversion was added for ChangeClient but the scanner side was only partially wired.

**Proposed fix:** Create `resolveRolePluginForGemini`, `resolveRolePluginForOpenCode`, `resolveRolePluginForKiro` in `services/agent-local-config-service.ts`. Each:
- Searches `~/.claude/plugins/cache/` (canonical source)
- Searches `~/.{gemini,opencode,kiro}/plugins/cache/` (client native cache, if exists)
- Searches `~/agents/role-plugins/.abstract/<name>/`
- Searches `~/agents/role-plugins/<name>/` (legacy)

Also add corresponding `scanGeminiDirectory`, `scanOpenCodeDirectory`, `scanKiroDirectory` functions that read installed-plugins manifests + populate rolePlugin.

**Verification command:** After creating an agent with `program: gemini`, run R18 ChangeClient claude→gemini, then `GET /api/agents/<id>/local-config | jq '.rolePlugin.name'` should return the correct role-plugin name.

**Priority rationale:** All 5 supported clients should have feature parity for rolePlugin resolution. Currently only Claude and Codex work.

---

## P1 Proposals

### PROP-P1-001: Persist `restartNeeded` field on agent record after ChangeClient
**Problem:** R18.7 documents that ChangeClient returns `restartNeeded: true`. However, this flag is only in the PATCH response body, not persisted on the agent entity. After the HTTP response completes and the user closes the dialog, they cannot see whether a restart is pending. The implicit restart-queue (`useRestartQueue` hook in `hooks/`) polls activity and fires the restart automatically when the agent reaches idle state, but the user has no UI indicator. This conflicts with the scenario's S022 expectation.

**Root cause:** R18 pipeline sets a transient return flag, not a persisted agent field.

**Proposed fix:** Add `programChangePending: boolean` or `restartNeededReason: string` field to the agent schema. Set to `"client change claude→codex"` after successful ChangeClient. Clear to `undefined` after the next session start. Show as an amber badge in the profile panel's status area.

**Files:**
- `types/agent.ts` — add field
- `services/element-management-service.ts:ChangeClient` — set field
- `components/AgentProfilePanel.tsx` — render badge
- `hooks/useRestartQueue.ts` — clear field after restart

**Verification command:** Run SCEN-016 S022 and confirm the "Restart needed" badge is visible.

**Priority rationale:** Improves user-visible feedback after destructive operations. Scenario S022 currently marked PARTIAL because of this gap.

---

### PROP-P1-002: Normalize wizard step-advance pattern (all auto-advance OR all require explicit Next)
**Problem:** SCEN-016 S009-S011 flow found inconsistency: steps 2/6 require clicking a button (blue chevron Next on step 2, "Continue" text button on step 6), while steps 3/4/5 auto-advance on card selection. This inconsistency was confusing to automate and likely equally confusing for users who make a mistake.

**Root cause:** Each step component was implemented with its own interaction idiom rather than following a shared pattern.

**Proposed fix:** Unify. Option A: all steps auto-advance on selection (remove Next buttons for 2 and 6). Option B: all steps require explicit Next/Continue. Option A is faster for users but requires accurate clicks; Option B is safer.

**Files:**
- `components/AgentCreationWizard.tsx` — step handling
- Per-step components (`Step1ClientPicker`, `Step2PersonaName`, ..., `Step7Summary`)

**Verification command:** Manually step through the wizard and confirm all 7 steps have identical advance UX.

**Priority rationale:** UX consistency. Not a P0 because it doesn't break anything, but it's a clear polish issue.

---

## P2 Proposals

### PROP-P2-001: Agent Profile panel toggle button should have clear label / state
**Problem:** S013, S024 found multiple ways to open the profile panel (sidebar card double-click, top-right "Profile" button, hidden "Toggle Profile Panel" aria-label button). The multiple entry points with different affordances create confusion. Automation tests click the wrong one.

**Root cause:** Legacy code paths preserved + newer UI added without deprecating old.

**Proposed fix:** Keep ONE canonical entry point (the top-right button). Label it "Show Profile" when closed and "Hide Profile" when open. Remove duplicate aria-labels. Deprecate sidebar-card-double-click panel-opening.

**Files:**
- `components/TerminalView.tsx` — Profile button
- `components/AgentProfilePanel.tsx` — state
- `components/SessionList.tsx` — sidebar card handlers

**Priority rationale:** Improves discoverability. Not blocking but a known pain point.

---

### PROP-P2-002: Split the 4 candidate resolvers into a shared parameterized helper
**Problem:** `resolveRolePluginForCodex` has 60+ lines of code. After PROP-P0-002 creates similar functions for Gemini/OpenCode/Kiro, we'll have ~240 lines of duplicate candidate-resolution logic. Each candidate block (Claude cache / Codex cache / .abstract / legacy) is identical except for the path.

**Root cause:** The existing function was written inline for Codex without planning for the multi-client extension.

**Proposed fix:** Extract a shared helper:
```typescript
function resolveRolePluginFromCandidates(
  pluginName: string,
  additionalClientCaches: string[] // e.g., ['.codex/plugins/cache']
): { rolePlugin: RolePlugin; profilePath: string } | null
```

Then `resolveRolePluginForCodex` becomes a 3-liner: `return resolveRolePluginFromCandidates(pluginName, ['.codex/plugins/cache'])`.

**Files:**
- `services/agent-local-config-service.ts` — extract helper

**Verification command:** All unit tests continue to pass + new tests for the shared helper.

**Priority rationale:** Refactor to reduce duplication before PROP-P0-002 lands and quadruples the code.

---

### PROP-P2-003: Cemetery tab should show orphan entries separately from recent ones
**Problem:** S025 observed the cemetery had 32 entries including old 2026-04-14 orphans from prior scenario runs. There is no visual distinction between "recent (this week)" and "old (> N days)" entries. This makes cleanup decisions harder during scenario development.

**Root cause:** Cemetery UI shows entries flat-sorted.

**Proposed fix:** Group entries by age buckets: "Today", "This week", "Older than 7 days". Add a "Purge All Older Than 7 Days" bulk action (with sudo + individual confirmations per entry).

**Files:**
- `components/settings/CemeteryManager.tsx`

**Priority rationale:** Quality-of-life improvement for frequent scenario test runs.

---

## P3 Proposals

### PROP-P3-001: Add explicit "R18 ChangeClient completed" UI notification
**Problem:** When the R18 pipeline completes, the only feedback is a silent UI refresh + updated Program field. No toast, no modal, no log line visible to the user. This creates uncertainty about whether the operation succeeded.

**Root cause:** Successful operations are implicit.

**Proposed fix:** Show a toast (or an info banner) when ChangeClient completes: "Client changed to codex. 2 plugins converted. Restart recommended."

**Files:**
- `components/AgentProfilePanel.tsx` or a toast system
- Wire to ChangeClient API response

**Priority rationale:** Minor UX. Low priority but useful for confidence.

---

## Summary

- **1 P0 bug FIXED in this run** (BUG-001 commit f2ec509d): `resolveRolePluginForCodex` now searches the Claude cache as primary candidate.
- **2 P0 proposals** for follow-up: unit tests (PROP-P0-001) + extend to Gemini/OpenCode/Kiro (PROP-P0-002).
- **2 P1 proposals**: persist restartNeeded (PROP-P1-001) + wizard advance consistency (PROP-P1-002).
- **3 P2 proposals**: Profile panel UX (PROP-P2-001) + shared candidate resolver (PROP-P2-002) + cemetery UI (PROP-P2-003).
- **1 P3 proposal**: toast on R18 completion (PROP-P3-001).
