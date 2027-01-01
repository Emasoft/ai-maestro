# Step 1 fix 3 — pin the real leak, close the symlink route, make the refusal visible (TRDD-18X03E6N)

Rationale (one sentence): a CLI whose start is LOCAL-scope (lexically OR by realpath under a
`.claude/local` dir) must never resolve the PROJECT corpus, and must say why it did not walk.

Review of f07c1c52f found:
1. The leak that still matters is a start under `.claude/local` with NO `.claude/local/design`
   (e.g. `repo/.claude/local/notes`): without the guard the walk reaches `repo/design`. No test pins
   it — f2/f3 reddened under the guard-off neuter only because the walk found the LOCAL corpus.
2. A symlink inside the repo pointing into `.claude/local` (`repo/shortcut -> repo/.claude/local/design/tasks`,
   start `repo/shortcut`) is not caught: the guard checks lexical ancestors only.
3. The guard returns `boundary: top` and rule cwd/not-found, so the not-found stderr line claims a
   search up to the toplevel that never ran, and `env` hides why.

## Code
- `lib/pillar/design-root.ts`:
  - Add rule value `'local-scope'` to `DesignRootRule`.
  - Guard fires when EITHER a lexical ancestor of lexStart (up to the toplevel, as now) ends in
    `/.claude/local`, OR `fs.realpathSync(lexStart) + path.sep` contains
    `path.sep + '.claude' + path.sep + 'local' + path.sep` (if realpath fails, keep the current
    lexical-only answer). Keep the WHY comment; add one line on the symlink route.
  - Guard return: `designDir = join(lexStart,'design')`; if it is a directory → rule `'cwd'`,
    boundary `top` (unchanged: a real LOCAL corpus at the start); else → rule `'local-scope'`,
    boundary `null`.
- `lib/pillar/cli.ts` and `scripts/trddgrep.mjs`: wherever the `'not-found'` stderr line is printed
  before the "no … corpus at" error, ALSO handle `'local-scope'` with the line
  `<tool>: start <cwd> is under .claude/local (LOCAL scope); no walk-up to the project design/`.
  `env` prints `corpus_rule=local-scope` for it (additive). Do not change any other output.
  Check any exhaustive switch / type narrowing on the rule still compiles.

## Tests — `tests/integration/pillar-design-root.test.ts`
- f4: `repo/design` with a card, `repo/.claude/local/` WITHOUT `design/`; start `repo/.claude/local/x`:
  `trddgrep show <project id>` → exit 2, project card id absent, stderr has the local-scope line;
  `trddgrep new --title X --task-type docs` → no new file under `repo/design` (count before/after);
  `env` → `corpus_rule=local-scope`.
- f5: `repo/design` with a card, `repo/.claude/local/design/tasks/` exists, symlink
  `repo/shortcut -> repo/.claude/local/design/tasks`; start `repo/shortcut`: project card id absent,
  `env` corpus_rule is not `walk-up` and corpus is not `repo/design`.
- Update f2 if its stderr expectation changes (its start has no design/ under it → now local-scope).
- f docstring: state it pins that the old per-ancestor skip stays removed, not the guard.
- e: add the `local-scope` value to the per-situation env assertions if e enumerates them.

## Neuters (record mutation + reddened test names, then revert)
- N11: guard condition forced false → f4 MUST redden (and f5).
- N12: drop only the realpath half of the guard → f5 must redden, f4 stay green.
- N13: return rule `'not-found'` + boundary `top` instead of `'local-scope'` → f4 must redden.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run tests/integration/pillar-design-root.test.ts` (run from the repo root as cwd is required by some tests — pass the absolute file path).
- `bash …/with-node.sh npx tsc --noEmit` and `bash …/with-node.sh npx eslint lib/pillar scripts/trddgrep.mjs tests/integration/pillar-design-root.test.ts --quiet`.
- `git -C ~/ai-maestro diff --stat` — only design-root.ts, cli.ts, trddgrep.mjs and the test file among your files.
