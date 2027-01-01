# Deep Security & Architecture Audit: Remote Host Management

**Date:** 2026-04-02
**Scope:** All remote access control, authentication, governance, and WebSocket proxy mechanisms in AI Maestro
**Auditor:** Claude Opus (automated security audit)
**Codebase version:** v0.27.x (feature/team-governance branch)

---

## Executive Summary

AI Maestro has a **well-designed multi-layer security architecture** for cross-host governance, but it operates in a **Phase 1 security model** where most protections can be bypassed by any client that omits authentication headers. The system has:

1. **Strong cryptographic foundations** — Ed25519 host keys, signed inter-host messages, hashed API keys with timing-safe comparison
2. **A complete governance approval workflow** — dual-approval state machine, rate limiting, trusted manager registry
3. **A critical design gap** — all governance enforcement is **opt-in**: any request without `Authorization`/`X-Agent-Id` headers is treated as "system owner" with full access (documented as `SF-058`)
4. **No human user authentication** — no login page, no session tokens, no cookies, no CSRF protection
5. **No remote worker mode toggle** — no per-host flag to enable/disable remote management capabilities
6. **Open WebSocket proxy** — terminal access to remote hosts requires no authentication

The server binds to `127.0.0.1` by default but can be changed to `0.0.0.0` via `HOSTNAME` env var — and the NETWORK-ACCESS.md guide instructs users to make it accessible over LAN/Tailscale. Once exposed to any network, the entire API surface is unprotected.

---

## Area 1: Remote Access Control

### Can host A control host B?

**Yes, unconditionally.** Host A's dashboard fetches Host B's sessions and can establish terminal connections to them. The only requirement is network reachability and knowing the host URL.

### Evidence

**Session discovery** (`services/sessions-service.ts:189-199`):
```typescript
async function fetchRemoteSessions(hostUrl: string, hostId: string): Promise<Session[]> {
  const data = await httpGet(`${hostUrl}/api/sessions?local=true`)
  const remoteSessions = data.sessions || []
  return remoteSessions.map((session: Session) => ({ ...session, hostId }))
}
```
- No auth headers sent
- No access control on the receiving end (`app/api/sessions/route.ts:16-35` — no auth check)
- All sessions from all hosts are merged into one list and displayed in the sidebar

**Terminal connection** (`server.mjs:968-984`):
```javascript
if (query.host && typeof query.host === 'string') {
  const host = getHostById(query.host)
  if (!host) { ws.close(1008, `Host not found: ${query.host}`); return }
  if (!isSelf(host.id)) {
    handleRemoteWorker(ws, sessionName, host.url)
    return
  }
}
```
- Only checks: host exists in local config AND is not self
- No auth, no permission check, no governance verification

### What prevents unauthorized access?

Only two things:
1. **Network isolation** — the server defaults to `127.0.0.1` binding (`server.mjs:86`)
2. **Host must be in `~/.aimaestro/hosts.json`** — unknown hosts are rejected at WebSocket connection time

