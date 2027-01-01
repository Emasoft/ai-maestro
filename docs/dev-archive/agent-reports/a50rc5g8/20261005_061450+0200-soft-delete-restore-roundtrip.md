# Soft-delete / cemetery / restore round trip

Test: tests/integration/agent-soft-delete-restore-roundtrip.test.ts (7 tests, 7 passed; tsc --noEmit: 0 errors). Captures in /tmp/roundtrip/.

## What each step calls (all real)
- create: registry createAgent with metadata.sessionSecretHash from generateSessionSecret.
- auth: authenticateAgent("Bearer mst_...") -> findAgentBySessionSecret (skips rows with deletedAt).
- soft delete: exportAgentZip (G01c), zip written to statePath cemetery, registry deleteAgent(id,false).
- restore: mirrors app/api/agents/cemetery POST (route not driven: needs sudo token): hard-delete stale soft row, importAgent newId:true, unlink archive.

## Mocks
Only `os` (homedir -> temp dir, hostname fixed) for containment. Nothing else mocked.

## Observed
- After soft delete: archive exists, row kept with deletedAt/status deleted, old secret -> 401.
- After restore: NEW id, same name; old row gone.
- UNSAFE: the OLD session secret authenticates again, resolving to the NEW agent id. importAgent spreads the exported row (incl. metadata.sessionSecretHash) into the restored agent. Pinned in the test titled OBSERVED (UNSAFE). Not fixed (no production changes). Likely fix: strip metadata.sessionSecretHash in importAgent.

## Containment
Real ~/.aimaestro/agents and cemetery listing counts compared before/after (unchanged); positive control: registry.json exists under the temp root.

## Amendment: containment by content
- Before the amendment I had already run vitest twice (counts only); the first runs did not fingerprint content. Real registry.json mtime observed after the final run: 2026-10-05T06:15:55 (a live server also writes it; sessions.json untouched by me).
- Test now records size+sha256 of real registry.json, sessions.json and every file directly under real cemetery at module top (before any dynamic import) and asserts equality in the containment test. tests/helpers/real-state-roots.ts only compares name listings, so it was not enough.
- Final run: 7/7 passed on the first attempt with the fingerprint check (no re-run needed); tsc --noEmit 0 errors.
