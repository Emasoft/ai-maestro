# TRDD-8E6XMDEX: portfolio store, a corrupt file is a fault (worker report)

Files changed: lib/portfolio-store.ts, new tests/unit/portfolio-store-corrupt-file-is-a-fault.test.ts. No git writes.

## Change
- loadPortfolio (lib/portfolio-store.ts): missing file still = empty. Unreadable / unparseable / not `{tokens: [records with string token_id]}` THROWS `[portfolio-store] <basename> exists but ... (<code|ErrorName>)` (no file content). 0-byte: writer is writeFileSync(tmp)+renameSync (savePortfolio), so never leaves 0 bytes at the final path; JSON.parse('') throws anyway, so it is a fault.
- Cache on throw: the subject's entry is DELETED and the index rebuilt (dropCacheEntry), so a stale entry cannot keep serving tokens via getTokenById from a file now bad; nothing is cached for the fault, so repairing the file is seen on the next call.
- Read/validation paths catch and honour nothing: findActiveTokens -> [], findTokenAnywhere -> undefined; one console.error per key per 5s window (logReadFault; orchestrator item 1).
- New export `portfolioStoreFault(agentId): string | null` (item 2). `_resetPortfolioCacheForTests` also clears the log throttle.

## Callers of loadPortfolio inside the file, and what a throw becomes
issueToken, setLedgerSeq (via loadPortfolioForToken/findSubjectOf, loadPortfolio), consumeToken, revokeToken, revokeTokensForSubject, revokeTokensForSubjectCompensable, revokeTokensFromIssuerCompensable (+ revokeTokensFromIssuer), restoreIssuerTokens, revokeMandatesForTeam, cleanupExpiredPortfolioTokens, findSubjectOf: throw propagates out of withLock, nothing written (save is only reached after load) -> promise rejects. Item 3: all ten public mutators proven by one test (throw + bytes unchanged). savePortfolio/replaceAllPortfolios do not load: replaceAllPortfolios (R33 recovery) intentionally overwrites a corrupt file (that is its purpose); not changed.
Note: any scan over listSubjectIds (issuer sweep, team sweep, cleanup, findSubjectOf slow path) aborts on the FIRST corrupt file in the directory, so one bad subject file blocks those sweeps for all subjects (and consumeToken/revokeToken/setLedgerSeq for a token not in the index). Intended fail-closed, but note the blast radius.

## External callers
- findActiveTokens: lib/portfolio-check.ts:316, lib/sudo-guard.ts:629, app/api/agents/[id]/portfolio/route.ts:247 -> [] (no token honoured), never throws.
- findTokenAnywhere: [REDACTED] -> undefined, so the verifier says "No such token" (reads as not-real; the log line carries the fault).
- loadPortfolio direct: portfolio/route.ts:237 (GET list), :291 (DELETE), verify/route.ts:64: each inside try/catch -> now 500 "Internal server error" (was: empty list / 404). OPEN follow-up (route out of my write set): GET list at :237 would show the owner a 500, not the fault; :247 `active` list is [] if reached. Use portfolioStoreFault to show the fault there; the DELETE (:291) and verify (:64) would answer 500 rather than 404 "not found".
- getTokenById: services/element-management-service.ts:11331, services/teams-service.ts:564 (inside try; consumeToken throws -> existing non-fatal catch logs, approval stays usable once more), routes :292/:65 (after loadPortfolio, see above). Not itself throwing.
- issueToken/setLedgerSeq/revokeToken: lib/trdd-approval-token.ts:117/126/129, portfolio route.ts:184/191/196/305 -> rejected promise (route 500).
- revokeTokensFromIssuerCompensable: element-management-service.ts:3594 (G14e); revokeTokensForSubjectCompensable: :9773 (G06b, throws -> "G06b: portfolio token revocation failed", whole delete rolls back); replaceAllPortfolios: lib/portfolio-ledger.ts:213.
- revokeTokensForSubject, revokeTokensFromIssuer, revokeMandatesForTeam, cleanupExpiredPortfolioTokens: no external caller found.

## Item 4: does hard delete remove the portfolio file?
No. grep of lib/ services/ app/ finds nothing that unlinks or removes `agents/portfolios/<id>.json` (agent-teardown.ts has no portfolio reference at all). So G06b (element-management-service.ts:9772-9776) is the only revocation, and a corrupt file now BLOCKS that agent's HARD delete (rolled back) until the owner repairs or removes the file (missing = empty). Soft delete is unaffected (G06b returns early at ~:9768).

## Checks
- tsc --noEmit: 0 lines. Output files in /tmp/pfc/.
- New test: 13/13. Neuter (restore lenient branches, written via fastedit): 11 red, 2 green = the two positive controls (missing-file, valid-file); restored, cmp and shasum identical (1ca47bfe...).
- vitest on new test + delete-agent-revokes-held-portfolio-tokens + portfolio-token-soft-deleted-holder + all other tests mentioning portfolio-store/portfolio-check (15 files; excluded headless-strict-route-authz-coverage, other worker's modified file): 310/310 pass.
- Not run: whole suite. Not verified: the stale doc comment above loadPortfolio ("never throws on a missing file") is still literally true; left.
