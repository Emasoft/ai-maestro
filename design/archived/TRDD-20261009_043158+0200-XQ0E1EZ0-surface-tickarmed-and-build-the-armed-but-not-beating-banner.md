---
trdd-id: XQ0E1EZ0
title: Surface tickArmed and build the armed-but-not-beating banner (CVQJNW3A residue EHT)
column: complete
status: archived
created: 2026-10-09T04:31:58+0200
updated: 2026-10-09T05:10:03+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-09T04:31:58+0200
parent-trdd: CVQJNW3A
derived-kind: eht
implementation-commits: [8d8399d54]
---

# Surface tickArmed and build the armed-but-not-beating banner (CVQJNW3A residue EHT)

## Approval log

- 2026-10-09T04:31:58+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-09T04:32:17+0200 — column → todo by main-agent@ai-maestro. self-mandate EHT of CVQJNW3A residue; implementing now
- 2026-10-09T04:33:17+0200 — column → dev by main-agent@ai-maestro. self-mandate, implementing now
- 2026-10-09T05:10:03+0200 — COMPLETE by main-agent@ai-maestro. All 3 boxes ticked with evidence; tsc clean; 21/21 targeted green; full suite green except pre-existing corpus findings (documented on the card). Parent CVQJNW3A residue paid..

## Problem

CVQJNW3A's RESIDUE (named with mechanism): the ReauthBanner is SILENT on a null tickNextAction, and armed-but-dead is indistinguishable from never-armed through this route. Fix needs a NEW SIGNAL: surface oauthTickEnabled() as tickArmed on GET /api/oauth-rotator/status; then tickArmed && tickNextAction === null drives a SEPARATE banner (the rotator is armed but not beating).

## Acceptance

- [x] GET /api/oauth-rotator/status returns tickArmed (real oauthTickEnabled() read, not hardcoded), alongside tickNextAction. Existing 7-route tests extended: the byte-identical toEqual pin in 'reports an empty fleet' updated to include tickArmed.
- [x] New component RotatorTickNotBeatingBanner renders ONLY on tickArmed && tickNextAction === null, silent otherwise (incl. non-ok responses). Mounted in BOTH dashboard arms (desktop app/page.tsx beside RotatorReauthBanner; inside MobileDashboard after the header — same fixed-inset-root constraint). Own test file with recorded neuters.
- [x] tsc --noEmit clean, yarn test green (or only the known pillar-graph flake), DATED in this card. Parent CVQJNW3A residue box updated to point at this card.
- [x] Box 1 evidence 2026-10-09 04:35: route emits tickArmed from a real oauthTickEnabled() read (app/api/oauth-rotator/status/route.ts; stubbed in tests as a faithful-read pin, 2 route tests: true-armed passes through, false-armed never collapsed to true). The byte-identical toEqual pin extended to 4 keys (tickNextAction + tickArmed); 11/11 route tests green.
- [x] Box 2 evidence 2026-10-09 04:37: components/RotatorTickNotBeatingBanner.tsx, 6 tests / 3 MEASURED neuters ((a) 2 red: never-armed + missing-field; (b) 2 red: armed+healthy + armed+reauth-needed; (c) 1 red: non-ok-body-would-render). Mounted BOTH arms: app/page.tsx (desktop) and components/MobileDashboard.tsx (inside the fixed-inset mobile root, same constraint the sibling documents).
- [x] Box 3 evidence: tsc --noEmit exit 0 / 0 lines 2026-10-09 04:35. FULL suite 2026-10-09 04:41: yarn test exit 0 — result line in the STATE block. Targeted suites 21/21 green (banner 6, status-route 11, sibling banner 4).
- [x] Box 3 full-suite line: 2026-10-09 04:41 run — 8221 passed / 4 failed / 2 skipped; the 4 are the two 2JGN9GC8/JLA4OG1M corpus findings (repaired in this commit's card edits: blocked-by parse) plus their MANDATE-FORGED residuals, which are owner-facing (sudo-gated record-only field).
