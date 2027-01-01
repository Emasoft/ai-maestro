# TRDD-8E6XMDEX — DeleteAgent G06b (held portfolio tokens)

## Final state (scope change applied: revoke on HARD delete only)
- lib/portfolio-store.ts: new `revokeTokensForSubjectCompensable` (after `revokeTokensFromIssuer`); reuses `PortfolioIssuerRevocation` and private `restoreIssuerTokens`. Existing functions unchanged.
- services/element-management-service.ts: `DeleteCtx.portfolioRevocation` field (~9387), init (~9413), gate G06b right after G06 (~9753-9783). Soft delete: ops line "G06b: soft delete — held portfolio tokens left dormant (TRDD-8E6XMDEX)" and return. Hard: compensable revoke, throws "G06b: portfolio token revocation failed — ..." on fault; undo restores.
- tests/unit/delete-agent-revokes-held-portfolio-tokens.test.ts (new, 5 tests, all pass). Real DeleteAgent + real portfolio store in temp FAKE_STATE; registry double restores in saveAgents and can skip the flush (real later-gate failure G08b → rollback test (c) is driven for real, HARD delete). Did not edit tests/helpers.
- Diff stat:
     lib/portfolio-store.ts                 | 25 ++++++++++++++++++++++++
     services/element-management-service.ts | 35 ++++++++++++++++++++++++++++++++++
     2 files changed, 60 insertions(+)

## Neuters (inert-but-present, hash restored 7dfc2d2a… verified after each)
- N1 (revoke line replaced by a zero-count handle): HARD red, FAULT red, ROLLBACK red (after adding an assertion that the revoke ran), SOFT and no-tokens green.
- N2 (`if (!hard)` made never-true, i.e. always revoke): SOFT red, the other 4 green.

## Checks
- tsc --noEmit: 0 lines.
- 37 test files mentioning DeleteAgent/portfolio-store, run in chunks of 8: all green except tests/integration/createagent-g06-g07-ordering.test.ts (2) and tests/integration/createagent-g08-cross-client.test.ts (4) — CreateAgent tests, first assertion e.g. createagent-g08-cross-client.test.ts:291 (nativeLine undefined). They do not touch DeleteAgent/portfolio; not confirmed against a clean baseline (no git stash allowed), likely other workers' uncommitted lib changes. A single combined run of all 37 reported "No test files found" (vitest arg-list quirk), hence chunks.

## Gates after G06b (services/element-management-service.ts, current lines)
In-sequence, all compensated, so a failure triggers G06b undo: G07 (~9782), G07c (~9817), G08 registry delete (~9844), G08b on-disk verification (readOnly, ~9860), G08c plugin uninstall (~9886; last gate).
After the sequence commits (G06b undo NOT reachable): G09 folder rm (hard+deleteFolder only, ~10040; irreversible; on failure only G08c is compensated via compensateG08c, not G06b), G10 post-condition verification (report-only, never rolls back, warns/sets incomplete), ledger emit, aid_revoke (best-effort). So hard-delete tokens stay revoked if G09 fails.

## Cemetery revive path (read-only)
app/api/agents/cemetery/route.ts POST (~line 148): the stale soft-deleted row is removed at ~line 217-227 by calling `registryDelete(oldAgent.id, true)` from lib/agent-registry DIRECTLY (best-effort try/catch), not DeleteAgent. G06b therefore does NOT run there: the old id's stored portfolio tokens stay active-status on disk with no row (dormancy no longer applies), then importAgent runs with newId: true. Not changed.
