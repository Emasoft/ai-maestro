# API Gap Analysis — Terminal interaction, agent state monitoring, command queueing

Scope: read-only mapping of AI Maestro (`~/ai-maestro`). No git/gh used.

---

## 1. Generic "send text/keys to session" endpoint

**EXISTS** — three surfaces, not just the fixed stop/restart/kill sequences:

- `PATCH /api/agents/[id]/session` — `app/api/agents/[id]/session/route.ts:51-114`. Accepts `{ command: string, requireIdle?, addNewline? }` (arbitrary literal text) OR `{ commandKey: string }` (allowlisted). Dispatches to `sendAgentSessionCommand()` in `services/agents-core-service.ts:1536`, which calls the underlying `sendCommand()`. This is the current canonical route (per its own docstring at line 15/48).
- `POST /api/sessions/[id]/command` (deprecated but functional, `app/api/sessions/[id]/command/route.ts:1-95`, marked `@deprecated` line 7, "removal target v0.28.0"). Accepts `{ command: string, requireIdle?, addNewline? }`. Calls `sendCommand()` in `services/sessions-service.ts:1136-1199`, which does `runtime.sendKeys(sessionName, command, { literal: true, enter: addNewline })` — arbitrary literal text to tmux.
- WebSocket `/term` PTY bridge (`server.mjs:1474-1507`) — accepts raw keystrokes directly: any non-JSON message is written verbatim to the PTY (`sessionState.ptyProcess.write(message)`, line 1503). This is what the browser terminal UI itself uses when a human types; JSON messages are reserved for `{type:'resize'}` / `{type:'set-logging'}`. No REST wrapper — WS-only.

Both REST paths gate on `requireIdle` (default true) → HTTP 409 `{error:'Session is not idle'}` when not idle (`sessions-service.ts:1187-1193`). Both are guarded by `authorize('send-command', targetAgentId)` (`agents-core-service.ts:1560-1571`, `sessions-service.ts:1158-1176`).

## 2. Sending slash-commands (`/compact`, `/reload-plugins`) programmatically

**EXISTS** — `lib/agent-commands.ts:1-109`. A curated allowlist `AGENT_COMMANDS` (`reload-plugins`, `compact`, `clear`, `janitor-arm`, `janitor-disarm`, `janitor-pause`, `janitor-unpause`, `janitor-audit`), each mapping a stable `key` to a fixed literal `command` string + `requiresIdle` + optional `destructive` flag. Consumed by `PATCH /api/agents/[id]/session` via `commandKey` (`app/api/agents/[id]/session/route.ts:76-86`) — resolves the key, rejects unknown keys with 400, and sends only the fixed literal (never arbitrary text) through the same `sendAgentSessionCommand` path as item 1.
Also reachable with **arbitrary** slash-command text (not just the 8 curated ones) via the generic `command` field on the same route or the deprecated `/command` route — e.g. `{command: "/some-other-slash-cmd"}` — since neither route restricts `command` content beyond "non-empty string".

## 3. Reading an agent's LIVE state via API — 5-state model, notificationType, subagentCount

**EXISTS**, multiple layers:

