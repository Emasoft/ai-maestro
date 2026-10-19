---
trdd-id: 0SRD09AX
title: Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)
column: testing
status: tasked
created: 2026-10-17T16:14:26+0200
updated: 2026-10-20T01:10:57+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T16:14:26+0200
implementation-commits: [9d3c4aff1, 0756dec87]
---

# Headless deleteAgent on the session route skips the DeleteAgent pipeline (API2-CRIT-02)

Found while measuring TRDD-FUAK2C18 (report reports/trdd-fuak2c18/20261017_161229+0200-measure.md). On DELETE /api/agents/[id]/session?deleteAgent=true, full mode runs requireSudoToken and then the DeleteAgent all-in-one pipeline (its own governance gates: team, self, folder and archive rules, owner sudo). Headless runs the central strict gate (delete-session) and then the service's Gate 0 with authorize('delete-agent') and a plain deleteAgent(), skipping the pipeline: the bypass the full-mode route itself documents as API2-CRIT-02 (route.ts ~189-200). Likely a DECISION divergence (inferred, not run) for callers that delete-session allows but the pipeline refuses, e.g. an own-team chief of staff, the agent itself, or the owner without a sudo token; and a correctness gap (no archive, no rollback). The parity test (tests/unit/headless-fullmode-strict-parity.test.ts) never drives this query. Plan: measure read-only which callers headless lets through that full mode refuses; if confirmed, delegate ?deleteAgent=true in headless to the full-mode handler, the pattern already used for hard DELETE /api/agents/[id]; add parity rows for it.

## Approval log

- 2026-10-17T16:14:26+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T16:34:08+0200 — column → testing. fix landed 9d3c4aff1; full suite and archive-content question open

## Measurement

- 2026-10-17 MEASURED (report reports/trdd-0srd09ax/20261017_161801+0200-measure.md, worker-run in a scratch copy): CONFIRMED and worse than inferred. Headless DELETE /api/agents/[id]/session?deleteAgent=true runs a plain HARD delete (deleteAgent(agentId, true)) for the owner WITHOUT sudo, for a MANAGER, and for an own-team CHIEF-OF-STAFF; full mode refuses all three. Self and MEMBER are refused in both. delegateNextRoute already serves hard DELETE /api/agents/[id] and fits this branch. Per the owner ruling recorded on TRDD-OCVO05B4 (maximum strictness), delegating to the full-mode handler is right even though it makes headless owner deletes on this path need a sudo token, which headless cannot yet mint: that availability gap is OCVO05B4's to close, and the security hole is closed first.

## Acceptance

