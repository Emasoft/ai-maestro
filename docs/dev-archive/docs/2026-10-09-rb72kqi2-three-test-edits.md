# RB72KQI2 — three test-file edits, 2026-10-09

## Edits applied (all via fastedit)

1. tests/unit/team-slot-liveness-default-path.test.ts
   - hoisted block: added `const realHome = process.env.HOME` BEFORE `process.env.HOME = fakeHome`;
     destructure and return now carry `realHome`.
   - afterAll: restores HOME (delete when undefined, else assign realHome) before `fs.rmSync(fakeHome, ...)`.

2. tests/unit/fleet-model-fallback-leg.test.ts (tick(), after L68 findTeamSlots line)
3. tests/unit/fleet-askuser-autoanswer.test.ts (tick(), after L265 findTeamSlots line)
   Both: inserted the identical RB72KQI2 two-line comment + `runContinuity: async () => ({ scanned: 0, fired: [], skipped: [] }),` stub.

## Verification

| check | result |
|---|---|
| `bash scripts/with-node.sh npx tsc --noEmit` | exit 0, no output |
| `bash scripts/with-node.sh npx vitest run <the 3 files>` | exit 0 — Test Files 3 passed (3), Tests 33 passed (33) |
| git diff of each file | shows exactly the intended lines, nothing else |

## Notes

- fastedit `--insert-after` inserts without replacing the anchor line, so the hoisted destructure/return
  were done as insert + delete-old-line; intermediate states briefly carried duplicate lines; final state
  verified by tldr read and git diff — exactly one of each line, byte-exact per spec.
- fastedit diff shows "No backup recorded" for the first file (line-range deletes reset the backup chain);
  `git diff` used as the byte-exact confirmation instead.
- Nothing committed, per instructions.
