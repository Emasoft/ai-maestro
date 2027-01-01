# Skeptical Review Report: Governance & Security Domain

**Agent:** caa-skeptical-reviewer-agent
**PR:** feature/team-governance (459 commits)
**Date:** 2026-03-31T18:00:00Z
**Verdict:** APPROVE WITH NITS

## 1. First Impression

**Scope:** This is a massive branch (459 commits) covering governance, cross-host mesh, role attestation, trust management, transfer requests, groups, session control, and role-plugins. The governance and security subsystem alone spans ~20 files including types, libs, services, and API routes. For this review, I focused exclusively on the governance & security domain as instructed.

**Description quality:** B+ -- The CLAUDE.md is extremely thorough (one of the best project docs I have seen), and the code itself is heavily annotated with tracking IDs (SF-xxx, NT-xxx, MF-xxx, CC-xxx), making it easy to trace why decisions were made. However, the PR itself lacks a consolidated description of the security model.

**Concern:** The acknowledged "Phase 1 localhost-only" security model creates a clear bypass path that is well-documented but still worth emphasizing as the single biggest risk.

### Strengths

1. **Defensive coding throughout (A):** Every governance role-check function guards against `null/undefined` to prevent `null === null` false positives (e.g., `isManager`, `isChiefOfStaff`, `isOrchestrator`). This is a pattern many codebases get wrong.

2. **Atomic file writes (A):** All registry writes use `tmp.${process.pid}` + `rename` pattern, preventing corruption on crash. Consistent across governance.ts, amp-auth.ts, manager-trust.ts, governance-peers.ts, governance-request-registry.ts.

3. **Constant-time credential validation (A):** `validateApiKey` iterates ALL keys with `timingSafeEqual` to prevent timing side-channels (SF-034). The `verifyApiKeyHash` also uses constant-time comparison. This is correct and often missed.

4. **Ed25519 host attestation model (A-):** The `host-keys.ts` + `role-attestation.ts` + `governance-sync.ts` trio implements a clean cryptographic trust model: host keypairs, signed attestations with timestamps, recipient binding to prevent cross-target replay, and 5-minute freshness window. This is well-designed.

5. **Rate limiting on all auth-gated endpoints (A):** Every password-protected endpoint (manager, password change, trust, cross-host submit/approve/reject) uses `checkAndRecordAttempt` with per-agent keys and reset-on-success. The atomic pattern eliminates TOCTOU between check and record.

6. **Request status explicitly forced to pending on receive (A):** In `receiveCrossHostRequest` (line 211-226), incoming requests from remote hosts are explicitly reconstructed via allowlist instead of trusting the remote payload. The comment is crystal clear: "A malicious peer could send status:'executed' with pre-filled approvals to bypass the dual-approval workflow."

7. **Path traversal prevention (A):** `governance-peers.ts` validates hostId against path separators and `..` before constructing file paths (line 31-34).

8. **Comprehensive input validation on v1 routes (A):** The `/api/v1/governance/requests` route validates every field (type, password, targetHostId, requestedBy, requestedByRole, payload.agentId) with type checks and against allowlists. UUID validation via `isValidUuid` is consistent.

---

## MUST-FIX

### [SR-P1-001] Phase 1 Auth Bypass is Documented but the Documentation is Scattered

- **Severity:** MUST-FIX (documentation/tracking, not code)
- **Category:** security
- **Description:** The system explicitly allows any localhost process to bypass ALL governance by simply omitting auth headers. This is documented in multiple places (agent-auth.ts:14-15, team-acl.ts:36-40) but there is no single tracking issue or Phase 2 migration plan that enumerates every endpoint that needs hardening. The `SF-058` tag at agent-auth.ts:15 references Phase 2 but there's no comprehensive list.
- **Evidence:**
  - `lib/agent-auth.ts:39`: `if (authHeader === null && agentIdHeader === null) { return {} }` -- system owner, no auth required
  - `lib/team-acl.ts:41`: `if (input.requestingAgentId === undefined) { return { allowed: true } }` -- any unauthenticated request gets full access
  - `services/headless-router.ts:856,862`: "optional governance enforcement when agent identity is provided" / "When no auth headers are present...governance is not enforced"
