# MASTER CODE REVIEW — 2026-05-04

Aggregated from 7 parallel domain audits. Source reports: `reports/code-review/*.md`.

## Headline tally

| Domain | Critical | Major | Minor |
|---|---:|---:|---:|
| server.mjs + middleware | 3 | 4 | 3 |
| auth + comm-graph | 1 | 2 | 5 |
| API routes (sensitive) | 0 | 3 | 4 |
| registries + locking | 0 | 4 | 5 |
| AMP + AID shell scripts | 1 | 5 | 4 |
| element-management-service | 3 | 9 | 4 |
| UI critical components | 1 | 7 | 6 |
| **TOTAL** | **9** | **34** | **31** |

## Top concern: multiple complete auth bypasses on the local-trust path

Three independent findings combine into a total authentication bypass surface:

1. **SRV-CRIT-02** — `X-Forwarded-From` header in `middleware.ts` bypasses auth for ALL `/api/*` routes.
2. **AUTH-CRIT-01** — `authorize()` in `lib/authorization.ts` grants `system-owner` access on a FAILED authResult lookup (returns truthy when it should return falsy).
3. **SRV-CRIT-03** — WebSocket endpoints accept connections without any authentication.

Net effect: any local network actor (or even Tailscale peer if the IP filter is the only hop) can either send a forged `X-Forwarded-From` header to mimic any agent, hit a route whose auth check returns failure → system-owner, or open a WebSocket and read PTY output.

---

## All critical findings (full detail)


### [amp aid scripts] SH-CRIT-01: `amp-reply.sh` has no error-handling flags whatsoever

**File:** `scripts/amp-reply.sh`, line 1–15  
**Description:** The script has no `set -e`, `set -u`, or `set -o pipefail`. A comment at line 14 reads `# set -e is inherited from amp-helper.sh` — this belief is incorrect. When a file is sourced via `source` (or `.`), its `set` options affect the current shell session at the point of sourcing, but subsequent commands in the calling script after the source line run in whatever mode was in effect before sourcing. Additionally, `set -e` in `amp-helper.sh` is NOT present — `amp-helper.sh` itself uses `set -eo pipefail` (missing `-u`). The net result is that `amp-reply.sh` runs with no safety flags: unset variables expand silently to empty string, pipeline failures are ignored, and individual command failures do not abort the script.  
**Impact:** A failed `sign_message` call, a missing `MESSAGE_ID`, or a mid-pipeline error will be silently swallowed and the script will continue into subsequent commands operating on empty or corrupt values. A reply may appear to succeed while sending nothing or writing corrupt data to the inbox.  
**Recommendation:** Add `set -euo pipefail` as the very first line after the shebang (before the `source` of `amp-helper.sh`). Remove the incorrect comment about inheritance.

(none)

---


### [auth comm] AUTH-CRIT-01: Failed auth result granted system-owner access in `authorize()`
- **File:line:** `lib/authorization.ts:55`
- **Description:** `authorize()` receives an `AgentAuthResult` and immediately checks `if (!auth.agentId)` to grant system-owner access. It does NOT verify that `auth.error` is absent before performing this check. An `AgentAuthResult` with `{ error: 'token_invalid', agentId: undefined }` satisfies `!auth.agentId` and would be granted unrestricted system-owner access, bypassing all title/team checks.
- **Impact:** Any caller that forwards a failed auth result (e.g. from a network error, malformed token, or deliberately crafted request) to `authorize()` without first checking `auth.error` would inadvertently grant system-owner permissions. This is effectively an auth bypass for all operations gated solely by `authorize()`.
- **Recommendation:** Add an explicit guard at the top of `authorize()`: `if (auth.error) { return { allowed: false, reason: auth.error } }`. This must be checked BEFORE the `!auth.agentId` system-owner path.


### [element management service] CRIT-01 — InstallElement has no authContext parameter and no Gate 0 check
**Location:** `services/element-management-service.ts:246` (function signature)
**Detail:** `InstallElement()` is explicitly listed in the user's required-check list (alongside ChangeTitle, DeleteAgent, SendMessage, etc.) but its function signature accepts no `authContext` argument and makes no call to `gate0Auth()`. The function begins at line ~246 and runs to ~1124. Any caller can invoke it without authentication. All 14 pre-gates and 8 post-gates operate without any auth verification.
**Impact:** Unauthenticated callers can install arbitrary plugins, manipulate role-plugin assignments, trigger `ChangeTitle` recursively via PG04, and write to agent local config.
**Required fix:** Add `authContext: AuthContext` to the parameter signature and call `gate0Auth(authContext, ...)` as the first gate (G00).

