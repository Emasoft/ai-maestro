---
trdd-id: J7QIWDMW
title: yarn build rebuilds .next in place, so an interrupted build deletes the live production build
column: todo
status: tasked
created: 2026-10-16T20:01:39+0200
updated: 2026-10-16T20:03:15+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-16T20:01:39+0200
---

# yarn build rebuilds .next in place, so an interrupted build deletes the live production build

2026-10-16: the production server was down 12:41-19:59 (about 1500 failed pm2 starts) because .next/BUILD_ID and .next/server were missing; .next held only cache/, package.json, routes-manifest.json and trace (mtime 10-14 01:40). scripts/start-with-ssh.sh exits 1 in production without BUILD_ID. INFERRED, not established: an interrupted next build (or next dev run against this dir, which leaves the same files) gutted .next on 10-14, and the old process served from memory until something restarted it at 12:41. Settle via .next/trace event names, shell histories and peer transcripts around 10-14 01:40, pm2-error.log ENOENT on .next/server chunks between 10-14 and 12:41, and the exit code just before 12:41. Fix direction: build into a temp distDir and swap atomically, or keep the previous build until the new one completes. The 2026-10-16 rebuild was safe only because pm2 was stopped first.

## Approval log

- 2026-10-16T20:01:39+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Acceptance

- [ ] cause established, or recorded as unestablishable with the evidence searched (the 10-14 .next/trace was overwritten by the 2026-10-16 rebuild; pm2 logs, shell histories, peer transcripts remain)
- [ ] an interrupted yarn build no longer deletes the live build, proven on a fixture or a separate distDir (never by interrupting a build beside the production server)
- [ ] a missing BUILD_ID stops the restart loop AND produces a drift line or alert within one heartbeat (coupled to TRDD-481D40WN: silencing the loop alone hides the outage)
