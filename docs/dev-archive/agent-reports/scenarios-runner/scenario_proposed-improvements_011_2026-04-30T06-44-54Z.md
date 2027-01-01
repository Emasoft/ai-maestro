---
scenario: SCEN-011
report: reports/scenarios-runner/SCEN-011_2026-04-30T06-44-54Z.report.md
generated_at: 2026-04-30T06:44:54Z
proposal_count: 8
---

# 11th-HOUR Proposals — SCEN-011 (R15 Written Orders Workflow)

This file lists improvement proposals based on the SCEN-011 run. Each is categorized P0/P1/P2/P3, with problem description, root cause, concrete fix (file + line range when applicable), verification command, and priority rationale.

**Important:** P0-PROP-001 (kanban-no-github-project) and P0-PROP-002 (manager-autonomy-rate-limit-fragility) are **DUPLICATES** of proposals already filed in SCEN-005/006/007/009/010. They are re-asserted here because the bugs continue to block scenarios. The user should consolidate into a single tracking item across the batch.

---

## P0 — Highest priority (will be implemented first)

### P0-PROP-001 (DUPLICATE — 5th time filed): Restore local task storage as fallback when no GitHub Project linked

- **Problem:** SCEN-005, SCEN-006, SCEN-007, SCEN-009, SCEN-010, SCEN-011 — six scenarios in a row — all hit "Cannot create task: team has no GitHub Project linked" at `services/teams-service.ts:697` (or similar). Phase 6 of the JSONL rebase removed local task storage, so any team without a linked GitHub Project cannot use kanban. This blocks every scenario that exercises task delegation.
- **Root cause:** Phase 6 simplification removed `~/.aimaestro/teams/tasks-{teamId}.json` storage. Now the only path is GitHub Projects. Test fixtures cannot link a real GitHub Project at scenario-start without significant fixture provisioning.
- **Proposed fix (option A — restore local storage as fallback):** In `services/teams-service.ts` `createTask` function, when `team.githubProjectUrl` is null, store the task in `~/.aimaestro/teams/tasks-{teamId}.json` instead of returning 400. Add a UI banner "Local-only kanban (no GitHub Project linked)" to make the fallback visible. This restores SCEN-005/006/007/009/010/011 functionality.
- **Proposed fix (option B — fixture-provisioned project):** Add a `github_project` field to scenario frontmatter; setup script auto-creates a test GitHub Project (via `gh project create`) and links it to the test team. Scoped per-scenario, deleted in cleanup.
- **Verification:** After option A, re-run SCEN-006 S012 — should create a task in Backlog, no 400. After option B, re-run with the new fixture — same expectation.
- **Priority rationale:** P0 — blocks every scenario that tests team workflow. Six scenarios already affected. Should be the FIRST fix the user approves in Phase 3.

### P0-PROP-002 (DUPLICATE — 3rd time filed): MANAGER autonomy timeout / abort gate

