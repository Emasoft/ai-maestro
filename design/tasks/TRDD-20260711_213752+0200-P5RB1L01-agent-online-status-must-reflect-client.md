---
trdd-id: P5RB1L01
status: tasked
title: Agent Online status must reflect the client, not just tmux session existence
column: planned
approved: true
approval-judge: ai-maestro-hub-session
approval-datetime: 2026-08-21T21:59:38+0200
created: 2026-07-11T21:37:52+0200
updated: 2026-10-17T00:47:06+0200
current-owner: scenario-runner
assignee: ai-maestro-hub-session
priority: 1
severity: HIGH
effort: M
task-type: bugfix
labels: [scenario-improvement, scen-015]
relevant-rules: []
min-approval-requirement: manager
external-refs: ["reports/scenarios-runner/SCEN-015_2026-07-11T18-33-14Z.report.md"]
created-by: scenario-runner
implementation-commits: [baec02323, f4217f511, 0dc10ce25]
---

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17

- DONE: the listing reports a bare-shell agent as idle (baec02323); stats.online counts client-running agents only, via one helper lib/agent-list-stats.ts used by the server listing and the dashboard hook (f4217f511), exhaustive over AgentStatus (0dc10ce25), a new AgentStatus member fails tsc while the never default exists; nothing (no test, no tsc) fails if that default is deleted.
- OPEN (owner): the mobile dashboard box — every onlineAgents list still filters on session status; which agents those lists show is a UX call (hiding exited agents would also hide their one-click relaunch).
- DECIDED 2026-10-17: the AMP online flags stay registry-session presence. The sort is DEFERRED to the owner together with the mobile box (current order kept; three-tier option noted in the DECISION line). No agent-workable box remains.
- NOT ACTED ON: the APPROVAL-NO-TOKEN warning — needs one board-wide owner decision. current-owner still reads scenario-runner: trddgrep refused the change (identity not accepted, ai-maestro#168).
- NEXT ACTION: owner ruling on the mobile-dashboard box and the sidebar order (which agents the onlineAgents lists show, and whether exited agents sort between running and offline). Nothing else is open.

## Problem

During SCEN-015 the agent's `claude` client silently failed to launch, yet the
registry recorded `status: active`, `sessions: 1`, and the dashboard sidebar
showed a green "Online" dot with a pulsing badge. The user (me, driving the UI)
sent a chat message to the agent and it appeared to be delivered — but the pane
was a bare shell with no client, so nothing happened and no error surfaced
anywhere. The status shown to the user was a lie: "Online" meant only "a tmux
session named `<agent>` exists", not "the coding client is running and able to
act".

This is the same failure class the underlying launch bug (fixed this run in
`lib/agent-runtime.ts`) produced, but the STATUS layer is an independent defect:
even after the launch bug, any transient (the client crashing, being `/exit`-ed,
OOM-killed) leaves the same false-green state until the next `SessionReconcile`
sweep.

## Root cause

Agent status is derived from tmux session existence + the hook activity file,
neither of which knows whether the *foreground process* of the pane is the
client or a plain shell. The server already logs
`[SessionReconcile] Killed orphan shell-only pane ... (no program running)`, so
it CAN tell — it just does so on a lazy sweep and does not feed that signal into
the status the UI renders.

## Proposed fix

- File: `services/sessions-service.ts` (status assembly) + the status source
  consumed by `hooks/useSessionActivity.ts`.
- Add a cheap `pane_current_command` probe (the new
  `AgentRuntime.getForegroundCommand`, already added in this run) to the status
  computation. When the pane foreground is a bare login shell
  (`zsh|bash|sh|...`) and the agent's `program` is a client (`claude`/`codex`/
  …), report a distinct status such as `client-not-running` (amber, not green),
  never `active`/`online`.
- Surface that state in `AgentBadge`/`AgentProfile` with a "client not running —
  New Session" affordance, so the user sees the true state and the one-click
  remedy.

## Verification

Create an AUTONOMOUS agent, then in its pane `/exit` the client so the pane
drops to a shell. Within one status poll the sidebar dot must go amber/"client
not running", NOT stay green. Re-launching via "New Session" returns it to green.

## Estimated risk

MED — touches the status pipeline that many UI surfaces consume. Mitigation: add
the new state as additive (never downgrade an already-correct `active`), and gate
the foreground probe behind the same 3s cache the session list already uses so it
adds no per-render tmux cost. Depends on `getForegroundCommand` (landed this run).

## Approval log

- 2026-08-21T21:59:38+0200 — APPROVED by ai-maestro-hub-session (min-approval-requirement: manager). Re-measured: `client-not-running`/`client-failed` status values do not exist anywhere in lib/services/hooks/components (0 hits); the dependency `AgentRuntime.getForegroundCommand` has landed (lib/agent-runtime.ts:227) and is already consumed elsewhere, so the fix is buildable now.

