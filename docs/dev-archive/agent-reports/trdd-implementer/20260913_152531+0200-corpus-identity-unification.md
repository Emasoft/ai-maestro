# corpus-identity unification — report

## Helper location
New file lib/corpus-identity module, export corpusIdentity(p: string): string.
Neither the pillar index-db module nor the kanban-index module imports the
other (verified via tldr imports), so a sibling top-level lib module has no
cycle risk.

## Changes
- lib/corpus-identity module (new): path.resolve then fs.realpathSync, falling
  back to the resolved path on throw (same documented behavior corpusKeyFor
  already had).
- The pillar index-db module's corpusKeyFor: now calls corpusIdentity(corpusRoot).
  Hash slice unchanged (12 chars). Slug derivation (the separate known defect)
  left untouched, as instructed.
- The kanban-index module: defaultKanbanIndexPath (16-char slice, unchanged) and
  isKanbanIndexStale's designDir comparison both now route through corpusIdentity.

## Coordinator correction — blast-radius measurement (done BEFORE further work)
Enumerated every real design-corpus root on this machine: the 2 corpora with
live kanban-index cache files (their designDir read directly from the cached
JSON) plus 9 more discovered LOCAL/USER-scope design roots (11 total, listed
in the scratchpad measurement file). For each, computed BOTH the old key
(sha256 of path.resolve only) and the new key (sha256 of resolve+realpath) at
both the pillar (12-char) and kanban (16-char) slice lengths.

RESULT: 0 of 11 differ. No agent workdir on this machine currently has a
design subfolder (checked both the plain and the .claude/local shapes; none
exist).

BRANCH TAKEN: "Zero differ" — per instruction, wrote NO migration/rename code.
Kept only the normalization unification plus tests, and ADDED the requested
pinning test: for a non-symlinked path, old key == new key. (First attempt at
that test FAILED unexpectedly and surfaced a real finding: os.tmpdir() itself
traverses a symlink on this macOS — /var is a symlink to /private/var — so a
naive tmpdir-based fixture is NOT "non-symlinked" and made the new
key-stability tests redden. Fixed by building each fixture from an
fs.realpathSync()'d base first, with an explicit
expect(fs.realpathSync(dir)).toBe(path.resolve(dir)) guard confirming the
fixture really has no symlink component before asserting key equality.)

## Tests added
- A new corpus-identity test file: symlink parity, deterministic on a
  nonexistent path (no throw), distinctness of two real dirs, and the new
  key-stability pin (corpusIdentity(dir) === path.resolve(dir) for a
  non-symlinked path).
- The kanban-index test file: cross-module symlink-parity describe block
  (corpusKeyFor / defaultKanbanIndexPath / isKanbanIndexStale all agree across
  a symlink and its target), plus a key-stability pin for defaultKanbanIndexPath.
- The pillar-index-db test file: a key-stability pin for corpusKeyFor
  (an existing symlink-parity test for corpusKeyFor already existed and was
  left as-is).

## Neuter 1 (announced before running)
Reverted defaultKanbanIndexPath to path.resolve only.
PREDICTED: exactly 1 test reddens — "agrees across the pillar key, the kanban
index path, and staleness" (the cross-module describe block in the
kanban-index test file).
ACTUAL: exactly 1 test reddened, the predicted one. Restored via a
create --force from the pre-neuter backup; diff confirmed current == fixed
version (0 residual diff).

## Verification (raw output)
tsc --noEmit: exit 0, 0 "error TS" lines, both before and after adding the
key-stability tests.

vitest run -t "corpus" (targeted; after both fixes):
  Test Files  1 failed | 27 passed | 505 skipped (533)
       Tests  1 failed | 100 passed | 6790 skipped (6891)
  The 1 failure: "design/ has zero ERROR-level findings" — pre-existing, in
  the baseline set below, unrelated to corpus-identity/kanban-index/pillar
  index-db (a corpus-lint governance test).

yarn test --run (full suite):
  Test Files  7 failed | 526 passed (533)
       Tests  19 failed | 6870 passed | 2 skipped (6891)

Diff of failing-test names against
reports/trdd-implementer/20260913_031052+0200-suite-baseline-19-test-set.txt:
EXACT MATCH — 0 lines added, 0 lines removed. The known
oauth-rotator-decision-log flake and the r20-installer-marketplace-layout
flake mentioned as possible noise did not appear in this run.
