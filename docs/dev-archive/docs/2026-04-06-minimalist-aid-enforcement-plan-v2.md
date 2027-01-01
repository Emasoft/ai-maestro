# Minimalist AID Enforcement Plan v2

**Updated after reading AID protocol spec, AMP protocol spec, and claude-plugin docs.**

## What I Missed in v1

1. **AID is a token-exchange protocol, not just identity.** The agent presents a signed proof-of-possession and receives a JWT. AI Maestro as a provider should accept this proof and issue an AMP API key — but it currently doesn't. The `aid-token.sh` only works with external 23blocks Auth servers, not with AI Maestro's `/api/v1/register`.

2. **AI Maestro IS an AMP provider.** The protocol spec lists it as the reference implementation at `localhost:23000/api/v1`. It has all 4 required provider endpoints: `/v1/register`, `/v1/route`, `/v1/messages/pending`, `/v1/ws`. But it issues AMP API keys via a simple POST, not via AID proof-of-possession.

3. **The installer puts ai-maestro-plugin at `--scope user`.** This means it applies to ALL Claude sessions on the machine, including personal non-AI Maestro usage. Per the user's direction, this must change to `--scope local` per-agent.

4. **`amp-register.sh` registers with AI Maestro's `/api/v1/register`** — this is separate from `aid-register.sh` which registers with external 23blocks Auth. The agent needs BOTH if it wants to use both local (AI Maestro) and external (23blocks) providers.

5. **The AID proof-of-possession is a time-bound Ed25519 signature** over `"aid-token-exchange\n{timestamp}\n{auth_server}"`. AI Maestro's registration endpoint does NOT verify this proof — it just accepts the public key and issues a key. There's no cryptographic challenge-response during registration.

## Revised Gap Analysis

| What | Current State | Needed State |
|------|--------------|--------------|
| AMP API key provisioning | Manual `amp-register.sh` per agent | Auto-provision in CreateAgent pipeline |
| ai-maestro-plugin scope | User scope (global) | Local scope (per-agent) |
| Directory restriction | None | PreToolUse hook in ai-maestro-plugin |
| AID proof verification | Not implemented on server | Add `/api/v1/auth/aid-exchange` endpoint |
| Governance RBAC on API | Only wake/hibernate | All mutating governance endpoints |
| Centralized authorization | Scattered per-endpoint | `lib/authorization.ts` |

## The 5-Step Plan (in order)

### Step 1: `lib/authorization.ts` — Centralized RBAC (~60 lines)

```typescript
export function authorize(callerAgentId, action, targetAgentId, targetTeamId): AuthorizationResult
```

Resolves agentId → governanceTitle → team membership in one call. Returns `{allowed, reason}`.

Rules:
- No agentId (system-owner/browser) → allowed for all
- MANAGER → allowed for all
- COS → allowed for own team agents only
- ORCHESTRATOR/ARCHITECT/INTEGRATOR/MEMBER → self-config only
- AUTONOMOUS → self-config only

### Step 2: Auto-Provision AMP API Key in CreateAgent (G10)

In `services/element-management-service.ts`, after G09:

```
G10: Auto-register agent with AMP provider
  1. Generate Ed25519 keypair for the agent (call aid-init equivalent)
  2. Call internal registerAgent() directly (skip HTTP, call the function)
  3. Store API key at ~/.agent-messaging/agents/<name>/api-key
  4. Agent's amp-send.sh and other scripts auto-detect the key
```

This gives every agent an API key at creation time. No manual registration needed.

### Step 3: Install ai-maestro-plugin at Local Scope in CreateAgent (G11)

In CreateAgent pipeline, after G10:

```
G11: Install ai-maestro-plugin at local scope
  → claude plugin install ai-maestro-plugin@ai-maestro-plugins --scope local
  → Working directory: ~/agents/<agent-name>/
  → This gives the agent: hooks (including the new directory guard), skills, commands
  → Even AUTONOMOUS agents with no role-plugin get this
```

