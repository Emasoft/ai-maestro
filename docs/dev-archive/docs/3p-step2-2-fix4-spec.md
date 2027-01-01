# Step 2.2 fix 4 — two CLI test files still assume the index lives at <HOME>/.aimaestro/pillar-index (TRDD-7KY62GNB)

Rationale (one sentence): Step 2.2's resolver uses `<HOME>/.aimaestro/pillar-index` only when `<HOME>/.aimaestro`
already exists, and these tests' fake HOME has none, so the index now lands in `<HOME>/.cache/3-pillars/pillar-index`
and 4 tests read an empty folder.

Files you own: `tests/unit/pillar-graph-cli.test.ts`, `tests/unit/pillar-cli-exit-codes.test.ts`. Nothing else.
Do NOT edit `lib/pillar/state-dir.ts` or any source file. Do NOT run git writes.

Failing now (read their code first with `tldr body`):
- pillar-cli-exit-codes.test.ts:246 "the CLI wrote no index into the fake home" (fakeIndexDir at :242)
- pillar-graph-cli.test.ts:252, :323, :399 (ENOENT / 0 dbs under `path.join(home, '.aimaestro', 'pillar-index')`)

## Change
1. Wherever each file creates its fake HOME (`fakeHome` / `home`, the mkdtemp), also create `<home>/.aimaestro`
   (`fs.mkdirSync(path.join(home, '.aimaestro'), { recursive: true })`) right after the mkdtemp. One WHY comment at
   each site: the resolver (`lib/pillar/state-dir.ts` rung c) uses `~/.aimaestro/pillar-index` only on a host where
   `~/.aimaestro` already exists; these tests simulate an ai-maestro host, and the no-`.aimaestro` rung is covered by
   `tests/unit/pillar-state-dir.test.ts`.
2. In every child-process `env` object these two files build (lines ~42, ~53, ~205, ~362 — find ALL with
   `grep -n "HOME:" <file>`), remove `AIM_PILLAR_INDEX_DIR`, `PILLARS_INDEX_DIR` and `XDG_CACHE_HOME` from the
   copied env (e.g. build it, then `delete env.AIM_PILLAR_INDEX_DIR` etc., or destructure them out). WHY comment
   once per file: an exported override would send the index elsewhere and make HOME containment untested.
3. Keep every existing assertion unchanged.

## Neuter (record exact mutation + test names that redden, then revert)
- N1: comment out the new `.aimaestro` mkdir in pillar-graph-cli.test.ts only -> its 3 tests must redden and
  pillar-cli-exit-codes must stay green. Revert. Then the same for pillar-cli-exit-codes.test.ts only.

## Checks (absolute paths, Node via wrapper)
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-graph-cli.test.ts ~/ai-maestro/tests/unit/pillar-cli-exit-codes.test.ts ~/ai-maestro/tests/unit/pillar-state-dir.test.ts` — read the FILE count (must be 3) and test names.
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/tests/unit/pillar-graph-cli.test.ts ~/ai-maestro/tests/unit/pillar-cli-exit-codes.test.ts --quiet`
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit > /tmp/fix4-tsc.txt 2>&1; echo $?` and read the file whole.
- `fastedit diff` for both files; paste both diffs into your report.
