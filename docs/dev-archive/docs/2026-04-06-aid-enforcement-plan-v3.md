# AID Enforcement Plan v3 — Proof-of-Possession First

**Principle:** No security layer is meaningful without cryptographic identity proof. AID token exchange is Step 1, not a deferral.

---

## The Authentication Chain

```
Agent holds Ed25519 private key (never leaves the agent's machine)
  ↓
Agent signs proof-of-possession: Ed25519(timestamp + endpoint + body_hash)
  ↓
AI Maestro server verifies signature against agent's registered public key
  ↓
Server resolves agentId → governanceTitle → team membership
  ↓
RBAC decision: allowed or denied
```

No shared secrets. No stolen API keys. The private key never leaves the agent's process.

---

## Step 1: AID Token Exchange Endpoint on AI Maestro

**New endpoint:** `POST /api/v1/auth/token`

**Input:**
```json
{
  "grant_type": "urn:aid:agent-identity",
  "agent_identity": "<base64url-encoded Agent Identity document>",
  "proof": "<base64url-encoded proof-of-possession>",
  "scope": "governance" 
}
```

**Server-side verification:**
1. Decode the Agent Identity document → extract agent name, public key, fingerprint
2. Look up agent in registry by name or fingerprint → get agentId
3. Retrieve the stored public key (saved during AMP registration)
4. Verify the proof-of-possession:
   - Decode proof → extract signature + timestamp
   - Check timestamp is within 5-minute window (anti-replay)
   - Reconstruct signing input: `"aid-token-exchange\n{timestamp}\n{server_url}"`
   - Verify Ed25519 signature against stored public key
5. If valid → issue a short-lived token (JWT or opaque)

**Output (success):**
```json
{
  "access_token": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 7ca655e2-89bd-4fa8-b31c-dd2834d3f3ee]",
  "token_type": "bearer",
  "expires_in": 3600,
  "agent_id": "uuid",
  "governance_title": "architect",
  "team_id": "uuid-or-null",
  "scope": "governance"
}
```

The token embeds the agent's identity + title + team at issuance time. The server stores the token hash + metadata for validation.

**Output (failure):**
```json
{
  "error": "invalid_proof",
  "message": "Ed25519 signature verification failed"
}
```

**Key design decisions:**
- Token lifetime: 1 hour (short enough to limit damage, long enough to avoid constant re-auth)
- Token is opaque (`aim_tk_<random>`), NOT a JWT — server-side validation avoids JWT parsing attacks
- Token stores: agentId, governanceTitle, teamId, issuedAt, expiresAt
- Token cache: in-memory + file-backed, same pattern as AMP API keys

### Implementation

**New file:** `lib/aid-token.ts` (~120 lines)

```typescript
import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { verify } from 'crypto' // Ed25519 verify

interface AIDToken {
  token_hash: string
  agent_id: string
  governance_title: string
  team_id: string | null
  scope: string
  issued_at: string
  expires_at: string
}

// Verify Ed25519 proof-of-possession
export function verifyProofOfPossession(
  proof: string,          // base64url-encoded: signature + timestamp
  publicKeyPem: string,   // PEM-encoded Ed25519 public key
  serverUrl: string       // AI Maestro URL for anti-replay binding
): { valid: boolean; timestamp?: number; error?: string }

// Issue a short-lived governance token
export function issueGovernanceToken(
  agentId: string,
  governanceTitle: string,
  teamId: string | null,
  scope: string
): { access_token: string; expires_in: number }

// Validate a governance token from Authorization header
export function validateGovernanceToken(
  token: string
): AIDToken | null
```

**New route:** `app/api/v1/auth/token/route.ts` (~60 lines)