Also: update `install-messaging.sh` to NOT install at user scope. Add migration to remove user-scope installation.

### Step 4: Directory Guard Hook in ai-maestro-plugin

New hook in the `ai-maestro-plugin` repo (`Emasoft/ai-maestro-plugin`):

**File:** `hooks/directory-guard.cjs` (or add to existing `ai-maestro-hook.cjs`)
**Type:** `PreToolUse` — runs BEFORE every Write, Edit, Bash tool call
**Logic:**
```
1. Determine agent working directory from CLAUDE_PROJECT_DIR or process.cwd()
2. For Write/Edit tools: resolve file_path → check if inside workDir or /tmp
3. For Bash tool: scan command for output redirects (>, >>, tee) and destructive commands (rm, mv, cp) targeting paths outside workDir
4. If outside: return { decision: 'deny', reason: 'Write outside agent working directory forbidden' }
5. If inside: return { decision: 'allow' } (or don't return, letting it proceed)
```

**Allowed paths:**
- `~/agents/<agent-name>/**` — the agent's own directory
- `/tmp/**` and `/private/tmp/**` — scratch space
- Agent's `.claude/` subdirectory (for config)

**Blocked paths:**
- `~/agents/<other-agent>/**` — other agents' directories
- `~/.claude/**` — Claude global config
- `~/.aimaestro/**` — AI Maestro config
- AI Maestro source directory (process.cwd() of server)
- System directories (`/etc/`, `/usr/`, etc.)

### Step 5: Wire Auth to HIGH-Risk Endpoints

Add `authenticateAgent()` + `authorize()` to:

| Endpoint | Action | Current | After |
|----------|--------|---------|-------|
| `PATCH /api/agents/[id]` | modify-agent | NO AUTH | Auth + RBAC |
| `DELETE /api/agents/[id]` | delete-agent | NO AUTH | Auth + RBAC |
| `POST /api/sessions/[id]/command` | send-command | NO AUTH | Auth + RBAC |
| `POST /api/sessions/[id]/restart` | modify-agent | Partial | Auth + RBAC |
| `POST/DELETE /api/agents/[id]/amp/addresses/*` | modify-agent | NO AUTH | Auth + RBAC |

**NOT changed** (stay open for UI):
- All GET endpoints
- `POST /api/agents` (CreateAgent — wizard only, system-owner)
- `POST /api/v1/register` (AMP registration — open by design)
- Session auto-discovery, settings, config pages

## Phase 2 (Deferred — Not This PR)

1. **AID-to-AMP bridge endpoint** — `POST /api/v1/auth/aid-exchange` that verifies Ed25519 proof-of-possession and returns AMP API key. This replaces the current "send public key, get key back" flow with proper cryptographic challenge-response.

2. **Remove SF-058 bypass** — Make auth mandatory on all governance endpoints. Browser gets a session cookie via governance password login.

3. **Token scopes** — Add scope field to AMPApiKeyRecord so agents can be issued keys with limited permissions (e.g., "read-only" key for MEMBER agents).

4. **Token introspection** — `POST /api/v1/introspect` per AID spec for real-time agent status checks.

## Implementation Size

| Step | Files | Lines | Risk |
|------|-------|-------|------|
| 1. authorization.ts | 1 new | ~60 | None (new file, no existing code changes) |
| 2. G10 auto-key | 1 edit (EMS) | ~30 | Low (adds to CreateAgent pipeline) |
| 3. G11 local plugin | 1 edit (EMS) + installer | ~40 | Medium (changes plugin scope) |
| 4. Directory guard hook | 1 new (in plugin repo) | ~80 | Medium (new PreToolUse hook) |
| 5. Auth on endpoints | 4-5 edits (routes) | ~50 | Low (additive, doesn't break existing) |

**Total: ~260 lines across 8 files.** System-owner (browser) access unchanged. All existing tests continue to work.
