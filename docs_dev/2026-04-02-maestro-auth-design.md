# Maestro Authentication System — Design Document

**Date:** 2026-04-02
**Status:** DESIGN (not yet implemented)
**Priority:** Critical — prerequisite for any non-localhost network exposure
**Depends on:** Tailscale VPN (network layer), existing governance password system

---

## Owner's Requirements (Verbatim)

The following are the exact words of the project owner. These are the authoritative design requirements. No word must be lost or ignored. The technical spec below must implement exactly what is described here, unless there are problems preventing such design.

### Message 1: Host Settings & Remote Management Vision

> note that only the current host active in the settings hosts section must be affected. But it should be possible (not sure if the owner ai-maestro already finished implementing this option) to view/expand another host configuration card and making changes if the original owner of the remote host enabled the option of "remote control" or "remote worker mode" (not sure how he called it. if the owner of the other host enable that, the user of a host (example: the computer at home) can select/expand the remote host card/section and make changes to the configuration (including pressing those buttons) remotely, and they will be executed by the remote ai-maestro server on the host acting as a remote worker (example: the computer at office or in a headless machine in the cloud).

> Not only this, but the MANAGER of the user host can make directly the changes to the configuration of the agents running on the remote host, without asking the permission and waiting the allowed confirmation or denial from the remote MANAGER agent. Without enabling the remote worker mode in an host (can only be enabled by the user on that host) a remote user cannot change the configuration of the agents via the skills/api or the host settings. the remote user will only see the list of other hosts but when expanding the card of the remote ones the settings will all be read only and the buttons disabled.

> At the moment I don't know if it is possible to switch host, but it should be possible in theory to browse to the internal tailscale vpn ip of any host just typing `http://<host ip>:23000` and be automatically logged in as the user of that host. but if it is already possible, i think that there should be a layer of identification with user name and password registered only from the local computer. in this way each host ip will be restricted to the registered users of that machine, and the other users from the other hosts that do not have an account will be prevented to see the ai maestro web dashboard of other hosts. Instead if they have the credentials of an host, they can login and act as the host user.

> I would like to call the host user the 'maestro' of the host, to differentiate it from the real 'admin' of the OS underlying. If an user is registered in an host with username and password, then it can login with the 'maestro' privileges, and change all settings and agents config as it were the local host user.

> Also using those credential it can remotely manage from the settings panel the remote host settings without leaving the ip of its current host or simply from a browser mobile in its phone or ipad. each host settings card/expanded section can be edited and configured remotely simply using a button we will call 'authenticate as maestro on the remote host'. when the user entered the credentials for that host, all the fields and buttons of the host expandable card will become editable and no more readonly, and even the buttons to run those scripts will become enabled.

> So in summary there will be 2 ways to get to change a remote host settings and agents:
> 1) the MANAGER or the user with MAESTRO privileges on the remote host grants remote access to us (but this will not allows the browser access to the remote host dashboard), or we will register on the remote host creating the credentials, and use those credentials to login in the host ip dashboard from anywhere or simply use the credentials to manage the settings from the host card in the settings section of its own host.
>
> but still, even if neither option is used, if asking to the host MANAGER the permission, you can change the configuration of any agent from the remote host (but not the host configuration settings or the user level elements and plugins.. only the configuration at local scope of the single agent). This is why agents from remote hosts are listed but you cannot access their terminal, agent profile panel or memories/etc. but only the chat panel. because the changes cannot be done via ui, but only via requests of the local MANAGER agent using the protocols and the scripts, and they become effective only if and when the remote host MANAGER approves them.

### Message 2: Credential Registration & Approval