---


### [element management service] CRIT-02 — ChangeMarketplace functions accept authContext but completely discard it
**Location:** `services/element-management-service.ts:3066-3169` (`CreateMarketplace`, `DeleteMarketplace`, `UpdateMarketplace`, `ChangeMarketplace`)
**Detail:** All four marketplace functions declare their authContext parameter with an underscore prefix (`_authContext: AuthContext`). TypeScript treats this as "accepted but intentionally unused". None of the four functions call `gate0Auth()`. None check `!_authContext`. Marketplace operations (adding, removing, updating external plugin sources) are security-sensitive: an unauthenticated caller can add a malicious marketplace, update an existing one to redirect to a malicious repo, or delete a marketplace that other agents depend on. The required-check list names these functions explicitly.
**Impact:** Unauthenticated callers can manipulate the plugin marketplace registry. No auth bypass is required — the parameter is accepted and thrown away.
**Required fix:** Remove underscore prefix, add null-guard `if (!authContext) { ... return result }`, then call `gate0Auth(authContext, ...)` as the first gate.

### [element management service] CRIT-03 — ChangeSkill accepts authContext but completely discards it
**Location:** `services/element-management-service.ts:3175-3282`
**Detail:** `ChangeSkill` declares `_authContext: AuthContext` (underscore prefix, intentionally unused). No `gate0Auth()` call is present. ChangeSkill writes to the agent's local Claude config directory; an unauthenticated caller can install, remove, or replace skill files in any agent's working directory.
**Impact:** Unauthenticated skill manipulation across all agents.
**Required fix:** Same pattern as CRIT-02 — remove underscore, add null-guard, call `gate0Auth()`.

---


_(none)_

---


### [server] SRV-CRIT-01: /api/internal/pty-sessions served with no authentication

**File:** server.mjs:564-583  
**Description:** The `/api/internal/pty-sessions` endpoint is handled directly inside the Node.js HTTP request handler, before the request is handed off to Next.js. This means it is completely invisible to `middleware.ts`, which only applies to routes processed by Next.js. The handler returns a JSON payload including session names, PTY PIDs, WebSocket client counts, and last-activity timestamps — all without any token or cookie check.

```javascript
// server.mjs:564-583 (simplified)
if (parsedUrl.pathname === '/api/internal/pty-sessions') {
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ sessions: Object.fromEntries(sessionMap) }))
  return
}
```

**Impact:** Any process on localhost (or any Tailscale peer, since the IP filter allows the full CGNAT range) can enumerate all active PTY sessions, discover their PIDs, and learn how many WebSocket clients are connected — without credentials. If the server is accidentally bound to `::` without Tailscale running, this is reachable from LAN.  
**Recommendation:** Add an auth check before the JSON response. Either validate a session cookie/bearer token inline (using the same logic as `lib/agent-auth.ts`), or gate behind an `X-Internal-Token` header whose value is a server-generated secret stored only in memory at startup. At minimum, add a comment that this endpoint intentionally has no auth and explain why.

---

### [server] SRV-CRIT-02: X-Forwarded-From header bypasses auth for ALL /api/* routes in middleware.ts

**File:** middleware.ts:65-69  
**Description:** `hasCredential()` returns `true` for any request that contains an `X-Forwarded-From` header with any value, including an empty string. The comment says "only for /api/v1/route", but the code applies unconditionally to every request that reaches `hasCredential()` — i.e., every `/api/*` route not on the whitelist.

```typescript
// X-Forwarded-From (mesh-forwarded, only for /api/v1/route — but that
// endpoint requires additional signature verification in the handler)
if (req.headers.get('x-forwarded-from')) {
  return true
}
```

**Impact:** An attacker (or a misconfigured reverse proxy) who can add any `X-Forwarded-From` header to a request can bypass the middleware credential check for every protected API endpoint — agent list, agent creation, team management, plugin install, governance password endpoints, etc. The comment acknowledges that "/api/v1/route" does additional handler-level verification, but most other routes do not. This effectively makes the structural auth layer opt-in instead of mandatory.  
**Recommendation:** Remove the `X-Forwarded-From` branch entirely from `hasCredential()`. If mesh-forwarded requests genuinely need to bypass credential presence (because the forwarding node holds the credential, not the original client), introduce a signed `X-Maestro-Mesh-Signature` header instead, verify the Ed25519 signature cryptographically in the middleware (using the SubtleCrypto API available in Edge Runtime), and scope it to only `/api/v1/route` with an explicit pathname check.

