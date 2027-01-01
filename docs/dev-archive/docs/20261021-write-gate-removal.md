# Write-gate removal (TRDD-7KY62GNB ruling 1)

Changed: lib/pillar/cli.ts (gate + checkoutRoot param removed, WHY comment), scripts/trddgrep.mjs, prrdgrep.mjs, specgrep.mjs (gate/REPO_ROOT removed), scripts/pillar-cli comment, comments in lib/pillar/edit-guard.ts and trdd-candidate.ts, rules/aimaestro/aimaestro-pillar-cli-usage.md (one historical line).
Retired (moved, not deleted): tests_dev/retired/write-gate.ts.retired, tests_dev/retired/pillar-write-gate.test.ts.retired.
Tests: pillar-lint.test.ts (runPillarCli signature); pillar-cli-e2e 30/31 converted + new 32 (no --design-dir, cwd = foreign project root); pillar-cli-install Test B converted; ALLOW env dropped in move-sets-approved, archived-immutability, archived-correction (+ comment fixes in trdd-archived-correction, trdd-candidate). All spawn envs delete AIM_PILLAR_ALLOW_WRITE.

## git-identity.ts (KEPT, orchestrator decides)
Symbols: gitCommonDirFor(dir), interface GitIdentity, resolveGitIdentity(checkoutRoot, cwd). Remaining callers: none outside the file. Its header still describes the write gate.

## Checks
Green run: tsc exit 0, eslint exit 0, targeted vitest exit 0 (Test Files 8 passed (8), Tests 133 passed).
Neuter run (gate + write-gate.ts restored in scripts/trddgrep.mjs, then undone exactly): 4 red - e2e 30, e2e 31, e2e 32, pillar-cli-install Test B. Green run above is post-undo.
Full `yarn test`: NOT run.
Live probe via scripts/pillar-cli as trddgrep from /tmp/wg-probe, no --design-dir: `new` and `set <id> priority 2` exit 0, file changed. Probe removed.
