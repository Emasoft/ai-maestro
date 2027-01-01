# Portfolio route over an unreadable file (TRDD-8E6XMDEX item 3)

Route: app/api/agents/[id]/portfolio/route.ts. Added `portfolioUnreadableResponse(id)` (uses `portfolioStoreFault`) and called it before `loadPortfolio` in GET and in DELETE. Answer: 500, error `portfolio_unreadable`, message names `<id>.json` only. Store not touched.

Note: in GET the active-tokens read follows the loadPortfolio read, so one guard covers both; the findActiveTokens site cannot be reached independently with the real store (the owner-path test is named for it but exercises the same guard).

Test: tests/unit/portfolio-route-corrupt-file.test.ts (real store, homedir redirected, auth/ledger/sign stubbed): 3 fault tests (GET subject, GET owner wrong-shape, DELETE) + 2 controls (missing, healthy). Asserts status, error, message, no home path, no dir, no content marker.

Results: new + store-fault + no-sudo + authorization-coverage files pass (3+3 files green, 26 and 25 tests); tsc --noEmit 0 lines.
Neuter (original route restored): red = the 3 fault tests (GET subject, GET owner, DELETE); controls stayed green. Fixed route restored, cmp equal to /tmp/prc/route.fixed.ts.
