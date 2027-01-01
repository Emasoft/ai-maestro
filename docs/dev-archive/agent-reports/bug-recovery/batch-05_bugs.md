# Batch 05 — Bug recovery scan

Scanned 12 commits. 4 BUG-FIX, 4 FEATURE, 3 TEST, 1 DOCS. All 4 bug fixes already applied on HEAD.
The TEST commit a07b0972 was reverted on HEAD and needs re-application.

---

## 96ba39fe — BUG-FIX — applied: yes

**Title:** fix(r6): amp-service reply-thread key + honest R6.10 advisory-only note

**Bug:** `services/amp-service.ts:1209` read `bodyRecord?.inReplyTo` (camelCase) to seed
`validateMessageRoute`'s reply-only plumbing. The wire field is `in_reply_to` (snake_case) per
`AMPRouteRequest` and every other reader in the same file. The camelCase read always returned
`undefined`, silently breaking the reply-only edge resolution. Also, `docs/GOVERNANCE-RULES.md`
R6.10 falsely claimed the AMP inbox layer enforces "one-reply-per-inbound" (marks `replied=true`),
but no such enforcement exists in `lib/amp-*.ts`.

**Fix:**
1. Changed `bodyRecord?.inReplyTo` → `bodyRecord?.in_reply_to` at amp-service.ts:1210.
2. Rewrote R6.10 in GOVERNANCE-RULES.md to accurately describe the advisory-only state.
3. Added an ADVISORY-ONLY comment in `validateMessageRoute` flagging the gap.
4. Tracked the missing enforcement in `design/tasks/TRDD-80557822-comm-graph-downstream-sync.md`.

**Files:** `services/amp-service.ts`, `lib/communication-graph.ts`, `docs/GOVERNANCE-RULES.md`,
`design/tasks/TRDD-80557822-comm-graph-downstream-sync.md`

**Spark task:** ALREADY APPLIED — skip. Verified: `services/amp-service.ts:1210` reads `in_reply_to`; `lib/communication-graph.ts` has the ADVISORY-ONLY comment.

---

## 9a912f07 — FEATURE — applied: yes

**Title:** feat(settings): COMPONENTS 3-way source filter + aligned tints (Phase 1b)

**Files:** `components/settings/GlobalElementsSection.tsx`

**Spark task:** N/A (feature, not a bug fix)

---

## 9bdc395f — BUG-FIX — applied: yes

