# TRDD-ADM0CHTJ per-unlock record count test
- Added `it('writes one record per unlock, none on reads')` to tests/lib/security-config-fallback-ledger.test.ts (existing test untouched).
- Run: 1 file, 2 tests pass (exit 0).
- Neuter (recordFallback emits twice): both tests fail; new test fails at first `waitFor(count === before+1)` ("expected 4 to be 3"). Restored via fastedit undo; git diff lib/security-config.ts empty; re-run green.
- tsc --noEmit exit 0 (no output); eslint --quiet exit 0.
- Measured: exactly one record per unlock, zero on 20 loadSecurityConfig reads, one more on second unlock; ledger verify ok.

## Follow-up (coordinator fix)
- New test now seeds BAD_VALUE itself (unlock, defaults, set, save) and settles once so the seed unlock's own fallback record lands before `before` is counted (first attempt without the settle failed: expected 3 to be 2). Stray blank line before the closing `})` removed.
- Whole file: 1 file, 2 passed. Solo `-t 'one record per unlock'`: 1 passed, 1 skipped. eslint --quiet exit 0; tsc exit 0.

## Review corrections round
- Seed helper `seed(sc, mutate)` (no prior unlock; lock+reset after), module-level `count`/`settle`; seed-time settle removed. Docstring states record repeats per login (accepted audit signal).
- Added tests: two bad fields (+2, paths sessionTtlDays + sudoTokenTtlSeconds), malformed section (+1, path /securityConfig/section/sessionAuth).
- Neuter a (delayed 500ms duplicate emit): all 3 tests pass the first vi.waitFor and fail the FIRST post-settle assertion (lines 100, 128, 144). Restored via fastedit undo; git diff --stat lib/ empty.
- Neuter b (section recordFallback call removed): only the section test fails, at line 142 (waitFor count, expected 5 to be 6). Restored; lib/ diff empty.
- Whole file 1 file / 4 tests pass; each new test passes alone via -t; tsc exit 0; eslint --quiet exit 0 (results below in chat summary).
