# Remote Host Management Audit — 2026-04-02

## Current State Summary

### What EXISTS:
1. **WebSocket terminal proxy** — `server.mjs:553-710` proxies terminals to remote hosts via `?host=<hostId>`
2. **Cross-host governance** — Ed25519-signed requests with dual-approval state machine, manager trust registry
3. **AMP messaging** — API key authenticated cross-host agent messaging
4. **Host mesh** — flat peer mesh via `hosts.json`, auto-registration on startup, Tailscale for networking
5. **Governance password** — bcrypt-hashed, used for manager ops + cross-host governance approval
6. **Agent auth bridge** — Bearer token + X-Agent-Id, but Phase 1 bypass: no headers = full system owner access
7. **Cross-host scope restriction** — only `local` scope allowed for remote configure-agent requests

### What does NOT exist:
1. **No user authentication / login page** — Phase 1 relies on localhost + Tailscale network isolation
2. **No "remote worker mode" toggle** — no per-host flag to enable/disable remote control
3. **No "maestro" user role** — only agent governance titles (MANAGER, COS, MEMBER)
4. **No read-only mode for remote host cards** — all hosts are fully editable in settings UI
5. **No credential-based remote host management** — no way to authenticate as maestro on a remote host from settings
6. **No per-host user registration** — no username/password system for human users

### Key files:
- `server.mjs:553` — handleRemoteWorker (WebSocket proxy)
- `services/cross-host-governance-service.ts` — cross-host governance requests
- `lib/agent-auth.ts` — agent authentication bridge (Phase 1 bypass at line 12-14)
- `lib/amp-auth.ts` — AMP API key management
- `lib/host-keys.ts` — Ed25519 host keypair
- `lib/manager-trust.ts` — manager trust registry for auto-approval
- `components/settings/HostsSection.tsx` — host management UI (no read-only mode)
- `types/host.ts` — Host type (no remoteControlEnabled field)

## User's Proposed Design (2026-04-02)

### "Maestro" User Role
- Host-level human user, distinct from OS admin and agent governance titles
- Each host has registered maestro credentials (username + password)
- Maestro can manage all settings and agent configs on that host

### Two Remote Access Modes
1. **Remote Worker Mode** (host-level toggle, enabled by local user only)
   - Allows MANAGER from another host to make config changes without per-request approval
   - Does NOT grant browser dashboard access
2. **Maestro Credential Authentication**
   - Register username/password on a host
   - Login via host IP dashboard from anywhere (browser, mobile)
   - Or authenticate from settings host card on own dashboard
   - Full maestro privileges on authenticated host

### Access Control Matrix
| Scenario | Terminal | Agent Profile | Settings | Agent Config (local scope) |
|----------|----------|--------------|----------|--------------------------|
| Local host | Full | Full | Full | Full |
| Remote host (no auth) | View only (chat) | Read-only | Read-only, buttons disabled | Via MANAGER request + approval |
| Remote host + Maestro auth | Full | Full | Full, buttons enabled | Full |
| Remote host + Remote Worker Mode | No browser access | Via API | Via API | MANAGER direct (no approval) |
