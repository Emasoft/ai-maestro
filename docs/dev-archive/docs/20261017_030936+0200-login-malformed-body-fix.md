# TRDD-X5MVYUTO G-B1 login malformed body
- Route: app/api/auth/login/route.ts: request.json() in inner try/catch -> 400 'Invalid JSON body', logs nothing (diff +8/-1).
- Test: tests/unit/auth-login-malformed-body.test.ts (3 it). V8 quotes only a short window of the body, so test b asserts an 8-char run of the fake secret is absent (full-secret check would pass vacuously; first neuter run showed that).
- Neuter (original route, 9 lines changed): red = "an unparseable body returns 400 ..." and "never writes any part of it to the console"; positive control green. Restored (cmp vs fixed copy OK, git diff --stat 8+/1-).
- vitest 2 files / 8 tests exit 0; tsc exit 0 (0 lines); eslint --quiet exit 0.
- git status: route + new test only from me; CLAUDE.md, lib/redact-secrets.mjs, server.mjs, tests/unit/redact-secrets.test.ts were modified by others (not touched).
- Note: first fastedit attempts on the route were refused/mangled (one wiped POST, undone via fastedit undo, verified no diff); final edit used full-function snippet via @file.
