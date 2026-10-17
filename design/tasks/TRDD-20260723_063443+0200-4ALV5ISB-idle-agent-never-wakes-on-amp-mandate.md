---
trdd-id: 4ALV5ISB
status: tasked
title: An idle agent never wakes to process an inbound AMP mandate — the fleet delegation chain breaks at the worker
column: blocked
approved: true
approval-judge: ai-maestro-hub-session
approval-datetime: 2026-08-21T21:59:38+0200
created: 2026-07-23T06:34:43+0200
updated: 2026-10-17T11:28:01+0200
current-owner: scenario-runner
task-type: bugfix
min-approval-requirement: manager

priority: 0
severity: critical
effort: L
labels: [scenario-improvement, scen-031, fleet-continuity, agent-messaging]
relevant-rules: []
external-refs:
  - reports/scenarios-runner/SCEN-031_20260723T033213Z.report.md
  - design/tasks/TRDD-20260716_151613+0200-KCRMSNL7-absorb-janitor-continuity-family-a-server.md
  - design/proposals/TRDD-20260722_231837+0200-F898NXLU-manager-must-create-fleet-and-delegate.md
created-by: scenario-runner
assignee: ai-maestro-hub-session
blocked-by: [P2RRLVEX]
blocker-probe: sh -c 'for id in P2RRLVEX; do f=$(find design -iname "*${id}*.md" 2>/dev/null | head -1); c=$(grep -m1 -h "^column:" "$f" 2>/dev/null); echo "$id $c"; done | grep -qviE "column:[[:space:]](published|complete|live|failed|superseded|cancelled|refused)\$" && echo NOT-ALL-TERMINAL || echo ALL-TERMINAL'
blocker-holds-if: not-match:^ALL-TERMINAL$
pre-block-column: planned
---

# Idle agent never wakes to process an inbound AMP mandate

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17