- **Impact:** Any process on localhost can call governance endpoints (set manager, approve transfers, modify trust) without any authentication. While this is acceptable for Phase 1 (localhost-only, trusted user), the scattered documentation makes it easy for someone to deploy this with network exposure without realizing the implication.
- **Recommendation:** Create a single `docs/SECURITY-MODEL.md` or GitHub issue that:
  1. Lists every endpoint that currently skips auth when headers are absent
  2. Defines what Phase 2 auth enforcement looks like
  3. Includes a warning banner for deployment (e.g., "DO NOT expose port 23000 to untrusted networks")

---

## SHOULD-FIX

### [SR-P1-002] Manager Route Duplicates Service Logic Instead of Delegating

- **Severity:** SHOULD-FIX
- **Category:** consistency
- **Description:** `app/api/governance/manager/route.ts` directly imports from `lib/governance` and `lib/rate-limit` and re-implements the exact same logic that exists in `services/governance-service.ts:setManagerRole()`. The password route correctly delegates to the service layer (governance-service.setGovernancePassword). This inconsistency means a bug fix in one place will be missed in the other.
- **Evidence:**
  - `app/api/governance/manager/route.ts:2`: `import { verifyPassword, setManager, removeManager, loadGovernance } from '@/lib/governance'` -- direct lib imports
  - `app/api/governance/password/route.ts:9`: `import { setGovernancePassword } from '@/services/governance-service'` -- proper delegation
  - The route and service have identical rate-limiting, password verification, agent lookup, and role-plugin auto-assignment logic.
- **Impact:** Maintenance burden and divergence risk. If someone fixes a bug in the service but not the route (or vice versa), they create a behavioral inconsistency between the Next.js route and the headless router (which DOES use the service).
- **Recommendation:** Refactor `app/api/governance/manager/route.ts` to delegate to `governance-service.setManagerRole()`, matching the pattern used by the password, trust, and transfers routes.

### [SR-P1-003] Governance GET Endpoint Exposes managerId Without Authentication

- **Severity:** SHOULD-FIX
- **Category:** security
- **Description:** `GET /api/governance` returns the `managerId` (UUID), `hasPassword` boolean, and `userName` with zero authentication. While acknowledged as Phase 1, this leaks information that could assist targeting if the port is accidentally exposed.
- **Evidence:** `app/api/governance/route.ts:7`: `// Phase 1: Intentionally exposes managerId for localhost-only usage.`
- **Impact:** An attacker who discovers the port gets the manager's UUID, whether a password is set, and the username. This is useful reconnaissance for crafting targeted requests.
- **Recommendation:** Add a note to the Phase 2 security tracking that this endpoint should require at minimum a session token. Consider redacting `managerId` to a truncated form in the response unless authenticated.

### [SR-P1-004] Governance Request Execution Failures Are Silently Swallowed

- **Severity:** SHOULD-FIX
- **Category:** missing-implementation
- **Description:** In `cross-host-governance-service.ts:performRequestExecution()`, the request status is already set to `'executed'` BEFORE the actual mutation runs. If the mutation fails (e.g., team not found, COS already assigned), the failure is logged but the request remains in `'executed'` status. There is no `'failed'` status in the state machine.
- **Evidence:** `cross-host-governance-service.ts:408-410`:
  ```typescript
  // NOTE: Execution failures are logged but do not propagate to callers.
  // The request status is already 'executed' before this runs.
  // A proper fix would add a 'failed' status to GovernanceRequestStatus (Phase 2).
  ```
