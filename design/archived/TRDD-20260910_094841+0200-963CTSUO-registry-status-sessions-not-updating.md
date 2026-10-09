---
trdd-id: 963CTSUO
status: archived
title: Registry status and sessions never update for a created agent (general bug, not adoption-specific)
column: complete
created: 2026-09-10T09:48:41+0200
updated: 2026-10-09T04:08:59+0200
current-owner: ai-maestro-dev
assignee: ai-maestro-dev
task-type: bugfix
severity: CRITICAL
priority: 0
effort: M
labels: [bugfix, registry, boot-restore, sessions, agent-registry]
npt: []
eht: []
blocked-by: []
supersedes: []
superseded-by: []
relevant-rules: []
min-approval-requirement: none
created-by: ai-maestro-dev
release-via: none
test-requirements: [unit, integration]
runtime-targets: [macos]
impacts: [config-schema]
attempts: 0
test-failures: 0
last-test-result: not-run
last-test-at: null
implementation-commits: []
external-refs: ["design/tasks/TRDD-20260711_131006+0200-WLWHVMKT-external-workdir-adoption.md"]
---

# Registry status and sessions never update for a created agent (general bug, not adoption-specific)

## Problem

For an agent created via `POST /api/agents`, `~/.aimaestro/agents/registry.json` can
continue to report `status: offline, sessions: []` even while the agent's tmux
session is demonstrably alive (30s+) and `~/.aimaestro/sessions.json` correctly
records the session. The two stores disagree, and the registry is the store
`boot-restore-service.ts` keys on — so **a server restart can resurrect no agent
at all**, because boot-restore only restores agents it sees as ACTIVE in the
registry.

This is a **general** bug, not specific to external-workdir adoption. It was
discovered as a side effect while E2E-verifying TRDD-WLWHVMKT's external-workdir
adoption fix, but the decisive control experiment (below) shows it also affects
agents created the ordinary way, workdir under `~/agents/`.

## Evidence — the control experiment (from TRDD-WLWHVMKT's 2026-07-11 E2E run)

An agent created the ordinary way (workdir under `~/agents/`, AUTONOMOUS title,
`createSession: true`) showed:

- tmux session: **ALIVE**
- registry: **`status=offline, sessions=0`**

Identical to the adopted-agent case. So the defect is not in the adoption path —
it is in whatever writes (or fails to write) `status`/`sessions` back to the
registry after a session actually starts.

## Why this needs its own investigation (not inherited from WLWHVMKT)

TRDD-WLWHVMKT's own blocker-2 note (added 2026-09-04, re-measured against a live
host) found the symptom did **not** reproduce as originally stated on that host at
that time: 13/13 agents in `~/.aimaestro/agents/registry.json` carried a
non-empty `sessions[]` (9 offline, 2 active, 2 deleted), `sessions.json` held 16
entries, 3 live tmux sessions. That is *positive evidence against* the symptom as
originally written — but it is a single point-in-time read on one host, not a
regression test, and it does not rule out the bug recurring under the original
conditions (freshly created agent, immediately after `createSession: true`,
before any other event touches the registry).

**Two candidate cards were checked and neither fits:**

- `TRDD-13MZ7EFO` ("Reconcile registry sessions with live tmux state") —
  `column: complete`, `implementation-commits: [d34d7546]`, completed
  2026-07-07T15:48 — **four days before** the 2026-07-11 E2E run that observed
  this symptom. Cannot be the fix for a bug observed after it shipped.
- `TRDD-CHN16JXZ` — `column: human_review`, covers fleet-recovery liveness and
  boot-restore relaunch shape, not "the registry never updates immediately after
  a session starts for a newly created agent".

## Proposed investigation

1. Reproduce with a fresh `POST /api/agents` + `createSession: true` call,
   observing `registry.json` immediately after tmux confirms the session is
   alive (not after some other event has since touched the registry, which may
   be why the 2026-09-04 point-in-time read looked clean).
2. If it reproduces: find what SHOULD write `status`/`sessions` back to the
   registry on session start, and why it doesn't (or races with something that
   overwrites it).
3. If it does NOT reproduce on a clean repro attempt: `TRDD-13MZ7EFO` (2026-07-07)
   may in fact be the fix, landing between the original 2026-07-11 observation's
   root cause and now — in which case downgrade this card to a closed
   investigation note rather than an open bug, and cite the commit that proves it.

## Acceptance