---

### [server] SRV-CRIT-03: WebSocket endpoints accept connections without any authentication

**File:** server.mjs:969-1010  
**Description:** The `server.on('upgrade')` handler routes WebSocket connections to four servers (`wss` for `/term`, `statusWss` for `/status`, `ampWss` for `/v1/ws`, `companionWss` for `/companion-ws`). No authentication is performed at the upgrade stage. Inside the `wss.on('connection')` handler, the code validates that `sessionName` matches `^[a-zA-Z0-9_@.-]+$` and checks whether the session exists, but it never validates a session cookie or bearer token. The same applies to `/status`, `/v1/ws`, and `/companion-ws`.

```javascript
// server.mjs:997-1010 — no auth, only session name validation
wss.on('connection', async (ws, req) => {
  const query = parseQueryString(req.url)
  const sessionName = query.name
  if (!sessionName || !/^[a-zA-Z0-9_@.-]+$/.test(sessionName)) {
    ws.send(JSON.stringify({ type: 'error', error: 'Invalid session name' }))
    ws.close()
    return
  }
  // ... proceeds to attach PTY without any credential check
```

**Impact:** Any Tailscale peer (or any localhost process) can connect to `/term?name=<session>` and gain full bidirectional terminal access — read and write — to any tmux session. This means arbitrary command execution in any agent's Claude Code session. `/companion-ws` similarly exposes voice pipeline I/O. `/v1/ws` exposes AMP message streams.  
**Recommendation:** Validate the `aim_session` cookie or `Authorization: Bearer` header on every WebSocket upgrade before upgrading the connection. In the `server.on('upgrade')` handler, parse the `Cookie` header and reject (send 401, destroy socket) if no valid session token is present. For the `/term` endpoint specifically, also verify that the authenticated user has permission to access that specific agent session.

---


### [ui] UI-CRIT-01: Documentation drift — tab architecture not implemented as documented

- **File:line:** `app/page.tsx:704`
- **Description:** CLAUDE.md extensively documents a "tab-based multi-terminal architecture" where all agents are mounted simultaneously with `visibility:hidden` CSS toggling: "All agents are mounted simultaneously as 'virtual tabs' with CSS visibility toggling. This eliminates complex agent-switching logic (was 85+ lines of race condition handling). Terminals initialize once on mount, never re-initialize on agent switch." The actual code at line 704 reads: `const isActive = true // We only render the active agent` — only one agent is ever rendered. The `isVisible` prop passed to `TerminalView` (`line 879: <TerminalView session={session} isVisible={isActive && activeTab === 'terminal'} />`) controls WebSocket `autoConnect` but the component is never actually hidden via CSS. The branch at line 882 (`} : !isActive ? (`) is unreachable because `isActive` is always `true`.
- **Impact:** CLAUDE.md's documented pattern (visibility:hidden, no terminal re-initialization on agent switch, instant switching) is a design goal that is not yet implemented. Any developer following the documentation will make incorrect assumptions about component lifecycle, terminal initialization guarantees, and switching behavior. The benefits described (no unmount/remount on switch, preserved scrollback, preserved WebSocket connections) do not exist in the current implementation.
- **Recommendation:** Either implement the documented architecture (mount all agents, toggle `visibility:hidden`) so the documentation matches reality, or update CLAUDE.md to accurately describe the current single-agent-at-a-time rendering approach. The `isActive` constant and the unreachable else-branch at line 882 should be cleaned up. Priority: documentation accuracy is critical for onboarding.

---


---

