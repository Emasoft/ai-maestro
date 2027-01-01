# Step 2.4 — USER-scope design-root resolver (TRDD-7KY62GNB, plan Step 2.4)

Rationale (one sentence): the USER-scope TRDD root must be resolvable without hardcoding the
janitor plugin's DATA folder, so the pillar tools keep working on hosts with no janitor.

## Code
1. New file `~/ai-maestro/lib/pillar/user-design-root.ts` (relative imports only, no `@/`):
   `export function userDesignRoot(env = process.env, home = os.homedir()): string`
   Precedence:
   a. `env.PILLARS_USER_DESIGN_DIR` if non-empty → `path.resolve` of it (returned even if absent).
   b. `<home>/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/design` if it is a directory
      (where today's USER cards live — keeps them reachable).
   c. else `<home>/.claude/3-pillars/design`.
   WHY comment at the top naming this precedence and that (b) keeps existing user cards in use.
   Do NOT create any directory.
2. `~/ai-maestro/lib/trdd-create.ts:49` — replace the hardcoded janitor path
   in `collisionRoots()` with `userDesignRoot()`. Keep the `existsSync` filter. Nothing else changes.
3. `grep -rn "ai-maestro-janitor-ai-maestro-plugins" ~/ai-maestro/lib ~/ai-maestro/scripts`
   — report every other hit with file:line; do NOT change them (report only).

## Tests — new file `~/ai-maestro/tests/unit/pillar-user-design-root.test.ts`
Use a `fs.mkdtempSync(os.tmpdir())` fake home passed as the `home` arg (never the real home).
One `it()` each:
- env var set → its resolved path wins even when (b) exists.
- env var empty string → ignored.
- no env, janitor design dir exists → (b).
- no env, no janitor dir → (c) `<home>/.claude/3-pillars/design`, and NO directory was created
  (assert `fs.existsSync` false afterwards).
- `collisionRoots(projectDir)` includes the env-var root when it exists (set
  `process.env.PILLARS_USER_DESIGN_DIR` to a temp dir in the test, restore in `afterEach`).

## Neuters (record each mutation + the exact reddened test names, then revert)
- N1: drop step (a) → env-var tests must redden.
- N2: drop step (b) (always return (c)) → the janitor-dir test must redden.
- N3: in collisionRoots, revert to the hardcoded janitor path → the collisionRoots test must redden.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-user-design-root.test.ts ~/ai-maestro/tests/unit/trdd-create.test.ts`
  (read the FILE count: must be 2).
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit` and
  `bash ~/ai-maestro/scripts/with-node.sh npx eslint lib/pillar/user-design-root.ts lib/trdd-create.ts tests/unit/pillar-user-design-root.test.ts --quiet` (run from the repo root).
- `git -C ~/ai-maestro diff --stat` — only lib/trdd-create.ts among tracked files you touched.
