# Strict reader for isSoftDeletedAgent (TRDD-8E6XMDEX)

## Files changed
- lib/agent-registry.ts: new exported sync `loadAgentsStrict()` (after loadAgents). loadAgents untouched.
- lib/agent-auth.ts: isSoftDeletedAgent now `Boolean(loadAgentsStrict().find(a => a.id === agentId)?.deletedAt)` (same id match as getAgent(id,true)); comment fixed; function EXPORTED (test seam, comment says so); import added.
- tests/unit/soft-deleted-check-fails-closed-on-unreadable-registry.test.ts (new, 8 tests, real registry on temp HOME).
- Mock fixes (mocks of @/lib/agent-registry lacked the new export, so the catch denied everything): tests/authorization.test.ts (mockLoadAgentsStrict, throws in the throw test), tests/unit/soft-deleted-agent-credentials.test.ts, tests/agent-auth.test.ts, tests/agent-auth-spend-gate.test.ts, tests/governance/r20-marketplace-governance.test.ts, tests/helpers/drive-delete-agent.ts (one added line each).

## Strict reader behaviour
missing file -> []; exists but unreadable / bad JSON / non-array -> throws Error naming the registry file.
Cache: uses `_cachedAgents` only when statSync mtime === `_cachedMtimeMs` (cache is set only after a successful array parse); never writes it. A corrupt rewrite changes mtime -> cache miss -> read -> throw (no stale rows); a later valid rewrite changes mtime again -> reads fine (no permanent throw). Pinned by the test "corrupt after a good read never serves stale cached rows, and recovers once rewritten valid". Residual: a rewrite landing in the same mtime ms as the cached read would serve the cache (same limit as loadAgents).

## Non-array writers
Only `saveAgents` (lib/agent-registry.ts) writes registry.json (REGISTRY_FILE is not exported); it JSON.stringifies an `Agent[]`. agent-teardown/ledger-emit only mention the path as a ledger label. So no in-repo code writes a non-array; a non-array arises only from manual edit/external corruption. Strict reader throws on it; loadAgents still returns [] (tested).

## Owner/cookie path
authenticateAgent(null,null, `aim_session=<real createSession token>`) with a corrupt registry returns no error (test passes, real session-auth, no simulation). The cookie branch returns before any isSoftDeletedAgent call.

## Performance
Warm cache: 0.0047 ms/call; forced re-read each call (50 rows, includes utimes): 0.048 ms/call. Far below 1 ms; reuses existing mtime cache, no new cache.

## Checks
- tsc --noEmit: 0 lines.
- Target set (new file + soft-deleted-agent-credentials + authorization + portfolio-token-real-registry + agent-soft-delete-restore-roundtrip): 5 files, 178 tests pass.
- Neuter (isSoftDeletedAgent back to getAgentRecord): red = "corrupt JSON: strict reader throws and the check refuses (true)", "JSON object instead of an array: ...", "corrupt after a good read never serves stale cached rows, and recovers once rewritten valid". Restored (cmp identical).
- Wider run of all 121 test files that vi.mock agent-registry: 117 pass; 4 files / 8 tests fail (createagent-g05c-gitignore, createagent-g08-cross-client, createagent-g11-r17-core, assistant-fs-containment). Same 8 fail with the auth change neutered to the lenient reader, and none mention loadAgentsStrict; not caused by this change (HEAD itself not run: no git writes allowed). Unverified: whether they fail at pristine HEAD.
- Real state: ledger count of the 3333... id = 4 before and after. registry.json mtime moved 1791177389 -> 1791177520 during my session; my tests only touch a temp HOME, so that is the live server (not verified beyond that).
- A scratch timing test was moved to /tmp/aim-moved/. No git writes.
## Tools
tldr, fastedit (edit --after / --replace; create --force from /tmp copies for the others), vitest, tsc.
