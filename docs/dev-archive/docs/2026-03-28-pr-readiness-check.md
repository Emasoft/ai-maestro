# PR Readiness Check — 2026-03-28

## yarn test

**Result: PASSED**

- Test Files: 31 passed (31)
- Tests: 893 passed (893)
- Duration: 4.92s (total 5.73s)
- No failures or errors

Last 20 lines of output:
```
✓ tests/services/agents-core-service.test.ts (75 tests) 4546ms
     ✓ hibernates an active agent  1503ms
     ✓ unpersists session after hibernate  1503ms
     ✓ attempts graceful shutdown before kill  1505ms

 Test Files  31 passed (31)
       Tests  893 passed (893)
    Start at  23:26:53
    Duration  4.92s (transform 2.10s, setup 0ms, import 3.20s, tests 8.86s, environment 2ms)

Done in 5.73s.
```

---

## yarn build

**Result: PASSED**

- Build completed successfully in 32.05s
- No errors or warnings that block the build

Last 30 lines of output (route table excerpt):
```
├ ○ /api/v1/health                                    0 B                0 B
├ ○ /api/v1/info                                      0 B                0 B
├ ƒ /api/v1/messages/[id]/read                        0 B                0 B
├ ƒ /api/v1/messages/pending                          0 B                0 B
├ ƒ /api/v1/register                                  0 B                0 B
├ ƒ /api/v1/route                                     0 B                0 B
├ ƒ /api/webhooks                                     0 B                0 B
├ ƒ /api/webhooks/[id]                                0 B                0 B
├ ƒ /api/webhooks/[id]/test                           0 B                0 B
├ ○ /companion                                        10.4 kB         149 kB
├ ○ /immersive                                        2.6 kB         93.1 kB
├ ○ /logos                                            1.34 kB        94.9 kB
├ ○ /marketplace                                      2.79 kB         109 kB
├ ○ /plugin-builder                                   8.02 kB         106 kB
├ ○ /settings                                         29.9 kB         139 kB
├ ○ /team-meeting                                     14.6 kB         183 kB
├ ○ /teams                                            10.1 kB         108 kB
├ ƒ /teams/[id]                                       8.11 kB         121 kB
├ ○ /zoom                                             6.71 kB         107 kB
└ ○ /zoom/agent                                       3.75 kB         104 kB
+ First Load JS shared by all                         88.3 kB
  ├ chunks/2117-d870246fb6adc6b9.js                   31.9 kB
  ├ chunks/fd9d1056-175135dbaad28189.js               53.7 kB
  └ other shared chunks (total)                       2.7 kB

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand

Done in 32.05s.
```

---

## Summary

| Check | Status |
|-------|--------|
| yarn test (893 tests, 31 files) | ✅ PASSED |
| yarn build | ✅ PASSED |

**PR readiness: READY** — both tests and build pass cleanly.
