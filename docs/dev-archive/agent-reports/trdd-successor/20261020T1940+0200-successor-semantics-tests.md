# Recorded-successor semantics — the flock completion gate's one exemption

**Date:** 2026-10-20 19:40 +0200
**File written:** `tests/unit/trdd-successor-semantics.test.ts` (new, 124 lines)
**Production code touched:** none.

## What this file pins

`isRecordedSuccessor(parentId, childId, parentSupersededBy, childSupersedes)`
(`lib/trdd-vocabulary.ts`) returns true iff
`parentSupersededBy.includes(childId) || childSupersedes.includes(parentId)`.

Its single effect site is the completion gate in
`lib/trdd-graph.ts::checkTrddInvariants`: a completion-CLAIMING parent
(`COMPLETION_CLAIMING_COLUMNS` = `complete | completed | published | live`) whose flock
(`npt ∪ eht`) still holds an OPEN child would get a `falseComplete` violation — unless that
child is the parent's RECORDED SUCCESSOR.

The corpus is a REAL on-disk fixture (`design/{proposals,tasks,archived}` in a temp dir);
nothing under test is mocked. Assertions are made against the REAL violation list
`checkTrddInvariants(loadTrddGraph(designDir))` returns.

## The six behaviours — verdict per behaviour

| # | Behaviour | Verdict | What the code actually did |
|---|-----------|---------|------------------------------|
| 1 | PARENT-SIDE: parent carries `superseded-by: [child]` | **CONFIRMED** | No `falseComplete` for the parent. The open child was exempted. |
| 2 | CHILD-SIDE: child carries `supersedes: [parent]`, parent does NOT list the child | **CONFIRMED** | No `falseComplete` for the parent. The child-side spelling is read as the same relation. |
| 3 | NO DECLARATION: ordinary flock relation | **CONFIRMED** | Exactly one `falseComplete` violation, and its detail names the open child (`SUCCLD03`). |
| 4 | THIRD CARD: parent's `superseded-by` names a different, existing card | **CONFIRMED (does not leak)** | The one-sided claim about `SUOTHER1` did NOT exempt `SUCCLD04`; the parent still got its `falseComplete` naming `SUCCLD04`. |
| 5 | NON-EXISTENT CARD: `superseded-by` names a card that does not exist | **CONFIRMED (no exemption, no crash)** | The dangling reference created no exemption — the parent still got its `falseComplete` naming `SUCCLD05` — and the gate did not throw. |
| 6 | SELF-LISTED CHILD: a card lists ITSELF in its own `eht` | **CONFIRMED (not self-exempted; the self-relation is NOT silent)** | `isRecordedSuccessor('SUCPSELF','SUCPSELF',[],[])` is `false` — an explicit declaration is still required. The `falseComplete` gate did not fire (the "child" is the card itself, in a terminal column, so it is never an OPEN child), and the graph's SEPARATE `cycle` rule DID fire once for `SUCPSELF`, so the self-relation is reported rather than ignored. |

**No divergence found.** All six behaviours match the documented semantics of
`isRecordedSuccessor` and the gate's own docstring.

## Notes on behaviour 6 (asserted as-is, not as wished)

The task brief asked to assert the falseComplete gate's behaviour only, with the graph's
separate `cycle` violation noted. The gate's actual behaviour is: **no** `falseComplete`
(the self-listed entry resolves to the card itself, which sits in a terminal column and so
is not an open child), and **one** `cycle` violation from
`lib/trdd-graph.ts` (the `n.npt.includes(c.parent) || n.eht.includes(c.parent)` check).
Both halves are asserted: the absence of `falseComplete` AND the presence of exactly one
`cycle`, so the file cannot pass by the self-relation simply being invisible.

## Notes on behaviour 5 (dangling reference)

The dangling `superseded-by` is a CORPUS defect, but it is the doctor's rule, not the
graph's. `lib/trdd-doctor.ts` owns it: the `superseded-by` / `supersedes` DANGLING-REF
block (rule `DANGLING-REF`, severity `error`) reports a reference to a card that does not
exist in either root. `lib/trdd-graph.ts` does not walk those two fields as references at
all (its own comment at that block says so), it only reads them through
`isRecordedSuccessor` for the exemption. The test therefore asserts the GRAPH gate's
behaviour only — no exemption, no crash — and cites the doctor's rule in a comment.

## Verification (real output)

```
$ bash scripts/with-node.sh npx vitest run tests/unit/trdd-successor-semantics.test.ts
 ✓ tests/unit/trdd-successor-semantics.test.ts (6 tests) 58ms
 Test Files  1 passed (1)
      Tests  6 passed (6)
```

| Check | Exit code | Result |
|-------|-----------|--------|
| `bash scripts/with-node.sh npx vitest run tests/unit/trdd-successor-semantics.test.ts` | 0 | 6/6 passed |
| `bash scripts/with-node.sh npx tsc --noEmit` | 0 | no type errors |
| `bash scripts/with-node.sh npx eslint tests/unit/trdd-successor-semantics.test.ts --quiet` | 0 | no lint errors |

## Non-vacuity

Behaviours 1 and 2 assert the ABSENCE of a violation on a fixture that is byte-identical
to behaviour 3's, which asserts the PRESENCE of that same violation on the same card
shape. The exemption is therefore the only difference between a passing and a failing
case, not the card layout. Behaviours 4 and 5 keep that same firing fixture intact while
adding a claim that must NOT exempt it, so the graph is exercised in the direction where a
leaked exemption would show.

## Files

- Written: `tests/unit/trdd-successor-semantics.test.ts`
- Read only: `lib/trdd-vocabulary.ts`, `lib/trdd-graph.ts`, `lib/trdd-doctor.ts`,
  `lib/trdd-store.ts`, `lib/pillar/kinds.ts`,
  `tests/unit/trdd-flock-gate-agreement.test.ts`, `tests/unit/trdd-vocabulary.test.ts`
