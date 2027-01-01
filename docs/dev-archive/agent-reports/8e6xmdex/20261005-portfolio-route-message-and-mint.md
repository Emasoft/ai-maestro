# Portfolio route: message wording, non-corruption throws, POST mint (TRDD-8E6XMDEX)

Files: app/api/agents/[id]/portfolio/route.ts, tests/unit/portfolio-route-corrupt-file.test.ts (nothing else written).

1. tryLoadPortfolio: in the catch, `portfolioStoreFault(subject) === null` => rethrow (route generic 500, body
   "Internal server error", error only console.error'd, no message/path leaked); else null. Healthy path: one read.
   Authorization ordering untouched. Message now: "...is unreadable: it exists but could not be parsed. Inspect and
   repair it; remove it only if it cannot be repaired (removal discards every token in it)."
   Note: the store's unsafe-id throw is also a store fault, so it still answers portfolio_unreadable (existing test
   pins that; unchanged behaviour).
2. POST: pre-check kept; `await issueToken(token)` wrapped: store fault => portfolio_unreadable, else rethrow.
   Comment above tryLoadPortfolio corrected (GET/DELETE one read; POST two reads).
3. canIssue / mint guard (lib/portfolio-issue-guard.ts) read the registry and team-registry (loadTeams), never a
   portfolio file; no corrupt-file swallowing there. No change, nothing to report.

Tests (3 new it(), 13 total in file): message wording; non-corruption throw (fs.existsSync throws once) => generic 500,
no "remove", no leaked text; POST corrupt between pre-check and mint (signPortfolioToken mock corrupts the file).
Updated existing: expectUnreadable regex /repair or remove/ -> /Inspect and repair it/ (only wording change).

Neuters (copies in /tmp/prc3/, restored via fastedit join, cmp ok both times):
 A catch treats every throw as corrupt -> red: "a non-corruption throw from the load over a healthy file is a generic 500..."
 B mint wrap removed -> red: "POST where the file becomes corrupt between the pre-check and the mint answers portfolio_unreadable"

Checks: portfolio vitest sweep 25 files / 399 tests passed; tsc --noEmit 0 lines.
Cosmetic: a blank line now sits between the comment block and tryLoadPortfolio (from the symbol edit).