> the zero human authentication is handy but dangerous. we should enforce registration of the local users so they have credentials to login in the host even from any browser or remote mobile device (of course, the prerequisite is that the device is inside the same tailscale vpn. It is very important that to login in any host the user is asked for username and password, and that each host can only grant those credentials access with MAESTRO privileges if the local user granted them to him.

> Only if I register my credentials on other ai-maestro hosts and those are approved by the remote local user (with MAESTRO credentials) the credentials becomes valid even in that remote host. This should be automated with just adding a button in the hosts cards (each card listed is a ai-maestro host discovered in the same tailscale VPN) that will send to that host a request for registration.

> In other words: only user with MAESTRO privileges can approve and grant MAESTRO privileges to other remote users. I say remote because you can in theory have multiple users on the same host machine, and after registering the credentials it will be granted MAESTRO privileges automatically since it is a local machine user, not connecting from remote or from a mobile device.

---

## Technical Spec (Derived from Requirements)

### Core Concepts

**Maestro**: A human user of an AI Maestro host. Distinct from:
- **OS admin** — the machine's operating system administrator
- **Agent MANAGER** — an AI agent with governance title MANAGER

Each host can have multiple maestro users. Maestro has full control over the host's settings, agents, plugins, terminals, and tool installation scripts.

### Three Access Levels for Remote Hosts

Per the owner's specification, there are exactly **3 ways** to interact with a remote host:

#### Level 1: No Authentication (default for remote hosts)
- See the list of remote hosts in settings
- Expand a remote host card → **all settings read-only, all buttons disabled**
- See agents from remote hosts in the sidebar → **can access the chat panel only**
- **Cannot** access: terminal, agent profile panel, memories, host settings edits, tool install buttons
- **Can** request agent config changes via the local MANAGER agent using AMP protocols/scripts → changes require approval from the remote host MANAGER

#### Level 2: MANAGER/Maestro Grants Remote Access ("Remote Worker Mode")
- The MANAGER agent or a user with MAESTRO privileges on the remote host grants remote access
- **Does NOT grant browser dashboard access** to the remote host
- Allows the local MANAGER to make changes to agent configuration on the remote host **without per-request approval**
- Limited to: agent configuration at **local scope only** (not host settings, not user-level elements/plugins)
- This is the existing cross-host governance auto-approve flow (manager trust registry)

#### Level 3: Maestro Credential Authentication
- User registers credentials (username + password) on the remote host
- Registration request must be **approved by an existing maestro** on the target host
- Once approved, the user can:
  - **Login via browser** at `http://<host-ip>:23000` from anywhere inside the Tailscale VPN (phone, iPad, remote computer)
  - **Authenticate from the host card** in their own dashboard using an "Authenticate as Maestro on the remote host" button
  - After authentication: all fields and buttons in the remote host card become editable and enabled
  - Full maestro privileges on that host: settings, agents, terminals, tools, plugins — everything

### Credential Registration Flow

1. **First local user registers on a fresh host** → auto-approved as maestro (no chicken-and-egg problem)
2. **Subsequent local machine users** (registering from 127.0.0.1 or same machine) → **auto-approved** as maestro, since they are local machine users
3. **Remote user** clicks "Register as Maestro" button on a host card in their own settings → sends a registration request to the target host
4. The request appears as a notification on the target host dashboard
5. An existing maestro on the target host **approves or denies** the request
6. **Only users with MAESTRO privileges can approve and grant MAESTRO privileges** to other remote users
7. Once approved, the remote user's credentials become valid on that host

### Login Enforcement

- **Every host** requires username/password to access the dashboard
- Browsing to `http://<host-ip>:23000` presents a login page
- The Tailscale VPN is a prerequisite (the device must be inside the same tailnet)
- Without valid credentials, no dashboard content is visible — not even the agent list

### Host Card Behavior in Settings

**Local host card:**
- Always fully editable (user is already logged in as maestro)
- Shows "Manage Users" section: list of registered users, approve/revoke buttons
- Shows pending registration requests from remote users

**Remote host card (not authenticated):**
- All settings fields: **read-only**
- All action buttons (tool installs, edit, etc.): **disabled** with tooltip explaining why
- Shows status: "Not registered" or "Pending approval"
- Shows "Register as Maestro" button → sends registration request
- Shows "Authenticate as Maestro on the remote host" button → opens credential dialog (only if already registered+approved)

**Remote host card (authenticated as maestro):**
- All fields become **editable**
- All buttons become **enabled**
- Tool install buttons execute scripts **on the remote host** via API
- Full control, same as if the user were on the remote host's local dashboard

### "Authenticate as Maestro on the Remote Host" Button

This button appears on each remote host card. When clicked:
1. Opens a dialog asking for username and password
2. Sends credentials to the remote host: `POST https://<host-url>/api/auth/login`
3. If valid → stores a session token for that host locally
4. The host card switches from read-only to editable mode
5. All subsequent API calls to that host include the session token
6. Session persists until logout or token expiry

### Remote Tool Script Execution

When a maestro-authenticated user clicks a tool install button on a remote host card:
1. The button calls `POST https://<remote-host>/api/settings/host-tools` with the session token
2. The remote host validates the token, verifies maestro privileges
3. The script executes **on the remote host** (not locally)
4. Results are returned to the caller's dashboard

### Agent Access from Remote Hosts (Without Maestro Auth)

Per the owner: "agents from remote hosts are listed but you cannot access their terminal, agent profile panel or memories/etc. but only the chat panel."

This means:
- Sidebar shows remote agents (already implemented)
- Clicking a remote agent: only the **chat/messaging panel** is accessible
- Terminal view: **blocked** (currently open — needs restriction)
- Agent profile panel: **blocked/read-only**
- Memory/subconscious: **blocked**
- Changes to remote agent config: only via MANAGER agent requests through AMP → requires remote MANAGER approval

### Interaction with Existing Systems

**Agent Auth (Bearer tokens):** Unchanged. Agents continue using API keys. Maestro auth is for human users only. The two systems are parallel.

**Governance Password:** Remains for sensitive governance operations (manager assignment, COS changes, cross-host governance approval). Maestro login is for dashboard/API access. Both may be required for certain operations.

**Cross-Host Governance:** The Ed25519 signed request flow continues. Level 2 (remote worker mode / manager trust auto-approve) builds on the existing trust registry.

**Host Tools:** Buttons are enabled only for local host (if logged in) or remote hosts where the user has authenticated as maestro.

---

## Storage

```
~/.aimaestro/auth/
├── users.json              # Registered maestro users
│   {
│     "users": [
│       {
│         "id": "<uuid>",
│         "username": "<string>",
│         "passwordHash": "<bcrypt>",
│         "status": "approved" | "pending" | "revoked",
│         "isLocal": true | false,
│         "sourceHostId": "<string or null>",
│         "sourceHostUrl": "<string or null>",
│         "createdAt": "<iso>",
│         "approvedBy": "<userId or 'auto-local'>",
│         "approvedAt": "<iso or null>"
│       }
│     ]
│   }
├── sessions/               # Active session tokens
│   └── <token-hash>.json   # { userId, createdAt, expiresAt, ip, userAgent }
└── registration-requests/  # Pending remote registration requests
    └── <request-id>.json   # { id, username, passwordHash, sourceHostId, sourceHostUrl, createdAt, status }
```

- Passwords: bcrypt with cost 12
- Session tokens: 256-bit random, stored as SHA-256 hash
- Token expiry: 30 days default, configurable
- File permissions: 0o600 (owner-only)

---

## API Endpoints

### Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Register username+password. Local=auto-approve, remote=pending |
| POST | `/api/auth/login` | None | Login with username+password. Returns session token |
| POST | `/api/auth/logout` | Session | Invalidate current session |
| GET | `/api/auth/me` | Session | Get current user info + maestro status |

### User Management (maestro only)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/auth/users` | Maestro | List all registered users |
| POST | `/api/auth/users/{id}/approve` | Maestro | Approve a pending registration |
| POST | `/api/auth/users/{id}/revoke` | Maestro | Revoke a user's access |
| DELETE | `/api/auth/users/{id}` | Maestro | Delete a user entirely |

### Remote Registration
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/request-registration` | None | Send registration request to a remote host |
| GET | `/api/auth/pending-requests` | Maestro | List pending registration requests |

---

## UI Components

### `/login` Page
- Username + password form
- "Register" link for new users
- Error messages for invalid credentials
- Redirect to dashboard on success
- "Registration pending — awaiting approval" message for pending remote users

### Host Card Changes (Settings)
- **"Register as Maestro"** button on unregistered remote host cards
- **"Authenticate as Maestro on the remote host"** button on registered+approved host cards
- **Status indicator**: "Not registered" / "Pending approval" / "Registered (Maestro)" / "Authenticated"
- **Read-only/editable toggle** based on auth state
- **"Manage Users"** section on local host card

### Notification Banner
When pending registration requests exist, show in the dashboard header:
```
[!] N pending maestro registration requests — Review in Host Settings
```

---

## The SF-058 Fix

The critical Phase 1 bypass in `lib/agent-auth.ts:35-41`:

**Before (Phase 1):**
```typescript
// No auth headers → system owner (full access)
if (authHeader === null && agentIdHeader === null) return {}
```

**After (with maestro auth):**
```typescript
// No auth headers → check session cookie
if (authHeader === null && agentIdHeader === null) {
  const session = validateSessionCookie(request)
  if (!session) return { error: 'Authentication required', status: 401 }
  return { maestroUserId: session.userId }
}
```

---

## Implementation Phases

### Phase 2a: Local Auth (minimum viable)
1. `users.json` storage + bcrypt password management
2. Session token creation/validation/expiry
3. Login page (`/login`)
4. Registration page (local auto-approve)
5. SF-058 fix: mandatory auth (session cookie or Bearer token)
6. Login redirect middleware for all dashboard routes
7. `/api/auth/*` endpoints

### Phase 2b: Remote Auth
8. "Register as Maestro" button on remote host cards
9. Registration request flow (send to remote host, pending state)
10. Approval/revocation UI on local host card ("Manage Users" section)
11. Notification banner for pending requests
12. "Authenticate as Maestro on the remote host" button + credential dialog
13. Per-host session token storage (authenticate against multiple remote hosts)
14. Host card read-only ↔ editable toggle based on auth state
15. Remote tool script execution via authenticated API calls

### Phase 2c: Access Restrictions
16. Block terminal access for unauthenticated remote agents (currently open)
17. Block agent profile panel for remote agents (show chat panel only)
18. Block memory/subconscious access for remote agents
19. Restrict host settings to read-only for unauthenticated remote host cards

### Phase 2d: Hardening
20. CSRF protection (per-session token)
21. Rate limiting on login (5 attempts / 60s, same as governance password)
22. Session management UI (view/revoke active sessions)
23. Audit logging for all auth events (login, registration, approval, revocation)
24. HTTPS enforcement when `HOSTNAME !== 127.0.0.1`
25. Distributed rate limiting (not just in-memory Map)

---

## Owner's Requirement: Headless Credential Provisioning (Verbatim, Message 4)

> make sure that it is possible to provide a yaml file with preconfigured credentials so it can be installed on headless boxes or cloud containers with the user and password already setup. whenever the ai-maestro is accessed it must asks for registration if the user is accessing it locally from the same machine the server is running, but NOT for remote connections via browser, because in that case the credentials must already exist. so since in an headless box the user cannot grant the credentials requests since he cannot access the host, a preconfigured credential file yaml must be provided with a workflow to setup the user credentials and grant them MAESTRO privileges. Multiple user credentials can be setup in the yaml. this should of course work on the remote installer when executed with -y, since it will be executed automatically in the dev box setup (or by docker install scripts).

---

## Headless Credential Provisioning (Spec)

### Problem

On headless boxes (cloud VMs, Docker containers, CI runners), there is no local browser to complete the registration flow. The server cannot prompt for registration because nobody is physically at the machine. Remote browser connections must already have valid credentials — the server cannot ask a remote user to register because that would be a security hole (anyone in the tailnet could register).

### Solution: `maestro-credentials.yaml`

A YAML file with pre-configured credentials that the installer or Docker entrypoint applies before the server starts. Multiple users can be defined. All are granted MAESTRO privileges immediately.

### File Format

```yaml
# maestro-credentials.yaml
# Pre-provisioned maestro users for headless/cloud deployment.
# Place this file in the ai-maestro project root or pass via
# MAESTRO_CREDENTIALS_FILE env var.
#
# SECURITY: This file contains PLAINTEXT passwords.
# - Do NOT commit to git (add to .gitignore)
# - Do NOT leave on disk after provisioning
# - Use Docker secrets or env vars in production

users:
  - username: admin
    password: "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 39ce8a86-2ec5-4625-865d-737ecb13a9ad]"
    
  - username: alice
    password: "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: afa740ed-2ad1-458d-9e51-b812601207a7]"

  - username: deploy-bot
    password: "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 25127d9b-240d-4e91-93a9-771c0aa67b3a]"
```

### How It's Applied

**During installation (`install.sh -y` or `remote-install.sh -y`):**
```bash
# The installer checks for the credentials file:
# 1. MAESTRO_CREDENTIALS_FILE env var (explicit path)
# 2. ./maestro-credentials.yaml (project root)
# 3. ~/.aimaestro/maestro-credentials.yaml (user home)
#
# If found, it provisions all users with MAESTRO privileges:
#   - Hashes passwords with bcrypt (cost 12)
#   - Writes to ~/.aimaestro/auth/users.json
#   - Sets status: "approved", approvedBy: "credential-file"
#   - Deletes the credential file after provisioning (security)
```

**During Docker build:**
```dockerfile
# Option 1: Build arg (plaintext in layer — use multi-stage to avoid)
ARG MAESTRO_CREDENTIALS_FILE=maestro-credentials.yaml
COPY ${MAESTRO_CREDENTIALS_FILE} /tmp/maestro-credentials.yaml
RUN node scripts/provision-credentials.js /tmp/maestro-credentials.yaml && rm /tmp/maestro-credentials.yaml

# Option 2: Docker secret (recommended)
RUN --mount=type=secret,id=maestro-creds \
    node scripts/provision-credentials.js /run/secrets/maestro-creds
```

**At server startup:**
```javascript
// server.mjs checks on startup:
// 1. If ~/.aimaestro/auth/users.json has zero users AND
// 2. MAESTRO_CREDENTIALS_FILE or default paths have a credential file
// → auto-provision and delete the file
```

### Access Behavior

| Scenario | What happens |
|----------|-------------|
| **Local browser, no users exist** | Shows registration form (auto-approved as maestro) |
| **Local browser, users exist** | Shows login form |
| **Remote browser, no users exist** | Shows "No accounts configured — ask the host administrator" (NO registration form) |
| **Remote browser, users exist** | Shows login form |
| **Headless box, credential file provided** | Users provisioned at install/startup time — remote login works immediately |
| **Headless box, no credential file** | Server starts but nobody can access remotely until a credential file is provided or a local user registers |

### Key Rules

1. **Remote connections NEVER see a registration form** — credentials must already exist
2. **Local connections CAN register** — auto-approved as maestro (same-machine user)
3. **The credential file is deleted after provisioning** — plaintext passwords don't linger
4. **Multiple users supported** — all get MAESTRO privileges
5. **Non-interactive install (`-y`) reads the credential file** — no prompts needed
6. **`MAESTRO_CREDENTIALS_FILE` env var** takes precedence over default file paths

### Provisioning Script

`scripts/provision-credentials.js` — Node.js script that:
1. Reads the YAML file
2. Validates format (username required, password required, no duplicates)
3. Hashes each password with bcrypt (cost 12)
4. Writes/merges into `~/.aimaestro/auth/users.json`
5. Reports: "Provisioned N maestro user(s)"
6. Exits 0 on success, 1 on error

Can be called from:
- `install.sh -y` / `remote-install.sh -y`
- Docker entrypoint
- Manual: `node scripts/provision-credentials.js /path/to/credentials.yaml`
- PM2 startup hook

### Integration with Implementation Phases

This is part of **Phase 2a** (local auth). The provisioning script and credential file handling must be built alongside the auth system — headless deployment is a day-1 requirement, not an afterthought.

Updated Phase 2a:
1. `users.json` storage + bcrypt password management
2. **`provision-credentials.js` script + YAML format**
3. **Auto-provision at install time (`-y` flag) and server startup**
4. Session token creation/validation/expiry
5. Login page (`/login`)
6. Registration page (local-only, auto-approve)
7. SF-058 fix: mandatory auth
8. Login redirect middleware
9. `/api/auth/*` endpoints

---

## Owner's Requirement: Network Security (Verbatim, Message 3)

> you must also ensure that the ai-maestro ip is only reachable from the same host machine or from the ip inside the ai-maestro VPN. At the moment we don't have found yet a way to execute the server inside the ai-maestro vpn, and using the ipad browser, even with the tailscale vpn activated in it via the official app, won't find the server at the tailscale-assigned ip of the host inside the vpn (usually those starting with 100.* ). not even using the names via the smart dns of tailscale.

> The tailscale documentation must be examined to understand how to do that. currently it is accessible from outside the tailscale vpn as a workaround for using it via mobile in the same lan, but it is an highly insecure temporary solution.

---

## Network Security: Current State & Solution

### Current Configuration (audited 2026-04-02)

The server is correctly configured:
- **server.mjs:86** — binds to `127.0.0.1` (localhost only)
- **tailscale serve** — already configured with TLS-terminated TCP:
  ```
  tcp://[TAILNET-HOST]:23000 (TLS over TCP, tailnet only)
  tcp://[TAILSCALE-IP]:23000
  --> tcp://127.0.0.1:23000
  ```
- The server is NOT bound to `0.0.0.0` — it is NOT directly reachable from LAN

### How it works
`tailscale serve` acts as a reverse proxy: Tailscale devices connect to the Tailscale IP ([TAILSCALE-IP]:23000), and Tailscale forwards the TCP connection to 127.0.0.1:23000. This includes WebSocket connections (raw TCP forwarding).

### Verified connectivity (from the host machine itself)
| URL | Result |
|-----|--------|
| `http://127.0.0.1:23000/api/sessions` | 200 (direct localhost) |
| `http://[TAILSCALE-IP]:23000/api/sessions` | 200 (via tailscale serve TCP proxy) |
| `http://[TAILNET-HOST]:23000/api/sessions` | 200 (via MagicDNS) |
| `https://[TAILSCALE-IP]:23000/api/sessions` | 000 (TLS handshake fails for direct IP) |

### Why the iPad can't reach it

The iPad ([TAILSCALE-IP], iOS, active in tailnet) should be able to reach `http://[TAILSCALE-IP]:23000` or `http://[TAILNET-HOST]:23000` since `tailscale serve` is forwarding TCP on port 23000.

### Root Cause Found (2026-04-02 investigation)

The current `tailscale serve` uses `--tls-terminated-tcp` mode. This is the WRONG mode for browser access.

**What `--tls-terminated-tcp` does:**
- Listens on the Tailscale interface with Tailscale's own TLS protocol
- Remote clients must initiate a TLS handshake with Tailscale's protocol (NOT standard HTTPS)
- After TLS termination, forwards plain TCP to 127.0.0.1:23000
- Standard browsers (iPad Safari) do NOT speak this protocol — they try either plain HTTP or standard HTTPS, both fail

**Why HTTP works from the Mac Mini itself:**
- `curl http://[TAILSCALE-IP]:23000` succeeds because macOS routes traffic to the local Tailscale IP through the kernel loopback, bypassing the Tailscale proxy entirely. The plain HTTP request reaches Node.js directly on 127.0.0.1.

**Why HTTPS fails from everywhere:**
- The TLS-terminated-TCP mode uses Tailscale's own TLS, not standard HTTP/TLS. Standard TLS clients get "protocol version" or "packet length too long" errors because the handshake is incompatible.

**Why the iPad can't connect:**
- The iPad routes through the actual WireGuard tunnel to the Tailscale proxy on the Mac Mini
- The proxy expects Tailscale's TLS-over-TCP protocol
- iPad Safari sends standard HTTP or HTTPS — neither matches → connection fails/hangs

### Solution: Switch to HTTP Serve Mode

Replace the current TLS-terminated-TCP config with HTTP serve mode. This gives us:
- **Standard HTTPS** with auto-provisioned Let's Encrypt certificates via Tailscale
- **Identity headers** (`Tailscale-User-Login`, etc.) — critical for maestro auth
- **WebSocket support** via HTTP Upgrade (Tailscale's HTTP proxy handles Upgrade headers)
- **Browser-compatible** — works from iPad Safari, Chrome, any browser

```bash
# Step 1: Remove the broken TLS-terminated-TCP config
tailscale serve reset

# Step 2: Configure HTTP serve mode (HTTPS on port 443, proxy to localhost:23000)
tailscale serve --bg 23000

# This creates:
# https://[TAILNET-HOST] → proxy to http://127.0.0.1:23000
# Port 443 (default HTTPS), auto-cert, identity headers, tailnet-only
```

After this change, the iPad URL becomes:
```
https://[TAILNET-HOST]
```
(No port number — standard HTTPS on port 443)

**Prerequisite:** HTTPS certificates must be enabled in the Tailscale admin console:
https://login.tailscale.com/admin/dns → Enable "HTTPS Certificates"

### What changes for AI Maestro

1. The server stays on `127.0.0.1:23000` — no code changes needed
2. Browsers access via `https://<hostname>.tail*.ts.net` (port 443, not 23000)
3. Identity headers (`Tailscale-User-Login`) are available on all HTTP requests
4. WebSocket connections work via HTTP Upgrade through the Tailscale proxy
5. The `install.sh` and `setup-gateway.sh` scripts should configure this automatically

### Tailscale Serve Features (from docs + local CLI)

| Feature | Supported |
|---------|-----------|
| Background mode | Yes: `tailscale serve --bg 23000` (survives reboots) |
| HTTPS auto-cert | Yes (via tailnet HTTPS certificates) |
| WebSocket (TCP proxy) | Yes: `--tcp` or `--tls-terminated-tcp` flags for raw TCP forwarding |
| Identity headers | Yes: `Tailscale-User-Login`, `Tailscale-User-Name`, `Tailscale-User-Profile-Pic` |
| Tailnet-only (no public) | Yes: `tailscale serve` (vs `tailscale funnel` for public) |
| macOS support | Yes |
| iOS client access | Yes (via Tailscale app) |

### Identity Headers (critical for auth)

When using `tailscale serve` (HTTP mode, not raw TCP), Tailscale injects:
- **`Tailscale-User-Login`**: e.g. `alice@example.com` — the Tailscale account email
- **`Tailscale-User-Name`**: e.g. `Alice Architect` — display name
- **`Tailscale-User-Profile-Pic`**: URL to profile picture

**Security:** These headers are stripped from incoming requests (prevents spoofing) and injected by Tailscale itself. They are trustworthy IF AND ONLY IF the backend listens on localhost only (which we do).

**Limitation:** Identity headers are only available in HTTP proxy mode, NOT in raw TCP mode. Since we use `--tls-terminated-tcp` for WebSocket support, we may not get identity headers on WebSocket connections. This means:
- HTTP API requests via `tailscale serve` (HTTP mode) → get identity headers → can use for auto-identification
- WebSocket terminal connections via raw TCP → no identity headers → need session token auth

### Recommended Setup

```bash
# Remove current raw TCP config
tailscale serve reset

# Configure HTTP proxy on port 443 (default HTTPS) forwarding to localhost:23000
# This gives us: identity headers + HTTPS + WebSocket support (HTTP Upgrade)
tailscale serve --bg https+insecure://localhost:23000

# Or if we want to keep port 23000:
tailscale serve --bg --set-path / --https 23000 http://127.0.0.1:23000
```

**Important:** HTTP proxy mode (not raw TCP) handles WebSocket Upgrade headers automatically. We don't need raw TCP mode for WebSocket support — HTTP proxy mode upgrades to WebSocket when the client sends an Upgrade header.

### Enforcement: Prevent LAN Access

### SUPERSEDED: Solution Implemented (2026-04-02)

The `tailscale serve` approach was abandoned. It breaks Next.js static file serving (HTTP proxy mode returns 404 on `_next/static/` chunks). Instead, the server binds directly to `::` (dual-stack) with a TCP-level IP filter:

```javascript
// server.mjs — isAllowedSource()
function isAllowedSource(remoteAddress) {
  const ip = remoteAddress.replace(/^::ffff:/, '')
  if (ip === '127.0.0.1' || ip === '::1') return true
  if (/^100\./.test(ip)) return true           // Tailscale IPv4 CGNAT
  if (/^fd7a:115c:a1e0:/.test(ip)) return true // Tailscale IPv6 ULA
  return false
}
```

LAN connections (192.168.x.x, public IPs, non-Tailscale IPv6) are dropped at the TCP level via `socket.destroy()` in the `connection` event handler.

**Remote access:** `http://<tailscale-ipv4>:23000` (run `tailscale ip -4` on the host). No `tailscale serve`, no MagicDNS, no HTTPS needed — WireGuard encrypts the tunnel.

---

## Known Limitations (This PR)

### MagicDNS does not resolve on iOS
- `http://<hostname>.tail*.ts.net:23000` — **does not work** from iPad/iPhone
- `http://<hostname>:23000` (short form) — **does not work** from iPad/iPhone
- Root cause: iOS Tailscale app does not always inject its DNS resolver for `.ts.net` domains
- Workaround: use raw Tailscale IPv4 (`http://<tailscale-ip>:23000` — run `tailscale ip -4` on the host)
- Future: investigate iOS Tailscale DNS settings, file Tailscale support ticket

### Tailscale IPv6 not tested from remote devices
- `fd7a:115c:a1e0::8137:e92b` — assigned to Tailscale interface on Mac
- Cannot self-connect on macOS (macOS Tailscale app doesn't loopback IPv6)
- Should work from other tailnet devices but untested on iPad (iPad Safari may not support IPv6 literal URLs)
- The IP filter allows it (`fd7a:115c:a1e0:` prefix match)
- Future: test from iPad, test from Linux tailnet peer

### HTTPS certificates not auto-provisionable
- `tailscale cert` requires HTTPS certificates to be enabled in Tailscale admin console
- This is a one-time manual action at https://login.tailscale.com/admin/dns
- Cannot be automated — Tailscale requires explicit admin consent (publishes machine names in CT ledger)
- Not a blocker: WireGuard tunnel already encrypts all traffic; HTTPS is defense-in-depth
- Future: add a host tool button that checks cert status and guides the user

### No human user authentication (SF-058)
- Any device in the tailnet can access the full dashboard without login
- The `lib/agent-auth.ts` bypass grants full access when no auth headers are sent
- Acceptable for single-user tailnets; risky for shared tailnets
- Future: implement maestro auth system (Phase 2a/2b in this design doc)

### ProtonVPN orphaned extension caveat
- If ProtonVPN was ever installed and uninstalled on macOS, an orphaned WireGuard system extension may remain active
- This extension blocks ALL incoming TCP connections (even with macOS firewall disabled)
- Fix: reinstall ProtonVPN → turn it off → the old extension is marked for removal on reboot
- Documented in `docs_dev/2026-04-02-remote-host-deep-audit.md`

---

## Open Questions

1. Should the governance password be merged with the maestro password, or kept separate? Current design keeps them separate (governance password = elevated ops, maestro password = dashboard access).

2. Should there be a "viewer" role below maestro (can see but not change)? Current design has only maestro (full access) or no access.

3. Should session tokens work across hosts (SSO) or be per-host? Current design is per-host — you authenticate separately to each host.

4. Should the "remote worker mode" toggle be a boolean on the Host type, or a more granular permission set? Current design inherits from the existing manager trust registry.

5. Should we use Tailscale identity headers as a THIRD auth method (auto-login for Tailscale users)? If the `Tailscale-User-Login` header is present and matches a registered maestro user, we could auto-create a session without requiring password entry. This would make mobile access seamless.

6. Should `tailscale serve` configuration be managed by AI Maestro (via the install scripts / host tools UI), or left as a manual prerequisite?