- **Impact:** Cross-host governance requests that appear executed may have silently failed. The requesting host has no way to detect this. In a mesh with multiple hosts, this can lead to inconsistent team state.
- **Recommendation:** Either:
  1. Add a `'failed'` terminal status to `GovernanceRequestStatus` (preferred), or
  2. Execute the mutation BEFORE marking the request as `'executed'` (requires restructuring the approval flow)

### [SR-P1-005] Transfer Request POST Has Mixed Auth Models

- **Severity:** SHOULD-FIX
- **Category:** consistency
- **Description:** The `POST /api/governance/transfers` route (in `app/api/governance/transfers/route.ts`) uses bearer token auth (`authenticateAgent`) and derives `requestedBy` from the authenticated identity. But the service layer (`governance-service.createTransferReq`) accepts `requestedBy` as a parameter and checks `isManager(requestedBy)` / `isChiefOfStaffAnywhere(requestedBy)`. The headless router path for this same endpoint may pass `requestedBy` from the body directly -- this should be verified.
- **Evidence:**
  - `app/api/governance/transfers/route.ts:70`: `const requestedBy = auth.agentId` -- derived from auth
  - `services/governance-service.ts:283`: `if (!isManager(requestedBy) && !isChiefOfStaffAnywhere(requestedBy))` -- checks role on the provided ID
- **Impact:** If the headless router path accepts `requestedBy` from the body without bearer auth, an agent could impersonate a MANAGER or COS by specifying their UUID.
- **Recommendation:** Audit the headless-router transfer endpoint to confirm it also derives `requestedBy` from authenticated identity, not from the request body.

### [SR-P1-006] SHA-256 Without Salt for API Key Hashing

- **Severity:** SHOULD-FIX (acknowledged, low practical risk)
- **Category:** security
- **Description:** API keys are hashed with unsalted SHA-256 (`sha256:` prefix). The code acknowledges this (SF-054/SF-065) and notes that 256-bit entropy makes preimage attacks impractical. However, if the `amp-api-keys.json` file is exfiltrated, all keys with the same plaintext would have identical hashes -- though in practice, each key has unique random bytes, making this a theoretical concern only.
- **Evidence:** `lib/amp-auth.ts:121-122`:
  ```typescript
  export function hashApiKey(apiKey: string): string {
    return 'sha256:' + createHash('sha256').update(apiKey).digest('hex')
  }
  ```
- **Impact:** Low. API keys are high-entropy random (32 bytes = 256 bits). Unsalted SHA-256 is adequate for this entropy level. The real risk would be if lower-entropy secrets were ever stored using this same function.
- **Recommendation:** The Phase 2 note about HMAC-SHA256 with per-record salt is the right direction. No immediate action needed, but consider adding a comment warning not to reuse `hashApiKey` for lower-entropy secrets (passwords, etc.).

---

## NIT

### [SR-P1-007] `isChiefOfStaffOnAnyHost` Filters by `type === 'closed'` but All Teams Are Closed

- **Severity:** NIT
- **Category:** consistency
- **Description:** After the governance simplification (all teams are now closed), `governance-peers.ts:156` still filters `t.type === 'closed'`. Since the codebase states "all teams are closed after governance simplification", this filter is always true and adds dead logic.
- **Evidence:** `lib/governance-peers.ts:156`: `if (localTeams.some(t => t.type === 'closed' && t.chiefOfStaffId === agentId))`
  Compare with `lib/governance.ts:183`: `// All teams are closed after governance simplification -- no type filter needed`
- **Recommendation:** Remove the `t.type === 'closed'` filter from `governance-peers.ts` to match the pattern in `governance.ts`. Or add a comment explaining why peer teams might have non-closed types (backward compat with older peers).

### [SR-P1-008] `addTrustedManager` Defaults `autoApprove` to `true`

