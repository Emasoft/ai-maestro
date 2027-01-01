# Step 2.2 — one pillar index-dir resolver (TRDD-7KY62GNB, plan Step 2.2)

Rationale (one sentence): every reader/writer of the pillar index must resolve the SAME
directory from the same rule, and a host without ai-maestro must never get `~/.aimaestro/`.

## Code
1. NEW `lib/pillar/state-dir.ts`, NO `@/` imports (relative only), no mkdir:
   `export function pillarIndexDir(env: Partial<NodeJS.ProcessEnv> = process.env, home = os.homedir()): string`
   Precedence, first match wins:
   a. `env.AIM_PILLAR_INDEX_DIR` non-empty -> `path.resolve(it)` (the name the reaper already honours)
   b. `env.PILLARS_INDEX_DIR` non-empty -> `path.resolve(it)`
   c. `<home>/.aimaestro` IS A DIRECTORY -> `<home>/.aimaestro/pillar-index` (the server's dir;
      keeps the ~270 existing indexes in use; must equal `statePath('pillar-index')` on such a host)
   d. otherwise `${env.XDG_CACHE_HOME non-empty ? XDG_CACHE_HOME : <home>/.cache}/3-pillars/pillar-index`
   Header WHY comment: one rule so the CLI, verifier and reaper never split one corpus's index
   into two dirs; `CLAUDE_PLUGIN_DATA` is deliberately NOT a rung because its value depends on
   how the tool was launched, which would split one corpus's index in two.
2. Replace `statePath('pillar-index')` with `pillarIndexDir()` at EXACTLY these sites:
   - `lib/pillar/index-open.ts:132` and `:164` (drop the `statePath` import if now unused)
   - `lib/pillar/index-verify.ts:267` (the default `opts.dir`; update the docstring at :205;
     drop the `statePath` import if unused)
   - `scripts/trddgrep.mjs:1035-1036` (import `pillarIndexDir` from `../lib/pillar/state-dir.ts`)
   - `scripts/reap-pillar-index.mjs:20` -> `const { pillarIndexDir } = await import('../lib/pillar/state-dir.ts')`
     then `const dir = pillarIndexDir()` (same dynamic-import style it already uses at :16).
   DO NOT touch `lib/pillar/environment.ts` (its statePath use is harness detection, not the index).
   DO NOT touch `lib/pillar/index-db.ts` (another worker owns it).
3. Sweep: `grep -rn "pillar-index" lib scripts services app server.mjs` and
   `tldr references statePath ~/ai-maestro/lib` — report any OTHER index-dir
   site you find; do not change it, list it in the report.

## Tests — NEW `tests/unit/pillar-state-dir.test.ts`
- one `it()` per rung a, b, c, d (inject env + a temp `home`), plus: a wins over b; empty
  `AIM_PILLAR_INDEX_DIR` falls through to b; `XDG_CACHE_HOME` empty -> `<home>/.cache`.
- rung c test: assert the result equals `statePath('pillar-index')` computed with the same home
  ONLY IF statePath takes a home; otherwise assert the literal `<home>/.aimaestro/pillar-index`.
- SUBPROCESS test (copy the spawn helper from `tests/integration/pillar-design-root.test.ts`):
  temp git repo with `design/tasks/` + one card; spawn `trddgrep next` with `HOME=<tmp>/home`
  (no `.aimaestro` under it), no AIM_/PILLARS_ env vars (delete them from the spawned env), and
  `XDG_CACHE_HOME` unset; assert after the run: `<tmp>~` does NOT exist, and
  `<tmp>~/3-pillars/pillar-index/` holds >= 1 `.sqlite` file (positive control that
  the index really opened). If `trddgrep next` does not use the index, pick a verb that does
  (`trddgrep` board, `why`, `roots`) and say which in the report.

## Neuters (record mutation + reddened test names, then revert each)
- N1 delete rung c's directory check (always use ~/.aimaestro) -> the subprocess test must redden.
- N2 delete rung a -> the rung-a test must redden.
- N3 swap a and b order -> the "a wins over b" test must redden.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-state-dir.test.ts ~/ai-maestro/tests/unit/pillar-index-verify.test.ts` (if that second file does not exist, run every `tests/**/pillar-index*.test.ts`)
- `bash …/with-node.sh npx tsc --noEmit`; `bash …/with-node.sh npx eslint <touched files> --quiet`
- `git -C ~/ai-maestro diff --stat` — only your files.
