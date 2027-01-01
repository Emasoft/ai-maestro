# G03-ENFORCE routed through checkAdoptableWorkdir (TRDD-WLWHVMKT box 1)

Date: 2026-09-28 · Branch: governance-rules · File: `services/element-management-service.ts` (~line 10453)

## Change

Replaced CreateAgent G03-ENFORCE's hand-rolled `~/agents/` predicate with the single
workdir-policy authority, `checkAdoptableWorkdir(workDir, false)` (dynamic import of
`@/lib/agent-workdir-policy`). The verdict is used only as the COERCION trigger — the
semantics are unchanged (force back to `~/agents/<name>/`, never a refusal). The
console.warn message text and the forced `join(HOME, 'agents', name)` fallback are
byte-identical to before. `const agentsRoot = join(HOME, 'agents')` (old line 10457)
was used only inside this block — verified by grep (lines 9844/9969/10657 are
G08c/G09/G03-undo, each with its own local, untouched). Comment updated to name the
authority, the TRDD, and the preserved coercion semantics.

Diff: one block, net −3 lines of predicate logic, +policy import and comment.

## Test results

| check | result |
|---|---|
| `vitest run tests/unit/agent-create-dir-default.test.ts` | 3/3 passed |
| `vitest run tests/integration/createagent-g05c-gitignore.test.ts tests/unit/workdir-path-policy.test.ts` | 16/17 passed — 1 failure PRE-EXISTS (see below) |
| `npx tsc --noEmit` | exit 0 |
| `tests/unit/workdir-policy-verbs.test.ts` | file does not exist — skipped per instructions |

Notes on the vitest runs: every run (including pre-change) ends with a Startup Error
`TEST SUITE LEAKED into ~/.aimaestro` from `tests/helpers/real-state-roots.ts`. The
leaked entries are `statusline-state/<session-uuid>.json.aim-bak-...` files whose
mtimes advance by the second during the run (live statusline ingest daemon, pid 12835)
— the background-daemon false-positive mode the guard's own message describes. The
test verdicts themselves are green.

## Coercion test already exists — no duplicate added

`tests/integration/createagent-g05c-gitignore.test.ts:271` test C ("flag ABSENT +
external folder → G03-ENFORCE forces ~/agents/<name>/") pins exactly the required
scenario: AUTONOMOUS agent, explicit `workingDirectory` at `~/Code/some-repo` (outside
`~/agents/`), no `allowExternalFolder` flag → workdir forced to `~/agents/gi-forced/`.
It passed against the modified code. Per instructions, no duplicate test was authored.

## Pre-existing failure (NOT this change)

Test B in the same file ("allowExternalFolder=true honors a folder under ~/agents with
a foreign name") fails `expect(result.success).toBe(true)` at line 264. Verified by
`git stash` + rerun on UNMODIFIED code: same 1 failed / 4 passed. The allowExternal
path skips G03-ENFORCE entirely, so this is unrelated to the routing change. The
failure means CreateAgent is refusing an `allowExternalFolder=true` request for a
folder under `~/agents/` for some other reason — flagging for the orchestrator.

## Finding: predicate vs. policy verdict disagreements (all resolved in the safer direction)

Checked the old predicate (`raw.startsWith(agentsRoot + '/') || raw === agentsRoot`)
against the policy verdict (`resolve()` first, then `isUnder`, BLOCKED_EXACT,
INSTALL_ROOT, HOME) input by input:

1. **Traversal old passed, new coerces (old was a real hole).** `~/agents/../Code/foo`
   or `~/agents/../../Library` pass the old raw startsWith and would have been CREATED
   as agent workdirs outside `~/agents/` (G03-SAFETY only rejects forbidden targets;
   `~/Code/foo` resolved is not forbidden). The policy resolves first and correctly
   reports not-ok → coercion. Strictly safer.
2. **Case-mismatch raw path old coerced, new permits (old over-coerced).**
   `~/Agents/../agents/foo` fails the old raw startsWith (literal `Agents` ≠ `agents`)
   and was forced to `~/agents/<name>/`; the policy resolves it to
   `~/agents/agents/foo`-shaped paths under the real AGENTS_ROOT and permits it. On
   macOS (case-insensitive APFS) the resolved path is the correct reading. Strictly
   more correct.
3. No input found where old coerces and new passes in the dangerous direction (new's
   pass condition — resolved under AGENTS_ROOT — implies the old check's intent).

## Surprises

- The stale `.git/index.lock` during the stash/rerun dance was cleared and the stash
  restored intact; working tree holds only this change plus the pre-existing staged
  TRDD moves from the session start.
- No dedicated `workdir-policy-verbs` test file exists.