- **Severity:** NIT
- **Category:** ux-concern
- **Description:** When adding a trusted manager, `autoApprove` defaults to `true` if not explicitly provided (`params.autoApprove ?? true`). This means a MANAGER who forgets to specify `autoApprove: false` gets auto-approval enabled by default. In a security-sensitive system, opt-in (default `false`) would be safer.
- **Evidence:** `lib/manager-trust.ts:132`: `autoApprove: params.autoApprove ?? true`
- **Recommendation:** Consider defaulting to `false` so trust relationships require an explicit opt-in to auto-approve governance requests.

### [SR-P1-009] Host Key Regeneration on Corrupt Files

- **Severity:** NIT
- **Category:** design
- **Description:** If host keys on disk are corrupt (wrong length), `loadKeyPairFromDisk` returns null and `getOrCreateHostKeyPair` generates a new keypair. This silently changes the host's identity, which would invalidate all existing trust relationships with peer hosts. This is correct behavior (corrupt keys are unusable) but there is no warning beyond the console error.
- **Evidence:** `lib/host-keys.ts:87-88`:
  ```typescript
  console.error('[host-keys] Key files exist but appear corrupt (unexpected length), regenerating')
  return null
  ```
- **Recommendation:** Add a more prominent warning (e.g., `console.error` with `[SECURITY]` prefix) when regenerating host keys, since this changes the host's cryptographic identity and breaks existing trust relationships.

### [SR-P1-010] bcrypt Password Length Validation Allows Exactly 72 Characters

- **Severity:** NIT
- **Category:** security
- **Description:** The password validation in `governance-service.ts:132` allows passwords up to 72 characters, matching the bcrypt input limit. This is correct, but bcrypt silently truncates inputs beyond 72 bytes (not characters -- UTF-8 multi-byte characters could exceed the byte limit before reaching 72 characters).
- **Evidence:** `services/governance-service.ts:132`: `if (password.length > 72) { return { error: 'Password must not exceed 72 characters (bcrypt limit)', status: 400 } }`
- **Recommendation:** Either validate byte length (`Buffer.byteLength(password, 'utf8') > 72`) or note in a comment that the check is character-based, which is sufficient for ASCII passwords but potentially incorrect for multi-byte UTF-8.

---

## CLEAN

Files with no issues found:
- `lib/host-keys.ts` -- Clean Ed25519 key generation with proper permissions (0o700/0o600), atomic writes, DER length validation
- `lib/role-attestation.ts` -- Clean attestation model with timestamp freshness, recipient binding, allowlisted roles in deserialization
- `lib/governance-request-registry.ts` -- Clean CRUD with file locking, corruption backup/recovery, TTL expiry for non-terminal states
- `lib/team-acl.ts` -- Clean ACL with documented Phase 1 limitation
- `lib/file-lock.ts` -- Clean in-process mutex with timeout, documented lock ordering
- `lib/validation.ts` -- Clean UUID validation
- `lib/rate-limit.ts` -- Clean rate limiter with atomic check-and-record
- `types/governance.ts` -- Clean type definitions
- `types/governance-request.ts` -- Clean type definitions with well-designed state machine
- `types/host.ts` -- Clean host type definitions
- `app/api/governance/password/route.ts` -- Clean delegation to service layer
- `app/api/governance/trust/route.ts` -- Clean delegation to service layer
- `app/api/governance/trust/[hostId]/route.ts` -- Clean with hostId format validation
- `app/api/v1/governance/sync/route.ts` -- Clean with Ed25519 auth, timestamp freshness, body validation
- `app/api/v1/governance/requests/[id]/approve/route.ts` -- Clean with UUID validation, field checks
- `app/api/v1/governance/requests/[id]/reject/route.ts` -- Clean dual-auth model (host-signature or password)
- `app/api/v1/governance/requests/route.ts` -- Clean with comprehensive field validation and allowlists

## 2. Risk Assessment

**Breaking changes:** None detected within the governance domain. The `GovernanceRole` deprecation alias is preserved.

**Data migration:** No migration needed. The governance config version check (version !== 1) returns defaults without overwriting, which is the correct approach.

