# Investigation: yarn test writes to ~/.claude/agents/haephestos-creation-helper.md

## Question
Does `yarn test --run` write to the user's real global `~/.claude/agents/haephestos-creation-helper.md`?

## Verdict: PRESENT (VERIFIED)

## Chain of evidence

1. Existing project memory (`.claude/project/memory/haephestos-creation-helper.md`, ATOM-3UG6-8D0T,
   TRDD-3AUQ2CL9, dated 2026-09-05) already documents this class of bug for a sibling path
   (`~/agents/haephestos/`, via `file-picker/route.ts`'s module-level `UPLOAD_DIR = homedir()`
   constant, not injectable via `vi.stubEnv`). That TRDD is still `column: todo` (unfixed) as of
   this session — VERIFIED by reading
   `design/tasks/TRDD-20260905_204222+0200-3AUQ2CL9-*.md`.

2. The file actually observed rewritten (`~/.claude/agents/haephestos-creation-helper.md`,
   the GLOBAL user-scope agents dir, `isSystemAgent: true`) is written by a DIFFERENT route than the
   one the existing memory note covers: `app/api/agents/creation-helper/ensure-persona/route.ts`.

   VERIFIED via `tldr slice ... POST <line> -d forward`:
   - L106: `const home = process.env.HOME` — read PER REQUEST, not a module-level frozen constant.
   - L111: `const targetDir = join(home, '.claude', 'agents')`
   - L112: `const targetFile = join(targetDir, 'haephestos-creation-helper.md')`
   - L113: `const sourceFile = join(process.cwd(), 'agents', 'haephestos-creation-helper.md')`
   - L115-119: try/catch — refuses (404) only if the SOURCE file (shipped in the repo at
     `agents/haephestos-creation-helper.md`) is missing.
   - L121-129: try/catch around the actual mkdir+copy of `sourceFile` -> `targetFile` (forward
     slice returned 0 lines here because these calls have no `defines:`, i.e. no assigned
     variable, but the imports `mkdir`, `copyFile`, `writeFile` from `fs/promises` and the two
     path variables computed above make the write unambiguous).

3. This route is called for REAL (not mocked) by the creation-helper wizard system-owner test
   suite (`tests/unit/creation-helper-wizard-system-owner.test.ts`):
   - L154-170 `ROUTES` array includes an entry for `ensure-persona`'s POST endpoint.
   - L192-195 `call(r)`: dynamically imports the real route module
     (``await import(`@/app/api/agents/creation-helper/${r.dir}/route`)``) and invokes its real
     exported `POST`/`GET`, not a stub.
   - Only `enforceSystemOwner` (route-auth) and a client-side `ensurePersonaFile` wrapper are
     mocked (`vi.mock` at L92-95, L102) — the ROUTE HANDLER ITSELF under test is real.

4. VERIFIED: no `stubEnv`/`HOME` redirection exists in that test file (repo-wide
   `git grep -n "stubEnv"` returned only the memory/TRDD docs, none inside that test file), and
   `vitest.config.ts` sets up only two global setup files
   (`tests/setup/janitor-control-containment.ts`, `tests/setup/real-user-settings-untouched.ts`)
   — neither touches `HOME` or the Haephestos agent-definition path. So `process.env.HOME`
   inside the running test process is the developer's REAL home, and `ensure-persona`'s POST
   writes straight to `~/.claude/agents/haephestos-creation-helper.md`.

5. Filesystem evidence matches: `~/.claude/agents/haephestos-creation-helper.md` mtime
   2026-09-13 02:39:54 while its 3 siblings (`js-test-writer.md`, `lean-worker.md`,
   `python-test-writer.md`) are days old — a lone, isolated rewrite consistent with exactly one
   test file's POST call, not a bulk agent-sync operation.

## Answers to the 5 numbered questions

1. **Writer located**: `app/api/agents/creation-helper/ensure-persona/route.ts` `POST` handler,
   lines 106-129 (targetFile computed L111-112).
2. **Destination resolution**: `join(process.env.HOME, '.claude', 'agents', 'haephestos-creation-helper.md')`
   — the REAL global user dir, not a fixture/temp/workdir-scoped path. (Separately,
   `services/creation-helper-service.ts`'s `sourceAgentFile()`/`deployedAgentFile()` — used by
   `deployAgentFile()` at L286-298 — write a DIFFERENT, agent-workdir-scoped copy at
   `~/agents/haephestos/.claude/agents/haephestos-creation-helper.md`; that is NOT the file that
   was observed rewritten and is a separate code path.)
3. **Reachable from a test**: yes — the creation-helper wizard system-owner test suite, via its
   `ROUTES`/`call()` machinery, invokes the real `ensure-persona` POST handler. No HOME/env
   redirection is present in that test file.
4. **Injectable seam**: YES, unlike the sibling `file-picker` bug — `home = process.env.HOME` is
   read inside the request handler (not cached at module load), so `vi.stubEnv('HOME', tmpdir)`
   in a `beforeEach`/`beforeAll` WOULD contain this write. It is simply not being done today.
5. **Verdict**: PRESENT.

## Recommendation (not implemented — read-only investigation)
File a TRDD (or extend TRDD-3AUQ2CL9's scope) noting `ensure-persona/route.ts` as a second,
independently-triggerable instance of the same "test writes real ~/.claude or ~/agents state"
class of bug, and that — unlike the file-picker case — this one CAN be fixed purely in the test
(stub `HOME` before importing/calling the route), no source change required.
