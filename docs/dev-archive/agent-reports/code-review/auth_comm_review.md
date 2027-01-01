# Auth + Comm-Graph review — COMPLETE
Status: complete

Files reviewed:
- `lib/agent-auth.ts`
- `lib/communication-graph.ts`
- `lib/message-filter.ts`
- `lib/authorization.ts`
- Supporting: `lib/sudo-auth.ts`, `lib/aid-token.ts`, `lib/session-auth.ts`

---

## Critical findings

### AUTH-CRIT-01: Failed auth result granted system-owner access in `authorize()`
- **File:line:** `lib/authorization.ts:55`
- **Description:** `authorize()` receives an `AgentAuthResult` and immediately checks `if (!auth.agentId)` to grant system-owner access. It does NOT verify that `auth.error` is absent before performing this check. An `AgentAuthResult` with `{ error: 'token_invalid', agentId: undefined }` satisfies `!auth.agentId` and would be granted unrestricted system-owner access, bypassing all title/team checks.
- **Impact:** Any caller that forwards a failed auth result (e.g. from a network error, malformed token, or deliberately crafted request) to `authorize()` without first checking `auth.error` would inadvertently grant system-owner permissions. This is effectively an auth bypass for all operations gated solely by `authorize()`.
- **Recommendation:** Add an explicit guard at the top of `authorize()`: `if (auth.error) { return { allowed: false, reason: auth.error } }`. This must be checked BEFORE the `!auth.agentId` system-owner path.

## Major findings

### AUTH-MAJ-02: reply-only inReplyToMessageId check is advisory — any truthy string unlocks the reply edge
- **File:line:** `lib/communication-graph.ts:285-293`
- **Description:** The reply-only (`1`) edge type (e.g. closed-team MEMBER → HUMAN, COS → HUMAN) is enforced only by checking `options.inReplyToMessageId` for truthiness. The referenced message is never loaded from storage, the original sender/recipient pair is never verified, and the message is never marked as replied=true. Any agent can pass a fabricated or recycled message ID to unlock a reply-only edge to any title in the graph.
- **Impact:** Reply-only edges provide essentially zero enforcement. An ORCHESTRATOR could message a HUMAN directly by supplying any non-empty string as `inReplyToMessageId`, circumventing the intended one-reply-per-message constraint.
- **Recommendation:** The code already acknowledges this as TRDD-80557822. Until resolved, rename the parameter to something that signals its incompleteness (e.g. `inReplyToMessageId_unverified`) or add a visible `// TODO TRDD-80557822` comment at every call site that passes this field so reviewers don't mistake advisory for enforced. Long-term: persist outbound messages and verify the referenced ID exists with matching sender/recipient before granting the reply edge.

### AUTH-MAJ-01: Two independent enforcement systems never call each other — open-world agents bypass title-based graph via message-filter Step 5b
- **File:line:** `lib/message-filter.ts:216-223` and `lib/communication-graph.ts` (ALLOW_EDGES)
- **Description:** There are two completely separate enforcement systems: `communication-graph.ts` enforces a title-based directed graph (e.g. orchestrator cannot reach manager), and `message-filter.ts` enforces team-membership isolation. These never call each other. `message-filter.ts` Step 5b (lines 216-223) explicitly allows any open-world sender to freely reach MANAGER and any COS by agent ID check alone: `if (agentIsManager(recipientAgentId)) { return { allowed: true } }`. An ORCHESTRATOR or ARCHITECT agent that is not in a closed team is "open-world" in the context of message-filter and can therefore reach MANAGER, despite communication-graph.ts explicitly forbidding `orchestrator → manager`. Callers must invoke BOTH systems to get full enforcement, but no single call site does both — the systems are composed externally (or not at all).
- **Impact:** An open-world ORCHESTRATOR, ARCHITECT, or INTEGRATOR can message MANAGER directly, bypassing the R6 chain-of-command requirement (Member → COS → MANAGER). The 2026-05-04 R6 v3 update to communication-graph.ts is silently negated for agents not in a closed team.
- **Recommendation:** Either: (a) merge the two checks into a single `checkAllowed(sender, recipient)` function that applies both layers atomically and document which wins on conflict; or (b) add an explicit comment on Step 5b clarifying that it is intentionally more permissive than the title graph for non-closed-team agents, and list which title combinations this effectively re-allows.

