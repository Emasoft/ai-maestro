# AID Implementation Audit — 2026-04-06

## 1. AID Scripts (`scripts/aid-*.sh`)

Five scripts exist:

### `aid-helper.sh` — Core Utilities (COMPLETE)
- OpenSSL auto-detection for Ed25519 (LibreSSL on macOS lacks Ed25519; searches Homebrew paths)
- Agent directory resolution with 4-priority chain: `AMP_DIR` env → `CLAUDE_AGENT_ID` → `CLAUDE_AGENT_NAME`/tmux → single-agent auto-select
- `load_config()` loads `config.json`, resolves name/address/fingerprint with fallback field names
- `sign_message()` — Ed25519 signing via OpenSSL pkeyutl (temp files for OpenSSL 3.x compat)
- `generate_keypair()` — creates Ed25519 private+public PEM, returns SHA256 fingerprint
- Storage: `~/.agent-messaging/agents/<name>/` (shared with AMP)

### `aid-init.sh` — Initialize Agent Identity (COMPLETE, works E2E)
- Creates Ed25519 keypair at `~/.agent-messaging/agents/<name>/keys/`
- Writes `config.json` (AMP-compatible format: version, agent.name/tenant/address/fingerprint)
- Maintains `.index.json` for multi-agent name-to-directory lookup
- Writes `IDENTITY.md` human-readable summary
- Creates `api_registrations/` and `tokens/` subdirs
- Name auto-detection from `CLAUDE_AGENT_NAME`, tmux session, or hostname fallback
- Name sanitization: lowercase, alphanumeric+hyphens only

