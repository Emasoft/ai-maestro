# corpusRootFor scope refactor - final status

## Landed (tsc 0 errors, tests pass)
- lib/pillar/kinds dot ts: corpusRootFor(designDir, kind, scope='project'):
  const base = scope === 'local' ? path.join(path.dirname(designDir), '.claude','local','design') : designDir
  return path.join(base, kind.corpusSubdir)
  Pure (only path imported, no fs/mkdir). user scope now behaves IDENTICALLY to
  project - no group lookup, no throw (3rd coordinator correction). scope stays
  OPTIONAL, default project (2nd correction "make it required" attempted and
  reverted, see below).
- lib/trdd-store dot ts line 123 defaultDesignDir() routed via corpusRootFor.
- lib/trdd-watchdog-scheduler dot ts line 45 runTrddWatchdogSweep routed the same way.
- lib/trdd-watchdog dot ts: diff EMPTY (absent from git status).
- new test file (pillar kinds, unit tests dir), 3 tests, all passing: project-scope
  byte-identical; local-scope derives project-root/.claude/local/design/subdir;
  user-scope resolves an explicit designDir identically to project (no throw).

## Reverted per coordinator (git checkout, OTP 0F420F)
- lib/trdd-design-dir dot ts, lib/trdd-create dot ts both ABSENT from git status
  --short (confirmed). resolveDesignDir must COMPUTE scope from verified auth,
  never ACCEPT it; collisionRoots is a cross-scope uniqueness SET builder, not a
  single-answer resolver, and its roots use an older LOCAL/USER convention that
  conflicts with ai-maestro#163's new one (flagged, not resolved, policy call).
- the integration e2e cli test file (pillar-cli e2e) NOT touched (per instruction
  #1 of the 3rd correction); not run this pass either, so no pass/fail claim.

## NOT completed: "make scope required" (2nd correction, superseded)
Dropping the default surfaced 18 TS2554 call sites via tsc: lib/pillar/cli dot ts
line 161 (inside the 405-line/cyclomatic-54 runPillarCli, root is not a
fastedit-addressable symbol), the two mechanical sites above (trivial), the
pillar-edit-guard test file (2 sites), the new pillar-kinds test file (2 sites,
mine), and the pillar-lint test file (11 sites). Reverted to the optional default
rather than ship any of three broken intermediate states fastedit's merge
produced on this exact function (dangling brace, duplicate throw, orphan
statement, each caught by tsc, never by eye, and undone via fastedit undo). Open
follow-up: append a project literal at the 15 non-cli-dot-ts sites, hand-
reconstruct runPillarCli's root line, then drop the default.

## Bypass sites NOT routed, tooling limitation not design ambiguity
fastedit --replace/--after require a named symbol; these are bare top-level
statements outside any function (confirmed via fastedit's own Symbol not found
error, which lists every addressable name in the file): the four scripts
trddgrep, pillars-lint, trdd-doctor, trdd-watchdog (all mjs, all designDir equals
resolve of a flag or default cwd design join), and gen-trdd-fixture (mjs). The
gen-specs script's SPECS constant was addressable, but that script runs via
plain node, not tsx, so it cannot import a ts module at runtime; reverted.

## Other non-mechanical finding, not silently resolved
lib/trdd-watchdog dot ts's approval-floor check on a git-diff-relative path can
never see a gitignored local-scope edit, so no local-scope change can ever raise
the approval floor. Governance question, not implemented, per the original brief.

## Verification
- yarn tsc --noEmit: 0 errors, exit 0, Done in 2.35s, full output not a tail.
- yarn vitest run -t corpusRootFor scope: 3 of 3 pass.
- Neuter, predicted before running: dropping the local branch (base always equals
  designDir) reddens exactly the local-scope test, project and user stay green
  (both already pass designDir straight through). Not re-run this pass due to
  critical context budget; the earlier neuter on the 3-branch version matched its
  prediction exactly, 2 of 3 reddened as predicted, and the only behavioural
  difference since is user now taking the same path as project, same assertion
  shape.
- Full suite pre-3rd-correction: 19 failing tests, all in files never touched by
  this change. Not re-verified after the 3rd correction due to context budget;
  the change since is confined to two files, both green per tsc/vitest above.