If you add a host to `hosts.json` (or it's added via mesh sync), its sessions are immediately accessible with full terminal I/O.

---

## Area 2: Authentication (Human User Auth)

### Is there ANY human user auth?

**No.** There is:
- No login page
- No session tokens
- No cookies
- No CSRF protection
- No user accounts

The only auth system is **agent-to-agent authentication** using AMP API keys (`lib/amp-auth.ts`), which is designed for AI agent identity, not human users.

### The "System Owner" Bypass

`lib/agent-auth.ts:35-41`:
```typescript
export function authenticateAgent(authHeader: string | null, agentIdHeader: string | null): AgentAuthResult {
  // Case 1: No auth attempt at all → system owner / web UI
  if (authHeader === null && agentIdHeader === null) {
    return {}  // ← full access, no identity
  }
```

The comment at lines 12-15 explicitly acknowledges this:
```
PHASE 2 REQUIRED: Make auth mandatory. Currently (Phase 1), governance enforcement
is opt-in -- endpoints skip RBAC checks when auth headers are omitted. This means
any localhost client can bypass governance by simply not sending Authorization headers.
Phase 2 must require auth on all governance-enforced endpoints. (SF-058)
```

### Where this bypass applies

Every endpoint that calls `authenticateAgent()` — the entire governance surface:
- Team CRUD, meetings, messages, webhooks
- Agent creation (`services/agents-core-service.ts:641-643`)
- Team ACL (`lib/team-acl.ts:41-42`)
- All headless router endpoints

Documented in `docs/SECURITY-MODEL.md:13-27`.

---

## Area 3: Remote Worker Mode Toggle

### Does ANY toggle exist?

**No.** There is no per-host flag like `allowRemoteManagement`, `remoteEnabled`, or `workerMode`.

The `Host` type (`types/host.ts:14-71`) has these fields:
- `enabled` — controls whether the host participates in mesh sync, NOT whether it accepts remote control
- `tailscale` — cosmetic flag for UI display
- `type` — deprecated (`'local' | 'remote'`), used only for UI styling

Grep for `remote.*mode|worker.*mode|remoteManagement|allowRemote|remote.*toggle` across all `.ts/.tsx/.mjs/.json` files returned zero results for any toggle mechanism.

### How hosts are added

Hosts can be added via:
1. **UI wizard** (`components/settings/HostsSection.tsx:643`) — enter URL, auto-discover
2. **API** (`POST /api/hosts`) — any localhost process can add a host
3. **Mesh sync** (`services/hosts-service.ts:675`) — incoming peer registration auto-adds hosts
4. **Peer exchange** — during sync, hosts share their known peers

Once added, all sessions on that host are immediately discoverable and connectable.

---

## Area 4: Terminal Access

### Can user on host A access terminals on host B?

**Yes, with zero authentication.** The flow:

1. Browser on host A opens WebSocket: `ws://localhost:23000/term?name=SESSION&host=HOSTB_ID`
2. `server.mjs:968` checks `query.host` parameter
3. `server.mjs:970` looks up host in local `hosts.json`
4. `server.mjs:982` calls `handleRemoteWorker(ws, sessionName, host.url)`
5. `handleRemoteWorker` (`server.mjs:553-717`) creates a WebSocket proxy:
   - Opens `ws://HOSTB_URL/term?name=SESSION` to host B
   - Proxies all messages bidirectionally: browser <-> host A server <-> host B server <-> host B PTY

### Security analysis of WebSocket proxy

`server.mjs:553-717`:

- **No auth headers** sent to remote host — the proxy connection is bare WebSocket
- **No origin validation** — any WebSocket client can connect
- **No rate limiting** — unlimited connections
- **Session name validation** only prevents command injection: `/^[a-zA-Z0-9_@.-]+$/` (`server.mjs:962`)
- **Retry with backoff** — up to 5 retries with exponential backoff (500ms to 5s)
- **Status messages** sent to client during connection

On host B's side, the incoming WebSocket from host A is treated identically to a local browser connection — there is no way for host B to distinguish a proxied remote connection from a local one.

### What this means

Any user with browser access to host A can:
- View all terminal output from any session on host B
- Type input into any session on host B
- Full interactive terminal access including `sudo`, file editing, etc.

---

## Area 5: Settings Modification (Cross-Host)

### Can host A modify host B's settings?

**Yes, through the governance system — but also yes without it.**

#### Path 1: Governance-gated (designed path)

The `configure-agent` governance request type (`types/governance-request.ts:20`) allows cross-host configuration changes:
- `add-skill`, `remove-skill`, `add-plugin`, `remove-plugin`
- `update-hooks`, `update-mcp`, `update-model`, `update-program-args`
- `bulk-config`

This goes through the dual-approval workflow (see Area 6).

`services/agents-config-deploy-service.ts:39-58` — Actually writes to the agent's `.claude/` directory on the target host.

#### Path 2: Direct API access (bypass)

Since host B's API has no auth when headers are absent:
- `POST /api/agents/{id}/skills` — add skill directly
- `DELETE /api/agents/{id}/skills` — remove skill directly
- `POST /api/agents/{id}/config/deploy` — **exception**: this endpoint DOES require auth (`services/headless-router.ts:1212-1215`)
- `PUT /api/hosts/{id}` — modify host config on host B
- `POST /api/teams` — create teams on host B
- All other governance endpoints — full access without auth

The config deploy endpoint is the ONE endpoint that requires authenticated identity even when auth headers are absent (`headless-router.ts:1212-1214`):
```typescript
if (!auth.agentId) {
  sendJson(res, 401, { error: 'Authenticated agent identity required for config deployment' })
}
```

---

## Area 6: Governance Enforcement (Cross-Host)

### How does cross-host governance actually work?

It's a **4-layer security architecture**:

#### Layer 1: Governance Password
- Stored as bcrypt hash in `~/.aimaestro/governance.json`
- Required for submitting, approving, and rejecting cross-host requests
- Rate-limited: 5 attempts per 60 seconds per agent (`lib/rate-limit.ts`)
- Set via UI (`components/settings/HostsSection.tsx:566-586`) or API

#### Layer 2: Ed25519 Host Key Signatures
- Each host generates an Ed25519 keypair at `~/.aimaestro/host-keys/` (`lib/host-keys.ts`)
- All inter-host governance messages are signed (`cross-host-governance-service.ts:599-609`)
- Receiving host verifies signature against known public key (`app/api/v1/governance/requests/route.ts:47-72`)
- Timestamp validation: signatures expire after 5 minutes (`tsAge > 300_000`)

Signed data format: `gov-request|{hostId}|{timestamp}`

#### Layer 3: Dual-Approval State Machine
Request lifecycle (`types/governance-request.ts:37-44`):
```
pending → remote-approved/local-approved → dual-approved → executed
                                          ↘ rejected
```

Approvals required (`types/governance-request.ts:53-59`):
- `sourceCOS` — COS on the requesting host
- `sourceManager` — MANAGER on the requesting host
- `targetCOS` — COS on the target host
- `targetManager` — MANAGER on the target host

The service validates approver roles (`cross-host-governance-service.ts:298-308`):
- Must be MANAGER or Chief of Staff
- Role is verified against actual governance state
- Approver must be on either source or target host

#### Layer 4: Manager Trust Registry
- `~/.aimaestro/manager-trust.json` (`lib/manager-trust.ts`)
- Stores trusted manager relationships between hosts
- When `autoApprove` is true, requests from trusted managers skip manual approval
- Trust is per-host+per-manager (both must match)
- Adding trust requires governance password (`services/governance-service.ts:500-527`)

### The approval flow for configure-agent

1. COS on host A submits configure-agent request with governance password
2. Request is signed with host A's Ed25519 key
3. Request sent to host B's `/api/v1/governance/requests`
4. Host B verifies signature against host A's known public key
5. Request stored as 'pending' with clean approvals (SF-001: prevents pre-filled approvals)
6. If trust exists with autoApprove → auto-approved by local manager
7. Otherwise → requires MANAGER on host B to approve with governance password
8. On execution → `deployConfigToAgent()` writes to agent's `.claude/` directory

### Security gap in governance

The governance system is comprehensive for agent-to-agent operations, but:
- **The web UI bypasses all of it** — no auth headers = system owner = full access
- **Direct API calls bypass it** — `curl http://hostB:23000/api/teams` works with no auth
- The governance workflow is only enforced when agents send proper `Authorization` headers

---

## Area 7: Trust Model (Manager Trust Registry)

### How does it work end-to-end?

**Storage:** `~/.aimaestro/manager-trust.json`

**Schema** (`lib/manager-trust.ts:21-27`):
```typescript
interface ManagerTrust {
  hostId: string           // The trusted host's ID
  managerId: string        // The trusted MANAGER's agent UUID
  managerName: string      // Display name
  trustedAt: string        // ISO timestamp
  autoApprove: boolean     // Whether to auto-approve requests
}
```

**Adding trust** (`services/governance-service.ts:497-528`):
1. Requires governance password (rate-limited)
2. Validates hostId, managerId, managerName are provided
3. Upserts by hostId (one trust per host)
4. `autoApprove` defaults to false (explicit opt-in)

**Auto-approval logic** (`lib/manager-trust.ts:202-216`):
```typescript
export function shouldAutoApprove(request: GovernanceRequest): boolean {
  const trust = file.trustedManagers.find(t => t.hostId === request.sourceHostId)
  if (!trust) return false
  if (!trust.autoApprove) return false
  return trust.managerId === request.requestedBy
}
```
All three conditions must be true: trust exists, autoApprove enabled, requesting agent is the trusted manager.

**Triggered at** (`cross-host-governance-service.ts:235-248`):
- Only for newly received requests (not duplicates)
- Auto-approves as the local manager
- If both sides auto-approve → request executes immediately

**Removing trust:**
- Requires governance password
- `DELETE /api/governance/trust/{hostId}`

**Security observations:**
- Trust is one-directional (host A trusting host B's manager does not mean B trusts A)
- Trust file is stored with default permissions (no `0o600` restriction — `manager-trust.ts:99` uses default)
- Trust file corruption is detected and healed (backup created, defaults restored)
- No mechanism to verify that the claimed managerId actually IS a manager on the remote host at trust creation time — this is verified at request receipt time instead

---

## Area 8: WebSocket Proxy

### How does the remote terminal proxy work?

**Architecture** (`server.mjs:553-717`):

```
Browser (xterm.js on host A)
  ↕ WebSocket /term?name=SESSION&host=HOST_B_ID
Host A server (server.mjs)
  ↕ WebSocket /term?name=SESSION (to host B URL)
Host B server (server.mjs)
  ↕ PTY (tmux attach-session -t SESSION)
Host B tmux session
```

**Proxy implementation:**
- `handleRemoteWorker(clientWs, sessionName, workerUrl)` at line 553
- URL conversion: `http:` → `ws:`, `https:` → `wss:` (line 561-563)
- Messages proxied bidirectionally: browser ↔ host A ↔ host B
- Retry logic: 5 attempts with exponential backoff [500, 1000, 2000, 3000, 5000]ms
- Connection timeout: 10 seconds per attempt
- Status messages sent to client during connection

**What security does it have?**
- **Session name validation:** `/^[a-zA-Z0-9_@.-]+$/` prevents command injection
- **Host must be known:** checked against local `hosts.json`
- **Connection isolation:** each browser connection gets its own proxy pair

**What security does it lack?**
- No authentication on either end of the proxy
- No authorization check (any session on any known host is accessible)
- No encryption beyond what Tailscale provides at the network layer
- No rate limiting on connection attempts
- No logging of who accessed what (session activity tracking exists but not audit logging)
- Host B cannot distinguish a proxied connection from a local browser connection

---

## Area 9: API Security

### Which API endpoints are accessible from remote hosts?

**ALL of them.** There is no per-endpoint access restriction based on request origin.

### Which have auth?

**One endpoint requires auth even without headers:**

| Endpoint | Auth Required | Evidence |
|----------|:------------:|----------|
| `POST /api/agents/{id}/config/deploy` | **Yes** | `headless-router.ts:1212-1215` requires `auth.agentId` |
| All other endpoints | No | Only enforce auth when headers are present |

### Endpoints that DO verify Ed25519 host signatures:

| Endpoint | Verification | File:Line |
|----------|-------------|-----------|
| `POST /api/v1/governance/requests` (remote receive) | X-Host-Id + X-Host-Signature + X-Host-Timestamp | `app/api/v1/governance/requests/route.ts:47-72` |
| `POST /api/v1/governance/requests/{id}/reject` (remote) | X-Host-Id + X-Host-Signature + X-Host-Timestamp | `app/api/v1/governance/requests/[id]/reject/route.ts:42-63` |
| `POST /api/v1/governance/sync` | X-Host-Id + X-Host-Signature + X-Host-Timestamp | `headless-router.ts:1702-1720`, `lib/governance-sync.ts:124-134` |

### Endpoints that require governance password:

| Endpoint | Rate Limited | File:Line |
|----------|:----------:|-----------|
| `POST /api/v1/governance/requests` (local submit) | Yes (per-agent) | `cross-host-governance-service.ts:72-83` |
| `POST /api/v1/governance/requests/{id}/approve` | Yes (per-agent) | `cross-host-governance-service.ts:269-280` |
| `POST /api/v1/governance/requests/{id}/reject` (local) | Yes (per-agent) | `cross-host-governance-service.ts:354-365` |
| `POST /api/governance/trust` | Yes (global) | `governance-service.ts:514-523` |
| `DELETE /api/governance/trust/{hostId}` | Yes (global) | `governance-service.ts:544-553` |
| `POST /api/governance/password` | Yes (global) | N/A |
| `POST /api/governance/manager` | Yes (global) | N/A |

### Completely unprotected endpoints (no auth of any kind):

| Category | Examples |
|----------|----------|
| Session discovery | `GET /api/sessions` — lists all sessions including remote |
| Session control | `POST /api/sessions/{id}/stop`, `POST /api/sessions/{id}/restart` |
| Host management | `POST /api/hosts`, `PUT /api/hosts/{id}`, `DELETE /api/hosts/{id}` |
| Team CRUD | `POST /api/teams`, `DELETE /api/teams/{id}` |
| Agent CRUD | `POST /api/agents`, `DELETE /api/agents/{id}` |
| Plugin/skill management | `POST /api/agents/{id}/skills`, `DELETE /api/agents/{id}/skills` |
| Configuration | `GET /api/config`, `GET /api/governance` |
| WebSocket terminal | `/term?name=X&host=Y` |
| AMP messaging | `POST /api/v1/route` (with API key only) |

---

## Area 10: Host Card UI

### What is editable for remote hosts in settings?

The HostsSection (`components/settings/HostsSection.tsx`) shows the following for each host card:

**Read-only display (all hosts):**
- Host name, URL, description
- Tailscale badge
- Enabled/Disabled badge
- Health status (online/offline/checking)
- Version number
- Session count
- Sync status and source

**Editable (via Edit button, all hosts):**
The Edit button at line 608 calls `startEditing(host)` which opens a form with:
- Name (editable)
- URL (editable)
- Description (editable)
- Tailscale toggle (editable)
- Enabled toggle (editable)
- Host ID is disabled when editing (`disabled={editingId !== null}`)

**Actions available (remote hosts only):**
- **Test connection** button (line 596-604)
- **Edit** button (line 607-613) — same form for all hosts
- **Delete** button (line 615-623) — only shown for non-local hosts

**Local host only features:**
- **User sub-section** (line 554-590) — shows governance user name and password status
- **Set/Change Password** button — opens GovernancePasswordDialog

**What is NOT available in the UI for remote hosts:**
- No way to modify remote host's governance password
- No way to manage trust relationships for remote hosts (trust is managed locally)
- No way to view/edit remote host's plugins or agent configs
- No way to stop/restart sessions on remote hosts from the settings page (but CAN from the main dashboard sidebar)

---

## Security Gap Matrix

| Protection | Status | Description |
|-----------|--------|-------------|
| **Ed25519 host keys** | ACTIVE | Generated, stored 0o700, used for all inter-host governance |
| **API key hashing** | ACTIVE | SHA-256 with timing-safe comparison |
| **Message signing** | ACTIVE | Ed25519 signatures on all governance sync/request messages |
| **Timestamp expiry** | ACTIVE | 5-minute window on signed messages |
| **Rate limiting** | ACTIVE | 5 attempts/60s on all password operations |
| **Governance password** | ACTIVE | bcrypt hash, required for governance operations |
| **Dual-approval** | ACTIVE | Both source and target hosts must approve |
| **Identity spoofing prevention** | ACTIVE | X-Agent-Id without Bearer token → 401 |
| **Session name validation** | ACTIVE | Regex prevents command injection |
| **Atomic file writes** | ACTIVE | temp+rename pattern on all config files |
| **File locking** | ACTIVE | withLock() on concurrent read-modify-write |
| | | |
| **Human user auth** | MISSING | No login, no sessions, no cookies |
| **Mandatory API auth** | MISSING | Auth is opt-in (SF-058) |
| **CSRF protection** | MISSING | No CSRF tokens |
| **CORS policy** | MISSING | No origin validation |
| **TLS/HTTPS** | MISSING | HTTP only |
| **WebSocket auth** | MISSING | Terminal proxy has no auth |
| **Remote worker toggle** | MISSING | No per-host opt-in/out for remote access |
| **Audit logging** | MISSING | No structured audit trail for terminal access |
| **Distributed rate limiting** | MISSING | In-memory Map, resets on restart |

---

## Current Access Control Matrix

| Actor | Session List | Terminal I/O | Team CRUD | Agent CRUD | Governance Ops | Config Deploy | Trust Mgmt |
|-------|:-----------:|:----------:|:---------:|:----------:|:-------------:|:------------:|:----------:|
| **Local browser (no headers)** | FULL | FULL | FULL | FULL | FULL (bypass) | BLOCKED | Password-gated |
| **Remote browser via proxy** | FULL | FULL | FULL | FULL | FULL (bypass) | BLOCKED | Password-gated |
| **Agent with valid API key** | FULL | FULL | RBAC | RBAC | RBAC | RBAC | N/A |
| **Agent with invalid API key** | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | N/A |
| **Known host (signed)** | FULL | N/A | N/A | N/A | Governance flow | Via governance | N/A |
| **Unknown host** | BLOCKED (fetch) | BLOCKED (WS) | BLOCKED (signature) | N/A | BLOCKED | BLOCKED | N/A |
| **Any network client (no headers)** | FULL* | FULL* | FULL* | FULL* | FULL* (bypass) | BLOCKED | Password-gated* |

*If the server is bound to 0.0.0.0 and the port is reachable.

---

## Phase 2 TODOs Found in Code Comments

| ID | File:Line | Description |
|----|-----------|-------------|
| SF-058 | `lib/agent-auth.ts:12-15` | Make auth mandatory on all governance-enforced endpoints |
| SF-058 | `services/agents-core-service.ts:641` | Agent creation governance enforcement is opt-in |
| SF-054/SF-065 | `lib/amp-auth.ts:119` | Migrate API key hashing to HMAC-SHA256 with per-record salt |
| SF-054 | `app/api/sessions/route.ts:4` | Standardize all API error responses to `{ error: string }` |
| Phase 2 | `hooks/useGovernance.ts:290,358` | Replace client-side team member mutations with atomic server-side endpoint |
| Phase 2 | `services/agents-messaging-service.ts:190` | Add agent identity verification at service layer |
| Phase 2 | `app/api/governance/route.ts:8` | Require session token, consider redacting managerId |
| Phase 2 | `lib/team-acl.ts:39-40` | Add X-Request-Source CSRF token to distinguish web UI from other clients |
| Phase 2 | `app/api/agents/[id]/skills/settings/route.ts:15` | Add auth for sensitive settings reads |
| Phase 2 | `app/api/governance/transfers/route.ts:14` | Add ACL for remote access |
| Phase 2 | `app/api/teams/route.ts:9` | Add auth/ACL for remote access |
| Phase 2 | `app/api/teams/names/route.ts:12` | Add ACL for remote access |
| Phase 2 | `lib/governance.ts:127,156,165,176,221,243` | Add in-memory caching for governance reads |
| Phase 2 | `hooks/useSessionActivity.ts:3` | Wrap in React Context for shared WebSocket |
| Phase 2 | `types/service.ts:20` | Refactor to discriminated union |
| Phase 2 | `cross-host-governance-service.ts:410` | Add 'failed' terminal status to GovernanceRequestStatus |
| Phase 2 | `components/marketplace/AgentSkillEditor.tsx:82` | Replace with actual governance title check |

---

## Recommendations

### Critical (before exposing to any non-localhost network)

1. **Add a network binding guard**: Currently `HOSTNAME=0.0.0.0` enables network access with zero auth. Add a startup check: if `HOSTNAME !== '127.0.0.1'`, require a mandatory auth configuration (at minimum, a shared secret or Tailscale identity verification).

2. **Add WebSocket authentication**: The terminal proxy (`handleRemoteWorker`) should require authentication before establishing the proxy. Options:
   - Query parameter token validated against governance password
   - Tailscale identity header (Tailscale injects headers when using serve/funnel)
   - Host B should verify that the connection comes from a known host

3. **Add a "remote worker mode" toggle**: Each host should have an `acceptRemoteConnections: boolean` field. When false, the host should reject incoming terminal WebSocket connections from non-localhost and reject incoming session/agent API calls.

### High Priority (Phase 2 essentials)

4. **Implement SF-058**: Make `authenticateAgent()` mandatory. Remove the "system owner" bypass when the server is network-accessible. This is the single most impactful security fix.

5. **Add CSRF protection**: Web UI requests need a per-session CSRF token (as noted in `lib/team-acl.ts:39-40`).

6. **Add basic session/cookie auth for the web UI**: Even a simple password-protected session cookie would prevent unauthorized dashboard access from the network.

### Medium Priority

7. **Audit logging**: Add structured logs for all terminal connections (who connected, from where, which session, duration).

8. **Rate limit WebSocket connections**: Prevent connection flooding.

9. **Host B should verify proxy origin**: When host B receives a terminal WebSocket from host A, it should verify host A's identity (e.g., via the Ed25519 host key system already in place).

10. **TLS**: Enable HTTPS when serving on non-localhost interfaces. The Ed25519 host keys could be used for mutual TLS.

---

## Files Examined

| File | Lines Read | Purpose |
|------|-----------|---------|
| `lib/agent-auth.ts` | 1-75 | Agent authentication bridge |
| `lib/amp-auth.ts` | 1-483 | API key management |
| `lib/host-keys.ts` | 1-181 | Ed25519 host key management |
| `lib/manager-trust.ts` | 1-217 | Trust registry |
| `lib/team-acl.ts` | 1-76 | Team access control |
| `lib/governance-sync.ts` | 120-165 | Governance broadcast signing |
| `services/cross-host-governance-service.ts` | 1-700 | Cross-host governance orchestration |
| `services/hosts-service.ts` | 1-900 | Host management service |
| `services/sessions-service.ts` | 1-478 | Session discovery including remote |
| `services/agents-core-service.ts` | 630-680 | Agent creation governance |
| `services/agents-config-deploy-service.ts` | 1-60 | Config deployment to agents |
| `services/governance-service.ts` | 500-562 | Trust CRUD operations |
| `services/headless-router.ts` | 1196-1260 | Headless mode API routing |
| `server.mjs` | 1-50, 86, 548-720, 920-1000, 1285-1340 | Server binding, WebSocket proxy, upgrade handler |
| `app/api/v1/governance/requests/route.ts` | 1-100 | Cross-host governance endpoint |
| `app/api/v1/governance/requests/[id]/approve/route.ts` | 1-49 | Approval endpoint |
| `app/api/v1/governance/requests/[id]/reject/route.ts` | 1-100 | Rejection endpoint |
| `app/api/governance/trust/route.ts` | 1-52 | Trust management endpoint |
| `app/api/sessions/route.ts` | 1-36 | Session list endpoint |
| `hooks/useWebSocket.ts` | 1-100 | Client WebSocket with hostId |
| `components/settings/HostsSection.tsx` | 1-663 | Host card UI |
| `components/HostsSettings.tsx` | 1-300 | Host settings (older version) |
| `types/host.ts` | 1-88 | Host type definition |
| `types/governance-request.ts` | 1-127 | Governance request types |
| `docs/SECURITY-MODEL.md` | 1-66 | Security model documentation |
| `docs/NETWORK-ACCESS.md` | 1-200 | Network access guide |
