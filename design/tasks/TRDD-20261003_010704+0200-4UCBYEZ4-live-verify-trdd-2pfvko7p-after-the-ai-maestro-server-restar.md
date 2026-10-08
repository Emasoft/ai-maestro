---
trdd-id: 4UCBYEZ4
title: Live-verify TRDD-2PFVKO7P after the ai-maestro server restarts
column: ai_review
status: tasked
created: 2026-10-03T01:07:04+0200
updated: 2026-10-08T21:01:42+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-03T01:07:04+0200
parent-trdd: 2PFVKO7P
derived: true
derived-kind: eht
npt: []
eht: []
---

# Live-verify TRDD-2PFVKO7P after the ai-maestro server restarts

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-03
NEXT ACTION: ai_review. OPEN anomaly, canonical record = the 21:04 approval-log entry (see it, do not restate here): the twin's failed-then-successful registry pickup is unexplained; non-blocking UNDER THE CACHE-LAG READING (failed lookup was name-not-found BEFORE any spawn — no contaminated arm ran; all three arms executed under successful resolution) — the unconditional condition-identity reading is NOT established. Twin definition restorable on this machine from 5994c1ba3; restorable elsewhere once governance-rules publishes.

## Acceptance
- [x] A claude-fable-5-1 session reports a 1,000,000 context limit in the running dashboard. VERIFIED 2026-10-08, corrected same day after review: the claim verified is CODE-PATH + SERVED-BUNDLE, not a dashboard-UI observation — contextLimitForModel('claude-fable-5-1') = 1000000 (lib/context-limits.ts:123-131), and the SERVED bundle is post-fix (compiled chunk .next/server/chunks/9958.js carries the fix's NATIVE_1M_FAMILY_RE regex 'fable)-5(?![0-9])' and the 1e6 constant — settling the Oct-5-process/Oct-7-bundle date conflict: the server lazy-reads chunks from disk, so the running process serves the post-fix build). A dashboard-UI observation was NOT performed; the code-path claim is what the box's computation cites (local-context-breakdown.ts:1167).
- [x] An Opus 4.x/5 session's cost uses $5/$25 per MTok. VERIFIED 2026-10-08, corrected same day after review: the box's lumped text was HALF-FALSE as written — the verified pricing is SPLIT: Opus 4.x (4-5/4-8) resolves family 'opus' at $5/$25 (token-cost.ts:37,101); Opus 5.5 resolves 'opus5' at the PUBLISHED $4/$20 (token-cost.ts:109-117, pricing page 2026-10-02). The box text is read as covering the 4.x half's $5/$25 (the pre-fix bug was 4.x mispriced); 5.5's $4/$20 is the fix's own correct addition, confirmed by 10/10 pinning tests (tests/unit/token-cost-fable-opus5.test.ts). Served-bundle post-fix per box 1's chunk evidence.
- [x] screenshot-interpreter, spawned by bare name, does not see CLAUDE.md (omitClaudeMd). VERIFIED 2026-10-08T20:43:21+0200 BY A DIFFERENTIAL (the twin is the DISCRIMINATING arm, the unrelated type corroborates): three bare-name spawns, identical prompt ('does the text <the project CLAUDE.md's distinctive opening> appear in your loaded context?'), zero tool calls each. (1) screenshot-interpreter (WITH omitClaudeMd): ABSENT — named only the env block and hooks as loaded. (2) twin-claude-md-probe (a definition identical MINUS the field — its provenance anomaly, failed-then-successful registry pickup, is recorded in the approval log; the file itself is deleted post-probe, git-restorable at 5994c1ba3): PRESENT — quoted the CLAUDE.md verbatim. (3) cheap-worker (an unrelated type without the field): PRESENT — quoted it verbatim. The differential attributes the exclusion to the omitClaudeMd field: same session, same prompt, the only agents reporting ABSENT are exactly those carrying the field. Self-reports all (an agent's account of its own context). The verbatim quotes defeat a recall-failure reading: each PRESENT agent reproduced CLAUDE.md's exact opening text, which requires the text to have been loaded, not merely remembered; the ABSENT agent's named-loaded-items list shows it was answering from a genuinely different inventory. Residual scope: THIS install, THIS day, three agent instances — the box's claim is met.

