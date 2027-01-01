# Batch 01 — Bug recovery scan

Scanned: 12 commits from `_batch-01` list. All commits are readable.
Current branch: `feature/phase6-jsonl-rebase-test`

---

## 21183865 — FEATURE — applied: yes
**Title:** feat(gov): R6 v2 — HUMAN as first-class node + reply-only edges
**Files:** `lib/communication-graph.ts`, `services/send-message-service.ts`, `services/amp-service.ts`, `docs/GOVERNANCE-RULES.md`, `CLAUDE.md`, `design/tasks/TRDD-80557822-comm-graph-downstream-sync.md`
**Spark task:** N/A — not a bug fix. Already applied: `communication-graph.ts` on HEAD already exports `EdgeType`, `getEdgeType()`, `ALLOW_EDGES`, `REPLY_ONLY_EDGES`, and handles `recipientIsHuman`/`inReplyToMessageId` in `validateMessageRoute`. Confirmed via grep.

---

## 213eb448 — DOCS — applied: yes
**Title:** docs: apply GOVERNANCE-RULES.md drift remediation (5 fixed)
**Files:** `docs/GOVERNANCE-RULES.md`, `reports/governance/20260416T2305Z-governance-rules-drift-remediation.md`
**Spark task:** N/A — not a bug fix. `docs/GOVERNANCE-RULES.md` on HEAD is 859 lines and contains the updated R6/R20 content. The report file landed in `reports/` (gitignored). The slightly different commit message on HEAD (`5 fixed / 2 skipped` vs `5 fixed`) confirms it was re-applied via a follow-up commit `a257ab0e`.

---

## 2874350a — BUG-FIX — applied: yes
**Title:** feat(governance): make authContext mandatory positional arg on ChangeTitle/ChangeTeam (P0-001)
**Bug:** `ChangeTitle` accepted `authContext` in an optional options bag and `ChangeTeam` silently ignored `_authContext`. When `ChangeTeam` called `ChangeTitle` without auth, Gate 0 soft-returned instead of throwing, so the PUT `/api/teams/{id}` route could add agents to a team while the downstream auto-title step silently no-oped, leaving the registry inconsistent (agent in team but no title).
**Fix:** Made `authContext` a required positional arg (arg 3) on both `ChangeTitle` and `ChangeTeam`; Gate 0 now hard-throws instead of soft-returning. Updated ~25 call sites across `element-management-service.ts`, `headless-router.ts`, `governance-service.ts`, `teams-service.ts`, `agents-core-service.ts`, and two API routes.
**Files:** `app/api/teams/[id]/chief-of-staff/route.ts`, `app/api/teams/[id]/route.ts`, `services/agents-core-service.ts`, `services/element-management-service.ts`, `services/governance-service.ts`, `services/headless-router.ts`, `services/teams-service.ts`, `tests/integration/governance-title-auth.test.ts`
**Spark task:** ALREADY APPLIED — skip. Verified: `element-management-service.ts` on HEAD has `authContext: AuthContext` as mandatory positional, Gate 0 hard-throws at line ~98-114. Test file `tests/integration/governance-title-auth.test.ts` exists (457 lines). Additionally confirmed by PR merge `b5d27678` (`refactor(services): full parity — authContext mandatory on all Change*/Delete* functions`).

---

