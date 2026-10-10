---
trdd-id: TJRFVZRC
status: tasked
title: A chat message to an agent whose client cannot act must surface an error, not vanish
column: planned
approved: true
approval-judge: ai-maestro-hub-session
approval-datetime: 2026-08-21T21:59:38+0200
created: 2026-07-11T21:37:52+0200
updated: 2026-10-10T04:49:10+0200
current-owner: scenario-runner
assignee: ai-maestro-hub-session
priority: 1
severity: HIGH
effort: M
task-type: feature
labels: [scenario-improvement, scen-015]
relevant-rules: []
min-approval-requirement: manager
external-refs: ["reports/scenarios-runner/SCEN-015_2026-07-11T18-33-14Z.report.md"]
created-by: scenario-runner
implementation-commits: [f021c1829, a549db1c4, 0a2bd61da, a9a779561]
---

## Problem

When I typed a message into an agent's Chat section, the composer cleared and the
message showed as sent. The agent's client, however, replied on its own terminal
`Not logged in · Please run /login` and did nothing. From the user's seat there
was NO feedback: the chat panel said "0 messages", the message just disappeared.
A human user has no way to tell "the agent is thinking" from "the agent is dead"
— both look identical in the chat UI.

## Root cause

The chat/prompt-builder path injects the message into the pane and returns
success as soon as the keystrokes are sent. It has no readback of whether the
client accepted the turn. When the client is at a `/login` wall (or is a bare
shell, or is mid-crash), the injected text is echoed into whatever is in front
and silently lost.

## Proposed fix

- File: the chat send path (`services/agents-chat-service` + the API route behind
  `AgentChat`'s send) and `components/AgentChat.tsx`.
- Before/right after injecting, probe the pane foreground (reuse
  `AgentRuntime.getForegroundCommand`) and the last pane lines. If the foreground
  is not the client, or the tail matches a known client-blocked banner
  (`Not logged in`, `Please run /login`, `Trust this folder`), return a
  structured `agent_not_ready` result.
- Render that in the chat thread as a system notice ("This agent's client is not
  ready: Not logged in. Start a session or check its terminal.") instead of a
  silent success.

## Verification

Point a test agent at a client that is logged out, send a chat message, and
assert the chat thread shows an `agent_not_ready` system notice naming the reason
— not a silent clear. With a healthy client, the message flows normally.

## Estimated risk

MED — adds a readback step to a hot path; keep it best-effort and time-boxed
(≤1s) so a slow probe never blocks the send. Banner matching is heuristic and
must be additive (never suppress a real delivery on a false negative).

## Approval log

- 2026-08-21T21:59:38+0200 — APPROVED by ai-maestro-hub-session (min-approval-requirement: manager). Re-measured: no `agent_not_ready` result type exists anywhere in lib/services/components/app (0 hits) — a chat message to a not-ready client still vanishes silently, same as filed.

## Notes

- 2026-10-07T07:30:38+0200 — busy-agent false-refusal check (main-agent@ai-maestro, read-only): on a live agent pane, #{pane_current_command} = 2.1.285 (the claude process); the tty foreground group (tpgid) is claude's own pgid; its running child (a bash status-line script) sits in its OWN process group with no controlling tty. So Claude Code children do not become the pane's foreground, and a bash child does not make the pane read as a shell. Not directly observed DURING a Bash tool call — confirm on the next busy agent before closing.
- 2026-10-07T08:47:20+0200 — OWNER RULING (verbatim): "chat refusal - yes, unless you have a smarter solution" (on: refuse only after two bare-shell readings a second apart). main-agent@ai-maestro chose the structural alternative: refuse only when the pane foreground is a shell AND that pane shell has no live child process (the client runs as the shell's child — measured on frank: -zsh pid 13892 -> claude pid 72728; tool calls are children of the client). Race-free instead of narrowing the race with a second read.
- 2026-10-10T04:29:51+0200 — UI half (main-agent@ai-maestro, commit a549db1c4): the desktop ChatView already showed the route's error text and restored the input. MobileChatView showed a generic message, lost the typed text, and its poll cleared the notice; quick replies ignored a refusal; the companion input only logged. Both now show the server's reason (mobile keeps it in a separate state and restores the text; companion shows it for 6 s). Test tests/unit/mobile-chat-send-refusal.test.tsx, 2 cases, both fail with the setSendError call removed; the companion change is untested. The notice is the views' existing error line, not a system message inside the thread as the card's fix proposed. Still open before closing: the card's own check on a logged-out client in the browser (needs the server rebuilt), and the busy-agent confirmation from the 2026-10-07 note.
- 2026-10-10T04:34:00+0200 — CORRECTION to the note above (main-agent@ai-maestro, commit 0a2bd61da): the desktop ChatView was NOT fine. Its fetchMessages clears the shared error at the start of every fetch, so the refusal vanished at the next poll; it now has the same separate send-error state as mobile. Both views clear that state when the message count grows. Tests: tests/unit/mobile-chat-send-refusal.test.tsx (3 cases) and tests/unit/chat-view-send-refusal.test.tsx (1 case), green on re-run; the neuter runs are the worker's and were not repeated. Known and not addressed: on mobile the notice renders above the message list, so in a long thread it may be off screen; a restored multi-line message comes back in a one-line box; for a 500 the text shown is the literal internal_error. Still open before closing: the browser check on a logged-out client (needs a rebuild) and the busy-agent confirmation.
- 2026-10-10T04:49:10+0200 — SECOND CORRECTION (main-agent@ai-maestro, commit a9a779561): the clear-on-new-message added in 0a2bd61da keyed on the message count, which stops growing once a thread reaches the API window (25 desktop, 50 mobile), so it never fired on a long thread. Both views now key on the last message's uuid or timestamp, skip the first load, and reset the notice when the view's agent changes. Known gap: a refusal sent into an empty thread is not cleared by the first message ever to arrive. Tests now 6 across the two files, green on re-run; the agent-change reset and the first-load guard are untested; neuter runs are the worker's. The two checks listed above are still open before closing.