**Title:** fix(sessions): pass AGENT_WORK_DIR + AID_AUTH atomically to tmux new-session (WT-014#1 + WT-022#1)

**Bug:** `services/sessions-service.ts::createSession()` called `runtime.createSession(name, cwd)` first,
then set `AGENT_WORK_DIR`, `AMP_DIR`, `AIM_AGENT_NAME`, `AIM_AGENT_ID`, and `AID_AUTH` via
`runtime.setEnvironment()` (i.e. `tmux set-environment`). `tmux set-environment` only updates the
session-level env bag — the initial pane's process tree is already running and never sees those values.
Result: the `claude` process inherited an empty environment, so:
- The directory-guard hook read `AGENT_WORK_DIR=""` and blocked every read/write with "no sandbox configured" (WT-014#1).
- `AID_AUTH` was never visible to the agent, causing every HTTP API call to return 401 (WT-022#1).

**Fix:**
1. Extended `AgentRuntime.createSession` signature to accept `env?: Record<string, string>`.
2. In `TmuxRuntime.createSession`, env pairs are passed via `tmux new-session -e KEY=VAL ...` so
   the session is born with vars already set. Key names validated against `^[A-Z_][A-Z0-9_]*$` to
   block injection.
3. In `sessions-service.ts`, the env-bag construction (agent registration, AMP dir init, session
   secret generation + hash persist) now runs **before** `runtime.createSession`. The existing
   `setEnvironment` post-create calls are kept as belt-and-braces for future panes.

**Files:** `lib/agent-runtime.ts`, `services/sessions-service.ts`

**Spark task:** ALREADY APPLIED — skip. Verified: `sessions-service.ts:635` has PRE-CREATE block; `sessions-service.ts:728` calls `runtime.createSession(actualSessionName, cwd, initialEnv)`; `agent-runtime.ts` `createSession` signature includes `env?`.

---

## 9edda51a — BUG-FIX — applied: yes

**Title:** fix(scenarios): subagent write-guard — 3 P0 false positives

**Bug:** `.claude/scripts/subagent-write-guard.sh` blocked 3 categories of legitimate commands:
1. `cp SRC DST` where `SRC` is outside the project root — rule 4 scanned ALL absolute paths in the
   command, so `cp ~/.aimaestro/agents/registry.json tests/scenarios/state-backups/...` was rejected
   on the source path.
2. `2>/dev/null` redirections — `/dev/null` is an absolute path outside the project, triggering
   the guard.
3. JS regex literals inside dev-browser heredoc bodies (e.g. `.filter(el => /overview|config/i.test(...))`)
   were parsed as bash redirections to a path starting with `/`.

**Fix:**
1. Split rule 4 into 4a (cp/mv/ln/install — destination-only check by taking the last non-option
   arg) and 4b (rm/mkdir/touch/tee/chmod/chown/dd/sed-i — all-path scan as before).
2. `is_allowed_path` now whitelists `/dev/null`, `/dev/stdout`, `/dev/stderr`, `/dev/tty`, and
   `/dev/fd/*` as universally safe device sinks.
3. New `strip_heredoc_bodies()` bash function strips heredoc bodies before rule scanning so regex
   literals inside heredocs no longer false-positive.

**Files:** `.claude/scripts/subagent-write-guard.sh`

**Spark task:** ALREADY APPLIED — skip. Verified: write-guard has 15+ matches for `strip_heredoc_bodies`, `is_allowed_path`, `4a`/`4b` rule labels.

---

## a07b0972 — TEST — applied: no (reverted on HEAD)

**Title:** test(p0-001): add hard-throw coverage for ChangeTitle/ChangeTeam Gate 0

**Bug addressed by test:** The existing `tests/integration/governance-title-auth.test.ts` mocked
`element-management-service` wholesale, so it never exercised the REAL `ChangeTitle`/`ChangeTeam`
Gate 0 hard-throw introduced by P0-001. A future refactor could split the guard across dependency
side effects without any test failing.

**Fix (test file):** New file `tests/integration/change-title-authcontext-required.test.ts` (167 lines, 6 tests) that:
- Imports the REAL `ChangeTitle` and `ChangeTeam` without wholesale mocking.
- Asserts both throw synchronously when `authContext` is `undefined` or `null`.
- Asserts both throw BEFORE touching any dependency (no agent lookup, no governance read, no team load, no plugin scan).
- Asserts `ChangeTeam` throws BEFORE `saveTeams`/`updateAgent` writes fire.

**Files:** `tests/integration/change-title-authcontext-required.test.ts`

**Spark task:** Re-apply the test file. It was committed as `dbdfdf0a` then reverted as `3b796cd2` on HEAD. The production Gate 0 guard (`services/element-management-service.ts`) is still in place; only the test coverage was reverted. To re-apply: cherry-pick commit `a07b0972` from the stale worktree branch, or recreate `tests/integration/change-title-authcontext-required.test.ts` with the 6 test cases from the diff. The file content from `a07b0972` can be retrieved via `git show a07b0972 -- tests/integration/change-title-authcontext-required.test.ts`.

---

## a47c32ec — BUG-FIX — applied: yes

**Title:** fix(gov): propagate G14c uninstall restartNeeded to outer ChangeTitle

**Bug:** In `ChangeTitle`, Gate G14c uninstalls the old-title's role-plugin BEFORE G15 reads the
current plugin name. The `ChangePlugin` call inside G14c correctly reported `cpResult.restartNeeded=true`
(settings.local.json mutated, Claude process needs relaunch), but that signal was never propagated
into the outer `ChangeTitle` result. G19's post-G15 check compared `currentPluginName` (now `null`
after G14c's sweep) against the target plugin name — for AUTONOMOUS→null-target it saw `null !== null`
and set `restartNeeded=false`. Net effect: `ChangeTitle` returned `success + restartNeeded=false` to
the caller, but the tmux session kept running with the old (uninstalled) plugin still loaded in
Claude's process memory. That defeats the security goal of stripping governance-scoped permissions
on title release.

**Fix:** OR-merge `cpResult.restartNeeded` into `result.restartNeeded` inside the G14c success
branch. G19 still runs independently and can additionally set `restartNeeded=true`; the two signals
compose correctly (true dominates false, G19 cannot downgrade a prior true).

**Files:** `services/element-management-service.ts`

**Spark task:** ALREADY APPLIED — skip. Verified: `element-management-service.ts:2330` has "Propagate ChangePlugin's restartNeeded into the outer ChangeTitle result" comment; lines 2340-2341 OR-merge `cpResult.restartNeeded → result.restartNeeded`.

---

## a5323010 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): transcript leaf components (Phase 3)

**Files:** `components/agent-profile/sessions/MessageBubble.tsx`, `components/agent-profile/sessions/ToolUseRow.tsx`, `styles/sessions-browser.css`

**Spark task:** N/A (feature, not a bug fix)

---

## a5af76c7 — TEST — applied: yes

**Title:** test(integration): regression coverage for CreateMarketplace/DeleteMarketplace/ChangeClient R18 decisions

**Files:** `tests/integration/create-marketplace-pipeline.test.ts`, `tests/integration/delete-marketplace-pipeline.test.ts`, `tests/integration/change-client-r18-decisions.test.ts`

**Spark task:** N/A (test, not a bug fix; already applied on HEAD as `e10dca17`)

---

## a86d9d05 — DOCS — applied: yes (superseded)

**Title:** docs(audit): docs drift audit CLAUDE.md + 3 docs/*.md (2026-04-17)

**Files:** `reports/kraken/2026-04-16T2255Z-docs-drift-audit.md`

**Spark task:** N/A (audit report; remediation was applied separately on HEAD via commits `54a08377` and `a257ab0e`)

---

## a9e12f31 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): wire aim-jsonl-reader into yarn build (duplicate of aa35624f)

**Files:** `.gitignore`, `package.json`, `scripts/build-jsonl-reader.sh`

**Spark task:** N/A (feature, already applied on HEAD as `46d0b994`; this commit and aa35624f are identical in file content — stale-base duplicates)

---

## aa22adad — TEST — applied: yes

**Title:** test(haephestos): add pipeline smoke test (WT-004#2)

**Files:** `tests/integration/haephestos-pipeline.test.ts`

**Spark task:** N/A (test, already applied on HEAD)

---

## aa35624f — FEATURE — applied: yes

**Title:** feat(jsonl-reader): wire aim-jsonl-reader into yarn build (duplicate of a9e12f31)

**Files:** `.gitignore`, `package.json`, `scripts/build-jsonl-reader.sh`

**Spark task:** N/A (feature, already applied on HEAD as `46d0b994`; exact same `build-jsonl-reader.sh` content as a9e12f31 — stale-base duplicates spawned from different worktree parents)

---

## Summary

| sha | classification | applied |
|-----|----------------|---------|
| 96ba39fe | BUG-FIX | yes |
| 9a912f07 | FEATURE | yes |
| 9bdc395f | BUG-FIX | yes |
| 9edda51a | BUG-FIX | yes |
| a07b0972 | TEST | **no** (reverted — needs re-application) |
| a47c32ec | BUG-FIX | yes |
| a5323010 | FEATURE | yes |
| a5af76c7 | TEST | yes |
| a86d9d05 | DOCS | yes (superseded by remediation commits) |
| a9e12f31 | FEATURE | yes (dup of aa35624f) |
| aa22adad | TEST | yes |
| aa35624f | FEATURE | yes (dup of a9e12f31) |
