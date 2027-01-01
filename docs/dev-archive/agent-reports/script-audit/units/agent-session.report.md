# Unit audit — `scripts/agent-session.sh`

**Audited fork:** `~/ai-maestro` (branch `governance-rules`), READ-ONLY.
**Date:** 2026-06-16.
**Module:** `scripts/agent-session.sh` — session lifecycle commands sourced into `aimaestro-agent.sh`:
`cmd_session` (subcmds: `add`, `remove`, `exec`, `command`, `activity-update`, `user-input`),
`cmd_resolve`, `cmd_hibernate`, `cmd_wake`, `cmd_restart`.

**Adversarial premise:** the script is UNTRUSTED (user-writable PATH, carries the agent's
`AID_AUTH`). A finding is REAL only if there is a concrete SERVER-side gap. Where the server
re-derives identity / re-checks authorization / neutralizes the payload regardless of what the
script sends, it is marked `server_enforced=yes` and treated as MOOT.

---

## Endpoint SYNC map (script call → actual route handler, verified)

| Subcommand | Script sends | Route handler (file:line) | Reads what | SYNC |
|---|---|---|---|---|
| `session add` | POST `/api/agents/{id}/session` body `{role}` (`agent-session.sh:73,83`) | `app/api/agents/[id]/session/route.ts:17` `requireAuth` → `linkAgentSession(id, body, ctx)` :34 | full `body` → service | ✓ OK |
| `session exec` | PATCH `/api/agents/{id}/session` body `{command}` (`agent-session.sh:183,192`) | `route.ts:50` `requireAuth` → `sendAgentSessionCommand(id,{command,requireIdle,addNewline},ctx)` :68 | `command`,`requireIdle`,`addNewline` | ✓ OK (script omits `requireIdle`/`addNewline`; default applied) |
| `session remove` | DELETE `/api/agents/{id}/session?all=true` OR `?index=N` (`agent-session.sh:125,135`) | `route.ts:128` `enforceAuth`; reads ONLY `?deleteAgent` (:141) + `?kill` (:192) → `unlinkOrDeleteAgentSession(id,{kill,deleteAgent,sessionIndex},ctx)` :191 | `kill`,`deleteAgent`,`sessionIndex` | ✗ MISMATCH — see F1 |
| `session command` | POST `/api/sessions/{name}/command` body `{command,requireIdle,addNewline}` (`agent-session.sh:236,241`) | `app/api/sessions/[id]/command/route.ts:24` (deprecated) auth + `authorize('send-command',targetAgent.id)` :47 → `sendCommand` | `command`,`requireIdle`,`addNewline` | ✓ OK (route deprecated, removal target v0.28.0 — F4) |
| `session activity-update` | POST `/api/sessions/activity/update` body `{sessionName,status?,hookStatus?,notificationType?}` (`agent-session.sh:264-272`) | `app/api/sessions/activity/update/route.ts:12` `enforceAuth` :15; reads `sessionName,status,hookStatus,notificationType` :22 | exact match | ✓ field names OK; per-session authz gap = F3 |
| `session user-input` | POST `/api/sessions/me/user-input` (no body) (`agent-session.sh:285`) | `app/api/sessions/me/user-input/route.ts:29` `authenticateFromRequest` :30, self-only | — | ✓ OK |
| `hibernate` | POST `/api/agents/{id}/hibernate` (no body) (`agent-session.sh:374`) | `app/api/agents/[id]/hibernate/route.ts:11` auth :23 → `hibernateAgent` Gate 0 | optional `sessionIndex` | ✓ OK (script can't pass `sessionIndex`; default 0 — minor functional gap, not security) |
| `wake` | POST `/api/agents/{id}/wake` (no body) (`agent-session.sh:415`) | `app/api/agents/[id]/wake/route.ts:16` auth :28 → `wakeAgent` Gate 0 | optional body | ✓ OK |
| `restart` | POST `/api/sessions/{name}/command` ×2 (`/exit`, `claude $program_args`) via `restart_agent` (`agent-core.sh:427,443`) | same as `session command` route | `command`,`requireIdle` | ✓ OK (F5 = local `start_cmd` construction note) |
| `resolve` | GET `/api/agents` and GET `/api/agents/{id}` (`agent-session.sh:322,328`) | read-only collection/lookup | — | ✓ OK |

---

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| F1 | `session remove --all` / `--index N` query params are silently ignored by the route (SYNC/correctness bug, not escalation) | MEDIUM | `agent-session.sh:125`; `app/api/agents/[id]/session/route.ts:141,192`; `services/agents-core-service.ts:1642,1678` | Script builds `?all=true` or `?index=${index}`. The route reads ONLY `searchParams.get('deleteAgent')` (:141) and `searchParams.get('kill')` (:192); it never reads `all` or `index`. `unlinkOrDeleteAgentSession` destructures `{kill, deleteAgent, sessionIndex}` from a BODY-shaped param object (:1642) — but DELETE sends no body. Net effect: `--all`/`--index N` both fall to the session-only branch (:184-194) with `kill=false`, `sessionIndex=0` → only `unlinkSession` runs; no tmux kill, requested index ignored. The user-facing "Session removed" success (`agent-session.sh:144`) is misleading. | yes (auth holds: `enforceAuth` :132 + `authorize('delete-session')` `agents-core-service.ts:1659-1663`) | — (correctness, not a security gate) | Server: accept `?kill` and `?index` query params on DELETE (or have the script pass `?kill=true` + `?index=N`). This is a wiring bug, not an authz hole — no remediation needed for the boundary, only for correctness. |
| F2 | `session remove` reaches the sudo-gated `?deleteAgent=true` path? — NO; the script can never trigger sudo, so the inv-scripts "strict→requireSudoToken" note overstates what this script does | LOW | `agent-session.sh:97-145`; `route.ts:159-161` | The ONLY strict (`requireSudoToken`) path under DELETE `/api/agents/[id]/session` fires when `?deleteAgent=true` (`route.ts:159`). `cmd_session_remove` NEVER sends `deleteAgent` (only `all`/`index`). So this script cannot delete an agent and cannot mint/relay a sudo token (no `X-Sudo-Token`/`AIMAESTRO_SUDO_TOKEN` anywhere in this file). The agent-deletion bypass that route.ts:143-182 was hardened against is unreachable from here. Documentation-accuracy note, not a vuln. | yes (sudo path exists and is correct; this script doesn't exercise it) | L2 (server-authority — confirmed solid) | None. Inventory could clarify that `session remove` hits the non-strict unlink path, not the strict agent-delete path. |
| F3 | `activity-update` (and `session command`'s sibling activity feed) — server verifies identity but NOT per-session ownership: any authed agent can post a fake activity/notification badge for ANY session | LOW | `agent-session.sh:251-276`; `app/api/sessions/activity/update/route.ts:13-44` (esp. comment :24-36) | Route calls `enforceAuth` (identity verified) then `broadcastActivityUpdate(sessionName, …)` with NO check that `sessionName` resolves to `auth.agentId`. In-code comment (API2-MIN-10, :24-36) acknowledges the gap and declines the fix on perf grounds. `sessionName` is format-validated (`^[a-zA-Z0-9_@.-]+$` :39) but not ownership-checked. The script `cmd_session_activity_update` faithfully exposes this — a tampered/crafted call can spoof another session's status badge. Impact: a few seconds of misleading UI state; no data write, no privilege change, no command delivery. | partial (identity yes; per-target ownership NO) | L2 (server-authority — incomplete) | Server: cache an in-memory `agentId→sessionName` map and reject when `sessionName` does not belong to `auth.agentId` (the comment's own O(1) proposal). Until then, accept the residual badge-spoof risk (low, single-user/Tailscale deployment). |
| F4 | `session command` / `restart` route at `/api/sessions/[id]/command` is DEPRECATED (removal target v0.28.0) — script still depends on it | LOW | `agent-session.sh:241`; `agent-core.sh:427,443`; `app/api/sessions/[id]/command/route.ts:6-18` | Route header marks it `@deprecated … Removal target: v0.28.0` and emits a deprecation warning. Both `cmd_session_command` and `restart_agent` POST here. When removed, these subcommands break (`cmd_session_command` should migrate to PATCH `/api/agents/{id}/session`). Operational/drift risk, not security. | yes (route still fully auth+RBAC gated while it exists: `authorize('send-command')` :47) | — (lifecycle/drift) | Migrate `cmd_session_command`/`restart_agent` to the agent-keyed PATCH endpoint before v0.28.0 removes the deprecated route. No security action. |
| F5 | `restart_agent` builds `start_cmd="claude $program_args"` from registry `programArgs` and ships it as literal tmux text — a tampered `programArgs` would be injected verbatim into the relaunch command line | LOW | `agent-core.sh:417,438-445`; server: `services/sessions-service.ts:1089` → `lib/agent-runtime.ts:303` | `program_args=$(jq -r '.agent.programArgs')` then `start_cmd="claude $program_args"`, JSON-encoded via `jq -n --arg` (safe at the wire) and POSTed. Server delivers it via `sendKeys(..., {literal:true})` = `execFileAsync('tmux',['send-keys','-t',name,'-l',keys])` — NO shell, so there is no shell-escape; the string lands as literal text in the target REPL's relaunch line. The only way to poison `programArgs` is the Change* pipeline, which is sudo-gated server-side (`PATCH /api/agents/[id]` changeable-field → `requireSudoToken`). So this script adds no new write path; it only consumes a value an attacker cannot set without a sudo token. | yes (write of `programArgs` is sudo-gated; `sendKeys` literal/execFile prevents shell injection) | L2 (server-authority) | None for the boundary. Defensive nicety: validate `program_args` against an allow-list before composing `start_cmd`. |
| F6 | `session command` / `exec` / `restart` deliver a caller-controlled string as literal text into a TARGET agent's Claude REPL — prompt-injection vector (content-level), gated only by the comm-graph | LOW | `agent-session.sh:232,241,183,192`; `agent-core.sh:427,443`; server: `app/api/sessions/[id]/command/route.ts:47` + `app/api/agents/[id]/session/route.ts:68` + `lib/agent-runtime.ts:303` | The `command` field is sent (JSON-safe via `jq -n --arg`) and the server pushes it with literal `send-keys -l`, so it appears as user input in the destination agent's terminal. This is NOT a shell injection (no shell on either end) — it is a prompt/command injection INTO the target agent. The ONLY gate is `authorize(auth,'send-command',targetAgent.id)` (`command/route.ts:47`, `sendCommand` `sessions-service.ts:1065`), i.e. the directed communication graph keyed on the SERVER-derived caller title. A caller can only push text to sessions the comm graph permits. No privilege-relevant body field (`requestedBy/title/scope/agentId`) exists to widen this. | yes (comm-graph `authorize('send-command')` server-derived title; `X-Agent-Id`/title never client-trusted) | L2 (server-authority — solid) | None. The boundary is the comm graph, which is server-enforced. Track only as the standing "agents can prompt-inject peers they're allowed to message" property. |
| F7 | No privilege-relevant injectable field anywhere in this module; identity/title are server-resolved, `RESOLVED_AGENT_ID` is a target selector only | INFO (no vuln) | `agent-session.sh:73,183,236,264` (all payloads via `jq -n --arg`); `lib/agent-auth.ts:48-176`; `lib/authorization.ts:80` | The only semantically-charged body field this module sends is `{role}` on `session add` (`agent-session.sh:73`) — a session-label role string (`assistant`), NOT a governance title; it is consumed by `linkAgentSession` as session metadata and cannot influence RBAC. Every authorization decision derives the caller's title from the verified token via `authorize` (`authorization.ts:80`), never from the URL `{id}` or any body field. A tampered script that swaps `RESOLVED_AGENT_ID` only changes the TARGET; the server still authorizes the verified caller against that target. | yes | L2 | None — confirms the boundary holds. |
| F8 | Client-side request construction is injection-safe (URL-path + JSON encoding + regex guards) | INFO (no vuln) | `agent-session.sh:231` (session-name regex `^[a-zA-Z0-9_@.-]+$`), `:73,183,236,264,236` (`jq -n --arg`); `agent-core.sh:230-242,288-300,433`; `agent-helper.sh:625-632,683` (`jq -sRr @uri`) | `cmd_session_command` regex-validates the session name before URL interpolation (`:231`). All JSON bodies use `jq -n --arg`/`jq --arg` (proper escaping). `resolve_agent` validates agent/host names (`agent-helper.sh:625-632`) and URL-encodes queries (`:683`). `cmd_wake --attach` runs LOCAL `tmux attach-session -t -- "$session_name"` only after `validate_tmux_session_name` (anchored regex, no leading hyphen — `agent-core.sh:230-242`) and uses the `--` end-of-options guard (`:433`). No `eval`, no unquoted expansion into a shell command, no path traversal. | n/a (no boundary needed — client hygiene only) | — | None. Script-side validation here is defence-in-depth and moot for the server boundary, but it is correctly implemented. |

---

## Verdict

`scripts/agent-session.sh` introduces **no real privilege-escalation or identity-spoofing
vector**. The server is the boundary and it holds for this module:

- Every mutating endpoint it touches runs `requireAuth`/`enforceAuth`/`authenticateFromRequest`
  (identity server-resolved from the token) and, for command delivery, `authorize('send-command',
  targetAgent.id)` against the **server-derived** caller title.
- There is **no client-supplied privilege field** (no `requestedBy/title/scope/agentId` in any
  body); the lone `{role}` field is a session label, not a governance title.
- The script attaches **only** `Bearer $AID_AUTH` and never sends `X-Sudo-Token`/
  `AIMAESTRO_SUDO_TOKEN`, so it cannot satisfy any strict route (the one strict path under its
  endpoints — DELETE-session-with-`?deleteAgent=true` — is never sent, F1/F2).
- The tmux command boundary uses `execFileAsync` literal `send-keys -l` (`agent-runtime.ts:303`)
  → no shell injection; the residual surface is content-level prompt-injection INTO peers the
  comm graph already permits (F6) — a server-gated property, not a script bug.

**Actionable items are non-security wiring/lifecycle issues:** F1 (DELETE query params `all`/
`index` silently dropped — correctness), F4 (depends on a route deprecated for v0.28.0). The two
genuine server-side gaps surfaced (F3 activity-update per-session ownership; the F6 standing
prompt-injection property) are **server-owned, low-impact, and already documented in-code**
(API2-MIN-10) — neither is exploitable for escalation under the single-user, Tailscale-only
deployment. All are `layer=L2` (server-authority), none reducible by L1 code-signing alone.

~/ai-maestro/reports/script-audit/units/agent-session.report.md