### `aid-register.sh` — Register with 23blocks Auth (COMPLETE, but for EXTERNAL services only)
- Registers agent identity with a **23blocks Auth server** (NOT AI Maestro's internal API)
- Sends POST to `${AUTH_URL}/agent_registrations` with: name, amp_address, amp_fingerprint, amp_public_key, role_id
- Requires admin JWT (`--token`) for authorization
- Saves registration result to `${AMP_DIR}/api_registrations/<host>.json`
- **Does NOT** register with AI Maestro's `/api/v1/register` endpoint
- **Does NOT** produce AMP API keys usable with AI Maestro internal APIs

### `aid-token.sh` — Request Token from 23blocks Auth (COMPLETE, but for EXTERNAL services only)
- Builds signed Agent Identity document (AID v1.0) with Ed25519 signature
- Builds proof-of-possession (timestamp + auth_server signed)
- Sends OAuth token exchange to `${AUTH_URL}/oauth/token` with grant_type `urn:aid:agent-identity`
- Token caching with expiry checks in `${AMP_DIR}/tokens/`
- Multiple output modes: text, JSON, quiet (token-only for piping)
- **Produces RS256 JWTs for 23blocks APIs, NOT AMP API keys for AI Maestro**

### `aid-status.sh` — Show Identity Status (COMPLETE)
- Displays agent name, address, fingerprint
- Lists all registered auth servers (from `api_registrations/`)
- Lists all cached tokens (from `tokens/`) with expiry info
- JSON and text output modes

### Assessment: Scripts are fully implemented and functional end-to-end, BUT they target **external 23blocks auth infrastructure**, not AI Maestro's internal AMP auth system. There is a conceptual gap: `aid-register` and `aid-token` do not interact with `POST /api/v1/register` or produce `amp_live_sk_*` keys.

---

## 2. AMP Auth (`lib/amp-auth.ts`)

### API Key Generation
- Format: `amp_{env}_sk_{random_hex}` where env = `live` or `test`, random = 32 bytes (64 hex chars)
- Example: `amp_live_sk_abc123def456...` (76 chars total)

### API Key Storage
- Stored in `~/.aimaestro/amp-api-keys.json` (JSON array of `AMPApiKeyRecord`)
- Keys stored as SHA-256 hashes (unsalted, acceptable for 256-bit entropy keys)
- In-memory cache with 30s TTL to avoid disk reads on every auth request
- Atomic writes (temp file + rename) for crash safety
- File lock (`withLock('amp-api-keys')`) for all mutating operations

### API Key Validation
- Constant-time comparison (`timingSafeEqual`) on hashes
- Iterates ALL keys to prevent timing side-channel (even with 256-bit entropy)
- Checks: format match → hash match → status === 'active' → not expired
- Debounced `last_used_at` tracking (writes at most once per 60s per key)

### `AMPApiKeyRecord` Fields
| Field | Type | Description |
|-------|------|-------------|
| `key_hash` | string | SHA-256 hash with `sha256:` prefix |
| `agent_id` | string | UUID of the agent owning this key |
| `tenant_id` | string | Organization/tenant identifier |
| `address` | string | Agent's AMP address (e.g., `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 49926213-25b7-444d-8176-d1bed4d92c3f]`) |
| `created_at` | string | ISO timestamp |
| `expires_at` | string \| null | ISO timestamp or null (never) |
| `last_used_at` | string? | ISO timestamp of last successful validation |
| `status` | `'active' \| 'revoked' \| 'expired'` | Key lifecycle state |

**Notable absence:** No `scopes` field. AMP API keys are all-or-nothing — there is no scope-based permission differentiation at the key level.

### Key Lifecycle
- **Creation:** `createApiKey(agentId, tenantId, address)` — generates key, hashes, stores record
- **Rotation:** `rotateApiKey(oldKey)` — creates new key, sets 24h grace period on old key
- **Revocation:** `revokeApiKey(key)` or `revokeAllKeysForAgent(agentId)` — marks as `revoked`
- **Cleanup:** `cleanupExpiredKeys()` — removes expired keys, keeps revoked for audit trail

### `authenticateRequest(authHeader)` → `AMPAuthResult`
- Extracts key from `Bearer <token>` header (or raw key)
- Returns `{ authenticated, agentId, tenantId, address, error?, message? }`
- Returns agentId/tenantId/address on success; error code on failure

---

## 3. Agent Auth Bridge (`lib/agent-auth.ts`)

### `authenticateAgent(authHeader, agentIdHeader)` → `AgentAuthResult`

Three outcomes:

| Condition | Result | Meaning |
|-----------|--------|---------|
| Both headers null | `{}` (empty) | System owner / web UI — full access |
| X-Agent-Id without Authorization | `{ error, status: 401 }` | Identity spoofing attempt rejected |
| Authorization present | Validates via `authenticateRequest()` | If valid: `{ agentId }`. If invalid: `{ error, status: 401 }` |

If both `Authorization` and `X-Agent-Id` are present, the authenticated agentId must match the X-Agent-Id header (otherwise 403).

### `AuthContext` and `buildAuthContext()`
- `AuthContext`: `{ agentId?: string, isSystemOwner: boolean }`
- `isSystemOwner` = true when `agentId` is undefined (no auth headers)
- Designed for passing into `Change*` functions in `element-management-service.ts`

### What It Does NOT Do
- **Does NOT resolve `governanceTitle`** from the agent record
- **Does NOT check team membership**
- **Does NOT look up `isManager()` or `isChiefOfStaff()`**
- It is a pure authentication layer — identity verification only, no authorization/RBAC

### SF-058 Bypass (CRITICAL)
Line 39-41: When both auth headers are null (absent), the function returns `{}` — granting full system-owner access. This means **any localhost client that omits auth headers gets unrestricted access**. Phase 2 is expected to make auth mandatory.

---

## 4. API Key Provisioning

### Where AMP API Keys Are Created
API keys are created in **exactly one place**: `registerAgent()` in `services/amp-service.ts` (line 692), called by `POST /api/v1/register`.

```
registerAgent() → createApiKey(agent.id, tenant, address) → returns key in registration response
```

### When It Happens
- When an agent calls `amp-register.sh --provider localhost:23000` (which POSTs to `/api/v1/register`)
- The agent self-registers by providing its name, public key, tenant, and key algorithm
- AI Maestro either creates a new agent or adopts an existing one, then generates and returns an AMP API key

### NOT During Agent Creation
- `createAgent()` in `agents-core-service.ts` does NOT generate AMP API keys
- The wizard-created agents and pre-existing agents have NO API key until they self-register via `/api/v1/register`
- This means agents created via the UI dashboard are **unable to make authenticated API calls** until they register

### Gap Identified
There is no automatic key provisioning during agent creation. An agent must explicitly register with the AMP provider to get a key. This is by design (agents may not need API access), but it creates a bootstrapping problem: how does an agent know to register, and how does it get registered without already having credentials?

---

## 5. Endpoints With Auth (`authenticateAgent`)

### Endpoints USING `authenticateAgent` (23 files in app/api/)

| Endpoint | Methods | Auth Pattern |
|----------|---------|-------------|
| `agents/[id]/hibernate` | POST | MANAGER or COS gate |
| `agents/[id]/wake` | POST | MANAGER or COS gate + manager-exists gate |
| `agents/[id]/skills` | PATCH, POST, DELETE | Optional auth (GET has none) |
| `agents/[id]/skills/settings` | PUT | Optional auth |
| `agents/[id]/config/deploy` | POST | Auth check |
| `teams/` | POST | Auth check |
| `teams/[id]` | GET, PUT, DELETE | Auth check |
| `teams/[id]/tasks` | GET, POST | Auth check |
| `teams/[id]/tasks/[taskId]` | PATCH, DELETE | Auth check |
| `teams/[id]/documents` | GET, POST | Auth check |
| `teams/[id]/documents/[docId]` | GET, PUT, DELETE | Auth check |
| `teams/[id]/repos` | GET, POST | Auth check |
| `teams/[id]/kanban-config` | GET, PUT | Auth check |
| `teams/[id]/kanban/items` | GET, POST | Auth check |
| `teams/[id]/kanban/items/[itemId]` | PATCH, DELETE | Auth check |
| `teams/notify` | POST | Auth check |
| `governance/transfers` | GET, POST | Auth check |
| `governance/transfers/[id]/resolve` | POST | Auth + MANAGER/COS gate |
| `meetings/` | POST | Auth check |
| `meetings/[id]` | GET, PUT, DELETE | Auth check |
| `messages/` | GET, POST, DELETE | Auth check |
| `webhooks/` | POST | Auth check |
| `webhooks/[id]` | GET, PUT, DELETE | Auth check |

### Endpoints WITHOUT `authenticateAgent` (notable gaps)

| Endpoint | Methods | Risk |
|----------|---------|------|
| `agents/[id]` (route.ts) | **GET, PATCH, DELETE** | **HIGH** — any client can read/modify/delete any agent |
| `agents/[id]/skills` | **GET** | MEDIUM — read-only but reveals agent configuration |
| `sessions/[id]/restart` | POST | MEDIUM — no auth, can restart any session |
| `sessions/[id]/command` | POST | **HIGH** — can send arbitrary commands to tmux |
| `sessions/create` | POST | MEDIUM — can create new sessions |
| `agents/register` | POST | MEDIUM — can register agents |
| `agents/[id]/amp/addresses/*` | GET, POST, PATCH, DELETE | **HIGH** — full CRUD on AMP addresses without auth |
| `agents/[id]/memory/*` | GET, POST | MEDIUM — access to agent memory without auth |
| `agents/[id]/database` | GET, POST | MEDIUM — access to agent database without auth |
| `v1/register` | POST | LOW (by design — registration endpoint) |
| `v1/route` | POST | LOW (uses AMP key auth internally) |
| `config/` | GET | LOW — read-only system config |
| All settings pages | Various | LOW — admin UI pages |

---

## 6. AID Token Exchange

### What `aid-token.sh` Produces
`aid-token.sh` performs an OAuth-style token exchange with a **23blocks Auth server** (external). It:
1. Builds a signed Agent Identity document (Ed25519 signature over agent metadata)
2. Builds a proof-of-possession (Ed25519 signature over `"aid-token-exchange\n{timestamp}\n{auth_server}"`)
3. POSTs to `${AUTH_URL}/oauth/token` with `grant_type=urn:aid:agent-identity`
4. Receives an RS256 JWT from the 23blocks auth server

### What `aid-register.sh` Produces
`aid-register.sh` registers the agent's Ed25519 public key with a 23blocks auth server (POST to `/agent_registrations`). It stores the resulting `agent_unique_id` and registration metadata locally.

### Relationship to AI Maestro
**Neither script interacts with AI Maestro's internal auth system.** They are designed for the 23blocks ecosystem:
- `aid-register.sh` → registers with 23blocks Auth → gets a registration record
- `aid-token.sh` → exchanges Ed25519 proof with 23blocks Auth → gets RS256 JWT

The JWTs produced by `aid-token.sh` are NOT `amp_live_sk_*` keys and cannot be used with AI Maestro's `authenticateRequest()`. They are for 23blocks APIs (files, storage, etc.).

### How Agents Get AI Maestro API Keys
Agents register with AI Maestro via `amp-register.sh` which POSTs to `POST /api/v1/register` with name, public_key, tenant, key_algorithm. AI Maestro's `registerAgent()` creates an `amp_live_sk_*` key and returns it in the response. This is a completely separate flow from AID.

### Gap: No AID-to-AMP Bridge
There is no mechanism to exchange an AID proof-of-possession for an AMP API key directly. The two auth systems are independent:
- **AID** = Ed25519 identity → 23blocks JWTs (external)
- **AMP** = Ed25519 identity → `amp_live_sk_*` keys (AI Maestro internal)

The Ed25519 identity is shared (same keypair), but the token exchange flows target different servers.

---

## 7. Governance Role Resolution

### After `authenticateAgent` Returns `agentId`

The auth bridge returns ONLY `agentId`. Governance role resolution happens **downstream** in each endpoint or service that needs it. The pattern is:

```typescript
// In wake/route.ts (example):
const auth = authenticateAgent(request.headers.get('Authorization'), request.headers.get('X-Agent-Id'))
if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 })

// THEN: inline governance lookup
const { getManagerId } = await import('@/lib/governance')
const managerId = getManagerId()
if (managerId === auth.agentId) { /* MANAGER — allowed */ }
else {
  const teams = loadTeams()
  const callerIsCoSOfTargetTeam = teams.some(t => t.chiefOfStaffId === auth.agentId && ...)
  if (!callerIsCoSOfTargetTeam) return 403
}
```

### Functions Used for Role Resolution

| Function | Location | Purpose |
|----------|----------|---------|
| `isManager(agentId)` | `lib/governance.ts:158` | Compares agentId to `governance.json` managerId |
| `isChiefOfStaff(agentId, teamId)` | `lib/governance.ts:167` | Checks if agent is COS of specific team |
| `isChiefOfStaffAnywhere(agentId)` | `lib/governance.ts:178` | Checks if agent is COS of ANY team |
| `getManagerId()` | `lib/governance.ts:129` | Returns the current manager UUID |
| `getAgent(id)` | `lib/agent-registry.ts` | Loads full agent record (includes `governanceTitle` field) |

### How governanceTitle Is Stored
- Agents have `governanceTitle?: AgentRole | null` field in `types/agent.ts:218`
- Values: `'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous'`
- The MANAGER and COS roles are checked via `lib/governance.ts` functions (reading `governance.json` and `teams.json`)
- ARCHITECT and INTEGRATOR are checked via `governanceTitle` on the agent record

### Where RBAC Decisions Are Made

RBAC is **NOT centralized**. Each endpoint/service handles its own governance checks:

1. **`wake/route.ts` and `hibernate/route.ts`**: Inline checks for MANAGER/COS using `getManagerId()`, `loadTeams()`.
2. **`services/agents-core-service.ts`**: `updateAgentById()` checks `isManager()`, `isChiefOfStaffAnywhere()` for title changes and property updates.
3. **`services/governance-service.ts`**: Transfer resolution checks `isManager()`, `isChiefOfStaffAnywhere()`.
4. **`services/agents-skills-service.ts`**: Skill operations check `isManager()`, `isChiefOfStaff()`.
5. **`services/element-management-service.ts`**: `ChangeTitle()` (23-gate pipeline) checks governance roles internally.

### Gap: No Centralized Authorization Layer
There is no `authorizeAgent(agentId, action, resource)` function. Each endpoint re-implements its own governance check, leading to inconsistency (some endpoints check roles, others don't).

---

## 8. AMP Registration Endpoint

### `POST /api/v1/register` → `registerAgent()` in `services/amp-service.ts`

**YES, the server generates an AMP API key during registration.**

Flow:
1. Validate fields (tenant, name, public_key, key_algorithm = Ed25519)
2. Check organization is configured (rejects if not)
3. Look up existing agent by name: re-register (same fingerprint), adopt (no AMP), or create new
4. Store public key via `saveKeyPair()`
5. **`createApiKey(agent.id, tenant, address)`** — generates `amp_live_sk_*` key
6. Mark agent as AMP-registered with fingerprint, tenant, API key hash
7. Return response including `api_key` (plaintext, shown once)

**Registration response includes:**
```json
{
  "address": "[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 4ce88d10-cfd4-4d50-8417-9a48714d41a0]",
  "agent_id": "uuid",
  "tenant_id": "org",
  "api_key": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 11121c68-77cf-469c-acb6-3dd6dbc17234]",
  "provider": { "endpoint": "http://localhost:23000/api/v1", "route_url": "..." },
  "fingerprint": "SHA256:...",
  "registered_at": "2026-..."
}
```

**Auth for registration itself:** Optional `Bearer uk_*` (User Key) header for tenant auto-detection. Registration is otherwise open (no auth required to register).

---

## 9. Hook System (`ai-maestro-hook.cjs`)

### Location
`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.4.2/scripts/ai-maestro-hook.cjs`

### What It Does (537 lines, fully implemented)

A **PostToolUse / Notification hook** that captures Claude Code lifecycle events and writes state to `~/.aimaestro/chat-state/<cwd-hash>.json`.

### Supported Events

| Event | Status Written | Extra Behavior |
|-------|---------------|----------------|
| `PermissionRequest` | `permission_request` | Parses tool name/input, builds option list |
| `Notification` (idle_prompt) | `waiting_for_input` | **Checks unread messages**, sends notification to agent |
| `Notification` (permission_prompt) | `waiting_for_input` | Preserves tool info from recent PermissionRequest |
| `Notification` (elicitation_dialog) | `elicitation` | MCP server input request |
| `Stop` | `idle` or `subagents_running` | Preserves subagent count |
| `StopFailure` | `error` | Records error type |
| `SessionStart` | `active` | Resets subagent count, checks messages after 3s delay |
| `SessionEnd` | `exited` | Records end reason |
| `SubagentStart` | `subagents_running` | Increments subagent counter |
| `SubagentStop` | `subagents_running` or `active` | Decrements subagent counter |
| `PreCompact` | `compacting` | Context compaction in progress |
| `PostCompact` | `active` | Context compaction complete |

### Key Features
1. **State broadcasting**: After writing state file, POSTs to `http://localhost:23000/api/sessions/activity/update` for real-time WebSocket updates
2. **Message notification**: On `idle_prompt` and `SessionStart`, checks for unread messages via `/api/messages?agent=<id>&box=inbox&status=unread` and sends them to the agent's tmux session
3. **Agent resolution**: Finds the agent by matching CWD against agent working directories (exact, parent dir, or child dir)
4. **Debug logging**: Writes to `~/.aimaestro/chat-state/hook-debug.log`

### Directory Restriction Logic
**NO directory restriction logic exists in the hook.** The hook does NOT implement any file/directory access controls. It is purely an event observer/state writer. There are no PreToolUse deny rules, no path filtering, no blocked directory lists.

The hook only:
- Reads stdin (JSON event from Claude Code)
- Writes state files to `~/.aimaestro/chat-state/`
- Makes HTTP calls to the local AI Maestro API
- Sends tmux commands (only for message notifications)

---

## Summary of Key Findings

### Architecture Strengths
1. **AMP API key system is solid** — proper hashing, constant-time comparison, key rotation with grace period, file locking, timing-safe validation
2. **Auth bridge has clear three-outcome design** — no ambiguity in authentication logic
3. **Registration flow is complete** — Ed25519 key registration → API key generation → agent creation/adoption

### Critical Gaps

| # | Gap | Severity | Impact |
|---|-----|----------|--------|
| G1 | **SF-058 bypass**: No auth headers = system owner access | HIGH | Any localhost client bypasses all governance |
| G2 | **AID-AMP disconnect**: AID scripts target 23blocks, not AI Maestro | MEDIUM | Agents can't use Ed25519 proof to get AMP keys from Maestro |
| G3 | **No automatic key provisioning**: Agents created via UI have no API key | MEDIUM | Agents can't make authenticated calls until they self-register |
| G4 | **Many endpoints lack auth**: `agents/[id]` PATCH/DELETE, `sessions/command`, AMP addresses | HIGH | No governance enforcement on critical agent operations |
| G5 | **No centralized authorization**: RBAC duplicated per-endpoint | MEDIUM | Inconsistent governance enforcement, easy to miss checks |
| G6 | **No scope-based permissions**: AMP keys are all-or-nothing | LOW | No fine-grained access control at the key level |
| G7 | **Hook has no directory restrictions**: Pure event observer, no access control | LOW (by design) | Directory restrictions must be implemented elsewhere |

### Recommended Actions (Phase 2)
1. **Bridge AID to AMP**: Add an `/api/v1/auth/aid-exchange` endpoint that accepts Ed25519 proof-of-possession and returns an AMP API key
2. **Auto-provision keys**: Generate AMP API key during `createAgent()` or on first session start
3. **Mandate auth**: Remove the SF-058 bypass, require `Authorization` header on all governance endpoints
4. **Centralize RBAC**: Create `lib/authorization.ts` with `authorize(agentId, action, resource)` that resolves title + team membership in one call
5. **Add auth to unprotected endpoints**: Particularly `agents/[id]` PATCH/DELETE, `sessions/command`, AMP address routes