## Acceptance

- [x] A tmux session whose pane is a bare shell (client exited) is not reported as a live agent by the agents listing: session + program running = active, session + bare shell = idle, no session = offline
- [x] No new status value or field: the existing AgentStatus value idle is used, matching the UI's Exited state
- [x] No extra tmux call per agent per poll: the listing reuses the pane inspection it already performs
- [x] The stored registry status is not changed by the listing, so boot-restore and the reconcile sweep (which read the stored field) behave as before
- [x] Both server modes get the same status: the headless router has no separate derivation
- [ ] The mobile dashboard still shows such an agent green — left for the owner (UI change)
- [x] RECORD 2026-10-07 (main session): evidence for the five ticked boxes — the one-line change in services/agents-core-service.ts derives status from the paneInfo the listing already computes; that file imports no saveAgents, so the stored field is untouched; services/headless-router.ts has no own active/online derivation (grep); worker neuter reddens the new bare-shell case; main session after applying: 21 listing and reconcile test files, 466 tests green, tsc clean.
- [x] The listing's stats.online counter (services/agents-core-service.ts:601) counts agents whose SESSION is online, so an agent listed as idle (bare-shell pane) is still counted online. Decide whether the counter should follow the agent status; until then the count and the list disagree for that case (found by review 2026-10-07).
- [x] RECORD 2026-10-17 (main session, manager-tier decision): stats.online now counts agents whose client is running (status active), via one helper lib/agent-list-stats.ts used by the server listing and both hooks/useAgents.ts copies (f4217f511). INTRODUCED by this change, not pre-existing: the online-first sort (services/agents-core-service.ts:587-590) and the AMP directory online flags (services/amp-service.ts:444-446, :1620, :1802, :1818) still go by session, so they now disagree with the count; online + offline no longer equals total when agents are idle (the only display reader of the stats fields found in app, components, hooks, lib, services and types is components/AgentList.tsx:697-708, which shows the two separately; services/agents-core-service.ts:1388-1389 only sums per-host counts). A peer at baec02323^ counts under the old session meaning (its status was session-derived there; other old versions not checked). UNPINNED: the hooks/useAgents.ts path has no test because aggregateResults is not exported. Verified at f4217f511: vitest 2 files / 109 tests, tsc clean, eslint --quiet clean (errors only); neuter run by a worker (status !== offline counted online) reddens the new service test. See CORRECTION below.
- [x] CORRECTION 2026-10-17 to commit f4217f511's message, the lib/agent-list-stats.ts comment and the RECORD above: (1) 'a new status value is a compile-time question' was FALSE as committed (no exhaustiveness check); made true in 0dc10ce25 with an exhaustive switch. (2) 'the server and the dashboard cannot count differently again' holds only for the stats counter: every onlineAgents list still filters on session.status === online (hooks/useAgents.ts:386, components/MobileDashboard.tsx:47-49, components/TabletDashboard.tsx:38-40; consumed by app/page.tsx, app/zoom/page.tsx, app/zoom/agent/page.tsx, app/companion/page.tsx, app/immersive/page.tsx), so those surfaces still list an exited-client agent as online — this is the open mobile box's cause. (3) the older-peer claim was measured at baec02323^ only.
- [x] Disagreements INTRODUCED by f4217f511, owned here so the card cannot close with them: the online-first sort (services/agents-core-service.ts:587-590) and the AMP directory online flags (services/amp-service.ts:444-446 agents_online, :1620, :1802, :1818) still go by session status while stats.online goes by client status. Decide per surface: the sort sits beside the count and likely should follow client status; the AMP flags may legitimately mean reachable for messages, so record that meaning or fix it — do not assume either follows client status.
- [x] DECISION 2026-10-17 (main session, manager tier) on the box above — both stay session-based, by reason, no code change: (a) SORT — DEFERRED to the owner with the mobile box, current order kept: the online-first sort (services/agents-core-service.ts:588-595 and its client copy in hooks/useAgents.ts aggregateResults) groups agents that have a live session, so an exited-client agent sits among running ones while the count leaves it out. The option not taken: a three-tier order active, then idle, then offline, which keeps exited agents above offline ones (relaunch still visible) and matches the count. Which order the sidebar uses is a UX call, so it is the owner's, not decided here. (b) AMP — DECIDED at manager tier: the AMP online flags (services/amp-service.ts:444-446, :1620, :1802, :1818) read the STORED registry sessions via loadAgents, not the live pane, and are exposed to AMP senders as protocol presence; making them follow client status would need a live tmux probe per agent per request and change what peers see — not a sidebar consistency fix. Measured: no code in lib, services, app or scripts gates message delivery on these flags (grep for .online / agents_online finds only the health field and the directory/resolve responses), so a stale stored value affects what peers SEE, not whether a message is delivered. No follow-up card is filed because (b) needs no further work. The count/sort mismatch therefore stays, recorded here.
