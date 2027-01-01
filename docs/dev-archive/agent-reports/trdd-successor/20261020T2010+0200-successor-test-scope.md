# TRDD-2JGN9GC8 — successor-semantics test: pinning the EXEMPTION's SCOPE

File written: `tests/unit/trdd-successor-semantics.test.ts` (the only file this worker owns or changed)
Date: 2026-10-20
Branch: `governance-rules`

## WHAT THE FILE NOW PINS

The flock completion gate in `lib/trdd-graph.ts::checkTrddInvariants` skips an open child
when `isRecordedSuccessor(parentId, childId, parentSupersededBy, childSupersedes)` is true.
The predicate's body (lib/trdd-vocabulary.ts:116-123) is:

```ts
return parentSupersededBy.includes(childId) || childSupersedes.includes(parentId)
```

The file went from 6 tests / 124 lines to **14 tests**. The six original tests asserted
only the ABSENCE of a `falseComplete` violation, which pins the exemption's EXISTENCE but
not its SCOPE: an implementation that returns `true` unconditionally satisfies every one
of those "no violation" assertions. The adversarial review found exactly that — a neuter
replacing the body with `return false` reddened only the two exemption tests and left the
four negative tests green.

The file now splits every case into a **(GATE)** test and a **(PREDICATE)** test:

- the (GATE) test asserts what the GRAPH reports (a `falseComplete` violation, or none);
- the (PREDICATE) test asserts the PREDICATE DIRECTLY, with the ACTUAL argument lists the
  graph would pass, so an over-broad implementation cannot satisfy it.

The split is deliberate, not stylistic: a neuter stops at the FIRST failing assertion in
a test, so a predicate assertion placed after a graph assertion in the same `it()` is
unreachable under a neuter that breaks the graph assertion first. The first draft of this
file did exactly that and neuter B reddened only the graph-level assertions; splitting is
what made the scope pins reachable (repo lesson: "SPLIT ONE `it()` PER BRANCH").

## HEADER DOCSTRING

Rewritten (≈52 lines) to state what the file pins and, explicitly, that the NEGATIVE cases
are pinned by DIRECT PREDICATE assertions and not only by the absence of a violation, and
that the one known production divergence is pinned in an `it.fails`.

## THE 14 TESTS

| # | Name | Role |
|---|---|---|
| 1 | `PARENT-SIDE (GATE): a parent that declares `superseded-by: [child]` does not get a falseComplete violation for that open child` | existence |
| 2 | `PARENT-SIDE (PREDICATE): a parent whose own `superseded-by: [child]` names the child IS a recorded successor` | existence |
| 3 | `CHILD-SIDE (GATE): a child that declares `supersedes: [parent]` — with the parent NOT listing it — does not get a falseComplete violation for that open child` | existence |
| 4 | `CHILD-SIDE (PREDICATE): a one-sided `supersedes: [parent]` on the CHILD IS a recorded successor` | existence |
| 5 | `NO DECLARATION (GATE): an open child with no supersession record on either side DOES get a falseComplete violation` | scope |
| 6 | `NO DECLARATION (PREDICATE): a pair with NO supersession record on either side is NOT a recorded successor` | scope |
| 7 | `THIRD CARD (GATE): a parent whose `superseded-by` names a DIFFERENT card does not exempt its open flock child` | scope |
| 8 | `THIRD CARD (PREDICATE): a `superseded-by` naming a DIFFERENT card is NOT a recorded successor of the flock child` | scope |
| 9 | `NON-EXISTENT CARD (GATE): a `superseded-by` naming a card that does not exist creates no exemption and does not crash the gate` | scope |
| 10 | `NON-EXISTENT CARD (PREDICATE): a `superseded-by` naming a card that does not exist is NOT a recorded successor of the flock child` | scope |
| 11 | `SELF-LISTED CHILD (PREDICATE): a card that lists ITSELF in its own eht, with no supersession declared, is NOT its own recorded successor` | scope |
| 12 | `SELF-LISTED CHILD (GATE): a card that lists ITSELF in its own eht does not get a falseComplete violation, and the self-relation is not silently ignored` | scope |
| 13 | `SELF-ENTRY IS NOT COUNTED AMONG THE OPEN CHILDREN (GATE): a completion-claiming card that lists ITSELF in its own eht fires the gate for its OTHER open child only` | scope |
| 14 | `SELF-DECLARED SUCCESSOR (KNOWN DIVERGENCE — production answers true): a card that names ITSELF in `supersedes:` is not a recorded successor of itself` | divergence (`it.fails`) |