```typescript
export async function POST(request) {
  const body = await request.json()
  
  // 1. Validate grant_type
  if (body.grant_type !== 'urn:aid:agent-identity') return 400
  
  // 2. Decode Agent Identity document
  const identity = decodeAgentIdentity(body.agent_identity)
  
  // 3. Look up agent by fingerprint
  const agent = findAgentByFingerprint(identity.fingerprint)
  if (!agent) return 404
  
  // 4. Retrieve stored public key
  const publicKey = loadPublicKey(agent.id)
  if (!publicKey) return 401
  
  // 5. Verify proof-of-possession
  const proofResult = verifyProofOfPossession(body.proof, publicKey, serverUrl)
  if (!proofResult.valid) return 401
  
  // 6. Resolve governance context
  const title = agent.governanceTitle || 'autonomous'
  const teamId = resolveTeamMembership(agent.id)
  
  // 7. Issue token
  const token = issueGovernanceToken(agent.id, title, teamId, body.scope || 'governance')
  
  return { access_token: token.access_token, expires_in: token.expires_in, 
           agent_id: agent.id, governance_title: title, team_id: teamId }
}
```

---

## Step 2: Agent-Side Token Acquisition

**New script:** `scripts/aid-maestro-token.sh` (~80 lines)

Like `aid-token.sh` but targets AI Maestro instead of 23blocks Auth:

```bash
# Usage: TOKEN=$(aid-maestro-token.sh --quiet)
# 
# 1. Loads agent identity (Ed25519 keypair) from ~/.agent-messaging/agents/<name>/
# 2. Builds Agent Identity document (JSON with public key + metadata)
# 3. Signs proof-of-possession: Ed25519("aid-token-exchange\n{timestamp}\nhttp://localhost:23000")
# 4. POSTs to http://localhost:23000/api/v1/auth/token
# 5. Caches the token until expiry
# 6. Returns the access_token for use in API calls
```

The ai-maestro-plugin's skills and commands would call this script before making governance API calls:

```bash
TOKEN=$(aid-maestro-token.sh --quiet)
curl -s -X PATCH "http://localhost:23000/api/agents/$TARGET_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"governanceTitle": "architect"}'
```

---

## Step 3: Updated Auth Bridge

**Modified:** `lib/agent-auth.ts`

The `authenticateAgent()` function now accepts THREE token types:

```typescript
export function authenticateAgent(authHeader, agentIdHeader): AgentAuthResult {
  // Case 1: No headers → system-owner (browser)
  if (authHeader === null && agentIdHeader === null) return {}

  // Case 2: Bearer aim_tk_* → AID governance token (NEW)
  if (authHeader?.includes('aim_tk_')) {
    const token = validateGovernanceToken(extractToken(authHeader))
    if (!token) return { error: 'Invalid or expired governance token', status: 401 }
    return { 
      agentId: token.agent_id, 
      governanceTitle: token.governance_title,  // NEW: title embedded in token
      teamId: token.team_id                      // NEW: team embedded in token
    }
  }

  // Case 3: Bearer amp_live_sk_* → legacy AMP API key (existing)
  if (authHeader) {
    const result = authenticateRequest(authHeader)
    if (!result.authenticated) return { error: result.message, status: 401 }
    return { agentId: result.agentId }
    // NOTE: legacy path does NOT embed title/team — needs registry lookup
  }

  // Case 4: X-Agent-Id without valid Bearer → reject
  return { error: 'Authentication required', status: 401 }
}
```

**Updated `AgentAuthResult`:**
```typescript
export interface AgentAuthResult {
  agentId?: string
  governanceTitle?: string  // NEW: from AID token (avoids registry lookup)
  teamId?: string | null    // NEW: from AID token
  error?: string
  status?: number
}
```

---

## Step 4: Centralized Authorization (`lib/authorization.ts`)

Now simpler because the token already contains title + team:

```typescript
export function authorize(auth: AgentAuthResult, action: AuthAction, targetAgentId?: string): AuthorizationResult {
  // System-owner → always allowed
  if (!auth.agentId) return { allowed: true }

  const title = auth.governanceTitle || lookupTitle(auth.agentId) // fallback for legacy AMP keys
  const teamId = auth.teamId ?? lookupTeamId(auth.agentId)

  // MANAGER → always allowed
  if (title === 'manager') return { allowed: true }

  // COS → own team only
  if (title === 'chief-of-staff' && targetAgentId) {
    const targetTeam = lookupTeamIdForAgent(targetAgentId)
    if (targetTeam === teamId) return { allowed: true }
    return { allowed: false, reason: 'COS restricted to own team' }
  }

  // Self only
  if (targetAgentId === auth.agentId) return { allowed: true }

  return { allowed: false, reason: `${title} cannot ${action} other agents` }
}
```

