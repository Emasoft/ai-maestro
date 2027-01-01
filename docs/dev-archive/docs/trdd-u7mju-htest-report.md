# TRDD-U7MJUHWJ box-3 provisioning test — report

## Result: PASS — the automatic install is a real, executable fact

Test file: `tests/unit/assistant-fs-containment-provisioning.test.ts` (2 tests, new — only file touched).

## What was measured

Drove the real invariant row `assistant-fs-containment` (lib/agent-invariants.ts) through
`enforceAgentInvariants` with `trigger: 'create'` — the provisioning path — against a registry
stub returning `governanceTitle: 'assistant'` (same `vi.mock('@/lib/agent-registry')` seam as
tests/unit/assistant-fs-containment.test.ts).

## Post-condition observed

- BEFORE the run: `<workdir>/.claude/hooks/assistant-fs-containment-guard.sh` did NOT exist.
- AFTER one `create`-triggered `enforceAgentInvariants` call: the file EXISTS, byte-identical
  to the shipped `rules/aimaestro-hooks/assistant-fs-containment-guard.sh` (asserted by
  Buffer equality against the shipped source).
- Row outcome status: `repaired` (installed script; wired PreToolUse entry; projected env).
- The temp-redirected `$HOME` was untouched: no hook landed under it.
- NEGATIVE half: the same row with `governanceTitle: 'maintainer'` returns `skipped` and
  installs nothing — the install is title-gated to `assistant`, not a blanket provisioning
  side effect.

## Run evidence

`bash scripts/with-node.sh npx vitest run tests/unit/assistant-fs-containment-provisioning.test.ts`
→ exit 0 · Test Files 1 passed · Tests 2 passed (153ms).

## Harness notes

- `$HOME` redirected to a `mkdtempSync` temp dir in `beforeEach`, restored in `afterEach`
  (handles the undefined-HOME edge); workdir temp dir removed in `finally`-equivalent
  `afterEach`. No real-`$HOME` writes.
- No new dependency; no source file modified; nothing committed.
- No manual `ensureAssistantFsContainment` call is made anywhere in the test — the only
  entry point is the invariant runner, which is exactly the create/wake hook provisioning
  invokes. Box 3 ("installs automatically, never a manual opt-in") is honestly satisfied
  by executable evidence.