## Major findings (headlines only — see source reports for detail)

  - **[amp aid scripts]** SH-MAJOR-01: All AMP/AID scripts missing `-u` (nounset) — unset variable references silently expand to empty
  - **[amp aid scripts]** SH-MAJOR-02: `aid-init.sh` and `aid-token.sh` use `set -e` without `-o pipefail` — pipeline failures ignored
  - **[amp aid scripts]** SH-MAJOR-03: Race condition in replay protection — grep+append is not atomic
  - **[amp aid scripts]** SH-MAJOR-04: `aid-init.sh` stores agent directory by name, not UUID — susceptible to name collision after rename
  - **[amp aid scripts]** SH-MAJOR-05: External message signature verification is skipped — messages delivered without cryptographic validation
  - **[api]** API-MAJ-01: `PUT /api/teams/[id]` — no sudo token for governance-triggering membership changes
  - **[api]** API-MAJ-02: `POST /api/auth/setup-init` — no rate limiting before `startSetupFlow()`
  - **[api]** API-MAJ-03: `POST /api/sessions/[id]/restart` — `personaName` interpolated into CLI args without double-quote sanitization
  - **[auth comm]** AUTH-MAJ-02: reply-only inReplyToMessageId check is advisory — any truthy string unlocks the reply edge
  - **[auth comm]** AUTH-MAJ-01: Two independent enforcement systems never call each other — open-world agents bypass title-based graph via message-filter Step 5b
  - **[element management service]** MAJ-01 — saveJsonSafe writes non-atomically
  - **[element management service]** MAJ-02 — withSettingsLock is process-local only
  - **[element management service]** MAJ-03 — CommonJS require() mixed with ES module imports in resolveMarketplaceName
  - **[element management service]** MAJ-04 — Legacy helpers throw instead of returning Result objects
  - **[element management service]** MAJ-05 — ChangePlugin Gate G00 is conditional (null authContext bypasses scope check)
  - **[element management service]** MAJ-06 — ChangeMCP has no gate0Auth call
  - **[element management service]** MAJ-07 — ChangeLSP has no gate0Auth call and writes non-atomically
  - **[element management service]** MAJ-08 — ChangeHook has no gate0Auth call
  - **[element management service]** MAJ-09 — ChangeTeam Gate 0 incomplete (null-guard present but no authorization check)
  - **[registries]** REG-MAJ-01 — agent-registry.ts: schema migration calls `saveAgents()` without the 'agents' lock
  - **[registries]** REG-MAJ-02 — team-registry.ts: `blockAllTeams()` reads and writes teams without the 'teams' lock
  - **[registries]** REG-MAJ-03 — team-registry.ts: `unblockAllTeams()` reads and writes teams without the 'teams' lock
  - **[registries]** REG-MAJ-04 — group-registry.ts: `migrateOpenTeamsToGroups()` writes both `groups.json` and `teams.json` without holding either the 'groups' or 'teams' lock
  - **[server]** SRV-MAJOR-01: query.socket passed to getAttachCommand without path sanitization
  - **[server]** SRV-MAJOR-02: Graceful shutdown does not close WebSocket servers
  - **[server]** SRV-MAJOR-03: Headless mode has no middleware.ts coverage — auth gap unknown
  - **[server]** SRV-MAJOR-04: Auto-continue timer uses execSync — blocks event loop and lacks error scoping
  - **[ui]** UI-MAJ-01: fetchTeams in AgentList.tsx fires on every agents change without AbortController
  - **[ui]** UI-MAJ-02: Unread counts parallel fetch lacks AbortController — setState after unmount
  - **[ui]** UI-MAJ-03: handleSave in TeamListView.tsx — no mountedRef guard on network calls
  - **[ui]** UI-MAJ-04: TerminalView global config fetch — no AbortController on mount
  - **[ui]** UI-MAJ-05: Compact view agent list — clickable div without keyboard support
  - **[ui]** UI-MAJ-06: TeamListView delete modal — no Escape key handler
  - **[ui]** UI-MAJ-07: AgentProfilePanel top-level tab divs — no keyboard support

---

