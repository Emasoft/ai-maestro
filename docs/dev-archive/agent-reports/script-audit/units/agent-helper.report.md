# Unit Audit — `scripts/agent-helper.sh`

**Audited fork:** `~/ai-maestro` (branch `governance-rules`) · **Date:** 2026-06-16 · READ-ONLY.
**Unit:** `scripts/agent-helper.sh` (1025 lines, sourced LIBRARY — `# Usage: source …`, line 10 — not a standalone subcommand dispatcher).
**Method:** every claim verified against actual source, cited `file:line`. Adversarial stance: a finding is REAL only if a concrete server-side gap exists; if the server enforces regardless of the script, `server_enforced=yes` ⇒ MOOT.

## What this unit is

A sourced helper library providing: the shared auth-arg builder `_build_auth_args` (181-187) used by `agent-commands.sh`/`agent-session.sh`/`agent-skill.sh`/`agent-plugin.sh`; the `_api_request` GET wrapper (135-169); agent read helpers (`get_agent_working_dir`/`get_agent_session_name`/`get_agent_data`/`list_agents`); the unified `resolve_agent` (598-801); validation (`validate_agent_name`, `check_agent_exists`, `check_api_running`); the local-FS scaffolder `create_project_template` (306-499); and export/import helpers. **Every HTTP call in this unit is GET (read-only); the only mutating effect is local filesystem writes by `create_project_template`/`run_claude_in_agent_dir`.**

## (a) SYNC — endpoints vs handlers

| Caller (func@line) | Method + Endpoint | Exists? | Server auth (verified) | server_enforced | Note |
|---|---|---|---|---|---|
| `get_agent_working_dir`@214, `get_agent_session_name`@251, `get_agent_data`@287 | GET `/api/agents/{id}` | yes | `authenticateFromRequest` + fail-closed on `auth.error` (`app/api/agents/[id]/route.ts:18-21`) + `isValidUuid(id)` (`:24`) | yes | reads `.agent.workingDirectory`/`.sessions[0].tmuxSessionName`/`.agent.name` — shape matches handler `result.data` |
| `list_agents`@296 | GET `/api/agents` | yes | `authenticateFromRequest` (`app/api/agents/route.ts:39-40`, CC-GOV-008) | yes | read-only |
| `resolve_agent`@687, `check_agent_exists`@825 | GET `/api/agents?q={enc}` | yes | same as above | yes | query `@uri`-encoded (683, 822); reads `.agents[0].id`/`.alias`/`.name` |
| `resolve_agent`@708 (2b direct) | GET `/api/agents/{agent_part}` | yes | `authenticateFromRequest` + **`isValidUuid` (`route.ts:24`)** | yes | SYNC QUIRK — see F2 |
| `resolve_agent`@655 (Phase 1) | GET `/api/messages?action=resolve&agent={agent_part}` | yes | route not re-traced this pass (read-only resolve) | partial/unknown | follow-up; reads `.resolved.agentId`/`.alias`/`.displayName` |
| `resolve_agent`@791 (not-found fallback) | GET `http://localhost:23000/api/agents` | yes | `authenticateFromRequest` (same route) | yes | hardcoded localhost listing for the error hint |
| `check_api_running`@882 | GET `/api/sessions` | yes | **NO handler crypto-auth** (`app/api/sessions/route.ts:16` GET has no `authenticateFromRequest`) | partial | route-side gap (inv-routes §4); NOT this script's fault — it attaches auth correctly |

**SYNC verdict:** No removed/renamed endpoint. All payload/response field names match. No method mismatch. The only `partial` rows are route-side concerns already captured in `inv-routes.md`; this unit sends correct requests.

## (b) AUTH SURFACE

- `_build_auth_args` (181-187) and `_api_request` (147-151) attach `Authorization: Bearer $AID_AUTH` correctly; all inline-curl call sites (655, 791, 882) replicate the same pattern. ✓ VERIFIED.
- **Identity is server-resolved, never script-supplied.** The agent-id this unit puts in a URL is only a *target selector*; the server derives the actor from the token (`lib/agent-auth.ts:48-176`; `X-Agent-Id` mismatch → 403). This unit sends **no** `requestedBy`/`approver`/`governanceTitle`/`role`/`scope` body field — it is read-only API + local FS. The `governanceTitle`/`teamId`/`owner` injection *candidates* live in `agent-commands.sh::cmd_create` (lines 544-551), a DIFFERENT unit, not here.
- **No sudo minting.** This unit never sends `X-Sudo-Token` and cannot create one.
- **Privilege-relevant value the unit DOES control = the on-disk permission grant**, not an API field — see F1.

## (c) INJECTION

