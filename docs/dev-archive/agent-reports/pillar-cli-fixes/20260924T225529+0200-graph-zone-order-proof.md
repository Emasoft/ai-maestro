# tests/unit/pillar-graph-cli.test.ts — zone-order divergence detection: verified still live

## Assignment

Determine whether `tests/unit/pillar-graph-cli.test.ts` still detects a zone-ORDER
divergence between the index path and the walk path (the ARCHCCCC/PROPBBBB fixture),
given that `readyQueueFrom` (lib/trdd-doctor.ts) now skips archived-zone cards for the
`next` command. If detection is lost, restore it.

## Finding: detection is NOT lost. No fixture or test change needed.

The `readyQueueFrom` archived-skip only affects the `next` subcommand's ranking (a
separate, already-labelled test: "`next` is byte-identical, and its ranking counts
blockers across the OPEN zones (an archived blocker is walked but never counted)").
It has no effect on the `unblocks` subcommand's code path
(`scripts/trddgrep.mjs` `case 'unblocks'`, line ~659), which does
`cards.filter((x) => !done(x.id) && blockers(x).includes(c.id))` — a plain filter over
the `cards` array in whatever order `loadGraph()` produced it, never routed through
`readyQueueFrom`.

The existing test `` `unblocks` is byte-identical AND keeps zone-declaration order, not
path order `` (line 277) still exercises exactly the discriminating shape described in
the file's own doc comment (line 180): `ARCHCCCC` (zone `archived`, column `cancelled`
— non-terminal, so it survives `done()`) and `PROPBBBB` (zone `proposals`) both carry
`blocked-by: [TRDD-ROOTAAAA]`. `TRDD_ZONES` (`lib/pillar/kinds.ts`, confirmed current:
`['proposals', 'tasks', 'archived']` — `refused` was deliberately removed as a zone by
owner ruling TRDD-MQE5D28T, 2026-09-24, and is now a `proposals`-zone `column` value
only) declares `proposals` before `archived`, which is NOT alphabetical order
(`archived` < `proposals`), so the fixture still discriminates zone-declaration order
from path order.

## Methodology note — the trap that produced a false "detection is lost" reading

The first mutation run (removing `${ZONE_RANK_SQL}` from `ORDER BY` while leaving
`.all(kindName, ...TRDD_ZONES)` unchanged) reported ALL 20 TESTS PASSING with the
mutation live — which looked exactly like "detection is lost". It was not: the test
file computes `const REPO = process.cwd()` at module load, and spawns the CLI via
`spawnSync(process.execPath, [...], { cwd: REPO, ... })`. Vitest's `--root <dir>` flag
sets the Vite/Vitest project root, NOT the OS process working directory of the vitest
worker process — that is inherited from whatever shell cwd invoked `npx vitest`. My
first two runs were launched from the Bash tool's cwd, which was
`~/ai-maestro` (the MAIN tree), not the worktree — so `REPO`
resolved to the main tree, and every spawned `trddgrep.mjs` process ran the
**unmutated, main-tree code**, fully independent of the worktree edit. All 20 tests
"passing" proved nothing.

Confirmed by manually invoking the mutated worktree's CLI directly
(`bash scripts/with-node.sh node --import tsx scripts/trddgrep.mjs unblocks ROOTAAAA
--design-dir <fixture>` from inside the worktree): it printed
`trddgrep: the index could not answer — Too many parameter values were provided` and
fell back to the walk — the mutation IS live in the worktree file, just never reached
by the misrouted vitest run.

Fix: wrap the vitest invocation in `(cd "$WT" && ...)` so the OS-level cwd (and thus
`process.cwd()` inside the spawned test process) is the worktree.

## Positive control (final, correct cwd)

**Mutation 1 (SQL param-count mismatch — too blunt, rejected as the discriminator):**
`ORDER BY ${ZONE_RANK_SQL}, r.path` → `ORDER BY r.path`, leaving
`.all(kindName, ...TRDD_ZONES)` unchanged. `lib/pillar/index-open.ts:74`. With the
correct cwd this throws `RangeError: Too many parameter values were provided` inside
`cardsFromIndex`, caught by `tryIndex()` in `scripts/trddgrep.mjs`, which falls back to
the walk for EVERY graph query. Result: **8 of 20 tests fail**, including the POSITIVE
CONTROL "the indexed run really used the index" test — this mutation breaks the query
outright rather than plausibly reordering it, so it does not isolate the zone-order
assertion specifically.

**Mutation 2 (the realistic naive path-order rewrite — the actual discriminator):**
Same `ORDER BY` change, PLUS `.all(kindName, ...TRDD_ZONES)` → `.all(kindName)` (what a
developer would actually write if they "forgot" `ZONE_RANK_SQL` and removed its
placeholders along with it). `lib/pillar/index-open.ts:74,76`. Result:

