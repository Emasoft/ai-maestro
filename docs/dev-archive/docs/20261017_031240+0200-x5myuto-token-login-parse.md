# TRDD-X5MVYUTO token + login malformed body
- Token route: body parse moved into own try/catch -> 400 {error:'invalid_request', message:'Request body must be valid JSON'}, after rate-limit check; body typed inline. fastedit refused (keep-marker placement), used Edit tool.
- New tests/unit/auth-token-malformed-body.test.ts (2 tests: 400 envelope; console error/warn/log not called). Login test: zero-call assertions added before fragment assertions + comment.
- Neuter i (unguarded token parse, 9 diff lines): both new tests fail (500!=400; console.error called 1x).
- Neuter ii (unguarded login parse, 6 diff lines): login tests 'returns 400' and 'never writes' fail; in the latter the zero-call assertion failed first ("error" called 1 times).
- Restored, cmp OK vs /tmp copies.
- Checks: vitest 4 files/17 tests pass (exit 0); tsc exit 0 (0 lines); eslint --quiet exit 0.
