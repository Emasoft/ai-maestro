---
trdd-id: XQ0E1EZ0
title: Surface tickArmed and build the armed-but-not-beating banner (CVQJNW3A residue EHT)
column: todo
status: tasked
created: 2026-10-09T04:31:58+0200
updated: 2026-10-09T04:32:56+0200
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
---

# Surface tickArmed and build the armed-but-not-beating banner (CVQJNW3A residue EHT)

## Approval log

- 2026-10-09T04:31:58+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-09T04:32:17+0200 — column → todo by main-agent@ai-maestro. self-mandate EHT of CVQJNW3A residue; implementing now

## Problem

CVQJNW3A's RESIDUE (named with mechanism): the ReauthBanner is SILENT on a null tickNextAction, and armed-but-dead is indistinguishable from never-armed through this route. Fix needs a NEW SIGNAL: surface oauthTickEnabled() as tickArmed on GET /api/oauth-rotator/status; then tickArmed && tickNextAction === null drives a SEPARATE banner (the rotator is armed but not beating).

## Acceptance

- [ ] GET /api/oauth-rotator/status returns tickArmed (real oauthTickEnabled() read, not hardcoded), alongside tickNextAction. Existing 7-route tests extended: the byte-identical toEqual pin in 'reports an empty fleet' updated to include tickArmed.
- [ ] New component RotatorTickNotBeatingBanner renders ONLY on tickArmed && tickNextAction === null, silent otherwise (incl. non-ok responses). Mounted in BOTH dashboard arms (desktop app/page.tsx beside RotatorReauthBanner; inside MobileDashboard after the header — same fixed-inset-root constraint). Own test file with recorded neuters.
- [ ] tsc --noEmit clean, yarn test green (or only the known pillar-graph flake), DATED in this card. Parent CVQJNW3A residue box updated to point at this card.