- [x] Hole measured: headless hard-deleted for MANAGER, own-team COS and owner without sudo where full mode refuses (reports/trdd-0srd09ax/20261017_161801+0200-measure.md).
- [x] Delegation landed: ?deleteAgent=true goes to the full-mode route via delegateNextRoute (9d3c4aff1); session-only path unchanged and still gated.
- [x] Parity rows for ?deleteAgent=true plus a pin that the full-mode handler received deleteAgent=true (tests/unit/headless-fullmode-strict-parity.test.ts, 199/199 with the coverage test, orchestrator-run).
- [x] MANAGER and own-team COS refusal pinned by the real DeleteAgent soft-only guard: tests/unit/delete-agent-soft-only.test.ts (8/8, orchestrator-run 2026-10-17); this card's parity rows alone do not pin it because DeleteAgent is mocked there.
- [x] Consumers grepped (2026-10-20): 0 hits for `sessionKilled` and 0 for `deleteAgent=true` in the plugin caches (.ts/.js/.mjs/.sh/.py), and 0 for `sessionKilled` in scripts/; the 13 repo `deleteAgent=true` hits are 4 in route code/comments (app/api/agents/[id]/session/route.ts, app/api/sessions/[id]/route.ts, services/headless-router.ts) and 9 in tests, none a caller.
- [x] Full suite on HEAD after 9d3c4aff1 (2026-10-20, 2 runs): 647/652 files passed, 5 files failed. ONE was this change's own — the agent-id binding inventory snapshot, whose headless DELETE session row moved from buildAuthContext( to delegateNextRoute( (the fix's own effect); regenerated in 0756dec87 and that file now passes. The other 4 are NOT this change and NOT all one cause: (a) trdd-doctor 'design/ has zero ERROR-level findings' — 41M8XTVK is the 1 MANDATE-FORGED id the test does NOT exclude (it excludes 2JGN9GC8, JLA4OG1M, 0F5OXA7Y, KU4SI6MQ), tracked on TRDD-D5Z6B91H; (b) pillar-grep-cli --min-severity error — the same 5 ERROR rows, so the test's stdout-is-empty assertion breaks, also TRDD-D5Z6B91H; (c) pillar-grep-cli --rule STALE-COLUMN — a STALE PIN, not MANDATE-FORGED: the corpus now has 1 such row (SBJRNYYY) and the test expects 0; the same test's WARN census expects 5 rows and the corpus has 94 (APPROVAL-NO-TOKEN, added in 461f23f4d 2026-10-09, was never added to the pin); (d) amp-curl-abort-ratchet — a corpus-count FLOOR, not a behaviour: scripts/ holds 31 amp-*.sh after 58fdad806 renamed one out of the frozen amp-* family, and the test asserts >35. Separately, 4 failures in the FIRST run were 30s TIMEOUTS under parallel-suite contention, not assertions: pillar-cli-e2e rows 17/18 and trddgrep-new-and-move #167(e)/DIFFERENTIAL all pass in isolation (this file 53/53, pillar-cli-e2e rows 17/18 pass alone), and none of the 3 files mentions headless, so 9d3c4aff1 cannot reach them. NO failing test names this change's behaviour.
- [x] Residual risk RELOCATED, not removed (measured 2026-10-20, services/element-management-service.ts): on a hard delete G01c SKIPS the cemetery archive — the code states this at L9474-9478 as intentional ("a HARD delete intentionally skips the cemetery archive", citing TRDD-0301PUYW; that attribution is the code's own stated reason, not independently re-verified here) — and G09 removes ~/agents/<name>/ with rm -rf at L10082-10091 with no copy first. So the FOLDER DELETE is irreversible by design, in full mode and headless alike. One qualifier, MEASURE-verified: the soft-delete archive (exportAgentZip) never contained the workdir contents either — it zips the agent.db, messages, skills, hooks, AMP keys and registrations, and the workdir appears only as a PATH string in registry.json — so the hard delete loses no archive that a soft delete would have kept. The only survivor of the folder is git-tracked content that was committed AND pushed to a remote, which this pipeline never copies. What is NOT closed is AVAILABILITY: in full mode the owner can obtain a sudo token by re-entering the governance password; in headless they cannot (TRDD-OCVO05B4), so the delegated path is currently unreachable for the owner rather than newly permissive. Owner plus sudo only, until TRDD-OCVO05B4 lands. The dependency is recorded here in prose, NOT as an `eht:` entry: naming OCVO05B4 in `eht:` would claim it as this card's platelet and pull it into this card's completion gate (a derivation edge, not a dependency edge); `blocked-by:` is the runtime edge but a non-blocked card carrying a non-empty `blocked-by:` is itself an ERROR (blockedNotBlocked), so it would need `column: blocked` as well — a bigger move than recording the dependency warrants, and MEASURE confirmed the `eht:` write is the WRONG mechanism here.
- [x] Parity DECISION for the owner with a sudo token on ?deleteAgent=true is passed/passed in both modes (parity test, owner+sudo row); the parity test MOCKS DeleteAgent, so this asserts the decision both modes reach, not an end-to-end delete. The real pipeline's owner path is pinned separately by tests/unit/delete-agent-soft-only.test.ts (the owner is NOT refused at G00).
- [x] Parity DECISION for the agent itself and for a MEMBER is refused/refused in both modes on ?deleteAgent=true (parity rows MEMBER(self) and MEMBER(other)). As with the owner row, DeleteAgent is MOCKED in the parity test, so this asserts the DECISION, not the reason the pipeline would give — the real refusal of the agent and the COS is pinned by tests/unit/delete-agent-soft-only.test.ts, as box 4 above records.

## Behaviour changes

- The `kill` query is DROPPED on the ?deleteAgent=true path. The OLD headless branch honoured it (kill=true killed the tmux session, then the record was deleted; kill=false left the session). The delegated full-mode branch ALWAYS kills the tmux session (gate G05) and returns no `sessionKilled` field, so a caller that sent kill=false now loses the session it asked to keep. The response body becomes {ok, agentId, operations} and failures are 400. Measured 2026-10-20: no caller in the repo, the plugin caches or the UI sends this query with any kill value, so nothing in-tree depends on the old flag; the change is recorded here rather than as an acceptance criterion because it is a behaviour change, not a criterion of done.
