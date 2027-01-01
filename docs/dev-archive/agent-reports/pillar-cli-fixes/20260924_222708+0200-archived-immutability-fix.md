# Fix: 2 failing tests in trddgrep-archived-immutability.test.ts

## Diagnosis (confirmed)
Both failures were in `describe('trddgrep set refuses the #168 protected fields')`.
The fixture card's `created-by: main-agent@fixture`, and the test cases used
`someone-else` (for `created-by`) and `manager` (for `approval-judge`) as new values.
Since ai-maestro#168, `trddgrep set` on an identity field (`created-by`,
`current-owner`, `assignee`, `approval-judge`) first validates the value against the
identity grammar (`user` | `main-agent@<project-id>` | `<agent-name>#<agent-uuid>`)
before reaching the write-once/record-only guard. Both invalid values were refused at
that earlier identity-shape gate, producing the message `is not an identity — use ...`
instead of the expected `/write-once/` or `/create\/approve/` messages.

Note `created` (a plain ISO date, not an identity field) and `mandated-by` (not gated
by the identity check at all) already used values that reached the intended guard, so
those two cases already passed.

## Fix
Changed only the fixture values in the two failing cases to `user`, a value the
identity grammar accepts, so the case reaches the write-once / create-approve gate the
test is named for:
- `created-by`: `'someone-else'` → `'user'`
- `approval-judge`: `'manager'` → `'user'`

Added a comment explaining why the value must satisfy the identity grammar. No
assertions were weakened or removed.

## Before
```
tests/unit/trddgrep-archived-immutability.test.ts (12 tests | 2 failed)
  × set created-by is refused, file byte-identical
    AssertionError: expected 'trddgrep: refusing to set created-by …' to match /write-once/
    Received: "trddgrep: refusing to set created-by — \"someone-else\" is not an identity — ... (ai-maestro#168)"
  × set approval-judge is refused, file byte-identical
    (same shape, value "manager")
```

## After
```
tests/unit/trddgrep-archived-immutability.test.ts (12 tests) — all passed
     ✓ set created-by is refused, file byte-identical
     ✓ set approval-judge is refused, file byte-identical
     ✓ set mandated-by is refused, file byte-identical
Test Files  1 passed (1)
     Tests  12 passed (12)
```

## Neuter proof
The real gate backing `trddgrep set`'s protected-field refusal is
`protectedFieldViolations()` in `lib/pillar/trdd-candidate.ts:64-83` (consumed via
`introducedViolations` inside `setTrddField` in `lib/trdd-store.ts:1085-1091`) — NOT
`validateTrddFieldEdits` in `lib/trdd-edit-guard.ts` (that guard backs the `edit`
verb/API path via `editTrdd`, a separate write path; neutering it first, as a false
start, left all 12 tests green, which correctly shows it is not on the `set` code
path).

Neutered `lib/pillar/trdd-candidate.ts:72` (`for (const field of WRITE_ONCE_FIELDS)`
loop body) by inserting `if (true) continue` before the write-once check, and
`lib/pillar/trdd-candidate.ts:79` (the `RECORD_ONLY_FIELDS` loop) the same way, so
`protectedFieldViolations` returns no findings for either category.

Re-ran the file alone with the neuter in place:

```
Failed Tests 4
  × set created-by is refused, file byte-identical
  × set created is refused, file byte-identical
  × set approval-judge is refused, file byte-identical
  × set mandated-by is refused, file byte-identical
AssertionError: expected +0 not to be +0 // Object.is equality
  (status was 0 — the set silently succeeded)
```

Exactly the 4 tests in the `#168 protected fields` describe block reddened — no other
test in the file was affected (the 8 archived-immutability tests in the sibling
describe block stayed green, since they gate on a different code path,
`archivedWriteRefusal`, untouched by this neuter). This confirms the fixed tests pin
the missing refusal and nothing else.

Restored `lib/pillar/trdd-candidate.ts` from a pre-edit backup
(`diff` against backup: clean) immediately after the neuter run. Also restored the
earlier false-start neuter of `lib/trdd-edit-guard.ts` (confirmed clean via diff).

## Final verification
```
bash scripts/with-node.sh npx vitest run tests/unit/trddgrep-archived-immutability.test.ts
Test Files  1 passed (1)
     Tests  12 passed (12)
```

```
$ git diff --stat
 tests/unit/trddgrep-archived-immutability.test.ts | 7 +++++--
 1 file changed, 5 insertions(+), 2 deletions(-)
```
Only the test file differs. `lib/pillar/trdd-candidate.ts` and `lib/trdd-edit-guard.ts`
are both byte-identical to their pre-task state.

## Adversarial review disposition
A fork review found one non-blocking finding: using the generic `user` identity for both
`created-by` and `approval-judge` doesn't rule out `user` being treated as a
default/no-op identity somewhere in the guard, which would make the assertion vacuous
in that hypothetical case. Checked `parseTrddIdentity` (lib/trdd-vocabulary.ts) — `user`
has no special handling beyond being one of three parsed kinds, and
`protectedFieldViolations` only does a plain string compare — so this wasn't an actual
bug today, but the review's suggested hardening was applied anyway (cheap, one-line):
both values changed to a distinct `<agent-name>#<agent-uuid>` form
(`bob#00000000-0000-0000-0000-000000000000`). Re-ran the file: all 12 still pass.
`git diff --stat` still shows only the test file.