## Minor findings (headlines only)

  - **[amp aid scripts]** SH-MINOR-01: `aid-init.sh` and `aid-helper.sh` use `#!/bin/bash` instead of `#!/usr/bin/env bash`
  - **[amp aid scripts]** SH-MINOR-02: `mark_as_read()` read-modify-write on inbox file is not atomic
  - **[amp aid scripts]** SH-MINOR-03: `aid-token.sh` `save_cache()` embeds `$AUTH_URL` directly in `jq` expression — potential injection if URL contains single quotes
  - **[amp aid scripts]** SH-MINOR-04: `aid-token.sh` cross-platform date arithmetic uses BSD-specific `-v+6m` without reliable fallback
  - **[api]** API-MIN-01: `DELETE /api/agents/[id]` — unrecognized errors mapped to 403
  - **[api]** API-MIN-02: `POST /api/auth/setup-verify` — manual field validation instead of Zod
  - **[api]** API-MIN-03: `POST /api/sessions/[id]/restart` and `POST /api/sessions/[id]/stop` — raw `error.message` returned to client
  - **[api]** API-MIN-04: `POST /api/v1/route` — no rate limiting on AMP routing endpoint
  - **[auth comm]** AUTH-MIN-01: AID token revocation has up to 30-second blind window
  - **[auth comm]** AUTH-MIN-02: `resolveGovernanceContext()` and `lookupGovernanceTitle()` silently return 'autonomous' on any exception
  - **[auth comm]** AUTH-MIN-03: `buildSystemAuthContext()` does not embed the `reason` in the returned context
  - **[auth comm]** AUTH-MIN-04: `sudo-auth.ts` sweep() is lazy — expired tokens accumulate until next issue/validate call
  - **[auth comm]** AUTH-MIN-05: `communication-graph.ts` null recipientRole falls back to 'member' without documentation
  - **[element management service]** MIN-01 — Wrong gate label in InstallElement EXE catch block
  - **[element management service]** MIN-02 — Duplicate "G14c" label in ChangeTitle
  - **[element management service]** CRIT-02 — ChangeMarketplace functions accept authContext but completely discard it
  - **[element management service]** CRIT-03 — ChangeSkill accepts authContext but completely discards it
  - **[element management service]** MAJ-05 — ChangePlugin Gate G00 is conditional (null authContext bypasses scope check)
  - **[element management service]** MAJ-06 — ChangeMCP has no gate0Auth call
  - **[element management service]** MAJ-07 — ChangeLSP has no gate0Auth call and writes non-atomically
  - **[element management service]** MAJ-08 — ChangeHook has no gate0Auth call
  - **[element management service]** MAJ-09 — ChangeTeam Gate 0 incomplete (null-guard present but no authorization check)
  - **[element management service]** MIN-03 — Second CommonJS require() in ChangeClient
  - **[element management service]** MIN-04 — Non-atomic .index.json write in CreateAgent G12
  - **[registries]** REG-MIN-01 — signed-ledger.ts: `stats()`, `getEntries()`, `getEntriesForPath()` read ledger data without holding the ledger lock
  - **[registries]** REG-MIN-02 — agent-registry.ts: `loadAgents()` catches all errors and returns `[]` silently
  - **[registries]** REG-MIN-03 — team-registry.ts: `_prevTeams` can be stale when `saveTeams()` is called after an unlocked read
  - **[registries]** REG-MIN-04 — governance.ts: `loadGovernance()` calls `saveGovernance()` without holding the 'governance' lock
  - **[registries]** REG-MIN-05 — All registries: no cross-process locking
  - **[server]** SRV-MINOR-01: isAllowedSource() contains dead code branch for string 'localhost'
  - **[server]** SRV-MINOR-02: isAllowedSource() Tailscale CGNAT regex is correct but fragile
  - **[server]** SRV-MINOR-03: middleware.ts hasCredential() allows empty X-Forwarded-From header value
  - **[ui]** UI-MIN-01: AgentList.tsx — `components/SessionList.tsx` referenced in review scope does not exist
  - **[ui]** UI-MIN-02: AgentList.tsx — `getCategoryColor` reads localStorage on every render
  - **[ui]** UI-MIN-03: AgentList.tsx — `<li>` used outside `<ul>` in compact view
  - **[ui]** UI-MIN-04: Dead sessions "Revive" fetch — no error feedback to user
  - **[ui]** UI-MIN-05: TerminalView — Prompt Builder tab span without keyboard support
  - **[ui]** UI-MIN-06: useWebSocket.ts — `connect` recursive closure captures stale `reconnectDelay`

---

## Suggested triage order

1. **Critical security cluster** (SRV-CRIT-02, AUTH-CRIT-01, SRV-CRIT-03): authentication bypass surface. Fix together as one PR.
2. **Element-management Gate 0 expansion**: ChangeMCP, ChangeLSP, ChangeHook, ChangeSkill, ChangeMarketplace family, InstallElement all need `gate0Auth()` (not just null-guard). The Gate 0 fix I committed earlier today (`abb185c9`) only covered ChangeTeam and only added the null-guard, not the actual authorization call. Apply the full pattern to all mutation functions.
3. **Registry atomicity** (MAJ across registries + element-mgmt): saveJsonSafe + similar helpers don't use tmp+rename. One crash mid-write corrupts the registry.
4. **AMP/AID shell hardening**: SH-CRIT-01 (amp-reply.sh missing `set -euo pipefail`) plus a cluster of MAJs around shell-injection-adjacent patterns.
5. **UI documentation drift** (UI-CRIT-01): the documented tab-based terminal architecture doesn't match the implementation. Either fix the code or fix CLAUDE.md.
