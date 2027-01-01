# Batch 07 — Bug recovery scan

Scanned: 12 commits from `_batch-07` (stale worktree branches, read-only extraction).
Branch context: `feature/phase6-jsonl-rebase-test`

---

## cc67a6b4 — TEST — applied: yes

**Title:** test(integration): regression coverage for CreateAgent G06/G07/G08/G11
**Files:** `tests/integration/createagent-g06-g07-ordering.test.ts`, `tests/integration/createagent-g08-cross-client.test.ts`, `tests/integration/createagent-g11-r17-core.test.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD has `f3850b4c test(integration): regression coverage for CreateAgent G06/G07/G08/G11`)

---

## cff8204c — FEATURE — applied: yes

**Title:** feat(sidebar): add permanent HELPERS group with Haephestos card (WT-004#3)
**Files:** `components/AgentList.tsx`
**Spark task:** ALREADY APPLIED — skip (HEAD has `270047cb feat(sidebar): add permanent HELPERS group with Haephestos card (WT-004#3) (#25)` and the HELPERS section is confirmed in AgentList.tsx at lines 958 and 1086)

---

## d0afd1cd — BUG-FIX — applied: yes

**Title:** fix(install-element): dispatch install/uninstall through client-plugin-adapter (WT-013#1)
**Bug:** `InstallElement` EXE block hardcoded `claude plugin install/uninstall` CLI calls regardless of the agent's `program` field. Codex, Gemini, OpenCode, and Kiro agents had their plugins written to the Claude cache (or silently no-oped if the claude binary wasn't on PATH), breaking cross-client plugin support. The `convertedDir` produced by G13 was computed but never consumed for the actual install.
**Fix:** Pre-resolve a `ClientPluginAdapter` via `lib/client-plugin-adapters/getAdapter()` for non-Claude clients. Route install/uninstall through the adapter, passing the G13-produced `convertedDir` as `StoredPlugin.storageDir`. Claude agents keep the original CLI+settings.local.json fallback path. Unknown/unrecognized clients fall through to the Claude path with a WARN (defense-in-depth, never abort for a missing `program` field).
**Files:** `services/element-management-service.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD has `4f767149 fix(plugin-install): route non-Claude clients through per-client adapter` and the `useClientAdapter`/`getAdapter` pattern is confirmed at lines 472, 553, 644, 789 of element-management-service.ts)

---

## d113cf81 — DOCS — applied: yes

**Title:** docs(scen-rules): add auto-COS authoring note (PROP #18)
**Files:** `tests/scenarios/SCENARIOS_TESTS_RULES.md`
**Spark task:** ALREADY APPLIED — skip (HEAD has `ace5152d batch 3: approved proposals + R6 graph v1/v2 + Extensions refactor + sudo PROP #1 (#28)` which merged the auto-COS rule; confirmed by SCENARIOS_TESTS_RULES.md content in project)

---

## d224562c — BUG-FIX — applied: yes

**Title:** fix(jsonl-reader): preserve leading dash in project-dir slug (TRDD-d46b42e9 Phase 2)
**Bug:** `slugifyWorkingDirectory()` in `services/sessions-browser-service.ts` stripped the leading `-` that results from an absolute path (e.g. `~/proj` → `Users-alice-proj`). Claude Code's actual on-disk convention under `~/.claude/projects/` ALWAYS keeps the leading dash (verified: `ls ~/.claude/projects/ | awk '{print substr($0,1,1)}' | sort -u` → only `-`). Stripping it caused `getSessionsForAgent()` to build a `projectDir` path that never matched any real directory, making `GET /api/sessions-browser/agents/:id/sessions` return `sessions: []` for every agent. Tester FAIL logged in `reports/parallel-tester/jsonl-reader-phase2_20260421T005826Z_S7_FAIL.log`.
**Fix:** Remove the `.replace(/^-+/, '')` step from `slugifyWorkingDirectory()`. Preserve the leading dash. Add inline comment explaining why. Also fix strip-trailing-slash ordering (strip trailing slashes BEFORE replacing `/` with `-`). Update unit tests to assert the leading dash is preserved, add explicit trailing-slash test case, update Windows-path test comment.
**Files:** `services/sessions-browser-service.ts`, `tests/unit/sessions-browser-service.test.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD `sessions-browser-service.ts` line 34 confirms "The leading dash IS preserved" and the slug function at line 50 does `normalized.replace(/\//g, '-')` without the stripping step)

---

## d2e62496 — DOCS — applied: yes

**Title:** docs(audit): feature/team-governance batch audit (22 commits, P0 coverage, regressions)
**Files:** (audit report file, no source changes)
**Spark task:** ALREADY APPLIED — skip (HEAD has `fcba63c3 docs(audit): feature/team-governance batch audit (22 commits, P0 coverage, regressions)`)

---

## d3837d1e — FEATURE — applied: yes

**Title:** feat(jsonl-reader): useJsonlSession hook for Sessions tab (Phase 3)
**Files:** `components/agent-profile/sessions/useJsonlSession.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD has `d90da019 feat(jsonl-reader): transcript leaf components (Phase 3)` and later jsonl commits confirm Phase 3 landed)

---

## da1de634 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): transcript leaf components (Phase 3)
**Files:** `components/agent-profile/sessions/MessageBubble.tsx`, `components/agent-profile/sessions/ToolUseRow.tsx`, `styles/sessions-browser.css`
**Spark task:** ALREADY APPLIED — skip (HEAD has `d90da019 feat(jsonl-reader): transcript leaf components (Phase 3)`)

---

## db427a2f — BUG-FIX — applied: yes

**Title:** fix(wizard): P0-018-003 — hide celebration on creation failure (SCEN-018)
**Bug:** `AgentCreationWizard.tsx` Step 7 always rendered the "Your Agent is Ready!" heading and `CreateAgentAnimation` (confetti/avatar) when `animationPhase` reached `'ready'`, regardless of whether `creationError` was set. A background animation-timer race could flip `animationPhase` to `'ready'` AFTER the error handler fired, so gating on `animationPhase` alone was insufficient. Result: a confusing success+error mixed UI shown on agent creation failure.
**Fix:** Gate Step 7's heading text and `CreateAgentAnimation phase` prop on `creationError` (truthy = failure). Use `creationError` as the single source of failure truth (it is set atomically with `setAnimationPhase('error')` in the catch block and is immune to the animation timer race). Failure path shows "Could Not Create Agent" heading in red and forces `phase='error'` on the animation component (renders `ErrorAnimation` instead of `ReadyAnimation`). The persona-name subtitle is also hidden when `creationError` is set.
**Files:** `components/AgentCreationWizard.tsx`
**Spark task:** ALREADY APPLIED — skip (HEAD has `2fe9ef6f fix(wizard): P0-018-003 — hide celebration on creation failure (SCEN-018)`)

---

## dc74d80e — DOCS — applied: yes

**Title:** docs: apply OPERATIONS-GUIDE + REQUIREMENTS drift remediation (28 fixed)
**Files:** `docs/OPERATIONS-GUIDE.md`, `docs/REQUIREMENTS.md`
**Spark task:** ALREADY APPLIED — skip (HEAD has `2f4993e1 docs: apply OPERATIONS-GUIDE.md + REQUIREMENTS.md drift remediation (28 fixed)`)

---

## dcf6fea7 — BUG-FIX — applied: yes

**Title:** fix(sec): route handler for PROP #1 — bodyHasChangeableField gate
**Bug:** The PATCH `/api/agents/[id]` route only required a sudo token for `governanceTitle` and `program` fields. All other changeable fields (`name`, `workingDirectory`, `programArgs`, `avatar`, etc.) bypassed the sudo gate entirely. This meant: a renamed agent could silently hijack AMP identity (name is the address used in AMP routing); `programArgs` could inject `--dangerously-skip-permissions` into the next launch without re-authentication; `workingDirectory` could be retargeted outside `~/agents/` if a future `ChangeFolder` regression weakens Gate 3. The prior commit `2d91300e` added the supporting helper `bodyHasChangeableField()` but the `git add` for the actual route file was shell-glob-eaten by unquoted brackets (`[id]`), so the gate never landed.
**Fix:** Import `bodyHasChangeableField` from `@/services/agents-core-service`. Replace the two narrow `if ('governanceTitle' in body)` / `if ('program' in body)` sudo checks with a single `if (bodyHasChangeableField(body))` check covering ALL CHANGEABLE_FIELDs. TypeScript enforces `CHANGEABLE_FIELDS` stays in sync with `UpdateAgentRequest` via `satisfies readonly (keyof UpdateAgentRequest)[]` in agents-core-service. Non-Change* fields (label, model, tags, preferences, metadata, documentation) keep the normal-auth gate.
**Files:** `app/api/agents/[id]/route.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD `app/api/agents/[id]/route.ts` line 104 confirms `if (bodyHasChangeableField(body)) { const sudoErr = requireSudoToken(...)`)

---

## ee77ac8f — BUG-FIX — applied: yes

**Title:** fix(governance): DeleteTeam must not strip standalone titles + must clear team field (WT-006/7#2 + WT-009#2)
**Bug (WT-006/7#2):** `DeleteTeam` G03 called `ChangeTitle(agentId, 'autonomous', ...)` on EVERY agent in the team without checking the agent's current title. `MANAGER` and `MAINTAINER` are STANDALONE (host-scoped) titles — not team-scoped. If either was listed as a team member, their title was incorrectly stripped to AUTONOMOUS, breaking all subsequent team operations (no MANAGER → every team is blocked).
**Bug (WT-009#2):** After reverting an agent to AUTONOMOUS, the agent's `team` field in the registry was left untouched. A zombie `team: "<old-team-name>"` persisted after the team was deleted, causing confusion in downstream code reading the field.
**Fix:** Build `TEAM_SCOPED_TITLES = new Set(['member','chief-of-staff','orchestrator','architect','integrator'])` and check current title before calling `ChangeTitle`. Agents with MANAGER/MAINTAINER/AUTONOMOUS titles are logged and skipped — hibernation still runs for all agents regardless. After a successful `ChangeTitle`, also call `updateAgent(agentId, { team: '' })` to clear the zombie team field (mirrors the existing `ChangeTeam PG01` pattern).
**Files:** `services/element-management-service.ts`
**Spark task:** ALREADY APPLIED — skip (HEAD element-management-service.ts has `TEAM_SCOPED_TITLES` set at line 4750 gating `shouldRevertTitle`, and `updateAgent(agentId, { team: '' })` at line 3783/4854 clearing the zombie field)

---

## Summary

| SHA | Classification | Applied |
|-----|---------------|---------|
| cc67a6b4 | TEST | yes |
| cff8204c | FEATURE | yes |
| d0afd1cd | BUG-FIX | yes |
| d113cf81 | DOCS | yes |
| d224562c | BUG-FIX | yes |
| d2e62496 | DOCS | yes |
| d3837d1e | FEATURE | yes |
| da1de634 | FEATURE | yes |
| db427a2f | BUG-FIX | yes |
| dc74d80e | DOCS | yes |
| dcf6fea7 | BUG-FIX | yes |
| ee77ac8f | BUG-FIX | yes |

**Totals:** 5 BUG-FIX, 3 FEATURE, 1 TEST, 3 DOCS — 12 already applied, 0 pending re-application.