---

## Step 5: Auto-Provision Identity + Plugin in CreateAgent

In CreateAgent pipeline, after G09:

```
G10: Initialize AID identity for agent
  → Generate Ed25519 keypair at ~/.agent-messaging/agents/<name>/keys/
  → Write config.json with agent name, address, fingerprint
  → Register with local AI Maestro provider (internal call to registerAgent())
  → Store the AMP API key (legacy, for backward compat with amp-send.sh)
  → Agent is now cryptographically identifiable

G11: Install ai-maestro-plugin at local scope  
  → claude plugin install ai-maestro-plugin@ai-maestro-plugins --scope local
  → Working directory: ~/agents/<agent-name>/
  → Gives the agent: directory guard hook, skills, commands
  → Even AUTONOMOUS agents get this
```

---

## Step 6: Directory Guard Hook

Same as v2 plan — PreToolUse hook in ai-maestro-plugin that blocks writes outside agent working directory.

---

## Step 7: Wire Auth + RBAC to Sensitive Endpoints

Same as v2 plan — add `authenticateAgent()` + `authorize()` to PATCH/DELETE agents, sessions/command, etc.

---

## Authentication Flow Summary

```
BEFORE (current):
  Agent → [AMP API key in header] → Server looks up key hash → agentId
  Problem: API key is a shared secret, can be stolen from disk

AFTER (with AID):
  Agent → [Ed25519 signs proof-of-possession] → Server verifies signature → issues aim_tk_ token
  Agent → [aim_tk_ token in header] → Server validates token → agentId + title + team
  Benefit: Private key never leaves agent, token is short-lived, title/team embedded
```

---

## What About Scripts (amp-send.sh, etc.)?

Scripts currently use AMP API keys (`amp_live_sk_*`) for message routing. These stay for AMP messaging (send/receive). The new `aim_tk_*` tokens are for **governance API calls only** (PATCH agents, create teams, etc.).

Two auth systems coexist:
- **AMP API keys** → message routing (`/api/v1/route`, `/api/v1/messages/pending`)
- **AID governance tokens** → governance operations (`/api/agents/*`, `/api/teams/*`)

Scripts that need governance access call `aid-maestro-token.sh` first, then use the returned token.

---

## Implementation Order & Size

| Step | Files | New Lines | Risk |
|------|-------|-----------|------|
| 1. AID token exchange endpoint | `lib/aid-token.ts` + `app/api/v1/auth/token/route.ts` | ~180 | Medium (new crypto verification) |
| 2. aid-maestro-token.sh | `scripts/aid-maestro-token.sh` | ~80 | Low (client-side, follows aid-token.sh pattern) |
| 3. Updated auth bridge | `lib/agent-auth.ts` edit | ~30 | Low (additive, backward compat) |
| 4. authorization.ts | `lib/authorization.ts` new | ~50 | None (new file) |
| 5. G10+G11 in CreateAgent | `services/element-management-service.ts` edit | ~50 | Medium (pipeline change) |
| 6. Directory guard hook | `ai-maestro-plugin` repo | ~80 | Medium (new hook) |
| 7. Auth on endpoints | 5 route files | ~60 | Low (additive) |

**Total: ~530 lines across ~10 files.** The crypto core (Step 1) is the hardest part. Everything else follows naturally.

---

## Migration Path

1. Deploy Steps 1-4 (token exchange + auth bridge + RBAC)
2. Deploy Step 5 (auto-provision in CreateAgent) — new agents get AID identity at birth
3. Deploy Step 6 (directory guard hook) — new agents get write restriction
4. Existing agents: run `aid-init.sh --auto && amp-register.sh --provider localhost:23000` to get AID identity
5. Deploy Step 7 (wire auth to endpoints) — governance endpoints now require tokens
6. Existing agents without tokens can still use AMP API keys (legacy path in auth bridge)
7. Eventually: deprecate AMP API key auth for governance endpoints, require AID tokens only
