# amw-panel-preview.sh — authed S1-S9 re-run (hub, owner auth, R32 ruling)

Wrapper: ~/Code/AI-MAESTRO-WEBDESIGN-AGENT/bin/amw-panel-preview.sh (their commit 1f9dbbd)
CLI: ~/.local/bin/aimaestro-panel.sh (cmp == repo scripts/aimaestro-panel.sh)
Agent: TestBot d6a55598-5191-428d-896a-503e312c7a72 · viewer: dev-browser `ai-maestro-scenarios` dashboard page, logged in

| Step | Verb | Raw response | Verdict |
|---|---|---|---|
| S1 | fixture /tmp/amw-panel-e2e.html V1 | — | ok |
| S2 | wrapper `show --html-file` | `{"ok":true,"action":"set","delivered":1}` then `open` → HTTP 403 sudo_required | PARTIAL — FINDING-1 |
| S2b | CLI `open` (fresh mint) | `{"ok":true,"action":"open","delivered":1}` exit 0; iframe srcdoc = "amw-panel e2e V1 / click me" | PASS (visual verified, screenshot S02) |
| S3 | wrapper `status` | `{"connectedClients":1,"pendingFeedback":0}` exit 0 | PASS |
| S4 | CLI `set --html-file` V2 | `{"ok":true,"action":"set","delivered":1}`; iframe = "amw-panel e2e V2 / click me" | PASS |
| S5 | wrapper `refresh` | `{"ok":true,"action":"refresh","delivered":1}` exit 0 | PASS |
| S6 | click #ok in iframe; wrapper `feedback` ×2 | #1 `{"count":1,"events":[{"payload":{"kind":"click","tag":"button","id":"ok","classes":null,"text":"click me","href":null,"dataset":{}},"receivedAt":"2026-08-19T17:11:55.776Z"}]}` · #2 `{"count":0,"events":[]}` | PASS |
| S7 | wrapper `close` | `{"ok":true,"action":"close","delivered":1}` exit 0 | PASS |
| S8 | CLI `set` after close (dashboard still on TestBot) | `{"ok":true,"action":"set","delivered":1}` | expectation WRONG — FINDING-2 |
| S8b | CLI `set` with dashboard on Frank | `{"ok":true,"action":"set","delivered":0}` | PASS (the real 0 case) |
| S9 | wrapper `status`, no --agent, env unset | `amw-panel-preview: no agent id — pass --agent or export AIMAESTRO_AGENT / AID` exit 2 | PASS |
| cleanup | CLI `close` | `{"ok":true,"action":"close","delivered":1}`; iframe absent | done |

## FINDING-1 — composite `show` vs one-shot USER sudo
`show` = `set` + `open` = TWO strict POSTs. A USER sudo token is one-shot and bound to one op, so the second call 403s. Agent callers (AID_AUTH + title) are unaffected — the wrapper is agent-first, so this is a DOC item, not a bug: state in the header that a human/USER caller must use per-op verbs (`set`, then `open`) with a fresh token each, or that `show` is agent-only.

## FINDING-2 — `delivered` semantics (S8 expectation)
`delivered` = connected panel CHANNELS = dashboards that currently have this agent ACTIVE (route doc, app/api/agents/[id]/panel/route.ts L20-22). It is NOT "panel visible": after `close` the dashboard keeps the channel, and `panel:set-html` bumps `openSignal` (hooks/usePanelWebSocket.ts) — so `set` after `close` re-opens and reports 1. The true 0 is "no dashboard has the agent active" (S8b). Your header wording ("no dashboard had the panel channel open") is already correct; only the S8 protocol expectation needs to change.

## Incidental
- USER sudo quota: MAX 2 outstanding tokens; two failed attempts (wrong path / wrong arg order) left 2 unconsumed ⇒ 429 sudo_token_quota_exceeded for 60 s. Mint immediately before each op.
- CLI arg order is `set <agent> --html-file`, not `--agent`.
