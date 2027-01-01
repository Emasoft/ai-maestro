# Unit audit — `scripts/agent-core.sh`

**Audited:** `~/ai-maestro/scripts/agent-core.sh` (1.0.0) · branch `governance-rules` · 2026-06-16
**Stance:** adversarial. The script is UNTRUSTED (user-writable PATH, carries the agent's `AID_AUTH`). A finding is REAL only if a concrete server-side gap is shown; where the SERVER enforces the control regardless of the script, the item is `server_enforced=yes` and treated as MOOT.
**Method:** every claim verified against actual source, cited `file:line`.

## What this unit is

`agent-core.sh` is a **library module** sourced by `aimaestro-agent.sh` (per its header, `agent-core.sh:9-11`). It exposes NO subcommand dispatcher. Its only HTTP-touching function is `restart_agent` (`agent-core.sh:388-460`). The rest is local helpers: temp-file mgmt, a local SKILL.md pattern-scanner (`scan_skill_security`), path/name validators, a `claude` CLI runner, and atomic JSON-edit helpers (`safe_json_edit` + the `remove_from_*` wrappers). The JSON-edit helpers operate on **local files** (`settings.json`, `installed_plugins.json`, `known_marketplaces.json`) and never make HTTP calls.

## (a) SYNC — endpoints `restart_agent` calls vs actual route handlers

| Call site | Method + Endpoint | Payload fields | Route handler | Verdict |
|---|---|---|---|---|
| `agent-core.sh:412` | GET `/api/agents/${agent_id}` | — | `app/api/agents/[id]/route.ts:11-36` (`GET`) — `authenticateFromRequest` (CC-GOV-008, L17), `isValidUuid` (L23), returns `{agent:{…}}` | ✓ SYNCED. Script reads `.agent.session.tmuxSessionName // .agent.name // .agent.alias` (L414), `.agent.programArgs` (L416), `.agent.session.status` (L451) — all match the `.agent.*` nesting documented in CLAUDE.md "Common Gotchas #0". |
| `agent-core.sh:426-428` | POST `/api/sessions/${session_name}/command` `{command:"/exit", requireIdle:false}` | `command`, `requireIdle` | `app/api/sessions/[id]/command/route.ts:23-94` (`POST`) | ✓ SYNCED. Field names exact. |
| `agent-core.sh:442-444` | POST `/api/sessions/${session_name}/command` `{command:"claude $program_args", requireIdle:false}` | `command`, `requireIdle` | same as above | ✓ SYNCED. |
| `agent-core.sh:449` | GET `/api/agents/${agent_id}` (re-poll for status) | — | same `GET` as above | ✓ SYNCED. |

**Drift notes (informational, not findings):**
- The `/api/sessions/[id]/command` route is **deprecated** (`command/route.ts:13-17` `logDeprecation` → "Use /api/agents/[id]/session (PATCH) instead") but still fully functional and still enforces auth+RBAC. The script's own comment (`agent-core.sh:433`) already recommends `POST /api/sessions/{name}/restart` for production. No security impact.
- `restart_agent` reads `.agent.session.status` but the canonical session-status shape elsewhere is `.agent.sessions[].status` (array). On a mismatch the `jq` falls back to `"unknown"` and the function still `return 0`s — a cosmetic reporting issue, not a security one.

## (b) AUTH SURFACE

**Token attachment is correct.** `restart_agent` builds `auth_args=(-H "Authorization: Bearer $AID_AUTH")` only when `AID_AUTH` is set (`agent-core.sh:405-408`) and passes it to every curl (`L412, L426, L442, L449`). The header value is a single array element, immune to word-splitting/header-injection in the curl invocation.

**No privilege-relevant field can be injected to escalate.**
- `restart_agent` sends only `{command, requireIdle:false}` — no `requestedBy` / `title` / `role` / `scope` / `agentId` body field exists in either payload (`L425, L441`).
- `agent_id` and `session_name` appear ONLY in the **URL path**, as a target selector — they are not identity claims. The server resolves the caller's identity FRESH from the bearer token (`lib/agent-auth.ts:48-176`), never from the URL or body, and `authorize()` resolves the title server-side (`lib/authorization.ts:80` — `auth.governanceTitle || lookupGovernanceTitle(auth.agentId)`), never from client input.
- The mutating endpoint is double-gated: route `authenticateFromRequest` THEN `authorize(auth,'send-command',targetAgent.id)` (`command/route.ts:36-49`), AND the service repeats Gate-0 `authorize('send-command', targetAgent.id)` for non-system-owner callers (`services/sessions-service.ts:1048-1069`). `send-command` falls into `authorize`'s general rules: self-target denied (`authorization.ts:150-152`), MANAGER allowed on others, COS own-team only, **everyone else denied** (`authorization.ts:157-178`). A non-privileged agent cannot restart another agent.
- No script field lets the caller mint or forge an `X-Sudo-Token`; `restart_agent` never sends one (the command route is not strict, so none is required). No escalation surface here.

**No `AIMAESTRO_SUDO_TOKEN` pass-through in this module** (that pattern lives in `aimaestro-governance.sh`/`teams.sh`/`hook.sh`, not here). Not applicable to `agent-core.sh`.

## (c) INJECTION — command / JSON / URL-path / path-traversal

- **JSON injection — NONE.** Both payloads are built with `jq -n --arg cmd "$start_cmd"` (`L425, L441`), which JSON-encodes the value safely. Even a `program_args` containing quotes/braces/newlines is escaped by `jq`.
- **Server-side command injection — NONE.** The `command` string is delivered to tmux via `runtime.sendKeys(sessionName, command, { literal: true, enter: addNewline })` (`services/sessions-service.ts:1089`). `literal:true` types the text as verbatim keystrokes into the agent's pane; the server NEVER shell-evaluates it. `start_cmd="claude $program_args"` (`agent-core.sh:439`) is plain bash string concatenation assigned to a variable (never `eval`'d), then JSON-encoded — no host-shell injection in the script either.
- **URL-path injection — server-enforced (MOOT).** `session_name` is interpolated into `${api_base}/api/sessions/${session_name}/command` (`L426, L442`) WITHOUT calling the module's own `validate_tmux_session_name`. But (i) `session_name` is server-originated (read back from the registry GET at `L414`), and (ii) the destination route validates `^[a-zA-Z0-9_@.-]+$` and returns 400 on any path-traversal/odd char (`command/route.ts:30-32`). So a crafted name cannot traverse the path server-side. LOW defence-in-depth observation only.
- **`scan_skill_security` is a bypassable LOCAL pattern grep, not a security boundary** (`agent-core.sh:77-186`). It greps SKILL.md text for ~11 patterns and even prints its own bypass hint (`L174`). It NEVER touches the API, so there is no server enforcement to moot — but it is also not the boundary for anything `agent-core.sh` itself does (it's invoked by the local-FS `skill install` path in the sibling `agent-skill.sh`, which is the unit that owns that finding). Within `agent-core.sh` it is dead-weight, not a vuln.
- **`safe_json_edit` / `remove_from_*` operate on local files only** (`L482-763`); jq args are passed via `--arg` (safe). The "exact diff verification" (`L563-654`) is local data-integrity hardening, irrelevant to the server boundary. No HTTP, no injection surface reachable by a remote actor.
- **`validate_cache_path` / `check_no_symlinks_in_path` / `sanitize_for_display`** are local helpers; `validate_cache_path` uses `--arg`-free but quoted interpolation and a `[[ ]]` prefix check — sound. No injection.

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| AC-01 | `restart_agent` does not validate the server-returned `session_name` before interpolating it into the request URL path | LOW | `agent-core.sh:414,426,442` | `session_name` from `jq` is placed into `${api_base}/api/sessions/${session_name}/command` with no `validate_tmux_session_name` call. The value is server-originated and the destination route rejects anything outside `^[a-zA-Z0-9_@.-]+$` with HTTP 400 (`command/route.ts:30-32`), so no traversal is possible server-side. | yes | L2 | Defence-in-depth only: call `validate_tmux_session_name "$session_name"` after `L416` and abort on failure. Not required for safety. |
| AC-02 | `scan_skill_security` is an advisory, trivially-bypassable local pattern scanner presented as a "BLOCK" gate | LOW | `agent-core.sh:77-186` (esp. `:170-176`) | Pure `grep` over SKILL.md text; the function itself prints "To bypass (NOT recommended): … install the files directly" (`:174`). It makes no API call, so the SERVER never sees it. Within `agent-core.sh` it gates nothing the module itself does; the real exposure (user-scope `skill install` writing `~/.claude/skills/` with only this scan) belongs to `agent-skill.sh`, not this unit. | n/a (no API; not a server control) | L1 | Treated as advisory by design. Real fix is to route skill installs through a server endpoint (owned by the `agent-skill.sh` unit + a server route), where a future code-signing / scan-before-execute gate (L1) is the durable control. No change needed in `agent-core.sh`. |

## Bottom line for this unit

`agent-core.sh` exposes a single HTTP entry point (`restart_agent`) whose two endpoints are **in sync** with the current route handlers, attaches the agent bearer token **correctly**, sends **no privilege-relevant body field** that could escalate, and has **no JSON / command / URL-path injection** reachable by a remote actor — the command text is JSON-encoded by `jq` and delivered to tmux as `literal:true` keystrokes (`sessions-service.ts:1089`), never shell-evaluated. Both the route (`command/route.ts:36-49`) and the service (`sessions-service.ts:1048-1069`) independently enforce `authenticateFromRequest` + `authorize('send-command', targetAgent.id)` with the title resolved server-side, so a tampered copy of this script cannot drive another agent's pane beyond what the comm-graph already permits. The two findings are LOW and either server-enforced-MOOT (AC-01) or not-a-server-control-by-design (AC-02). No CRITICAL/HIGH/MEDIUM issues in this unit.
