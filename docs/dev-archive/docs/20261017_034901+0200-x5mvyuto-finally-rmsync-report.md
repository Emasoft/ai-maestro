# TRDD-X5MVYUTO: guard rmSync in importAgent finally

- Fix: services/agents-transfer-service.ts, rmSync wrapped in try/catch, logs '[import] could not remove extraction dir:' + errno code only.
- Test: tests/unit/agents-transfer-import-tempfile.test.ts, new it() 'keeps the early 400 result when the extraction dir cannot be removed (EPERM is logged, not thrown)'.
- Vitest (fixed): 5 tests, 5 passed, exit 0. Vitest (neuter, try/catch removed): 1 failed (the new test), 4 passed, exit 1. Lines changed by neuter: 11 (try/catch block back to a single line).
- Restore: both files cmp-IDENTICAL to scratch copies /private/tmp/claude-501/-Users-USER-ai-maestro/de6efbd3-d12f-4e03-986f-30e67de426b6/scratchpad/svc-fixed.ts and /private/tmp/claude-501/-Users-USER-ai-maestro/de6efbd3-d12f-4e03-986f-30e67de426b6/scratchpad/test-fixed.ts (taken before the neuter).
- tsc --noEmit: exit 0, 0 output lines. eslint --quiet on both files: exit 0, 0 output lines.
- Note: first restore duplicated the comment block; removed, then cmp-verified.