The four scope PREDICATE assertions are exactly the ones the review asked for:

```ts
expect(isRecordedSuccessor('SUCPAR04','SUCCLD04',['SUOTHER1'],[])).toBe(false)   // THIRD CARD
expect(isRecordedSuccessor('SUCPAR03','SUCCLD03',[],[])).toBe(false)           // NO DECLARATION
expect(isRecordedSuccessor('SUCPAR05','SUCCLD05',['SUGHOST1'],[])).toBe(false) // NON-EXISTENT
expect(isRecordedSuccessor('SUCPSELF','SUCPSELF',[],['SUCPSELF'])).toBe(false)  // SELF-LISTED
```

Each carries a comment naming the IMPLEMENTATION CHANGE that would redden it. The old
tautological self-assertion (`isRecordedSuccessor('SUCPSELF','SUCPSELF',[],[])` — `[].includes(x)`
is false for ANY implementation) was replaced by the `([], ['SUCPSELF'])` form, which the
production code answers TRUE for; the empty-arrays form is retained as a second assertion
inside test 11, not as the only one.

## REVIEW FINDING (2) — the `cycle` comment MISDESCRIBED THE RULE

**Verified by reading `lib/trdd-graph.ts`**, the cycle rule at line 407 is a TWO-NODE rule:

```ts
{ kind: 'cycle', id: n.id, detail: `${n.id} and ${c.parent} each claim the other as a child` }
```