## Minor findings

### AUTH-MIN-01: AID token revocation has up to 30-second blind window
- **File:line:** `lib/aid-token.ts` (cache TTL)
- **Description:** AID tokens are cached in-memory for 30 seconds after first verification. If a token is revoked on disk (e.g. agent deleted, key rotated), the in-memory cache continues to accept it for up to 30 seconds. The cache key is the token string; cache entries are not invalidated on governance mutations.
- **Impact:** A compromised or invalidated AID token remains usable for up to 30 seconds after revocation. Low-risk in normal operation but relevant for emergency token rotation scenarios.
- **Recommendation:** On any agent deletion or key rotation event, explicitly evict the affected agent's cache entries. Alternatively, reduce the TTL from 30s to 5s for a smaller window with minimal performance impact.

### AUTH-MIN-02: `resolveGovernanceContext()` and `lookupGovernanceTitle()` silently return 'autonomous' on any exception
- **File:line:** `lib/agent-auth.ts:339`, `lib/authorization.ts:161`
- **Description:** Both helpers catch all exceptions and return `{ title: 'autonomous', teamId: null }` or `'autonomous'` as a default. A registry file corruption, disk error, or unexpected schema change causes the agent to be treated as AUTONOMOUS (most permissive unaffiliated title) rather than failing the request.
- **Impact:** A transient infrastructure error silently grants elevated-equivalent access instead of failing closed. Debugging is harder because the exception is swallowed.
- **Recommendation:** Log the caught exception at WARN level (include agentId and error message). Consider returning a sentinel value (e.g. `{ title: null }`) and failing the authorization check upstream rather than defaulting to a permissive title.

### AUTH-MIN-03: `buildSystemAuthContext()` does not embed the `reason` in the returned context
- **File:line:** `lib/agent-auth.ts:297`
- **Description:** `buildSystemAuthContext(reason)` validates that `reason` is a non-empty string but does not store it in the returned `AuthContext`. Any audit trail that depends on reading `reason` from the context later will find it absent.
- **Impact:** Incomplete audit trail for system-initiated operations. If a Change* pipeline logs only the `AuthContext`, the reason for the system action is lost.
- **Recommendation:** Add `reason?: string` to `AuthContext` and populate it in `buildSystemAuthContext()`. Downstream loggers can then include it without requiring dual-logging at call sites.

### AUTH-MIN-04: `sudo-auth.ts` sweep() is lazy — expired tokens accumulate until next issue/validate call
- **File:line:** `lib/sudo-auth.ts:59-65`
- **Description:** `sweep()` purges expired tokens only when called from `issueSudoToken()` or `validateAndConsumeSudoToken()`. In a low-traffic scenario, expired tokens accumulate in memory indefinitely between calls.
- **Impact:** Negligible in practice (tokens are small, TTL is 60s). No security impact — expired tokens are correctly rejected by the `expiresAt` check even if not swept.
- **Recommendation:** Optional: add a setInterval sweep at module load time, or document the lazy-sweep behavior in a comment.

### AUTH-MIN-05: `communication-graph.ts` null recipientRole falls back to 'member' without documentation
- **File:line:** `lib/communication-graph.ts:303-309`
- **Description:** When `recipientRole` is null/undefined, `validateMessageRoute()` silently treats the recipient as 'member'. This is conservative but undocumented.
- **Impact:** If a new governance title is added and not mapped, or if an agent loses its title due to a registry error, it will be treated as member for routing purposes. Could either over-restrict or under-restrict depending on the intended title.
- **Recommendation:** Add a comment explaining the null→member fallback and the rationale. Consider logging at DEBUG level when the fallback fires.
