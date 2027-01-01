# TRDD-A50RC5G8 — Box 1 & Box 2: full-mode route-level sudo-negative tests

**Date:** 2026-10-08 · **Branch:** governance-rules · **Worker:** lean-worker (Sonnet)
**Deliverables (uncommitted, orchestrator commits):**
- `tests/unit/agents-hard-delete-route-sudo-negative.test.ts` (NEW, 91 lines)
- `tests/unit/cemetery-purge-sudo-negative.test.ts` (NEW, 98 lines)
- Route sources restored byte-identical after both neuters (`git status` clean on both).

## Harness shape (both files)

Real Next route handler imported directly (`DELETE from '@/app/api/agents/[id]/route'`,
`DELETE from '@/app/api/agents/cemetery/route'`), real `requireSudoToken` from
`@/lib/sudo-guard` running UNMOCKED. Only the seams the sibling
`cemetery-route-owner-check.test.ts` replaces are mocked:
- `authenticateFromRequest` (identity bridge — returns `{}` ⇒ real `buildAuthContext`
  computes `isSystemOwner: true` under model-OFF).
- `verifyAndConsumeSudoToken` (token store — passthrough to the REAL one for every
  token except the sentinel `'good-token'`, which maps to `{ ok: true }`).
- `isUserAuthorityModelEnabled` (pinned OFF), `statePath` (tmp dir, box 2 only),
  `listAgents` (empty, box 2 only), `DeleteAgent` (observed, box 1 only).

`buildAuthContext` is REAL in both files — the guard's isSystemOwner branch is
production code, matching the r32 test's stated discipline.

## Box 1 — tests/unit/agents-hard-delete-route-sudo-negative.test.ts

| Test | Result (pre-neuter) |
|---|---|
| PIN — owner auth WITHOUT x-sudo-token → 403 `sudo_required`/`missing`/route `DELETE /api/agents/[id]`; DeleteAgent never called | PASS |
| POSITIVE CONTROL — same owner WITH `good-token` → 200, DeleteAgent called once with the id | PASS |

Not a duplicate of `tests/governance/r32-agents-never-sudo.test.ts` — that file calls
`requireSudoToken` as a bare function; here the request flows through the route's own
DELETE handler, which is what makes the neuter pin possible.

## Box 2 — tests/unit/cemetery-purge-sudo-negative.test.ts

| Test | Result (pre-neuter) |
|---|---|
| PIN — owner auth WITHOUT token → 403 `sudo_required`/`missing`/route `DELETE /api/agents/cemetery`; temp archive fixture (`ghost-export-2026-01-01T00-00-00.zip`) SURVIVES | PASS |
| POSITIVE CONTROL — owner WITH token → 200, archive consumed (unlink verified by absence) | PASS |

Archive fixture written per-test in `beforeEach` under an `os.tmpdir()` mkdtemp root;
`CEMETERY_DIR` redirected via mocked `statePath`. No `afterEach` needed: each test
recreates the fixture; the tmpdir itself is OS-swept (same policy as the sibling file).

## Neuter runs (both MANDATORY-red, both restored)

### Neuter 1 — `app/api/agents/[id]/route.ts`, DELETE guard call commented out

- Shape: only the two guard lines commented (`// const sudoErr = requireSudoToken(request, 'DELETE', '/api/agents/[id]')` + `// if (sudoErr) return sudoErr`); rest of handler untouched.
- **Result: exit 1, `1 failed | 1 passed`.** Exactly the PIN test reddened:
  `AssertionError: expected 200 to be 403` — with the guard gone the handler reached the
  mocked DeleteAgent and returned 200. The positive control stayed green (200 either way),
  proving the red is the guard's absence, not a broken route.
- Restored via `fastedit undo`; `git status` on the file: clean.

### Neuter 2 — `app/api/agents/cemetery/route.ts`, DELETE guard call commented out

- Shape: guard lines commented; the `.zip` cascade block dropped from the neuter copy
  only (the positive control runs against the no-registry fixture where the cascade's
  `candidates` list is empty — a no-op branch — so removing it does not change either
  test's outcome; the full original body was restored afterward).
- **Result: exit 1, `1 failed | 1 passed`.** Exactly the PIN test reddened:
  `expected 200 to be 403` — the handler unlinked the archive and returned 200. Positive
  control green.
- Restored via `fastedit undo`; `git status` on the file: clean.

### Instrument incidents during neutering (recorded per the lessons-file rule)

1. **Neuter 1, first attempt** — used fastedit `--replace DELETE` with a keep-marker
   (`// ...`). The keep-marker was NOT honored and the merged handler lost the auth +
   DeleteAgent + status-mapping lines entirely (kept only the try/params/isValidUuid and
   catch). The run reddened 2/2 including the positive control with
   `TypeError: Cannot read properties of undefined (reading 'status')` — `res` itself
   undefined. A red, but for the WRONG reason: it would have "passed" a neuter check
   while proving nothing about the guard. Undone; redone by restating the whole handler
   verbatim with only the guard lines commented. **Lesson: on this file, a keep-marker
   inside `--replace <function>` is not honored deterministically — restate the full
   body.**
2. **Neuter 2, first attempt** — the same keep-marker pattern re-ADDED the original
   guard lines below the commented ones (the merged handler carried BOTH the live guard
   and the commented copy). The test run came back **2/2 GREEN under a guard that was
   still live** — a vacuous neuter that would have been recorded as "pin failed to
   redden" and thrown away a correct test. Caught by grepping the neutered file (line
   277 still carried the uncommented `requireSudoToken`) before drawing any conclusion.
   Undone; redone with the full body restated and no keep-marker. **Lesson: after every
   fastedit neuter, verify the guard line's live/commented state with grep BEFORE
   reading the test verdict — a green under an un-neutered guard is an instrument
   failure, not a test failure.**

## Sibling regression run

`bash scripts/with-node.sh yarn vitest run` over all four files:

```
✓ tests/unit/agents-hard-delete-route-sudo-negative.test.ts (2 tests)
✓ tests/unit/cemetery-purge-sudo-negative.test.ts (2 tests)
✓ tests/unit/cemetery-route-owner-check.test.ts (13 tests)
✓ tests/unit/headless-hard-delete-requires-sudo.test.ts (13 tests)
Test Files  4 passed (4)
     Tests  30 passed (30)
```

## Typecheck

`bash scripts/with-node.sh yarn tsc --noEmit` → exit 0, clean.

## Final state

- Working tree carries ONLY the two new test files (routes byte-identical to HEAD).
- Nothing committed — orchestrator commits per instructions.
