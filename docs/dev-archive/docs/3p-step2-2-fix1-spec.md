# Step 2.2 fix 1 — refuse relative index-dir overrides; make the subprocess test machine-independent (TRDD-7KY62GNB)

Rationale (one sentence): an index-dir override that resolves against the cwd gives one corpus two
index folders, and a test that copies the developer's launcher pointer tests whatever tree it points at.

Files you own: `lib/pillar/state-dir.ts`, `tests/unit/pillar-state-dir.test.ts`. Nothing else.

## Code — `lib/pillar/state-dir.ts`
- `pillarIndexDir()`: when `AIM_PILLAR_INDEX_DIR` or `PILLARS_INDEX_DIR` is set to a non-empty
  value that is NOT absolute (`path.isAbsolute` false), throw an `Error` naming the variable and
  its value, e.g. `AIM_PILLAR_INDEX_DIR must be an absolute path, got "rel/index"`. Absolute
  values are returned as `path.resolve(value)` (unchanged behaviour). Empty values still fall
  through (unchanged). One WHY comment: a relative value resolves against each caller's cwd, so
  the same corpus would get a different index folder per cwd.

## Tests — `tests/unit/pillar-state-dir.test.ts`
- Replace the rung-a test that pins `path.resolve('rel/index')` with: (1) an absolute value is
  returned as is; (2) a relative value for EACH of the two variables throws, and the message names
  that variable. Assert the message, not just "throws".
- The subprocess test currently copies the real `~/.local/share/aimaestro/install-root` and runs
  `trddgrep` from PATH. Change it to run THIS checkout's `scripts/trddgrep.mjs` directly, the same
  way the launcher runs it. First read the launcher to learn the exact invocation: find it with
  `grep -rn "trddgrep" ~/ai-maestro/scripts/pillar-cli* ~/ai-maestro/scripts/install-messaging.sh`
  and read the file it copies. Reproduce that command (node binary from
  `~/ai-maestro/scripts/with-node.sh` or `pin-node.sh`, the tsx loader from
  this checkout's `node_modules`) with `cwd` and `HOME` set as the test does now. Remove the
  install-root copy. Keep the existing assertions (no `~/.aimaestro` created under the fake HOME,
  a `.sqlite` appears under `<fakeHome>/.cache/3-pillars/pillar-index`). Also delete
  `XDG_CACHE_HOME`, `AIM_PILLAR_INDEX_DIR`, `PILLARS_INDEX_DIR` from the child env.

## Neuters (record exact mutation + reddened test names, then revert)
- N1: remove the absolute-path check → the two relative-value tests must redden.
- N2: in `state-dir.ts`, change rung d to `path.join(home, '.aimaestro', 'pillar-index')`
  unconditionally → the subprocess test must redden.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-state-dir.test.ts ~/ai-maestro/tests/unit/pillar-index-open.test.ts` — read the FILE count.
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit` (capture to a file, read whole).
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/lib/pillar/state-dir.ts ~/ai-maestro/tests/unit/pillar-state-dir.test.ts --quiet`
- `git -C ~/ai-maestro diff --stat -- lib/pillar/state-dir.ts tests/unit/pillar-state-dir.test.ts` (state-dir.ts is untracked: also `cat` it at the end into your report).
