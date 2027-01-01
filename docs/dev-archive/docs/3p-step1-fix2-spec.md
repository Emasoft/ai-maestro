# Step 1 fix 2 — close the LOCAL-corpus scope leak + pin the unpinned branches (TRDD-18X03E6N)

Rationale (one sentence): a CLI started anywhere at or under `<x>/.claude/local` must never resolve
the PROJECT corpus by walk-up, because that lets machine-private LOCAL work be written into the
pushed, git-tracked `design/`.

Review of 88e9882b5 found: from `repo/.claude/local/design/tasks` the walk skips `.claude/local`
and lands on `repo/design` (before 88e9882b5 it resolved `<cwd>/design`, absent, exit 2). Case f
(`repo/.claude/local` → `repo/design`) is the same leak; before 88e9882b5 that start resolved
`repo/.claude/local/design` (the LOCAL corpus).

## Code — `lib/pillar/design-root.ts` only
1. Replace the per-ancestor `.claude/local` SKIP with a START guard: if `lexStart` equals or is
   inside a directory whose path ends with `/.claude/local` (check every ancestor of lexStart up to
   and including git toplevel; `path.sep`-aware), do NOT walk. Return the pre-88e9882b5 answer:
   `designDir = join(lexStart,'design')`, `rule = 'cwd'` if that is a directory else `'not-found'`,
   `boundary = top`. Put a WHY comment at the guard naming the leak (LOCAL → pushed PROJECT corpus).
2. Nothing else changes (walk-up, git boundary, no-git, `--design-dir` precedence stay as they are).

## Tests — `tests/integration/pillar-design-root.test.ts`
- Change case f: from `repo/.claude/local` → resolves `repo/.claude/local/design` (env
  `corpus_rule=cwd`, the LOCAL card id visible, the PROJECT card id ABSENT).
- New case f2: from `repo/.claude/local/design/tasks` → exit 2, PROJECT card id ABSENT, stderr has
  the not-found line.
- New case f3: `trddgrep new --title X --task-type docs` from `repo/.claude/local/sub` (no design/
  there) → refuses or bootstraps under `repo/.claude/local/sub/design`, and NO new file appears
  under `repo/design` (count files before/after).
- Assert reasons (ids, messages), not only exit codes.

## Neuter runs (record each: exact mutation, which tests reddened, then revert)
- N8: delete the start guard → f, f2, f3 must redden.
- N9 (case d precedence): in `lib/pillar/cli.ts` AND `scripts/trddgrep.mjs`, swap to
  `found.designDir || designDirVal` so the walk wins over `--design-dir` → d must redden (if it
  stays green, strengthen case d so it does, then re-run).
- N10 (flag branch): make the env line print `found.rule` even with `--design-dir` (drop the `flag`
  branch) → e must redden.
- After all reverts, `git diff --stat` shows only design-root.ts and the test file.

## Checks
- `bash scripts/with-node.sh npx vitest run tests/integration/pillar-design-root.test.ts` — all pass.
- `bash scripts/with-node.sh npx vitest run tests/unit/pillar-grep-cli.test.ts` — report the exact
  names of every failing test and the finding ids each one prints (expected: 2 pre-existing failures
  on MANDATE-FORGED / STALE-COLUMN cards unrelated to this change; report verbatim either way).
- `bash scripts/with-node.sh npx tsc --noEmit` and `bash scripts/with-node.sh npx eslint lib/pillar tests/integration/pillar-design-root.test.ts --quiet`.
