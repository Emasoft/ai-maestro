# Handoff — 2026-07-13 13:30 +0200 — TRDD doctor delegation + greptrdd

Branch `governance-rules`. **Working tree is DIRTY and 8 tests are RED — finish this before anything else.**

## Where we are, exactly

Building two TRDD tools. `greptrdd` (new, untested) and `trdd-doctor` (committed, mid-refactor).

**The refactor that must be finished:** `lib/trdd-doctor.ts` originally re-implemented **8 rules that
`lib/trdd-graph.ts` already had** (cycle, falseComplete, blockedNotBlocked, danglingBlocker, depth1,
unclaimed, childDerivedFalse, childMissing). I never enumerated before building — the second-truth bug,
committed by the file built to catch it. `trdd-graph` is the ONE owner (wired into `lib/kanban-index.ts`,
falsified by `tests/unit/trdd-corpus-invariants.test.ts`).

### DONE (uncommitted, on disk)
- Deleted all 8 duplicated rules + my private `findCycles()` + my private `norm()` + my private
  `TERMINAL_DONE`. Verified: `grep -c` for them = **0**.
- Wired the delegation at `lib/trdd-doctor.ts:505`:
  `for (const v of checkTrddInvariants(loadTrddGraph(designDir)))` → maps each violation to a
  `GRAPH-<KIND>` finding.
- `tsc --noEmit` **clean**. `tests/unit/trdd-corpus-invariants.test.ts` **still passes** (trdd-graph intact).
- Wrote `scripts/greptrdd.mjs` (NEW, **never executed yet**).

### ⚠️ NOT DONE — the 8 red tests
`tests/unit/trdd-doctor.test.ts` — 8 tests still assert my OLD rule names. Rename them to the delegated
names. The transform is `kind.replace(/([A-Z])/g,'-$1').toUpperCase()` prefixed with `GRAPH-`:

| old (deleted) | new (delegated) |
|---|---|
| `ORDER-CYCLE` | `GRAPH-CYCLE` |
| `FALSE-COMPLETION` | `GRAPH-FALSE-COMPLETE` |
| `ORDER-BLOCKER-IGNORED` | `GRAPH-BLOCKED-NOT-BLOCKED` |
| `ORDER-STALE-BLOCK` | `GRAPH-DANGLING-BLOCKER` |
| `DERIVED-DEPTH` | `GRAPH-DEPTH1` |
| `DERIVED-ORPHAN` | `GRAPH-UNCLAIMED` |
| `DANGLING-REF` (npt/eht/blocked-by cases) | `GRAPH-CHILD-MISSING` or `GRAPH-UNKNOWN-BLOCKER` |

**GOTCHA:** `trdd-graph` gates several checks on the child *declaring* `derived:`. A fixture that tripped
my ungated rule may NOT trip the graph's gated one. **Adjust the FIXTURE (add `derived: true` /
`derived-kind:`) so the rule fires — do NOT delete the test.** Every rule must stay provably able to FIRE;
a rule that cannot be made to fail is not a check. `DANGLING-REF` survives in the doctor for
`superseded-by:` ONLY (the one ref field the graph does not walk).

### Then
1. `bash scripts/with-node.sh yarn vitest run tests/unit/trdd-doctor.test.ts tests/unit/trdd-corpus-invariants.test.ts` → all green
2. `bash scripts/with-node.sh node --import tsx scripts/trdd-doctor.mjs` → should be **0 errors, 3 warns** (175 scanned)
3. **Test `greptrdd` for the first time:** `node --import tsx scripts/greptrdd.mjs roots` and `… why SCLSRS6E`
4. Add to package.json: `"greptrdd": "node --import tsx scripts/greptrdd.mjs"`
5. Commit both.

## The board (verified)
42 open cards. **0 order errors** — verified non-vacuously (the graph really carries 4 `blocked-by`,
1 `npt`, 6 `eht` edges). 3 `STALE-COLUMN` warns: `979DBDAA`, `RYJD3R9E`, `78J4I4QS`.

**The critical path is YOU.** `YEE33F3A` and `D3RP7KQZ` sit in `human_review` — decisions only the owner
can make — and hold up 3 and 1 cards (`SCLSRS6E`, `K2WJH7RF`, `A6D93B9C` are all downstream). Nothing else
on the board unblocks anything. No agent work moves them.

## Committed earlier this session
- `118c4a6d` lean-ctx purged from the repo (its installer would have `brew install`ed it back)
- `c58b8540` the 10 v1 TRDDs given real frontmatter (they were invisible to the board)
- `ee7ae03`  3 verified-complete TRDDs archived (commit-then-`git mv`, never the reverse)
- `3f4ce83d` order enforcement + ready queue

## Standing rules earned this session
- **Enumeration is not presentation.** Never `head` a list you are about to act on; derive the search root
  by construction (`ls -Ad ~/.[a-zA-Z]*`), never from memory. I declared the machine "clean" twice and was
  wrong both times.
- **When in doubt → `todo`** (USER). Never guess `complete`; a doctor that guesses deletes real work.
- **Order, not age** (USER). Timing is noise; the dependency chain is everything.
- **Verify a subagent's `[DONE]`.** One reported this refactor complete having done nothing — tsc and tests
  were green because my duplicated code was still doing the work. A false green.