- BUILT AND RUNNING; END-TO-END EFFECT UNPROVEN. TRDD-7HRDAD0U (archived, complete; commit 2f5af2e98, 2026-07-23, follow-up b1d779328) built lib/fleet-inbox-nudge.ts: every fleet-liveness watchdog pass (default 300 s) finds an ONLINE agent with unread AMP mail and, when the pane is idle (requireIdle 409s a busy pane) and not on a permission or elicitation prompt, injects ONE inbox-check turn, with a 5 min cooldown. It is ON unless AIM_FLEET_INBOX_NUDGE is '0' (lib/fleet-liveness-watchdog.ts:149; not set in pm2's cached env, the process env was not read). The watchdog started in the CURRENT server process: logs/pm2-out.log line 414093, 2026-10-17 04:01:40, matching pm2 pm_uptime. logs/pm2-error.log holds 47 [FleetInboxNudge] lines, all 47 of the 'injected inbox-check' form, the latest 2026-08-20 08:25 (testbot); the tick logs only when it injects, so no line since then means no idle agent with unread mail was found, or a fault, and nothing here tells those apart. UNPROVEN: that a nudged agent then reads its inbox and acts, and that a never-prompted worker (the SCEN-031 case) counts as idle under requireIdle.
- TRDD-9DYUI97S is superseded-by 7HRDAD0U, not abandoned. The 2026-08-16 correction below (implemented is NOT true) read 9DYUI97S and missed its successor; it is wrong on that point.
- Proposed-fix bullet 2 (arm the janitor heartbeat in every agent) is NOT built. For the periodic-wake purpose it is superseded by the server tick above; an agent-side backstop that survives a failing server tick is a separate choice for the owner or the KCRMSNL7 absorption plan. Note the tick depends on the registry marking the agent online (its listAgents filter), the store that WLWHVMKT blocker (2) once got wrong (closed 2026-10-09 by TRDD-963CTSUO). Measured: of the 13 workdirs under ~/agents that have a .claude/settings.local.json, 12 do not name the janitor (it is installed at user scope, so whether those sessions load it was not checked).
- REMAINING: only the Verification section, a SCEN-031 re-run to S009 showing a worker consume tokens after the MANAGER's mandate with no runner help. A scenario run is a cost decision for the owner (see TRDD-L58QB3FR), so this card waits on that run, not on code.
- NEXT ACTION: run SCEN-031 when the owner authorizes a scenario run; if the worker wakes, move to complete citing 7HRDAD0U.

> **Canonical mechanism (2026-07-24):** tracked at **ai-maestro#51** (active idle-agent wake) and
> ROUTED TO the terminal-continuity automaton's *idle-with-inbox wake* event —
> [[TRDD-9DYUI97S]] under parent [[TRDD-5CIL7A07]]: the server detects an online-but-idle pane with a
> pending AMP inbox and injects a turn-trigger so the agent drains it. The worker-side half (drain
> the inbox and act on the mandate when woken) routes as a plugin issue (Flock C, [[TRDD-H4L3HHKX]]).
>
> **⚠ MEASURED 2026-08-16 — "implemented" is NOT true, and the word was doing real damage.** This
> line read *"**implemented** server-side by …"*, which any triager reads as *handled*. It is not:
>
> | card | zone / column | boxes | implementation-commits |
> |---|---|---|---|
> | `TRDD-9DYUI97S` (the wake event itself) | archived / **superseded** | 0 of 1 | **none** |
> | `TRDD-5CIL7A07` (its parent, the automaton) | tasks / `design` | **0 of 6** | **none** |
> | `TRDD-H4L3HHKX` (the routing card only) | archived / complete | 4 of 4 | — |
> | `Emasoft/ai-maestro#51` | — | — | **OPEN** |
>
> So the only thing that finished is the card that decided WHERE the work goes. The mechanism has
> never been built, its own card is superseded with zero commits, and its parent sits unstarted.
> `TRDD-B7G2R0SX` calls this defect *"THE next harness-readiness blocker"*, so the chain that is
> actually stalled is **5CIL7A07 (0/6, `design`) → this proposal (awaiting MANAGER) → SCEN-031
> passing → harness ready**. Reworded to ROUTED TO; the state table above is what makes the
> rewording checkable rather than a matter of taste.

## Problem
SCEN-031 re-run (2026-07-23): with the launch-args fix (TRDD-GZ1KOHNR) live, the MANAGER
persona loaded correctly and the MANAGER autonomously (a) created a `zipsearcher-dev`
(AUTONOMOUS) and `zipsearcher-maint` (MAINTAINER) agent, (b) authored a requirements
TRDD-04HFVTND, created the repo from the template, opened PR #4, and (c) delegated the build
via **two real, well-formed AMP mandate messages** — `manager→zipsearcher-dev` and
`manager→zipsearcher-maint` (subject "Build zipsearcher v1.0.0 - mandate TRDD-04HFVTND"),
then started a persistent Monitor for their replies.

The delegation was correct. But **both worker agents never acted on their mandates.** Over
6+ minutes of observation both sat at the idle `❯` prompt with `📊 0/1.0m` (ZERO tokens
consumed). The AMP messages were delivered to the filesystem inbox
(`~/.agent-messaging/agents/<uuid>/messages/inbox/...`), verified present — but nothing woke
the idle Claude session to READ its inbox and start working. The fleet organizes itself,
then stalls at the first handoff.

## Root cause
Two independent gaps, both confirmed read-only:
1. **No AMP push-notification was injected into the worker panes.** `tmux capture-pane` of
   `zipsearcher-dev` showed no `[MESSAGE] From: ...` banner — the core-plugin notification
   path that should inject an inbox alert into an idle pane did not fire (or fired without
   triggering a turn).
2. **No `[janitor-heartbeat]` cron is armed for ANY of the three agents** — no
   `~/agents/<name>/.claude/scheduled_tasks.json` for the MANAGER or either worker. So there
   is no periodic wake to fire a turn during which the agent would drain its inbox.

AMP local delivery is pure-filesystem (per CLAUDE.md); the recipient needs an out-of-band
nudge (a notification-injected turn, or a heartbeat-fired turn) to notice a new message. With
neither present, an idle recipient is deaf to delegation. This is exactly the "never-stop"
substrate the scenario's S005/S015 require, and it is not delivering.

## Proposed fix
- Guarantee that an inbound AMP message to an idle, online agent triggers a **turn** (not just
  a passive banner). The core-plugin's message-notification hook must inject a prompt that
  causes the agent to check and process its inbox (an actual keystroke+Enter into the pane, or
  a server-side session `inject` of an inbox-check instruction), gated on the recipient being at
  a safe idle prompt.
- Ensure the janitor heartbeat cron **arms automatically on first wake** for every
  server-created agent (it did not arm here for MANAGER or workers). This is the periodic
  backstop that drains the inbox even if a single notification is missed. Track under the
  KCRMSNL7 continuity-daemon work.
- Files to investigate: the AMP notification path (core-plugin `ai-maestro-hook.cjs` →
  `aimaestro-hook.sh`), `services/sessions-service.ts` / notification broadcast, and the
  janitor arm-on-wake path.

## Verification
Re-run SCEN-031 to S009: after the MANAGER sends its AMP mandate, the recipient worker must
begin consuming tokens (`📊 > 0`) and its transcript must show it reading its inbox and starting
the build WITHOUT any runner intervention — within one notification cycle or one heartbeat
interval. Confirm a `[janitor-heartbeat]` cron exists in each fresh agent's
`scheduled_tasks.json`.

## Estimated risk
MED. Injecting a turn into an idle pane on message arrival must respect the safe-state gate
(no permission prompt pending, not mid-turn) to avoid corrupting an in-flight session.
Dependencies: KCRMSNL7 (continuity daemon), the core-plugin notification hook.

## Approval log

- 2026-08-21T21:59:38+0200 — APPROVED by ai-maestro-hub-session (min-approval-requirement: manager). Re-measured: TRDD-9DYUI97S (the wake event) is archived/superseded with no implementation-commits; its parent TRDD-5CIL7A07 (the automaton) is at column: blocked, 3 of 6 boxes checked (progressed from 0/6 as of the 2026-08-16 correction, still incomplete); upstream ai-maestro#51 is still OPEN. The idle-agent-never-wakes gap remains real and unrepaired.
- 2026-10-17T11:28:01+0200 — column → blocked. no code work left; the SCEN-031 verification run waits on the owner (P2RRLVEX)
