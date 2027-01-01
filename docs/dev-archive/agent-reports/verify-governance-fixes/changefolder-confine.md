# Verification — ChangeFolder ~/agents/ confinement

- **Fix:** `ChangeFolder` must confine an agent's `workingDirectory` to `~/agents/` (new gate G01b)
- **Commit:** `d53b03d9` — `fix(element-mgmt): confine ChangeFolder workingDirectory to ~/agents/ (TRDD-35af6b13)`
- **TRDD:** `design/tasks/TRDD-20260621_002026+0200-35af6b13-changefolder-agents-confinement.md`
- **File:** `services/element-management-service.ts` (ChangeFolder, G01b at lines 4789-4809)

## Verdict: CONFIRMED
## Worst severity: NONE

---

## Findings

### INFO — Symlinks are not resolved (pre-existing, consistent across the model; NOT a regression)
- **Location:** `services/element-management-service.ts:4801-4804` (G01b uses `resolve()`, not `realpath`)
- **Description:** G01b uses `path.resolve(resolved)` to normalize, which neutralizes `.` / `..` / duplicate-slash tricks but does NOT follow symlinks. A symlink `~/agents/x -> ~/.claude` would pass the boundary check (its resolved path is literally under `~/agents/`). This is identical behaviour to the two sibling guards it mirrors — DeleteAgent G09 (`6314-6316`, `resolve()`) and CreateAgent G03-SAFETY (`6755-6756`, `resolve()`) — so the new guard is exactly as strong as the established, accepted pattern. The symlink consideration spans the whole confinement model and is not introduced or worsened by this commit, and creating such a symlink already requires an authorized actor (the same actor the auth gate G00 admits). Not a flaw in this fix relative to its claim or its siblings.

### INFO — Other workingDirectory write paths are out of this fix's scope (not regressed)
- **Location:** `lib/agent-registry.ts:992 (linkSession)`, `:1044 (updateAgentWorkingDirectory)`
- **Description:** `linkSession` (callers `agents-core-service.ts:1115,1519`) and `updateAgentWorkingDirectory` set `workingDirectory` outside ChangeFolder. These are session-linking plumbing: `linkSession`'s callers default to `~/agents/<name>/` (`agents-core-service.ts:1112 safeWorkdir = workingDirectory || join(homedir(),'agents',sessionName)`), and `updateAgentWorkingDirectory` has no non-test caller in `app/`/`services/`. They are NOT the user-facing "retarget an agent's home to an arbitrary path" surface that ChangeFolder is, and the PATCH route routes the `workingDirectory` CHANGEABLE_FIELD exclusively through ChangeFolder (`agents-core-service.ts:893-897`). Hardening those is a separate surface, not a gap in this fix's stated scope.

---

## What I checked (summary)

I traced the full ChangeFolder path against the TRDD claim. **CORRECTNESS:** G01b is inserted after auth (G00) and the `..`-traversal check (G01), and BEFORE the `existsSync`/`stat` probe (G02) — so an out-of-bounds path is rejected without touching the filesystem, exactly as claimed. The boundary test `normalizedTarget !== agentsRoot && !normalizedTarget.startsWith(agentsRoot + '/')` is byte-for-byte the same accepted pattern as DeleteAgent G09 (`element-management-service.ts:6316`); the `+ '/'` correctly defeats the prefix-confusion bypass (`~/agents-evil` resolves to `~/agents-evil`, which is `!==` the root and not under root+`/` → correctly REFUSED). **COMPLETENESS:** the only caller is `agents-core-service.ts:897`, which passes `changeableFields.workingDirectory` raw (no pre-normalization that could bypass); the PATCH route documents this very gate as the intended "ChangeFolder Gate 3" (`app/api/agents/[id]/route.ts:81-84`) and gates the whole field behind sudo. **EDGE CASES:** the `~`-first-replace + `resolve()` combination was probed against crafted inputs (`~~/agents`, `agents/foo` relative-against-cwd, `~/agents/foo~/.claude`) — all either stay under `~/agents/` legitimately or are correctly REFUSED; relative paths resolve against the ai-maestro source cwd and are rejected. The refusal `return` (line 4807) precedes any registry write (G05, line 4843), so the "writes nothing" guarantee holds. **SECURITY:** the op is authority-gated (G00 `modify-agent`: self/MANAGER/COS), so MEDIUM severity is correctly assigned; no attacker-reachable bypass found. **CONSISTENCY:** dynamic `await import('path')` destructuring matches the file's two sibling guards. **REGRESSIONS:** the positive test proves the guard does not over-reject a legitimate under-`~/agents/` path (it reaches the existence check, not a boundary rejection). **TESTS:** `tests/integration/change-folder-confinement.test.ts` imports the REAL `ChangeFolder` (mocks only dependency modules, not the function under test), asserts refusal + no `updateAgent` call for `~/.claude` and `/tmp`, asserts an under-`~/agents/` path passes the boundary, and asserts traversal is still rejected; I ran it: 4/4 green. The fix is clean and accomplishes its stated claim.
