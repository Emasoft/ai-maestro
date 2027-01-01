# SCEN-009 — 11th-HOUR Proposed Improvements

**Source report:** reports/scenarios-runner/SCEN-009_2026-04-30T05-25-00Z.report.md
**Run verdict:** STUCK (12 PASS, 13 SKIP, 0 FAIL — MANAGER stuck in API retry loop, autonomous flow uncheckable)
**Branch:** feature/phase6-jsonl-rebase-test @ 25417f20f5

This file lists every proposal extracted from this run, categorized P0/P1/P2/P3. The user reviews these and marks `[x]` Approve to schedule for Phase 3 (scenario-improvement-implementer) execution.

---

## P0 (Highest priority — autonomous-flow scenarios cannot be verified at all today)

### P0-PROP-001: Add MANAGER acknowledgement timeout to autonomous-flow scenarios

- [ ] **Approve**

- **Scenario:** SCEN-009 (and any future scenario where a MANAGER must autonomously create teams / agents)
- **Source step:** S012
- **Problem:** SCEN-009 fundamentally requires the MANAGER agent to act autonomously after receiving a Prompt Builder task. Today the runner waits "forever" (with a hard cap from rate-limits / context). When the MANAGER's API hits a retry loop (`Retrying in 0s · attempt N/50`), the entire scenario blocks for 25+ minutes producing nothing useful. The runner cannot distinguish "MANAGER is just slow" from "MANAGER is stuck" without either watching forever or having no signal at all.
- **Root cause:** No deterministic budget / progress signal for MANAGER's first response. The scenario assumes the MANAGER eventually responds; in practice an API rate-limit or model failure leaves the runner stuck mid-scenario.
- **Proposed fix:**
  1. Add `manager_ack_timeout_min: 5` (default) to scenarios that depend on MANAGER autonomy. The runner polls the agent's terminal AND its session activity status. If after `manager_ack_timeout_min` minutes no MANAGER tool-use / agent-creation activity has been observed (terminal still on the user prompt with no code/skill invocation), abort with verdict STUCK and report "MANAGER did not acknowledge within budget".
  2. Detect the `attempt N/50` retry pattern in terminal capture. If `N > 5`, abort early with a more specific cause: "MANAGER stuck in API retry loop — likely environmental rate limit".
  3. Document this in `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 4 / Rule 13 as a NEW retryable-stuck class (separate from STATE-WIPE/Rule 6 violations).
- **Files to modify:**
  - `.claude/agents/scenario-runner.md` Phase C / D — add early-abort logic
  - `tests/scenarios/SCEN-009_*.scen.md` frontmatter — add `manager_ack_timeout_min` field
  - `tests/scenarios/SCENARIOS_TESTS_RULES.md` — document the field and its semantics
- **Verification:** Re-run SCEN-009 in a low-API-quota condition; runner should give STUCK verdict within 5 min instead of 25+
- **Estimated risk:** LOW (purely additive — adds a guard that doesn't change happy-path behavior)
- **Dependencies:** none

---

## P1 (Important — UX friction, security concerns, or test-author DX)

### P1-PROP-001: Two-stage password (inline + sudo modal) for ChangeTitle is bad UX

- [ ] **Approve**

- **Scenario:** SCEN-009 (also seen in SCEN-007, SCEN-008)
- **Source step:** S008, S026
- **Problem:** When changing an agent's governance title, the UI prompts for the password TWICE: first an inline `Enter governance password` input inside the dialog, then again a sudo modal with `••••••••` placeholder. This was filed in earlier scenarios (SCEN-007 P1-PROP-002, SCEN-008) but persists. Two distinct prompts in the same flow looks like an error to users — they re-enter the password thinking the first submission failed.
- **Root cause:** Two separate auth layers — the title-change dialog has its own password validation for governance enforcement, and sudo-mode (security registry strict route) requires a one-shot sudo token earned by re-entering the password. They are not coordinated.
- **Proposed fix:** Have the title-change dialog mint a sudo token from the inline password, then call the strict route with that token. This way only ONE password prompt is shown to the user. Files: `components/governance/TitleAssignmentDialog.tsx` (use sudoFetch with the inline password as the source), `lib/sudo-fetch.ts` (allow caller-provided password to mint a token).
- **Verification:** Click MANAGER → AUTONOMOUS in agent profile, enter password once, observe the title actually changes without a second prompt.
- **Estimated risk:** MEDIUM — touching auth code requires careful review to ensure the sudo token cooldown and one-shot semantics are preserved.
- **Dependencies:** none

### P1-PROP-002: API returns 401 on agent self-modification, S019 expects 403

- [ ] **Approve**

- **Scenario:** SCEN-009
- **Source step:** S019
- **Problem:** PATCH /api/agents/<id> with `X-Agent-Id: <id>` (self-modification attempt with no Bearer auth) returns 401 "Agent identity requires authentication" instead of the scenario-expected 403. Both prevent self-modification, but the test assumes 403 (RBAC) is reached, when in reality the auth layer rejects it earlier. This is a false-positive risk: scenario assertions can drift from API behavior.
- **Root cause:** The mst_* Bearer token system requires authentication BEFORE evaluating the X-Agent-Id header. So an unauthenticated agent-id-only request fails at auth, not at authorization. The intent of the test is satisfied (self-modification IS blocked) but the rejection code differs.
- **Proposed fix (choose one):**
  1. Update SCEN-009 step S019 to accept either 401 or 403 as valid evidence the call was blocked, with explanatory text: "either rejection code is acceptable proof self-modification is denied".
  2. Add a code path where authenticated session-cookie clients can attempt agent-as-self mutations and receive 403 from the RBAC layer specifically. (Higher effort, opens a security surface — probably not worth it just for a test.)
  3. Document in `lib/agent-auth.ts` and `docs/GOVERNANCE-RULES.md` that the auth layer rejects unauthenticated self-mod attempts at 401 BEFORE RBAC; scenarios should check for "any 4xx rejection".
- **Files to modify:** Either `tests/scenarios/SCEN-009_*.scen.md` S019 expected, OR add a docstring in `lib/agent-auth.ts` explaining the order.
- **Verification:** Re-run S019 only — it passes with the updated assertion.
- **Estimated risk:** LOW (option 1 — pure scenario doc update)
- **Dependencies:** none

### P1-PROP-003: Cemetery accumulates stale archives indefinitely

- [ ] **Approve**

- **Scenario:** SCEN-009
- **Source step:** S029
- **Problem:** The Cemetery (Settings → Cemetery tab) currently holds 24 archives from earlier scenario runs (oldest from 2026-04-13). Hard-delete-with-folder bypasses Cemetery (correct behavior — verified empirically), but soft-deletes accumulate forever. Without a bulk-purge or auto-expiry, a long-running test environment will grow indefinitely.
- **Root cause:** No retention policy for cemetery archives.
- **Proposed fix:** Add Settings → Security or Settings → Cemetery → Retention controls: "Keep archives for last N days" or "Maximum N archives" with auto-purge. Default could be 30 days. Also add a "Purge All" button (gated by sudo-mode) for power users / test environments.
- **Files to modify:**
  - `components/settings/CemeteryTab.tsx` — UI for retention
  - `lib/cemetery-registry.ts` — auto-prune logic
  - `app/api/agents/cemetery/route.ts` — bulk purge endpoint
- **Verification:** Set retention to 7 days; observe entries from 2026-04-13 (17 days old) auto-disappear after server restart; cemetery shows only entries within window.
- **Estimated risk:** LOW (additive feature, soft-delete data already non-canonical)
- **Dependencies:** none

---

## P2 (Quality-of-life — improves test reliability and developer experience)

### P2-PROP-001: Surface MANAGER session API-retry status in dashboard UI

- [ ] **Approve**

- **Scenario:** SCEN-009
- **Source step:** S012
- **Problem:** The MANAGER's terminal showed "Retrying in 0s · attempt 11/50 · API_TIMEOUT_MS=19000000ms" — an internal Claude Code state. The AI Maestro session-activity tracker (notificationType / activityStatus / programRunning) does NOT surface this retry-loop information. The agent appears "active" with status=green to the dashboard, but is in fact stuck retrying. A scenario runner (or human user) cannot distinguish "working hard" from "stuck on rate limit".
- **Root cause:** Session activity model has 5 states (Exited, Permission, Waiting, Active, Idle) but no "Stuck/Retrying" state. The Claude Code retry banner is only visible by reading the terminal text directly.
- **Proposed fix:** Add a 6th activity state: `RetryLoop` / `RateLimited`. Detect by parsing terminal capture for `attempt N/50` or `Retrying in` patterns from the hook output. Show as a special amber-with-stripes badge in `AgentBadge` and `AgentProfile` — distinct from green-active.
- **Files to modify:**
  - `lib/session-activity-tracker.ts` (or wherever 5-state model lives) — add the 6th state
  - `components/AgentBadge.tsx`, `components/AgentProfile.tsx` — render the new state
  - `hooks/useSessionActivity.ts` — emit the new state when detected
  - `services/ai-maestro-hook.cjs` — parse retry patterns from Claude Code stdout
- **Verification:** With a real rate-limit, observe the agent badge change to a "RateLimited" indicator within ~10s.
- **Estimated risk:** MEDIUM (touches the activity-tracking pipeline used by many UI consumers)
- **Dependencies:** none

### P2-PROP-002: Improve aim_sudo_modal helper for two-stage flows

- [ ] **Approve**

- **Scenario:** SCEN-009 (also relevant to other scenarios using ChangeTitle)
- **Source step:** S008, S026
- **Problem:** The current `aim_sudo_modal` helper expects a single sudo modal. The ChangeTitle flow has TWO password prompts: an inline `Enter governance password` field, then the sudo modal `••••••••`. Today the runner has to hand-write the inline-password fill, then call `aim_sudo_modal`. Repeated boilerplate across SCEN-007, SCEN-008, SCEN-009.
- **Root cause:** Helper covers only the structural sudo modal, not the dialog-internal password fields that some flows include.
- **Proposed fix:** Add a new helper `aim_change_title_password_flow(password)` that handles both stages atomically (find the inline `Enter governance password`, fill, click Confirm, then handle the sudo modal). Document the helper in `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`.
- **Files to modify:** `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`
- **Verification:** Re-run SCEN-009 cleanup S026 using the new helper — same outcome with less boilerplate.
- **Estimated risk:** LOW (new helper, doesn't replace anything)
- **Dependencies:** P1-PROP-001 (if accepted, would obviate this helper because there'd only be ONE password prompt)

### P2-PROP-003: Document the prior-scenario-orphan handling pattern in MEMORY.md template

- [ ] **Approve**

- **Scenario:** SCEN-009 (and every prior scenario)
- **Problem:** Every scenario report references prior-scenario orphans (scen013-codex-r17-test, scen021-alpha, scen021-beta) and says "preserved, not touched". This is correct behavior, but the pattern is reinvented every run. A new scenario author won't know to handle this.
- **Proposed fix:** Add a "Pre-existing scenario orphans" subsection to `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 0 — explicit rules: (a) you NEVER touch them, (b) you note them in the report under "preserved data", (c) prior runs that left orphans should file a separate cleanup proposal (P3-level).
- **Files to modify:** `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 0
- **Verification:** Future scenarios consistently note orphans without ad-hoc invention.
- **Estimated risk:** LOW (doc-only)
- **Dependencies:** none

---

## P3 (Nice-to-have — minor polish)

### P3-PROP-001: Cleanup the 3 prior-scenario orphans (scen013, scen021-alpha, scen021-beta)

- [ ] **Approve**

- **Scenario:** noted in SCEN-009 (also SCEN-007, SCEN-008 etc.)
- **Problem:** Three test agents from prior scenario runs (SCEN-013, SCEN-021) are still in the registry: `scen013-codex-r17-test`, `scen021-alpha`, `scen021-beta`. They are not used by any current test, but they pollute the agent list and complicate baseline counts.
- **Proposed fix:** Run a one-time cleanup pass via UI to delete these 3 agents + their folders + their cemetery entries. Then update SCEN-013 / SCEN-021 cleanup steps to ensure they don't leak in future.
- **Files to modify:** UI cleanup (no code change), then audit `tests/scenarios/SCEN-013_*.scen.md` and `tests/scenarios/SCEN-021_*.scen.md` cleanup phases.
- **Verification:** /api/agents lists 17 agents (was 20) after cleanup; subsequent SCEN-013 / SCEN-021 runs leave no residue.
- **Estimated risk:** LOW (reading code first, then UI cleanup)
- **Dependencies:** none

### P3-PROP-002: SCEN-009 frontmatter rewipe-list could include settings.local.json

- [ ] **Approve**

- **Scenario:** SCEN-009
- **Problem:** SCEN-009 creates a MANAGER agent which installs `ai-maestro-assistant-manager-agent` plugin into the agent's local-scope folder. The plugin install touches `~/agents/scen-mgr-jsonl/.claude/settings.local.json`. The current `rewipe-list` only covers app-owned ~/.aimaestro/* files — it does NOT back up agent-local settings. When the agent is deleted with folder, the .local files vanish with it (correct), but if any state crosses agent boundaries, it would be lost. Today this is fine because the agent folder owns all its state, but if a future feature shares state via ~/.aimaestro/*-cache, that would need backing up.
- **Proposed fix:** No change today. Just note: future features that cross agent-local-state boundaries MUST extend rewipe-list. Add a CI check that warns if a service writes to ~/.aimaestro/ paths not in rewipe-list.
- **Verification:** none today. CI enhancement deferred to P3.
- **Estimated risk:** LOW
- **Dependencies:** none

---

## Summary

| Priority | Count | Topic |
|----------|-------|-------|
| P0 | 1 | MANAGER ack timeout — without this, autonomous-flow scenarios cannot be safely run in environments with API contention |
| P1 | 3 | Two-stage password UX (recurring), 401-vs-403 assertion, cemetery retention |
| P2 | 3 | Activity state for retry-loop, helper for ChangeTitle password flow, document orphan handling |
| P3 | 2 | Cleanup prior-scen orphans, future-proof rewipe-list |

**Most actionable next step:** Implement P0-PROP-001 first. Without a MANAGER acknowledgement timeout, every autonomous-flow scenario (SCEN-009 through SCEN-024 if any depend on MANAGER autonomy) is at risk of getting stuck for 25+ minutes during API contention.

