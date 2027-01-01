# TRDD-X5MVYUTO: destroy read stream on write error

## Done
- services/agents-transfer-service.ts extractZip: the write-stream error handler now calls readStream.destroy() before fail(e), with a WHY comment citing TRDD-X5MVYUTO and the yauzl RefUnrefFilter reason. Applied with the Edit tool after fastedit refused the edit (model chunk check failed, file unchanged).

## Test change: NOT kept
- Attempted: spy on Readable.prototype.pipe to capture the read stream and assert destroyed === true in the in-loop write-error test.
- Neuter (readStream.destroy() removed): vitest still 4 of 4 passed. The assertion does not discriminate, so the test change was reverted. Cause not established; destroyed is already true without the call. Not investigated further.
- Consequence: the service fix has no test that goes red without it.

## Checks (after revert)
- vitest tests/unit/agents-transfer-import-tempfile.test.ts: 4 passed of 4 (1 file).
- tsc --noEmit: exit 0.
- eslint on both files with --quiet: exit 0.
- git status --short: M CLAUDE.md (pre-existing, not touched); M services/agents-transfer-service.ts. Test file matches the original.

## Not done
- No commit, build, or restart.
- The TRDD premise (fd stays open) is taken from the yauzl source per the parent; not reproduced here.
