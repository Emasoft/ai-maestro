# headless malformed-JSON status (TRDD-BZW1QAZ5)
- Claim CONFIRMED by test before any change: PATCH /api/agents/<uuid>/metadata with body `{not json` -> 500 (expected 400); /tmp/hl400/step1.txt.
- Fix: services/headless-router.ts global catch in handle() now maps error.status===400 to 400 'Invalid JSON body' (413 unchanged, else 500). Fixed message, request text not echoed. Stale comment at the auth/challenge wrapper (said the catch does not honour .status) shortened; wrapper itself untouched.
- Test: tests/unit/headless-agent-mutations-authorization.test.ts: drive() sends a string body raw; one new case asserts 400 and no echo of the request text, ChangeMetadata not called.
- Checks: that file 21/21; headless subset 55 files, 839 tests, all pass (/tmp/hl400/subset.txt); tsc --noEmit exit 0.
- Neuter: the pre-fix run (same test, unfixed router) is the red: 500 vs 400. No second neuter edit made, to avoid another rewrite of the 5000-line file.
- git diff --stat: router 7+/8- (net -1 line), test 13+/1-.