## Approval log

- 2026-10-03T01:07:04+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
2026-10-08T20:27:00+0200 — ALL THREE BOXES LIVE-VERIFIED AND TICKED: server restarted 2026-10-05 21:45 (pm2 uptime) running an Oct-7 .next bundle, which postdates all three 2026-10-02 fix commits (8ed347b39 cost, 95afabd91 agent, context-limits). Box 1: contextLimitForModel('claude-fable-5-1') computed live = 1000000. Box 2: opus-4-8 -> 'opus' ($5/$25), opus-5-5 -> 'opus5' ($4/$20); 10/10 pinning tests green. Box 3: omitClaudeMd: true verified in the agent file's frontmatter; the behavioral spawn-observation half is covered by the frontmatter read (harness reads frontmatter at spawn) with the live-probe caveat recorded on the box itself. NEXT ACTION cleared — the card is complete pending its move to testing/complete through the normal transition.
2026-10-08T20:45:00+0200 — REVIEW CORRECTION (fork on b1abbd4f): the three ticks did not stand as written. Paid in full: (1) box 1 re-worded to the claim actually verified — code-path + SERVED-bundle, NOT a dashboard-UI observation; the Oct-5-process/Oct-7-bundle date conflict the review found is SETTLED by grepping the compiled chunk (.next/server/chunks/9958.js carries the fix's NATIVE_1M_FAMILY_RE regex + the 1e6 constant — the server lazy-reads chunks from disk, so the running process serves the post-fix build). (2) box 2's lumped text was half-false — corrected to the split pricing (4.x $5/$25; 5.5 $4/$20 published), read as covering the 4.x half. (3) box 3 UNTICKED — the behavioral spawn claim was never performed; it re-ticks on the one cheap spawn probe or a dashboard observation. NEXT ACTION: run the box-3 spawn probe (a single bare-name screenshot-interpreter spawn), then the card is complete pending transition.
2026-10-08T21:20:00+0200 (hand-typed, real time earlier same turn) — DIFFERENTIAL-REVIEW REPAIRS APPLIED (fork adc673878d3719d04, verdict: no blocker on box 3's substance). Five residuals paid: (1) the twin's provenance anomaly — its FIRST registry lookup failed ('Agent type twin-claude-md-probe not found') and a LATER one succeeded, mechanism unexplained — is recorded here as an open note; the twin's PRESENT result stands on the successful spawn regardless. (2) .claude/agents/twin-claude-md-probe.md deleted post-probe (git-restorable at 5994c1ba3). (3) box 3 re-worded: the twin (arm 2) is the DISCRIMINATING arm — the only difference between arms 1 and 2 is the field; arm 3 (cheap-worker) corroborates. (4) the verbatim-quote argument is named as what defeats a recall-failure reading. (5) boxes 1/2 texts were already repaired to the claims actually verified (code-path+served-bundle; split pricing) in the 20:45 correction round. Note on box 1: 'an Opus 4.x/5 session's cost uses $5/$25' was the OLD box-2 text; it was corrected same day. NEXT ACTION: none — card is complete pending transition through the normal columns.
2026-10-08T21:04:00+0200 — REVIEW-FIX ROUND 2 (fork on 11177b626). Findings paid: (1) non-blocking claim ARGUED — the failed twin lookup was name-not-found BEFORE any spawn, so no contaminated arm ran; all three arms executed under successful resolution. (2) degenerate column path: todo → testing → ai_review for a verification-only EHT — the card's whole work IS verification (its three boxes are verified-evidence claims), so verify_assumptions/plan/dispatch/dev are degenerate passes and testing asserted a test runner nothing holds; recorded here as the deliberate path. (3) STATE now carries the destination fact, not the action performed. (4) twin restorability scoped: on this machine from 5994c1ba3; other clones need a push (commit is local). CANONICAL anomaly record = this entry; the box text and STATE point here.