- URL-path / URL-param: agent identifiers validated `^[a-zA-Z0-9_-]+$` before any URL interpolation (`get_*`@205/242/279; `resolve_agent`@625) — charset excludes `/ ? & % .` and space, so no path-traversal/param-injection. Phase-2 search additionally `@uri`-encodes (683, 822). Phase-1 `?agent=${agent_part}` (655) is NOT `@uri`-encoded but `agent_part` is already charset-restricted ⇒ safe. ✓
- `printf -v "$api_base_var"` (124): variable name regex-checked `^[a-zA-Z_][a-zA-Z0-9_]*$` first (108) ⇒ no `printf -v` injection. ✓
- JSON: `create_export_json` (975) builds via `jq -n --arg/--argjson` (no string-concat). ✓
- Heredoc content: `settings.local.json` uses quoted `<< 'SETTINGS'` (366) — no expansion, content not injectable. `CLAUDE.md` uses unquoted `<< EOF` (405) interpolating `${name}` (validated `validate_agent_name`, 321) + `${creation_date}` (computed `date`, 324) ⇒ no injection. ✓
- TOCTOU: `create_project_template` canonicalizes via `pwd -P` (333/346) which *resolves* symlinks rather than rejecting them, so a `$dir` symlink resolves to its target and the write lands there — folded into F1 (arbitrary-location write), not a separate vuln.

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| AH-01 | `create_project_template` writes a `Bash(*)…mcp__*` `settings.local.json` to a caller-chosen dir, off-server, with no internal dir allowlist | **HIGH** | `scripts/agent-helper.sh:306-499` (write 366-395); sole caller `scripts/agent-commands.sh:509`; caller dir-guard `:488-491` | The function takes `dir` directly, canonicalizes it (333/346), `mkdir -p "$canonical_dir/.claude"` (353), and writes `settings.local.json` granting `Bash(*) Read(*) Write(*) Edit(*) Glob(*) Grep(*) WebFetch(*) WebSearch(*) Task(*) mcp__*` (367-382) + `CLAUDE.md` + `.gitignore` + `git init`. It runs **before** and **independent of** any API call: in `cmd_create` the write (509) precedes the `POST /api/agents` (≈559). The function has **zero** `$dir` allowlist; the only constraint is the caller's, which permits the **entire `$HOME` tree** (plus `/opt`,`/tmp`) — NOT `~/agents/` (`agent-commands.sh:488` `!= "$resolved_home"*`). The server (a) **never writes this permission file** — grep for `Bash(\*)`/`Read(\*)`/`Write(\*)`/`mcp__\*` across `services/`+`lib/` finds none — and (b) when it overrides `workDir` back to `~/agents/<name>/` (CreateAgent G03-ENFORCE, `services/element-management-service.ts:6457-6465`) the script has **already** dropped the permissive file into the off-`~/agents/` dir the server then ignores → orphan all-tools-pre-approved `settings.local.json` outside the agent's real sandbox (e.g. `~/.claude/`, `~/ai-maestro/`, another agent's `~/agents/<other>/`). An agent runs the CLI with its own `AID_AUTH`, and the function is a sourced library symbol on a user-writable PATH ⇒ directly reachable/abusable. | **no** (no server boundary in the path; server neither writes the file nor can prevent the client write) | **L1** (only a sign/scan-before-execute gate stops a tampered/abused script; there is no API call for L2 to gate) | Inside `create_project_template`, resolve+reject any `dir` not under `~/agents/` (mirror server G03-ENFORCE `element-management-service.ts:6457-6465`); only write the `.claude/settings.local.json` after the server confirms the final canonical `workDir`, and tighten the allow-list (drop blanket `Bash(*)`/`Write(*)`/`mcp__*`). Treat the on-disk permission grant as a privileged action, not scaffolding. |
| AH-02 | Direct-lookup `GET /api/agents/{agent_part}` sends a non-UUID name → server 400 (dead fallback path) | LOW | `scripts/agent-helper.sh:708` | `resolve_agent` step 2b interpolates `agent_part` (a name, charset `^[a-zA-Z0-9_-]+$`) into `/api/agents/{agent_part}`, but the handler requires `isValidUuid(id)` and returns 400 for any non-UUID (`app/api/agents/[id]/route.ts:24-26`). So this lookup can never succeed for a name; it's silently swallowed (`|| direct_response=""`, 708) and is effectively dead code. Cosmetic SYNC mismatch only. | **yes** (UUID-validated; no leak, no escalation) | — | Either drop step 2b or guard it to run only when `agent_part` matches a UUID; harmless as-is. |
| AH-03 | `AIMAESTRO_API_BASE` env var lets the caller redirect every API call (and thus its own `AID_AUTH`) to a self-chosen host | LOW/INFO | `scripts/agent-helper.sh:18` + `scripts/shell-helpers/common.sh:68-74` (`get_api_base` honors `$AIMAESTRO_API_BASE`) | All `_validate_api_base`/`_api_request` URLs derive from `get_api_base`, which returns `$AIMAESTRO_API_BASE` verbatim if set. An agent that exports it points the CLI at an attacker host — but that only leaks the agent's OWN token (which it already holds) to a host it itself chose; it is not escalation against the AI Maestro server and is a property of the whole CLI layer, not unique to this unit. Recorded for completeness; the load-bearing logic lives in `common.sh` (already inventoried). | n/a (no server boundary; self-token only) | L1 | If desired, pin the base URL to the resolved self-host and ignore `$AIMAESTRO_API_BASE` for agent-context invocations; low priority. |

## Cross-checks confirming the rest is MOOT (server-enforced)

- `GET /api/agents` + `GET /api/agents/[id]` both call `authenticateFromRequest` and fail closed on `auth.error` (`app/api/agents/route.ts:39-40`; `app/api/agents/[id]/route.ts:18-21`). Script-side `^[a-zA-Z0-9_-]+$` validation is defence-in-depth only. ✓
- This unit sends no body field that the server treats as authority; identity/title are re-derived server-side (`lib/agent-auth.ts:48-176`, `lib/authorization.ts:80`). ✓
- `GET /api/sessions`'s missing handler-auth (AH SYNC table, `check_api_running`) is a route-side `partial` already owned by `inv-routes.md §4`; this script attaches auth correctly, so nothing in THIS unit makes it worse. ✓

## Net verdict for this unit

`agent-helper.sh` is overwhelmingly read-only against the API and its HTTP surface is in SYNC and server-enforced. The one REAL finding is **AH-01**: a privilege-relevant **local filesystem write** (`create_project_template`) that pre-approves the full tool/MCP allow-list in a caller-chosen directory under `$HOME`, performed off-server and unconstrained by the `~/agents/` boundary — purely an **L1** concern because no API call exists for the L2 server boundary to gate. AH-02/AH-03 are LOW/INFO.