## 2aad50a0 — FEATURE — applied: yes
**Title:** feat(sec): all Change*-owned PATCH fields now sudo-required (PROP #1)
**Files:** `scripts/agent-commands.sh`, `services/agents-core-service.ts`
**Spark task:** N/A — not a bug fix (security hardening feature). Already applied: `agents-core-service.ts` on HEAD exports `CHANGEABLE_FIELDS` (line 656) and `bodyHasChangeableField()` (line 681). Confirmed via grep.

---

## 2acdff43 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): add UI-side session-browser types (Phase 3)
**Files:** `types/sessions-browser.ts`
**Spark task:** N/A — not a bug fix. Already applied: `types/sessions-browser.ts` exists on HEAD at 314 lines (the batch commit added 64 lines; HEAD has more because subsequent phases added more types). Confirmed by `73ae30f1` in log.

---

## 2ee71bc6 — DOCS — applied: yes
**Title:** docs(scen-017): align user-scope assertions with R17.17 IRON rule (PROP #20)
**Files:** `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md`
**Spark task:** N/A — not a bug fix (scenario alignment + browser_stack update). Already applied: `SCEN-017` on HEAD has `browser_stack: dev-browser` (confirmed via grep). The user-scope assertion corrections are also present.

---

## 2f9d5f5f — TEST — applied: yes
**Title:** test(governance): close 7 branch-coverage gaps in setManagerRole regression
**Bug (covered):** Branch-coverage gaps in the `setManagerRole` test that underpins the SCEN-001 P0 authContext invariant (branches B2, B3/EC2, B6, B5-failure, B9-authContext-on-failure, EC6, EC9 were untested).
**Fix:** Added 7 new test cases to `tests/integration/governance-title-auth.test.ts` (196 additional lines) covering the uncovered branches.
**Files:** `tests/integration/governance-title-auth.test.ts`
**Spark task:** ALREADY APPLIED — skip. Confirmed via PR `4c20a5f6` (`test(governance): SCEN-001 P0 authContext regression + 7 branch-coverage gap-fills (#31)`). Test file on HEAD is 457 lines (261 from original commit + 196 from this commit).

---

## 3431d890 — BUG-FIX — applied: yes
**Title:** fix(agents): delete-agent-folder checkbox actually deletes folder (SCEN-012 P0-001 + SCEN-018 P0-005 + SCEN-022 P0-003)
**Bug:** The "Also delete agent folder" checkbox in the Delete Agent dialog was a no-op at all four layers: (1) `DeleteAgentDialog.tsx` had NO checkbox at all; (2) `AgentProfile.tsx` `onConfirm` took zero args; (3) `app/page.tsx` `handleDeleteAgent` sent no query params; (4) the API route only handled `?hard=true` and never touched `workingDirectory`. Even `.git` pack files (readonly) blocked deletion when someone tried manually.
**Fix:** Added the checkbox to `DeleteAgentDialog.tsx`; threaded `deleteFolder` boolean through `AgentProfile.tsx` and `app/page.tsx`; extended the API DELETE handler to parse `?deleteFolder=true`, snapshot `workingDirectory` before registry deletion, enforce containment under agents home, and call `fs.rmSync` with `{ recursive: true, force: true }` (the `force` flag handles readonly `.git` pack files).
**Files:** `app/api/agents/[id]/route.ts`, `app/page.tsx`, `components/AgentProfile.tsx`, `components/DeleteAgentDialog.tsx`
**Spark task:** ALREADY APPLIED — skip. Confirmed: `DeleteAgentDialog.tsx` on HEAD has `deleteFolder` state at line 37 and the "Also delete agent folder" label at line 265. The feature is fully present.

---

## 34a6b85f — DOCS — applied: no (docs_dev file, gitignored path)
**Title:** docs: installer + R20 migration audit (2026-04-17)
**Files:** `docs_dev/installer-audit-2026-04-17.md`
**Spark task:** N/A — not a bug fix. Pure audit report in `docs_dev/` (gitignored). The file is not expected to be on HEAD — `docs_dev/` is gitignored by design. No action needed; the audit findings were consumed by `1ef988d4` (`fix(installers): apply installer audit remediation`).

---

## 38283f80 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): Phase 2 Node wrapper + resolution service
**Files:** `lib/jsonl-reader-protocol.ts`, `lib/jsonl-reader.ts`, `services/sessions-browser-service.ts`, `types/sessions-browser.ts`
**Spark task:** N/A — not a bug fix (new JSONL reader infrastructure). Already applied: all four files exist on HEAD (`lib/jsonl-reader.ts`, `lib/jsonl-reader-protocol.ts`, `services/sessions-browser-service.ts`). Confirmed by `46d0b994` in log.

---

## 38900e24 — BUG-FIX — applied: yes
**Title:** fix: SCEN-020 P0-002 + SCEN-022 P0-001 partial + SCEN-009 P0-003 noop
**Bug (SCEN-020 P0-002):** `services/element-management-service.ts` G08 gate at the old line 359 used a naive template `cannot be ${action}d` which produced "uninstalld" when `action="uninstall"`. The error message was misleading in logs and UI.
**Bug (SCEN-022 P0-001):** `lookup_agent_by_session()` and `lookup_agent_by_directory()` in `scripts/shell-helpers/common.sh` made unauthenticated curl calls, failing on auth-required deployments when `AID_AUTH` was set.
**Fix (SCEN-020 P0-002):** Added explicit `pastTense` switch in G08 (`uninstall→uninstalled`, `disable→disabled`). **Fix (SCEN-022 P0-001):** Both lookup functions now inject `Authorization: Bearer $AID_AUTH` when the env var is set. (SCEN-009 P0-003 was a NO-OP by design — cascade-delete requires a coordinated design decision.)
**Files:** `scripts/shell-helpers/common.sh`, `services/element-management-service.ts`
**Spark task:** ALREADY APPLIED — skip. Confirmed: `element-management-service.ts` on HEAD uses `pastTense` pattern at lines 393-395 and 2720-2724. `common.sh` on HEAD injects `AID_AUTH` in `lookup_agent_by_session()` (line 196+) and `lookup_agent_by_directory()` (line 240+). Confirmed also by `5cd45c5a` in log.

---

## 3f73a123 — BUG-FIX — applied: yes
**Title:** fix(scen): fail-fast yq parser + sanitize frontmatter backticks (PROP-P0 SCEN-022/023/024 #8 + #19)
**Bug:** `tests/scenarios/scripts/scenario-setup.sh` swallowed yq parse errors silently via `|| true`. When scenario frontmatter prerequisites contained backticks or colons, yq failed silently, the MANIFEST was empty, and "SETUP_OK" was printed anyway — so all `rewipe-list` STATE-WIPE backups were silently skipped. Cleanup then became a no-op, corrupting test isolation. Affected SCEN-019, 020, 021, 022, 023, 024 in succession.
**Fix:** Replaced the silent `|| true` pattern with a `parse_list()` helper that prints the scenario filename + key being parsed + yq stderr and exits non-zero on parse failure. Also fixed backtick-containing prerequisite strings in SCEN-019, 020, 022, 024, 025 frontmatter by wrapping them in quoted flow scalars.
**Files:** `tests/scenarios/SCEN-019_marketplace-and-plugin-lifecycle.scen.md`, `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md`, `tests/scenarios/SCEN-022_manager-autonomous-config-ops.scen.md`, `tests/scenarios/SCEN-024_delete-team-revert-cos.scen.md`, `tests/scenarios/SCEN-025_kanban-with-github-project.scen.md`, `tests/scenarios/scripts/scenario-setup.sh`
**Spark task:** ALREADY APPLIED — skip. Confirmed: `scenario-setup.sh` on HEAD has `parse_list()` at line 33 with fail-fast behavior. The `batch 3: approved proposals` PR (`ace5152d`) includes this fix.

---

## Summary

| SHA | Classification | Applied |
|-----|---------------|---------|
| 21183865 | FEATURE | yes |
| 213eb448 | DOCS | yes |
| 2874350a | BUG-FIX | yes |
| 2aad50a0 | FEATURE | yes |
| 2acdff43 | FEATURE | yes |
| 2ee71bc6 | DOCS | yes |
| 2f9d5f5f | TEST | yes |
| 3431d890 | BUG-FIX | yes |
| 34a6b85f | DOCS | no (gitignored docs_dev/ file, not expected on HEAD) |
| 38283f80 | FEATURE | yes |
| 38900e24 | BUG-FIX | yes |
| 3f73a123 | BUG-FIX | yes |

**Totals:** 4 BUG-FIX, 4 FEATURE, 3 DOCS (1 in gitignored path), 1 TEST.
All 4 bug fixes are already applied to HEAD. No re-application needed.