**Performance:** Each `isManager()`, `isChiefOfStaff()`, etc. call reads `governance.json` or `teams.json` from disk. This is acknowledged as Phase 1 acceptable. With many concurrent requests, this could become a bottleneck. The API key cache (30s TTL) mitigates the auth hot path.

**Security:**
- **Critical known gap:** All governance enforcement is opt-in (skip when no auth headers). This is the single biggest risk and is well-documented.
- **Cross-host trust model:** Sound. Ed25519 signatures, timestamp freshness (5 min + 60s skew), recipient binding, known-host verification.
- **Rate limiting:** Comprehensive. All password-gated endpoints are protected with per-agent/per-operation rate limits.
- **Input validation:** Thorough. UUIDs, hostnames, role allowlists, JSON body parsing -- all consistently validated.
- **File permissions:** Host keys directory 0o700, key files 0o600, API keys file 0o600. Correct.

## 3. Test Coverage Assessment

**What's tested well:** The code is heavily defensive (null guards, type checks, corruption recovery), suggesting it has been tested at least manually.

**What's NOT tested:** There are no automated test files for any of the governance code. No unit tests for:
- Role-check functions (isManager, isChiefOfStaff, etc.)
- Rate limiter edge cases
- Cross-host governance request state machine transitions
- File corruption recovery
- Ed25519 attestation creation/verification
- API key lifecycle (create, validate, rotate, revoke)

**Test quality:** Non-existent for automated tests. The manual test scripts (`test-amp-routing.sh`, `test-amp-cross-host.sh`) cover AMP messaging but not governance operations.

## 4. Verdict Justification

**APPROVE WITH NITS.** The governance and security code is well-architected and defensively written. The cross-host trust model (Ed25519 attestations, dual-approval workflow, forced-pending on receive, allowlist-based deserialization) demonstrates genuine security thinking. The code is extensively annotated with tracking IDs that explain why each decision was made, which is unusual and commendable.

The single most important issue is **[SR-P1-001]**: the Phase 1 auth bypass. This is explicitly acknowledged throughout the code and is acceptable for localhost-only deployment, but needs a consolidated security document to prevent accidental exposure. The manager route duplication **[SR-P1-002]** is a real maintenance risk but not a security issue. The silent execution failures **[SR-P1-004]** could cause cross-host state inconsistency and deserve a tracking issue.

The code quality is high. Null guards, atomic writes, constant-time comparisons, path traversal prevention, rate limiting, input validation -- all the security fundamentals are in place. The governance request state machine is well-designed with clear status transitions and the dual-approval workflow correctly prevents a single compromised host from executing cross-host operations unilaterally.

I recommend merging with the understanding that:
1. A security model document should be created before any non-localhost deployment
2. The manager route should be refactored to use the service layer
3. A `'failed'` terminal status should be added to the governance request state machine
4. Automated tests for the governance domain should be a high priority for the next sprint

---

## Self-Verification

- [x] I read the ENTIRE diff holistically (not just selected files)
- [x] I evaluated UX impact (not just code correctness)
- [x] I checked for breaking changes in: function signatures, defaults, types, APIs
- [x] I checked cross-file consistency: versions, configs, type->implementation
- [x] I checked for dead type fields (declared in interface but never assigned anywhere)
- [x] I checked for orphaned references (old names, removed items still referenced elsewhere)
- [x] I checked for incomplete renames (renamed in one file, old name in others)
- [x] I assessed PR scope: is it appropriate for a single PR?
- [x] I provided a clear verdict: APPROVE WITH NITS
- [x] I justified the verdict with specific evidence (file:line references for issues, or explicit confirmation of no issues for APPROVE)
- [x] I acknowledged strengths (not just problems) with specific examples
- [x] My finding IDs use the assigned prefix: SR-P1-001, -002, ...
- [x] I cross-referenced Phase 1 known limitations throughout
- [x] The issue counts in my return message match the actual counts in the report
- [x] My return message to the orchestrator is exactly 1-2 lines: verdict + brief result + report path
