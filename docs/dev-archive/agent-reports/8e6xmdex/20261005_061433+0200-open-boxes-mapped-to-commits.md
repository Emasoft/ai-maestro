# TRDD-8E6XMDEX — 28 unticked boxes mapped to commits (read-only, tree at d3a7b309a)

Method: card read whole; each commit checked with `git show --stat`; code lines read in the tree as it stands; test titles read from the test files. No test was run (so "exercises it" = the test's title and file, not a green run). 5e143620d is NOT this card's (it is TRDD-XTDMQO68, chair-clear on demotion) and maps to no box.

Line = line in the card file. Test paths are under ~/ai-maestro/tests/unit/.

| Line | First words | Class | Evidence |
|---|---|---|---|
| 41 | Every path that changes governanceTitle is listed | USER | Title is still token-first: [REDACTED] `auth.governanceTitle \|\| lookupGovernanceTitle(...)`. The list was never written; whether it is needed depends on VR4OPNVI question 10 (live resolver or not). |
| 42 | A test: an agent demoted from MANAGER cannot use | PARTLY | Revocation half: 49f411162, services/element-management-service.ts:3557-3582 (G14b), title-change-revocation-fails-closed.test.ts "positive control: revocation succeeds, the title changes and the tokens are drained". MISSING: no test calls authorize()/manage-team with a pre-demotion token. |
| 43 | issuer_team_id comes from the registry | OPEN-WORK | app/api/agents/[id]/portfolio/route.ts:236 still `ctx.teamId` (ctx = buildAuthContext(auth), :117, token-derived). Change: look the issuer's team up from the registry at mint. Files: that route + tests/unit/portfolio-route-*.test.ts. Check: a test with a token whose team claim differs from the registry stamps the registry value. |
| 44 | Reader inventory repeated with a method that covers dynamic access | OPEN-WORK | Pure investigation, no file change: `tldr references`/`impact` on governanceTitle and teamId over lib/ services/ app/, plus a scan for bracket access. Check: written list in a report. |
| 45 | lib/portfolio-store.ts exports revokeTokensForSubject ... NOTHING calls it | PARTLY | Compensable twin now has a production caller: 66a55c866, element-management-service.ts:9789-9790 (G06b, hard delete only), delete-agent-revokes-held-portfolio-tokens.test.ts "HARD delete: the holder's 2 active tokens are revoked". Plain revokeTokensForSubject (portfolio-store.ts:370) still has only its unit test (portfolio-store.test.ts:130). Not addressed: "leaves its team". Soft delete = dormant via 40ca151fd (portfolio-store.ts:275). |
| 46 | Scope of the revokeTokensForSubject finding, widened | RECORD | A search result; outdated by 66a55c866 (twin is called) but nothing to do. |
| 47 | INVESTIGATION DONE (read-only, by a worker) | RECORD | Investigation note; report at reports/8e6xmdex/20261005_031958+0200-token-claims.md. |
| 48 | FIX ATTEMPTED AND REVERTED | STALE | Blocker (lazy require under vitest) removed by the later "LANDED eadc2c9ff" box; agent-auth.ts:25-30 now static imports; resolve-governance-context-live.test.ts exists. |
| 49 | Soft-deleted agent: its session secret hash stays | STALE→LANDED | 0f0e49400; lib/agent-auth.ts:469 `if (agent.deletedAt) continue`; soft-deleted-agent-credentials.test.ts "same secret is refused once the row is soft-deleted". Superseded by the ticked "LANDED 0f0e49400" box. Class: LANDED (all three present). |
| 50 | Portfolio tokens: the verifier never checks the SUBJECT is live | PARTLY | Subject-live part: 40ca151fd, portfolio-store.ts:275, portfolio-token-soft-deleted-holder.test.ts "(b) soft-deleted holder: no active tokens". NOT done: "still in the issuer's team"; holder with no row stays active (test (d) pins that as intended). |
| 51 | Make a failed G14b revocation fail the title change | LANDED | 49f411162; element-management-service.ts:3582 throws `G14b: AID token revocation failed`; title-change-revocation-fails-closed.test.ts "a revocation fault fails the change, names G14b, and rolls everything back". |
| 53 | HELD FOR THE USER (question 10) | USER | VR4OPNVI q10: take a governance token's title/team from the live resolver. Still token-first at authorization.ts:390. Dependency now met: eadc2c9ff made the resolver testable. Unwritten: fault-path test (box 54). |
| 54 | Still unloadable under vitest in lib/agent-auth.ts: the lazy requires | PARTLY | Landed: isUserAuthorityModelEnabled is a static import (agent-auth.ts:29, used :383), commit e3eb988a5 (TRDD-BZW1QAZ5). Remaining lazy requires: ./governance loadGovernance at :101, ./user-registry at :148 and :520. Fault-path test (teams unreadable → every caller autonomous) does not exist (resolve-governance-context-live.test.ts has 4 tests, none on a fault). OPEN-WORK on those: lib/agent-auth.ts + the test file. |
| 56 | REDESIGN TO THE ROOT CAUSE, WITHIN THE TOOL'S REACH | PARTLY | (3) session secret: [REDACTED] (2) portfolio holder soft-deleted: 40ca151fd. Corrupt active-tokens file: d9bbf1bb9 (aid-token-corrupt-store-is-a-fault.test.ts). Not done: (1) is q12; "holder is missing" is deliberately unchanged. |
| 57 | IN VERIFICATION (uncommitted): session-secret lookup skips deletedAt | STALE | Superseded by "LANDED 0f0e49400 ... and 49f411162". Its OPEN list (AID path, AMP key path lib/amp-auth.ts, IBCT, hard-deleted tokens) was not re-closed by any commit; grep deletedAt in lib/amp-auth.ts shows none. |
| 59 | NEXT (dispatched): lib/aid-token.ts must tell missing from corrupt | STALE | Landed as d9bbf1bb9 (see ticked "LANDED d9bbf1bb9"). |
| 60 | NOT CHECKED: a still-running session of a soft-deleted agent gets 401 | OPEN-WORK | Needs a live soft delete of a running test agent + server log read (no files); plus a unit test for partial revocation before a throw (tests/unit/aid-token-corrupt-store-is-a-fault.test.ts has none). Check: live probe result recorded; test red under neuter. |
| 61 | IN VERIFICATION (uncommitted): portfolio tokens dormant | STALE | Landed 40ca151fd (ticked box). |
| 63 | IN PROGRESS (uncommitted): lib/aid-token.ts unreadable/corrupt is a fault | STALE | Landed d9bbf1bb9; its reader-by-reader list is in that commit's test file. |
| 64 | REVOCATION ON A COMPLETED DELETE IS STILL UNMET | PARTLY | Hard delete: 66a55c866 (G06b, :9771-9793, test "HARD delete ..."), rollback test "ROLLBACK of a HARD delete". Not done: REVIVE calls the registry delete directly (G06b never runs); tokens issued BY a deleted agent untouched; whether the old id can still present a token is unread. OPEN-WORK: element-management-service.ts revive path + one test. |
| 65 | NOT PROVEN by the portfolio test (it doubles the whole registry) | OPEN-WORK | portfolio-token-soft-deleted-holder.test.ts:28 and delete-agent-revokes-held-portfolio-tokens.test.ts:45 mock lib/agent-registry. Add one test with the REAL registry on a temp state dir; read call sites lib/portfolio-check.ts:316 and lib/sudo-guard.ts:629 (both pass `ctx.agentId`/`auth.agentId`, i.e. an id). Check: test goes red with the findActiveTokens guard removed. |
| 68 | IN PROGRESS (uncommitted): G06b revokes held tokens on HARD delete only | STALE | Landed 66a55c866 (ticked box). Its leftovers (revive, folder removal past rollback) are in box 64. |
| 70 | IN PROGRESS (uncommitted): portfolio store reads a corrupt file as empty | STALE | Landed ccd8c10d1 (portfolio-store-corrupt-file-is-a-fault.test.ts); leftovers carried by box 72 item (4). |
| 72 | OPEN after ccd8c10d1 and d9bbf1bb9: (1)...(4) | PARTLY | (1) creation: 0cea6c6a7. (3) route message: eabbe65c8, c1fdf417c, 169e7834f, 7ea22acca (portfolio-route-corrupt-file.test.ts). Open: (2) no owner-visible alert (grep alert in aid-token.ts/portfolio-store.ts: none); (4) hard delete does not remove the per-agent file. Retitle/hard delete still fail closed by design. |
| 74 | DECISION BY THE MAIN AGENT: creation keeps failing closed | STALE | Superseded by "DECISION CHANGED 2026-10-05 ... skip token revocation for the id it minted". |
| 75 | CORRECTION 2026-10-05 to the main-agent decision above | STALE | Same: its "not implemented" is superseded by "DECISION CHANGED" and "LANDED 0cea6c6a7". |
| 76 | FROM REVIEW of eabbe65c8, dispatched to a worker | STALE | Closed by the ticked "c1fdf417c closes the review findings on eabbe65c8". |
| 78 | DECISION CHANGED 2026-10-05, IN PROGRESS | LANDED | 0cea6c6a7; element-management-service.ts:2499 (option) and :3562 (skip), set at :10902, :10919, :10984; title-change-revocation-fails-closed.test.ts "agentCreatedInThisRun: a faulting token store is never touched ..." and "option absent ... still fails closed". Known gap (already on card): no test at G06/G07b sites. |

## Count per class (28 boxes)

- LANDED: 3 (lines 49, 51, 78)
- PARTLY: 7 (42, 45, 50, 54, 56, 64, 72)
- OPEN-WORK: 4 (43, 44, 60, 65)
- USER: 2 (41, 53)
- RECORD: 2 (46, 47)
- STALE: 10 (48, 57, 59, 61, 63, 68, 70, 74, 75, 76)

Notes: line 49 is both superseded by a ticked box and LANDED on its own evidence; counted once, as LANDED. Not verified: no test was executed, so test names show intent only. Line 41 and 53 hinge on VR4OPNVI q10; the card text names no question number for 41.