guarded by `if (n.npt.includes(c.parent) || n.eht.includes(c.parent))`. The old comment said the
graph "reports a `cycle` for a card that claims the other side of the same edge" — wrong: a card
that lists ITSELF in its own `eht` is simultaneously the claiming parent and the claimed child, so
the rule degenerates into a **SELF-LOOP** (the violation's detail string still reads "each claim the
other as a child", which is why the old comment looked plausible). The comment was rewritten to say
exactly that.

## REVIEW FINDING (3) — `falseCompleteOn('SUCPSELF')` WAS A PROPERTY OF THE COLUMN

Measured against `lib/trdd-graph.ts`:

- parent side: `COMPLETION_CLAIMING_COLUMNS` = {`complete`, `completed`, `published`, `live`}
- child side: `TERMINAL_DONE` = {`complete`, `completed`, `published`, `live`, `superseded`}
- `isFlockChildOpen(column, zone)` = `zone !== 'archived' && !TERMINAL_DONE.has(column)`

A self-listed child INHERITS the parent's own column, and every completion-claiming column is
also terminal-done. Therefore **a parent that is its own OPEN child is NOT EXPRESSIBLE in the
current model** — there is no column that is completion-claiming on the parent side and open on the
child side. Per the task's instruction, the `falseCompleteOn('SUCPSELF')` assertion was KEPT and
its comment now says explicitly that it is "a property of the COLUMN, not of the self-reference".

The REACHABLE form of the same question was added as test 13 (`SELF-ENTRY IS NOT COUNTED AMONG THE
OPEN CHILDREN`): a completion-claiming card with `eht: [SUCSELF2, SUCCLD07]` where `SUCSELF2` is
itself. The assertion is that the `falseComplete` violation names `SUCCLD07` and NOT `SUCSELF2` —
i.e. the self-entry does not masquerade as an open child, which is the behaviour a self-reference
could actually break.

## KNOWN PRODUCTION DIVERGENCE (pinned, production NOT touched)

`isRecordedSuccessor('SUCPSELF','SUCPSELF',[],['SUCPSELF'])` answers **TRUE** in production: the
two ids are the same string, so `childSupersedes.includes(parentId)` holds. The predicate's own
docstring calls the relation "a DIFFERENT line of work", so a self-declaration answering true is a
divergence from the documented semantics — the same class of concern as the card's own review
disposition D ("a card may self-certify"). It is inert in the flock gate (a self-child can never be
OPEN, per the column analysis above), so it is not a live bug.

Per the task's rule ("do NOT weaken the assertion and do NOT edit production code"), the documented
behaviour is asserted in an `it.fails` — green while the divergence stands, RED the moment
production is corrected. Production code was NOT edited.

## VERIFICATION — RAW OUTPUT

### 1. Suite

```
$ bash scripts/with-node.sh npx vitest run tests/unit/trdd-successor-semantics.test.ts
 RUN  v4.0.18 ~/ai-maestro
 ✓ tests/unit/trdd-successor-semantics.test.ts (14 tests) 56ms
 Test Files  1 passed (1)
      Tests  14 passed (14)
```
Exit code 0. **14 tests passed.**

### 2. NEUTER RUN A (existence) — `isRecordedSuccessor` body replaced with `return false`

**5 failed / 9 passed.** Reddened test NAMES (exact):

1. `PARENT-SIDE (GATE): a parent that declares \`superseded-by: [child]\` does not get a falseComplete violation for that open child`
2. `PARENT-SIDE (PREDICATE): a parent whose own \`superseded-by: [child]\` names the child IS a recorded successor`
3. `CHILD-SIDE (GATE): a child that declares \`supersedes: [parent]\` — with the parent NOT listing it — does not get a falseComplete violation for that open child`
4. `CHILD-SIDE (PREDICATE): a one-sided \`supersedes: [parent]\` on the CHILD IS a recorded successor`
5. `SELF-DECLARED SUCCESSOR (KNOWN DIVERGENCE — production answers true): a card that names ITSELF in \`supersedes:\` is not a recorded successor of itself` (the `it.fails` marker — it reds when the predicate is DEAD, which is the correct signal: the documented behaviour is then satisfied)

The four scope PREDICATE tests stayed GREEN under neuter A — that is the intended asymmetry: they
pin SCOPE, not EXISTENCE.

### 3. NEUTER RUN B (scope) — `isRecordedSuccessor` body replaced with `return true` (over-broad)

**8 failed / 6 passed.** Reddened test NAMES (exact):

1. `NO DECLARATION (GATE): an open child with no supersession record on either side DOES get a falseComplete violation`
2. `NO DECLARATION (PREDICATE): a pair with NO supersession record on either side is NOT a recorded successor`
3. `THIRD CARD (GATE): a parent whose \`superseded-by\` names a DIFFERENT card does not exempt its open flock child`
4. `THIRD CARD (PREDICATE): a \`superseded-by\` naming a DIFFERENT card is NOT a recorded successor of the flock child`
5. `NON-EXISTENT CARD (GATE): a \`superseded-by\` naming a card that does not exist creates no exemption and does not crash the gate`
6. `NON-EXISTENT CARD (PREDICATE): a \`superseded-by\` naming a card that does not exist is NOT a recorded successor of the flock child`
7. `SELF-LISTED CHILD (PREDICATE): a card that lists ITSELF in its own eht, with no supersession declared, is NOT its own recorded successor`
8. `SELF-ENTRY IS NOT COUNTED AMONG THE OPEN CHILDREN (GATE): a completion-claiming card that lists ITSELF in its own eht fires the gate for its OTHER open child only`

**All four negative-case PREDICATE tests reddened under neuter B** — the requested scope
discrimination is proven, and it was NOT proven before this change.

### RESTORATION OF `lib/trdd-vocabulary.ts` — byte-identical

A byte-exact copy was taken before neutering (`cp lib/trdd-vocabulary.ts /tmp/trdd-vocabulary.ts.orig-1713`)
and restored from that copy after EACH neuter.

```
$ md5 -q lib/trdd-vocabulary.ts
9438c7e20cb6730024dfa404426ceddc
$ git diff lib/trdd-vocabulary.ts | wc -l
0
$ git status --short lib/trdd-vocabulary.ts
(empty)
```

The md5 is identical before, during and after the neuter runs, and `git diff` is EMPTY. The file
was NOT changed under this worker mid-run, and was left byte-identical to how it was found.
The suite was re-run after each restore: **14/14 green**.

### 4. Type check

```
$ bash scripts/with-node.sh npx tsc --noEmit
lib/pillar/cli.ts(124,7): error TS2322: Type 'string' is not assignable to type 'undefined'.
```
**Exit code 1** (the first run in this session reported exit 2; the re-run reports 1 — either way,
non-zero). ONE error, and it is **NOT in the file this worker owns**:

- `lib/pillar/cli.ts` is at HEAD — `git diff HEAD --stat -- lib/pillar/cli.ts` is EMPTY, so it was
  not modified by anyone.
- The cause is another agent's IN-FLIGHT edit to `lib/pillar/edit.ts`, which added
  `expectBlank?: boolean` to the `LineEdit` interface. That widens `keyof LineEdit` to include a
  `boolean | undefined` slot, so the pre-existing `current[key] = value` in
  `lib/pillar/cli.ts:124` (assigning a `string`) no longer type-checks.

`lib/pillar/edit.ts` is explicitly listed by the task as a file another agent is concurrently
editing ("Never touch them"). This worker did NOT touch it, did NOT touch `lib/pillar/cli.ts`, and
did NOT weaken anything to make the check pass. The type error is reported here as a finding for
the owner of those files. `tests/unit/trdd-successor-semantics.test.ts` produced NO diagnostics.

### 5. Lint

```
$ bash scripts/with-node.sh npx eslint tests/unit/trdd-successor-semantics.test.ts --quiet
```
**Exit code 0**, no output.

## SCOPE COMPLIANCE

`git status --short` shows `tests/unit/trdd-successor-semantics.test.ts` as the only file this
worker modified. All other entries in the working tree belong to other agents' concurrent work
(`design/tasks/TRDD-…7KY62GNB…md`, `lib/pillar/edit.ts`, `lib/pillar/trdd-candidate.ts`,
`lib/trdd-doctor.ts`, `rules/aimaestro/aimaestro-pillar-cli-usage.md`, `scripts/trddgrep.mjs`,
`services/plugin-storage-service.ts`, `tests/unit/pillar-write-gate.test.ts`,
`tests/unit/trdd-doctor.test.ts`, `tests/unit/trddgrep-why-chain.test.ts`, plus the untracked
`lib/atomic-publish.ts`, `tests/integration/plugin-emit-atomic-publish.test.ts`,
`tests/unit/atomic-publish.test.ts`, `tests/unit/trdd-decision-blocker.test.ts`).

No `git commit`, `git add`, `git stash`, or any other git write command was run. No TRDD card was
created. No production file was modified — `lib/trdd-vocabulary.ts` was neutered and restored
byte-identically, and `lib/trdd-graph.ts` was read only.

## SUMMARY OF FINDINGS FOR THE ORCHESTRATOR

1. **SCOPE NOW PINNED.** Neuter B (`return true`) reddens all four negative-case PREDICATE tests.
   Before this change it reddens none of them. The file is no longer near-vacuous.
2. **KNOWN DIVERGENCE (production, not fixed here):** `isRecordedSuccessor` answers TRUE for a
   self-declared successor. The documented semantics ("a DIFFERENT line of work") say false.
   Pinned in an `it.fails`; production untouched.
3. **TYPE ERROR OUTSIDE SCOPE:** `lib/pillar/cli.ts:124` fails to compile because another agent's
   in-flight `expectBlank?: boolean` on `LineEdit` widened `keyof LineEdit`. The fix belongs to
   whoever owns `lib/pillar/edit.ts` / `lib/pillar/cli.ts`.
4. **"A parent that is its own OPEN child" is not expressible** in the current column model
   (parent-side completion-claiming columns are a subset of the child-side terminal-done
   columns, and a self-child inherits the parent's column). The fixture therefore cannot make
   the self-reference reach the `falseComplete` gate as an open child; the assertion was kept and
   relabelled as a property of the column, and the reachable form of the question was added as
   test 13.