- **Hook write path**: `ai-maestro-hook.cjs` (`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.8.0/scripts/ai-maestro-hook.cjs`) writes `~/.aimaestro/chat-state/<sha256(cwd)[:16]>.json` on every hook event (`writeState()`, lines 115-145). File is 0600, dir 0700.
- **Server read**: `getHookState(workingDir)` in `services/sessions-service.ts:174-208` reads that file, returns `{status, notificationType, subagentCount}` (subagentCount only forwarded if a validated finite number ≥0, else `undefined`). Separately, `readSubagentCount()` in `lib/session-safe-state.ts:39-51` is the single source the stop/restart routes trust for the exit-safety gate.
- **Broadcast**: the hook CLI posts to `POST /api/sessions/activity/update` (`app/api/sessions/activity/update/route.ts:1-91`) with `{sessionName, status, hookStatus, notificationType}` (note: **no subagentCount** in this particular payload's destructured fields — line 22 only pulls `sessionName, status, hookStatus, notificationType`, though the hook CLI's `activity` args do include `--subagent-count`; needs a closer trace of `broadcastActivityUpdate()` in `sessions-service.ts` to confirm whether it's silently dropped or forwarded elsewhere — not fully traced in this pass).
- **Client consume**: `hooks/useSessionActivity.ts:11-42` — `SessionActivityInfo{status, notificationType, subagentCount}` over `ws://.../status`, with `/api/sessions/activity` GET polling fallback (`fetchActivity()` line 73-86).
- **UI ladder**: `lib/agent-status.ts:32-88` `resolveAgentStatus()` — the actual "5-state" model is really an 8-priority ladder: Exited → Rate limited → API error → Permission → Waiting(±subagents) → Active → Idle → Hibernated/Offline. Matches the checklist's exited/permission/waiting/active/idle plus two newer states (`rate_limited`, `api_error` from `StopFailure`).
- **Cheap poll**: `GET /api/sessions/[id]/pane-status` (`app/api/sessions/[id]/pane-status/route.ts`) — `programRunning`/`paneCommand` via direct tmux query, no hook dependency, used for the wake/restart transition lock.

## 4. Detecting + READING a pending AskQuestion / permission prompt

**PARTIALLY EXISTS — capture yes, API exposure no.**

- The hook DOES capture rich data for a tool-**permission** prompt (`PermissionRequest` event, `ai-maestro-hook.cjs:253-320`): `toolName`, `toolInput` (raw), a human-readable `description` (special-cased for Edit/Write/Bash/Read/Grep, generic `Allow ${toolName}?` otherwise), and a synthesized `options` array with `{key, label, action}` (Yes / session-scoped / always-allow / "type here to respond"). This is preserved into the subsequent `Notification:permission_prompt` state (10s freshness window, lines 342-371) and all written to `~/.aimaestro/chat-state/<hash>.json` under `status:'waiting_for_input'`.
- **MISSING**: no distinct handling for Claude's `AskUserQuestion` tool specifically — grep for `AskUserQuestion` across the live app/plugin source returns zero hits (only stray matches in an unrelated `scripts_dev/fix-claude-pollution/...` clone tree). If `AskUserQuestion` triggers a `Notification:idle_prompt` (not `permission_prompt`) as it typically does in Claude Code (it's not a permission-gated tool), the hook only writes `{status:'waiting_for_input', message: input.message || 'Waiting for your input...'}` — the actual question text and its answer choices are **not extracted** anywhere.
- **MISSING (API)**: no API route/service reads `toolName`/`toolInput`/`description`/`options` out of the chat-state file. `getHookState()` (item 3) only surfaces `{status, notificationType, subagentCount}` — it drops the richer fields on the floor. Grep for `toolInput`/`permission_request`/`chat-state` across `app/api/**` returns only `app/api/sessions/activity/update/route.ts` (the hook's own POST-in endpoint, which also only accepts `sessionName/status/hookStatus/notificationType` — no toolInput/options/description fields in its body). So there is no GET endpoint a client could call to retrieve the pending question's text and choices.
- Adjacent partial workaround that exists: raw pane text can be screen-scraped via `tmux capture-pane` (used in `app/api/sessions/[id]/restart/route.ts:192-196` for abandon-dialog detection, and in `server.mjs:1450` for terminal history) — this is unstructured text, not a parsed question/options API.

## 5. ANSWERING an AskQuestion/permission prompt via API

**EXISTS but narrow — only a hardcoded "yes" (`y`), not option selection.**

- UI: `components/AgentProfile.tsx` `handleApprove()` (lines 486-500) — enabled only when `isPermissionPrompt` (line 335, `notificationType === 'permission_prompt'` and program running). Calls `sendCommandToSession('y')` (line 293-305), which `fetch(POST /api/sessions/{id}/command, {command:'y', addNewline:true, requireIdle:false})` — the deprecated route from item 1.
- **Gap**: the hook (item 4) builds a full `options` array with multiple choices (key `1`=Yes, `2`=session-scoped allow, `3`=always-allow, `4`=custom text) — but the UI never surfaces or lets the user pick anything other than option 1 (`y`). There is no button/endpoint call that sends `2`, `3`, or free-form text for the "type here to tell Claude what to do differently" option. Since item 4's API exposure is also missing, the frontend has no data to build such a picker from even if it wanted to.
- For a generic `AskUserQuestion` multi-choice menu (distinct from tool-permission `options`), there is no answering mechanism beyond the fully-generic `command` field from item 1 (an operator could, in theory, send an arbitrary digit/text via `PATCH /api/agents/[id]/session`, but nothing in the UI/service layer knows what digit corresponds to what choice — see item 4).

## 6. ENQUEUEING a command for when the agent becomes idle/online

**EXISTS but CLIENT-SIDE ONLY, and RESTART-only (not generic-command).**

- `hooks/useRestartQueue.ts:52-200` — `useState<Map<string, RestartRequest>>` held in React component state. `queueRestart(sessionName, program?, programArgs?)` / `queueRestartAll()` add entries; a `useEffect` polls `getSessionActivity()` every 1s (lines 123-190) and fires `POST /api/sessions/{id}/restart` the moment `notificationType === 'idle_prompt'` **and** `subagentCount` is not provably >0 (line 139-140, client-side courtesy check mirroring the server's `evaluateExitGate`).
- **MISSING (server-side persistence)**: the queue is an in-memory `Map` in a React hook — it does not survive a page reload, a browser tab close, or any server restart. There is no server-side queue/table (no `~/.aimaestro/...` file, no DB row) recording "run X when agent Y becomes idle." If the browser tab isn't open and polling, nothing fires.
- **MISSING (generic command queueing)**: the queue only ever calls the fixed `/restart` endpoint (relaunch with same/registry args) — there is no equivalent `queueCommand(sessionName, command)` that would defer an arbitrary `sendCommand`/`commandKey` call until idle. A caller wanting "run `/compact` when the agent goes idle" would have to build this itself; no existing primitive does it.
- **MISSING (hibernated-agent handling)**: for a hibernated/offline agent (no live tmux session, hence no `/status` WS broadcasts), `getSessionActivity(sessionName)` returns `null` indefinitely, so `notificationType` never becomes `'idle_prompt'` and the queued restart request sits forever with no timeout, no wake-and-then-restart fallback, and no user-facing indication that the queue entry is stuck. `queueRestartAll` and `queueRestart` do not check online/hibernated status before enqueueing.

---

## Summary counts

| # | Item | Verdict |
|---|------|---------|
| 1 | Generic send-text/keys endpoint | EXISTS |
| 2 | Programmatic slash-commands | EXISTS |
| 3 | Read live 5-state / notificationType / subagentCount | EXISTS |
| 4 | Read pending AskQuestion/permission text+options via API | PARTIAL (captured by hook, not exposed by any API; no AskUserQuestion-specific handling) |
| 5 | Answer AskQuestion/permission prompt via API | PARTIAL (only hardcoded "y"; no option-index/free-text answering) |
| 6 | Enqueue command for idle/online agent | PARTIAL (client-only, restart-only, no hibernated-agent handling, no server persistence) |

3 fully EXISTS / 3 PARTIAL-with-real-gaps (0 fully MISSING).
