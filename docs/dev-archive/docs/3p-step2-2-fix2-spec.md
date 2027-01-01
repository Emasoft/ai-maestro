# Step 2.2 fix 2 — a relative XDG_CACHE_HOME is treated as unset (TRDD-7KY62GNB)

Rationale (one sentence): the XDG Base Directory spec says a relative XDG_CACHE_HOME is invalid and
must be ignored, and honouring it would give one corpus a different index folder per cwd.

Files you own: `~/ai-maestro/lib/pillar/state-dir.ts`,
`~/ai-maestro/tests/unit/pillar-state-dir.test.ts`. Nothing else.

## Code — state-dir.ts, `pillarIndexDir()`
- Replace `const cacheRoot = env.XDG_CACHE_HOME || path.join(home, '.cache')` so that a value that
  is empty OR not absolute (`path.isAbsolute` false) falls back to `path.join(home, '.cache')`.
  Do NOT throw here (unlike the two index-dir overrides): the XDG spec says ignore, and the
  variable is set by the desktop, not by the user for this tool.
- One WHY comment citing the XDG spec rule ("all paths ... must be absolute; a relative path
  should be considered invalid and ignored").

## Tests — pillar-state-dir.test.ts
- Add: `XDG_CACHE_HOME: 'rel/x'` (with no ~/.aimaestro in the fake home, no overrides) resolves
  to `<home>/.cache/3-pillars/pillar-index`. Assert the exact path.
- In the existing subprocess test, add a one-line comment: the child inherits vitest's Node
  (`process.execPath`), not `scripts/pin-node.sh`.

## Neuter (record exact mutation + reddened test names, then revert)
- N1: remove the `isAbsolute` check → the new test must redden (and only it).

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-state-dir.test.ts` — read the test count.
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/lib/pillar/state-dir.ts ~/ai-maestro/tests/unit/pillar-state-dir.test.ts --quiet`