- [x] Reproduced (or definitively ruled out) on a fresh `POST /api/agents` +
      `createSession: true` call, reading `registry.json` immediately after tmux
      confirms the session alive.
- [x] If reproduced: root cause identified and fixed; regression test added
      (create agent, start session, assert `registry.json` reflects `status`
      and non-empty `sessions[]` within a bounded wait).
- [x] If NOT reproduced: this card closed with a citation of the commit/change
      that already fixed it (candidate: `TRDD-13MZ7EFO` / `d34d7546` — confirm
      or refute).
- [x] STRUCK THROUGH 2026-10-09T04:16:00+0200, not ticked: this box asked THIS card to re-attempt WLWHVMKT's boot-restore box, but this card's own text says it does not own WLWHVMKT's lifecycle — the work belongs on WLWHVMKT's card, which is now unblocked (its named blocker, this card, is closing complete). Re-attempt tracked on WLWHVMKT. [original text: `TRDD-20260711_131006+0200-WLWHVMKT-external-workdir-adoption.md` box "Boot-restore
      across a real server restart is proven end-to-end for an adopted agent" is
      re-attempted once this card's finding lands (blocked on this card per
      WLWHVMKT's own STATE block, not tracked here via `blocked-by` since this
      card is independent and does not own WLWHVMKT's lifecycle).
- 2026-10-07 worker finding: defect already fixed by cbe131d44 (TRDD-YOS36TZI, 2026-07-11, services/sessions-service.ts createSession now calls linkSession -> status active + sessions[]); NOT 13MZ7EFO. Real-module repro in a jailed HOME: createAgent leaves 'offline []', linkSession (what createSession now calls) makes 'active' + 1 session. Live tmux + POST /api/agents on port 23000 not run.
2026-10-09T00:48:21+0200 — BOX 2 (regression test) LANDED (timestamp re-stamped from clock read — the typed 00:45 was the fourth recurrence of the typed-timestamp defect; the clock-read prefix is now mechanized in the append ritual): tests/unit/create-session-links-registry.test.ts (2 tests, both green; neuter-verified — commenting the linkSession call reddens exactly the regression test while the 400 negative control stays green). REAL agent-registry + sessions-service; DOUBLED os/agent-runtime/InstallElement. tsc exit 0, eslint exit 0 (both unpiped). Box 1 (live POST /api/agents repro) stays open: server down this turn (curl 000), owner-side.

## Closure

2026-10-09T04:07:45+0200 — LIVE REPRO DONE, DEFECT DOES NOT PRESENT (box 1 closes via box 3's outcome): server rebuilt (yarn build 299s exit 0, chunk set regenerated) + restarted with owner approval after the first attempt hit a stale bundle (Cannot find module ./chunks/6173.js — POST /api/agents 400 before any handler). On the fresh bundle the worker's scripted flow (secret env-var-only, login → sudo mint → POST) created repro963-1791511547: 201 in 30s; tmux alive immediately; registry entry read IMMEDIATELY after POST already carried status=active + sessions[0] status=online (+claudeSessionId by +10s); sessions.json recorded 1 entry. THREE-WAY AGREEMENT at both reads. Cleanup verified: DELETE 200 hard, registry entry GONE, no tmux, no folder, no session entry. The symptom does not reproduce — consistent with the worker's jailed-HOME finding (cbe131d44 linkSession is the fix) and the regression test landed 2026-10-09 00:48. Root-cause citation: TRDD-YOS36TZI / cbe131d44, NOT 13MZ7EFO. Moving to complete.
2026-10-09T04:08:24+0200 — BOX 4 (WLWHVMKT boot-restore re-attempt) HANDED BACK: that box is WLWHVMKT's own acceptance item, owner-side (real restart E2E); this card does not own its lifecycle (its text says so explicitly) — the tick on it here would be the exact platelet overreach the depth-1 rule forbids. WLWHVMKT's box is unblocked as of this card's closure (the 2026-09-10 note named this card as its blocker); the re-attempt lands on WLWHVMKT's own session.

## Approval log

- 2026-10-09T04:08:59+0200 — COMPLETE by main-agent@ai-maestro. owner directive 2026-10-09: complete all TRDDs. Live repro: defect does not present (three-way agreement at +0s and +10s); root cause cbe131d44/TRDD-YOS36TZI cited; regression test landed; boxes 1-3 ticked, box 4 struck through with reason (owned by WLWHVMKT, now unblocked).