```
exit=1
POSITIVE CONTROL — the indexed run really used the index, so the diffs below are not two walks   ✓ (passes — index still answers, no fallback)
`board` is byte-identical                                                                         ✓
`roots` is byte-identical                                                                         ✓
`why` is byte-identical, through a SCALAR npt edge                                                ✓
`unblocks` is byte-identical AND keeps zone-declaration order, not path order                     ✗ FAILS
`show` is byte-identical — its STATE block is still read from the FILE                            ✓
an incremental REINDEX changes neither the answer nor its ORDER, despite fresh rowids              ✓
the CLI still WORKS when the index cannot be loaded at all                                        ✓
`next` is byte-identical, and its ranking counts blockers across the OPEN zones                   ✓
```

Exactly ONE test fails — the zone-order test itself — while the index is genuinely
still in use (POSITIVE CONTROL passes) and every other differential still agrees. This
is the precise, non-vacuous positive control: it proves `` `unblocks` is byte-identical
AND keeps zone-declaration order, not path order `` is both reachable and load-bearing
against a naive path-order regression, without any collateral breakage that would mask
which assertion actually caught it.

## Fixture change made: NONE

No card was added to the test file. The existing `ARCHCCCC` / `PROPBBBB` pair already
discriminates zone-declaration order from path order for the `unblocks` command, and
`readyQueueFrom`'s archived-skip (which affects only `next`) does not touch this code
path. Adding a `refused`-zone card, as the assignment background suggested, would be
wrong on the current codebase: `refused` is not a zone at all
(`lib/pillar/kinds.ts:118-125`, `TRDD_ZONES = ['proposals', 'tasks', 'archived']`) —
it is a `column:` value inside the `proposals` zone, per the 2026-09-24 owner ruling
(TRDD-MQE5D28T). A card with `column: refused` would land in `zone: 'proposals'` and
add no new zone-ordering information beyond what `PROPBBBB` already provides.

## Final worktree state

```
$ git -C ~/ai-maestro/reports_dev/wt-graph-zone-neuter diff --stat
(empty)
```

Both mutations were reverted after their runs; the worktree matches HEAD (fd5458942)
exactly. `tests/unit/pillar-graph-cli.test.ts` is unmodified — the proposed-file copy
step below reflects the file AS-IS, since no fix was needed.

## Verification run log

- `/tmp/pgc-baseline.txt` — first (misrouted-cwd) baseline, 20/20 pass, uninformative on cwd.
- `/tmp/pgc-mutant.txt` — first (misrouted-cwd) mutant run, 20/20 pass — FALSE NEGATIVE, diagnosed above.
- `/tmp/pgc-mutant-correctcwd.txt` — mutation 1, correct cwd: exit=1, 8 fail (too blunt).
- `/tmp/pgc-revert-correctcwd.txt` — revert after mutation 1, correct cwd: exit=0, 20/20 pass.
- `/tmp/pgc-mutant2.txt` — mutation 2, correct cwd: exit=1, exactly 1 fail (the zone-order test) — the positive control.
- `/tmp/pgc-final-check.txt` — final revert, correct cwd: exit=0, 20/20 pass, `git diff --stat` empty.

## Adversarial review — findings and disposition

A REVIEW fork raised three points, addressed here:

1. **"The investigation pivoted to `unblocks` zone-ORDER without establishing whether
   `next`'s archived-card exclusion has its own dedicated coverage."** Out of scope by
   the assignment's own wording: the task asks specifically about **zone-ORDER**
   detection (`unblocks`'s test), and names the `next`/`readyQueueFrom` change only as
   the reason the old discriminator might have broken. `next`'s archived-exclusion is a
   separate property (inclusion/exclusion, not ordering) and it already has its own
   correctly-labelled test — "`next` is byte-identical, and its ranking counts blockers
   across the OPEN zones (an archived blocker is walked but never counted)" — which
   documents the current (intended) post-66417db92 behaviour, not a gap.
2. **"`readyQueueFrom` used only by `next`, never by `unblocks`, was asserted but not
   demonstrated with a grep."** Re-verified directly:
   `grep -rn "readyQueueFrom" scripts/trddgrep.mjs lib/pillar/*.ts lib/trdd-graph.ts
   lib/trdd-doctor.ts` returns exactly one import (line 55) and one call site (line
   709), both inside `case 'next':` (confirmed by reading lines 695-715). `case
   'unblocks':` (line 659) is `cards.filter((x) => !done(x.id) &&
   blockers(x).includes(c.id))` — no call into `readyQueueFrom`, directly or
   transitively (`done`/`blockers` are pure lookups over `byId`/`SHIPPED`, not the
   ranker). The "no effect" claim holds.
3. **"'refused is not a zone' was read from a comment, not independently confirmed."**
   The comment sits directly above the `TrddZone`/`TRDD_ZONES` type and value
   declaration it documents (`lib/pillar/kinds.ts`), and `TRDD_ZONES =
   ['proposals', 'tasks', 'archived']` is the actual runtime value the walk and the
   index both iterate — this is the code, not merely a comment describing it.

None of the three changes the conclusion. No fix to the test file is warranted.

## Conclusion

`tests/unit/pillar-graph-cli.test.ts` still detects the zone-ORDER divergence between
the index path and the walk path. No repair is needed.
