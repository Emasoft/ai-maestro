---
trdd-id: 4S5D6BOF
title: Tests time out or fail timing assertions under full-suite load
column: backburner
status: tasked
created: 2026-10-07T06:59:56+0200
updated: 2026-10-10T02:50:37+0200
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
approval-datetime: 2026-10-07T06:59:56+0200
---

# Tests time out or fail timing assertions under full-suite load

Under full-suite load (load average up to about 83 on 14 cores) the suite goes red on timeouts and timing assertions. teams-stats-verb, statusline-cli and server-liveness pass alone (server-liveness: 25/25 in 0.6 s, measured 2026-10-07); the ratchet case has not been run alone. Named here: tests/unit/teams-stats-verb.test.ts (red in at least 2 full runs on 2026-10-07; passes alone; per its own failure text its request to /api/teams/stats timed out at 30 s, which suggests it reaches the real running server through the real CLI — not traced) and tests/unit/statusline-cli.test.ts (red in 1 run: the no-hosts.json base-resolution case exceeded the 30 s test timeout; alone: 12/12 in 1.32 s). Also seen red under load the same day and NOT yet explained: tests/unit/server-liveness.test.ts (a timing assertion) and a 60-second ratchet case (about 6 s of CPU in a Python script, per an earlier session report, not re-measured; its file is not identified). assistant-fs-containment's slow case was fixed by 7a15273d8 (it ran a real claude plugin install). Each needs its own cause found and fixed; raising timeouts alone is not a fix.

## Approval log

- 2026-10-07T06:59:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-10T02:50:37+0200 — DATA POINT (main-agent@ai-maestro): full suite on fb5dd4c50, load 15 to 17 on 14 cores. tests/unit/statusline-capture-wrapper.test.ts '4. fail-soft' timed out at 30 s and tests/unit/maestro-sudo-gate-pty.test.ts P2 failed; both passed alone. tests/governance/r20-installer-marketplace-layout.test.ts failed on its 10 s beforeAll hook timeout in the suite AND again in a three-file run, then passed alone on a second attempt at load 6 — so for that file 'passes alone' is not established; cause unknown.

## Acceptance

- [ ] Each named test's slow step is identified, with its timing measured alone and under load.
- [ ] Each fix removes the slow or load-dependent step; a larger timeout alone does not count.
- [ ] server-liveness and the ratchet case are either fixed here or split into their own cards with a cause stated.
- [ ] A full run at load average above 40 has no timeout failures, or every remaining one is named on a card.

## Notes

- 2026-10-07 — the pre-commit PII gate (tests/governance/no-personal-addresses-in-tracked-files.test.ts, 'actually scans the tracked corpus') timed out at 30000ms and blocked a commit; passed on one retry. A whole-corpus scan under a 30s test timeout is a load-fragile COMMIT gate. Same family as today's reds: agent-soft-delete-restore-roundtrip and foreign-import-approval 30s timeouts, server-liveness drift assertion (floor since lowered, 65ed88ce3). Tests and gates that depend on real external state fail under machine load.
- 2026-10-07 — fifth load-shaped red: full suite on 59d8b6e2f, tests/unit/trddgrep-new-and-move.test.ts '#167 (e): an ARCHIVED card refuses every append' timed out at 30000ms (it spawns the trddgrep CLI several times); suite 421s, load 18 start / 104 end on 14 cores. Not rerun.