- **Problem:** SCEN-009 STUCK, SCEN-011 STUCK on the same issue: when the runner agent and the MANAGER agent share the same Claude API quota, the MANAGER's API calls retry indefinitely (`attempt N/50 · API_TIMEOUT_MS=19000000ms`). The MANAGER produces no turn, no tool calls, no AMP messages. Scenarios that depend on MANAGER autonomy (SCEN-009, SCEN-011, possibly SCEN-005 Phase 7) cannot complete.
- **Root cause (1):** Claude Code's retry-with-backoff is the right behavior for a rate-limited MANAGER, but in test scenarios it means the test waits 19,000,000 ms = 5.27h before giving up. No early-abort gate.
- **Root cause (2):** Runner & MANAGER share OAuth token. Cleaner architecture would have them on separate accounts. SCEN-009 P0-PROP-001 already filed this.
- **Proposed fix (concrete):** Add `manager_ack_timeout_min` field to scenario frontmatter (default 5 min). In the scenario runner agent definition (`.claude/agents/scenario-runner.md`), after sending the user prompt to the MANAGER, poll `~/.claude/projects/-Users-<user>-agents-<mgr>/<sessionId>.jsonl` once per 30s. If after `manager_ack_timeout_min` minutes no `assistant` turn with `tool_use` content has appeared, abort with STUCK verdict and proceed to cleanup. Document this in `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 13.
- **Verification:** Re-run SCEN-009 or SCEN-011 with a different second OAuth token NOT shared with the runner — MANAGER should make progress. With timeout gate in place, runs that would have hung 25+ min now abort in 5 min with clear STUCK verdict.
- **Priority rationale:** P0 — blocks every scenario that requires MANAGER autonomy. Two scenarios already STUCK. Without a timeout gate, every overnight batch loses ~5 min per affected scenario.

---

## P1 — Important, should be implemented soon

### P1-PROP-001 (DUPLICATE — 5th time filed): Consolidate two-stage password for ChangeTitle into single sudo modal

- **Problem:** Title Assignment Dialog requires the user to type the governance password TWICE: once in an inline `Enter governance password` field (Confirm submits) and once in a sudo `Confirm with password` modal. SCEN-007/008/009/010/011 all flagged this as annoying UX. The aim_sudo_modal helper handles only the sudo modal — the inline must be filled separately.
- **Root cause:** Title change predates sudo-mode. The pipeline collects an inline password to PASS to the governance-service, then sudo-mode wraps the strict route with another check. Both validations use the same password but they are not linked.
- **Proposed fix:** Modify `components/agent-profile/TitleAssignmentDialog.tsx` to (1) ask once via inline input, (2) exchange inline password for a sudo token (existing helper `lib/sudo-fetch.ts`), (3) call PATCH /api/agents/{id}/title with the sudo token in `X-Sudo-Token` header — same pattern team-delete already uses. This eliminates the second modal.
- **Verification:** Re-run any SCEN-007 step that changes title. Should see ONE password entry, no second modal.
- **Priority rationale:** P1 — UX papercut, not blocking. But hits every title-change in every scenario, so high friction for testing.

### P1-PROP-002 (DUPLICATE — 3rd time filed): Tombstone-cemetery for hard-deletes (folder-deleted agents)

- **Problem:** When user clicks "Also delete agent folder" in the Delete Agent dialog, the agent is hard-deleted. The cemetery (`/api/agents/cemetery`) only retains soft-deletes. So hard-deleted agents disappear from history entirely — no audit record. SCEN-008/009/010/011 all confirmed this.
- **Root cause:** Cemetery design is for soft-delete recovery (zip the workdir, archive, allow restore). Hard-delete intentionally skips this because the workdir is gone. But there's no compromise — even a tombstone (agentId + name + governanceTitle + lastActive + deleted-by-user-id + reason) would let auditors confirm the agent existed and was destroyed.
- **Proposed fix:** Add `tombstones` collection to cemetery. Modify `services/element-management-service.ts` `DeleteAgent` Gate 9 (folder-cleanup): when `alsoDeleteFolder=true`, write a tombstone JSON `{agentId, name, governanceTitle, deletedAt, deletedBy, reason: "hard-delete-with-folder"}` to `~/.aimaestro/cemetery/tombstones/<agentId>.json`. Cemetery API returns tombstones alongside archives.
- **Verification:** Re-run SCEN-011 cleanup. After S021 deletes scen-r15-mgr with folder, GET /api/agents/cemetery should show 1 tombstone entry for scen-r15-mgr.
- **Priority rationale:** P1 — audit/forensic value, not blocking, but improves Rule 1 cleanup-verification (we can confirm the agent existed before being deleted).

### P1-PROP-003: Auth-vs-RBAC error code consistency

- **Problem:** S010 (manager self-mod attempt with X-Agent-Id header only) and S011 (member team-delete attempt with X-Agent-Id header only) both expected 403 (RBAC denial) but got 401 (auth missing). The auth middleware fires before RBAC. Both prevent the action, but the error code differs from scenario authoring expectation. Same finding in SCEN-009.
- **Root cause:** The `X-Agent-Id` header is identification, not authentication. Without an mst_* secret, the agent is not authenticated, so 401 is correct. But scenarios authored before this change expected 403 because they thought of "self-modification denied" as an RBAC issue.
- **Proposed fix (concrete):** Update SCEN-011 frontmatter (and SCEN-009) to expect 401 OR include the agent's mst_* secret in the probe. The latter is the better test (it verifies RBAC actually fires when auth is satisfied). Get mst_* from `~/.aimaestro/agents/registry.json` `metadata.sessionSecretHash` — but the hash is one-way; the agent stores the raw secret in `~/agents/<name>/.aimaestro/secret`. Read that file in the scenario step:
  ```bash
  AGENT_SECRET=$(cat ~/agents/scen-r15-mgr/.aimaestro/secret)
  curl -X PATCH ... -H "X-Agent-Id: $MGR_ID" -H "X-Agent-Secret: $AGENT_SECRET" ...
  ```
  This way auth succeeds, RBAC fires, and we get the expected 403.
- **Verification:** Re-run S010 with the agent secret — should get 403 not 401.
- **Priority rationale:** P1 — affects scenario authoring only, not user-visible behavior.

### P1-PROP-004: Profile button single vs double-click reliability

- **Problem:** During SCEN-011 S021, after navigating to scen-r15-mgr in the sidebar, clicking the Profile button once did NOT activate it (text-purple class missing); double-click also did NOT activate it. A different agent's profile may have been "stuck" open. After more clicks, it eventually became active. This is unreliable for automation. Same finding in SCEN-008 P3-PROP-001.
- **Root cause:** Profile button is a TOGGLE — clicking it once when profile is already open closes it; clicking again opens it for the new agent. Race conditions occur when sidebar selection changes faster than the toggle settles.
- **Proposed fix:** Either (a) make Profile button a strict OPEN action (no toggle) so click-when-open is no-op, OR (b) add a stable className indicator like `data-profile-active="true"` so automation can deterministically check state without parsing CSS.
- **Verification:** Run a smoke test that switches between agents 10x and clicks Profile each time — every click should land on the new agent's profile in <500ms.
- **Priority rationale:** P1 — affects automation reliability, not user-visible bug. But each scenario that opens Profile (almost all) takes a hit.

---

## P2 — Quality-of-life improvements

### P2-PROP-001: aim-helpers.sh `aim_open_profile` reliability helper

- **Problem:** Profile open-and-confirm-active is needed in 5+ places across SCEN-007/008/009/010/011 with custom logic each time. Could be a helper.
- **Root cause:** Toggle-button semantics + lazy-rendered profile content.
- **Proposed fix:** Add `aim_open_profile <agent_name>` to `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`. It clicks Profile, then verifies the Profile button's className includes a stable indicator (after P1-PROP-004 lands, that's `data-profile-active="true"`; before then, sniff for the `Overview/Config/Advanced` tabs being visible). Returns `{ok: true}` on success, `{ok: false}` on timeout.
- **Verification:** Add to aim-helpers.sh. Re-run SCEN-011 S021 — single helper call replaces ~30 lines of probe-and-retry.
- **Priority rationale:** P2 — DRY refactor of test-helper code. Improves dev velocity.

### P2-PROP-002: Wizard step counter consistency for in-team agents

- **Problem:** When creating a team agent (e.g., ARCHITECT), wizard skips the folder step but step counter jumps "Step 4 of 7" → "Step 5 of 7" (or similar) without showing folder step. Also seen in SCEN-008 (P2-PROP-002 there) for Gemini agents. Visually confusing.
- **Root cause:** Conditional step skipping doesn't update the step total.
- **Proposed fix:** In `components/AgentCreationWizard.tsx`, compute `totalSteps` dynamically based on selected client + title flags. For Claude in-team agents, `totalSteps = 6`. For Claude AUTONOMOUS, `totalSteps = 7`. For Codex, `totalSteps = 6` (always skips folder). For Gemini/OpenCode, `totalSteps = 5`.
- **Verification:** Step through wizard creating ARCHITECT — should see "Step N of 6" not "Step N of 7".
- **Priority rationale:** P2 — UX polish.

### P2-PROP-003: Pre-existing scen-r15-* sentinel cleanup

- **Problem:** Pre-test baseline includes 3 prior scenario orphans: `scen013-codex-r17-test`, `scen021-alpha`, `scen021-beta`. These were left behind by SCEN-013/SCEN-021 runs and have not been cleaned up. STATE-WIPE faithfully restores them, so they keep appearing.
- **Root cause:** Prior scenarios (SCEN-013, SCEN-021) failed to clean up — issues already filed in SCEN-008 P1-PROP-001 (orphan team) and SCEN-007.
- **Proposed fix:** Either (a) the user manually deletes these via UI, OR (b) add a `validate-baseline` script that warns at master setup if non-system agents from prior runs are present.
- **Verification:** After cleanup, sidebar should show 17 (not 20) user agents.
- **Priority rationale:** P2 — cosmetic baseline cleanup.

---

## P3 — Nice to have

(none specific to SCEN-011 — most P3 candidates already filed in prior scenario reports)

---

## Summary of repeat findings (consolidate before Phase 3)

| Finding | First filed | Times re-filed | Impact |
|---|---|---|---|
| Kanban needs GitHub Project | SCEN-005 P1-PROP-001 | 5× (SCEN-006/007/009/010/011) | Blocks Phase 5 of every scenario |
| MANAGER autonomy + rate limit | SCEN-009 P0-PROP-001 | 2× (SCEN-009/011) | Causes STUCK verdict |
| Two-stage password ChangeTitle | SCEN-007 P1-PROP-002 | 5× (SCEN-007/008/009/010/011) | UX papercut every title change |
| Hard-delete bypasses cemetery | SCEN-008 finding | 4× (SCEN-008/009/010/011) | Audit gap |
| Auth-before-RBAC error code | SCEN-009 P1-PROP-002 | 3× (SCEN-009/010/011) | Scenario assertion mismatch |

The user should treat these 5 patterns as a SINGLE consolidated work item for Phase 3, since fixing each fixes the same pain across multiple scenarios.
