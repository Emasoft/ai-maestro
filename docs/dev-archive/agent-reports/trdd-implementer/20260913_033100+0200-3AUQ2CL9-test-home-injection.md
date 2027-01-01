# TRDD-3AUQ2CL9 — inject $HOME for creation-helper-wizard-system-owner.test.ts

## Fix

`tests/unit/creation-helper-wizard-system-owner.test.ts`: added a top-level `beforeAll`/`afterAll`
pair (module scope, applies to the file's one `describe` block):

- `beforeAll`: saves `ORIGINAL_HOME = process.env.HOME`, creates `TMP_HOME =
  mkdtempSync(join(tmpdir(), 'aim-home-'))`, sets `process.env.HOME = TMP_HOME`.
- `afterAll`: restores `process.env.HOME` (or deletes it if it was unset), then
  `rmSync(TMP_HOME, { recursive: true, force: true })`.

Added imports: `beforeAll, afterAll` from `vitest`; `mkdtempSync, rmSync` from `fs`; `tmpdir`
from `os`; `join` from `path`. No production code touched
(`app/api/agents/creation-helper/ensure-persona/route.ts` unmodified). No existing assertion
weakened, skipped, or deleted.

## Proof — mtime of ~/.claude/agents/haephestos-creation-helper.md

| Step | mtime (epoch) | Meaning |
|---|---|---|
| 1. Before run, WITH fix | 1789262123 | baseline |
| 2. After running the test file, WITH fix | 1789262123 | **unchanged** — proof the fix works |
| 3. After running WITHOUT override (neuter) | 1789262995 | **moved** — proof the test reaches the route and writes to real HOME absent the fix |
| 4. After running again, WITH fix restored | 1789262995 | **unchanged** — proof restored fix works |

All runs: `bash scripts/with-node.sh yarn vitest run creation-helper-wizard-system-owner` — 22/22
tests passed in every state (with fix, neutered, and fix restored). Only this one test file was
run; the full suite was never invoked.

## Neuter method

Temporarily replaced `beforeAll`'s body with a no-op and `afterAll`'s body with a no-op (via
`fastedit edit --replace`), so `process.env.HOME` was left untouched during the run — this
reached the real `~/.claude/agents/haephestos-creation-helper.md` and moved its mtime, then both
hooks were restored to the working fix via `fastedit edit --replace` again, verified by `fastedit
diff` and a final passing run with the mtime unchanged.

---

## Follow-up — cross-file HOME leak hazard (measured, not reasoned about)

### 1. Effective pool/isolation, read from `vitest.config.ts`

`tldr search`/`tldr structure` over `vitest.config.ts` (50 lines, no named symbols — everything
is inline in one `defineConfig({...})` call, confirmed via `fastedit edit --after ZZZNOPE`
returning `Available: []`) found **zero** occurrences of `pool`, `isolate`, `fileParallelism`,
`poolOptions`, `threads`, `forks`, `vmThreads`, `worker`, `maxWorkers`, or `minWorkers` — every
one of those distinct search terms independently returned "No results found" or an
unrelated low-score false-positive chunk (verified by reading the actual matched line range,
e.g. the `fileParallelism` hit was really line 8's `.tsx` comment). **None of these settings are
present in this repo's `vitest.config.ts`** — the file only sets `globals`, `include`,
`testTimeout`, `esbuild`, `resolve` and similar, none of which touch pool/isolation.

Vitest version: `"vitest": "^4.0.18"` in `package.json`, `node_modules/vitest/package.json`
resolves to exactly `4.0.18`. `yarn vitest --help` confirms the applicable defaults for that
version: **`--pool` default `forks`**, **`--isolate` default `true`**, **`--fileParallelism`
default `true`**.

### 2. Empirical proof — two throwaway files under `tests_dev/home-leak-probe/`

Built probe A (mimics the real fix exactly: `beforeAll` sets `process.env.HOME` to a fresh
`mkdtemp` dir and holds it for 1.5s inside its one test; `afterAll` restores it) and probe B
(sleeps 300ms then asserts `process.env.HOME === '~'`, logging `process.pid`
alongside). Three runs, `bash scripts/with-node.sh yarn vitest run --config
tests_dev/home-leak-probe/vitest.probe.config.ts [flags]`:

| Run | Config | probe-a pid | probe-b pid | probe-b saw HOME | Leak? |
|---|---|---|---|---|---|
| 1 | repo defaults, no CLI flags | (not logged) | (not logged) | real home | no |
| 2 | repo defaults + `--maxWorkers 1` | 55418 | 55496 | real home | **no — different PIDs**, i.e. `pool:'forks'`+`isolate:true` (the real defaults) still spawn a **fresh OS process per test file** even capped to 1 worker |
| 3 | `pool:'forks'`, **`isolate:false`** (NOT the repo's setting — built only to confirm the mechanism) + `--maxWorkers 1` | 56128 | 56128 | real home | **no leak observed even with a shared PID**, because vitest still runs file A to full completion — including its `afterAll` restore — before file B starts; no interleaving of two files' hooks/tests was observed |

**Verdict: the leak is NOT reachable under this repo's actual vitest configuration.** Every test
file gets a dedicated OS process (verified: distinct PIDs persist even under `--maxWorkers 1`,
because `pool:'forks'` + `isolate:true` fork per FILE, not per worker slot), so
`process.env.HOME` mutated in one file's process is physically invisible to any other file's
process. Run 3 additionally shows that even in the strictly worse case of shared-process
execution (`isolate:false`, not this repo's setting), vitest still serializes whole files
(hooks included) rather than interleaving them, so a well-behaved `afterAll` closes the window
before the next file starts. The only theoretical residual risk is a hard crash between
`beforeAll` and `afterAll` inside the SAME shared process under `isolate:false` — inapplicable
here since `isolate` defaults to `true` and is not overridden.

### 3. Fix change — not applied

Per the coordinator's own conditional ("if the leak IS real, change your fix"): it is not, so
`tests/unit/creation-helper-wizard-system-owner.test.ts` is **unchanged** from what was already
landed and verified above. Not applying `vi.stubEnv`/`vi.unstubAllEnvs()` is a choice to check
back on, not a refusal — it would be strictly more defensive (vitest-native scoping, no reliance
on the beforeAll/afterAll pairing alone) but the measured hazard does not require it.

### 4. Probe cleanup

All probe artifacts are under `tests_dev/home-leak-probe/` (already gitignored, confirmed via
`git status --short` showing nothing there and `git add` refusing it as ignored):
`probe-a.test.ts`, `probe-b.test.ts`, `vitest.probe.config.ts`, `run-probe-singlefork.sh`.
Nothing was added under `tests/`; `git status --short` after all of the above shows only the
pre-existing modification to `tests/unit/creation-helper-wizard-system-owner.test.ts`.

### 5. The two "second writer" leads

**`ensureHaephestosPermissions` (lines 74-87 of the route) is NOT a second, uncovered writer.**
`tldr structure` shows its signature is `async function ensureHaephestosPermissions(home:
string): Promise<void>` — it takes `home` as an explicit **parameter**, and `tldr explain POST`
shows it is called at line 125, immediately after `copyFile` at line 124, inside the same `POST`
function that declares `const home = process.env.HOME` at line 106 — the same local variable,
same env read, same request. It writes `<home>/agents/haephestos/.claude/settings.local.json`
(plus creates `<home>/agents/haephestos/toml` and `<home>/agents/haephestos/uploads`) — a
**different file** from the `.md` this task's mtime proof watched, so that proof alone would not
have caught a leak here. Checked it directly: `~/agents/haephestos/.claude/settings.local.json`
mtime was **1789262995 before and 1789262995 after** re-running the fixed test file just now
(`bash scripts/with-node.sh yarn vitest run creation-helper-wizard-system-owner`, 22/22 passing)
— unchanged, confirming the existing `HOME` override already covers this write too. (Its earlier
mtime of 1789262995 matches the timestamp of this task's own step-3 neuter run, i.e. it was
written then, not by anything since — consistent, not new corruption.)

**`TRDD-0GCIMQ9F`** (`design/tasks/TRDD-20260729_214451+0200-0GCIMQ9F-writes-outside-aimaestro-and-agents.md`,
column `human_review`, P0) is about a **different subject**: bloat in the pillar/`.memgrep`
SQLite index cache directories (167 `*.sqlite` files, ~74MB, growing), and whether the app itself
writes outside `~/.aimaestro`/`~/agents`. Its own STATE block says 9 of 10 acceptance boxes are
done and the 10th is blocked on **USER** authorization to run `yarn pillar:reap --reap`
(`never_free_space.md` + its own `min-approval-requirement: user`) — it does not mention the test
suite, `process.env.HOME`, or this task's defect at all. It is not "history of this exact
defect" — it is an unrelated, already-identified, already-blocked cleanup card.
