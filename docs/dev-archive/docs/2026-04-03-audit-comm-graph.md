# Communication Graph Audit Report

**Date:** 2026-04-03
**Auditor:** Claude Opus 4.6 (automated)
**Files inspected:**
- `lib/communication-graph.ts` (148 lines, full read)
- `services/amp-service.ts` (lines 755–1160, enforcement section)
- `lib/types/amp.ts` (lines 1–500, AMPErrorCode)
- `lib/message-filter.ts` (193 lines, full read)
- `CLAUDE.md` (lines 555–587, Communication Rules section)
- `/tmp/ai-maestro-plugin/skills/agent-messaging/SKILL.md` (full read)
- `/tmp/ai-maestro-plugin/skills/team-governance/references/REFERENCE.md` (full read)
- `scripts/amp-send.sh` (lines 1–300, full read)
- `docs_dev/2026-04-03-communication-graph.md` (design spec, full read)
- `types/agent.ts` (AgentRole type definition)
- `lib/agent-auth.ts` (full read)
- `lib/amp-auth.ts` (authentication logic)

---

## 1. Graph Correctness

### 1.1 Connection Count

| Source | Connections | Roles | Match? |
|--------|:-----------:|:-----:|:------:|
| Design spec (docs_dev/2026-04-03-communication-graph.md) | 27 | 7 | Baseline |
| `lib/communication-graph.ts` code | 27 | 7 | MATCH |
| `CLAUDE.md` adjacency matrix | 27 | 7 | MATCH |
| `SKILL.md` (agent-messaging) matrix | 27 | 7 | MATCH |
| `REFERENCE.md` (team-governance) matrix | 27 | 7 | MATCH |

All four adjacency matrices are identical. The 27 connections and 7 roles are consistent across all sources.

### 1.2 Roles Present

All 7 roles present in all locations: `manager`, `chief-of-staff`, `orchestrator`, `architect`, `integrator`, `member`, `autonomous`.

### 1.3 Type Compatibility

`AgentRole` in `types/agent.ts:460` matches exactly:
```typescript
export type AgentRole = 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous'
```
The `COMMUNICATION_GRAPH` record is typed as `Record<AgentRole, ReadonlySet<AgentRole>>` — fully compatible.

**No issues found in graph definition correctness.**

---

## 2. Routing Suggestions

### 2.1 Coverage

The code provides 22 routing suggestions, one for each of the 22 forbidden (sender, recipient) pairs. **Full coverage — no missing suggestions.**

### 2.2 Inconsistencies Between Code and Documentation

| Forbidden Pair | Code Suggestion | REFERENCE.md Suggestion | Severity |
|----------------|-----------------|-------------------------|----------|
| `*->autonomous` (workers) | "Route through chief-of-staff" | "Route through COS or MANAGER" | LOW |
| `worker->worker` (peers) | "Route through orchestrator" | "Route through ORCHESTRATOR or COS" | LOW |
| `autonomous->*` (workers) | "Contact chief-of-staff or manager instead" | "Route through MANAGER or COS" | LOW |

The code suggestions are more restrictive (single path), while the docs suggest alternatives. This is cosmetic but can confuse agents about available routing options.

### 2.3 Design Spec vs. Code

The design spec (`docs_dev/2026-04-03-communication-graph.md:186-198`) lists only 13 routing suggestion entries (missing 9 pairs: `architect->architect`, `integrator->integrator`, `integrator->member`, `member->member`, `orchestrator->orchestrator`, `orchestrator->autonomous`, `architect->autonomous`, `integrator->autonomous`, `member->autonomous`).

The code at `lib/communication-graph.ts:56-84` covers all 22 forbidden pairs — this is **better** than the spec. The spec should be updated to match the code.

**Issue CG-01** — `docs_dev/2026-04-03-communication-graph.md:186-198`
- **Severity:** LOW (documentation only)
- **Description:** Design spec routing suggestions table has only 13 of 22 forbidden pairs; the code covers all 22.
- **Fix:** Update the spec's suggestions table to list all 22 forbidden pairs matching the code.

**Issue CG-02** — REFERENCE.md routing suggestions table vs. code wording
- **Severity:** LOW (cosmetic)
- **Description:** REFERENCE.md suggestions offer two alternatives ("COS or MANAGER") while code suggests only one ("chief-of-staff"). Not a functional difference but could confuse agents.
- **Fix:** Align wording — either update code to suggest both alternatives, or update REFERENCE.md to match code.

---

## 3. `validateMessageRoute()` Edge Cases

### 3.1 Null/Missing Sender Role — CORRECT

Line 119-121: If `senderRole` is null/undefined, returns `allowed: false` with clear reason. **Fail-closed. Correct.**

### 3.2 Null/Missing Recipient Role — CORRECT BUT NUANCED

Lines 123-127: If `recipientRole` is null/undefined, treats recipient as `member` and checks if sender can reach `member`. This is a reasonable default (most restrictive), but it means:
- MANAGER/COS/ORCHESTRATOR can message agents without titles.
- ARCHITECT/INTEGRATOR/MEMBER cannot message agents without titles (treated as member->member, which is blocked).
- AUTONOMOUS cannot message agents without titles (treated as autonomous->member, which is blocked).

This is intentional per the code comment but worth documenting.

### 3.3 Unknown Roles — CORRECT

Lines 130-135: Returns `allowed: false` for unknown sender or recipient roles. **Fail-closed. Correct.**

### 3.4 Subagent Flag — CORRECT

Lines 106-111: Always returns `allowed: false` when `isSubagent` is true, before any other checks. **Correct.**

### 3.5 User Flag — CORRECT IN ISOLATION

Lines 114-116: Always returns `allowed: true` when `isUserMessage` is true. **Correct.**

However, see Issue CG-03 below — the user flag is never actually set to `true` in practice.

---

## 4. AMP Service Enforcement (CRITICAL)

### Issue CG-03 — `isUserSender` is dead code (CRITICAL)

**File:** `services/amp-service.ts:1105`
**Severity:** HIGH
**Description:**

The `isUserSender` flag is defined as:
```typescript
const isUserSender = !senderAgent && !isMeshForwarded  // line 1105
```

This condition can **never be true** at line 1105 because:

1. Line 796: If `!auth.authenticated`, the function returns 401. So `auth.agentId` always exists after this point.
2. Line 860: `senderAgent = isMeshForwarded ? null : getAgent(auth.agentId!)`
3. Line 862-866: If `!senderAgent && !isMeshForwarded`, the function returns 500 ("Sender agent not found in registry").

So by the time execution reaches line 1105:
- If `isMeshForwarded` is true → `senderAgent` is null, but `isMeshForwarded` is true → `isUserSender` is false.
- If `isMeshForwarded` is false → `senderAgent` must be non-null (or line 862 would have returned) → `isUserSender` is false.

**Result:** The user exemption in `validateMessageRoute()` is never activated in the AMP routing layer. The user (web UI) cannot send messages via AMP because:
- AMP requires authentication (API key) — the web UI doesn't have one.
- Even if the web UI somehow authenticated, it would need a registered agent to get through line 862.

This is actually correct for Phase 1 (the user sends messages via the web UI → API routes like `/api/teams/{id}/notify`, not via the AMP `/v1/route` endpoint). But the comment at line 1104 ("SF-058 bypass — always allowed") is misleading. The user exemption exists in the graph function but is unreachable in the only enforcement point.

**Fix:** Either:
1. Document that user messages don't go through AMP's `/v1/route` endpoint (they use separate API routes), and the `isUserMessage` parameter exists for future use / other enforcement points.
2. Or, if the user IS expected to use `/v1/route`, add a proper user-detection path (e.g., session cookie auth that skips the agent registry check).

### Issue CG-04 — Remote delivery skips communication graph

**File:** `services/amp-service.ts:1018-1079`
**Severity:** HIGH
**Description:**

The remote delivery path (mesh forwarding to another host) at lines 1018-1079 does **not** call `validateMessageRoute()`. The graph check only runs for local delivery (lines 1103-1116). This means:

1. Agent A on Host 1 sends message to Agent B on Host 2.
2. Host 1 resolves Agent B as being on Host 2 (line 1003-1007).
3. Host 1 forwards to Host 2 **without checking the communication graph** (lines 1018-1079).
4. Host 2 receives the forwarded message, resolves Agent B locally, and then checks the graph (lines 1103-1108).

So the graph IS enforced — but only by the receiving host, not the sending host. This is acceptable if:
- The receiving host always has correct title information for its local agents (it does — registry is local).
- The receiving host correctly identifies the sender's title via attestation headers.

However, the sending host could provide a better UX by pre-checking the graph before forwarding. Currently, the sender gets a generic `403` from the remote host, while a local pre-check could give a routing suggestion immediately.

**Fix:** Add a pre-check in the remote delivery path:
```typescript
// Before line 1018, after recipient resolution:
if (resolvedAgentId) {
  // TODO: look up recipient's governanceTitle from mesh peer cache
  // and pre-check graph before forwarding
}
```
This is a SHOULD, not a MUST — the remote host enforces correctly.

### Issue CG-05 — Mesh-forwarded messages with no attestation default to null senderTitle

**File:** `services/amp-service.ts:1106`
**Severity:** MEDIUM
**Description:**

```typescript
const senderTitle = isMeshForwarded ? (verifiedSenderRole || null) : (senderAgent?.governanceTitle || null)
```

When a mesh-forwarded message has **no attestation** (i.e., `verifiedSenderRole` is null), `senderTitle` becomes null. The graph's `validateMessageRoute` then returns `allowed: false` with reason "Sender has no governance title" (line 119-121).

This means **all unattested mesh messages are blocked by the communication graph**, regardless of the sender's actual title. This is fail-safe (good), but the error message is misleading — it says "Sender has no governance title" when the real issue is "Sender's governance title was not attested."

Additionally, only MANAGER and COS roles create attestations (lines 1041-1049 in the remote delivery path). This means ORCHESTRATOR, ARCHITECT, INTEGRATOR, MEMBER, and AUTONOMOUS agents sending cross-host messages will **always** fail the graph check because their attestation is never created.

**Fix:**
1. Create attestations for all roles, not just MANAGER/COS (lines 1041-1049).
2. Or document that cross-host messaging is currently limited to MANAGER and COS senders.
3. Improve the error message for null senderTitle from mesh to distinguish "unattested" from "no title."

---

## 5. Layering — Title Graph vs. Team Filter

### Issue CG-06 — Same-team worker-to-worker messaging blocked by graph

**File:** `services/amp-service.ts:1103-1132` (ordering: graph first, then team filter)
**Severity:** MEDIUM (design tension, not a bug)
**Description:**

The enforcement order is:
1. **Title communication graph** (line 1108) — blocks if sender title cannot message recipient title.
2. **Team message filter** (line 1120) — blocks if sender/recipient violate closed-team isolation rules.

This creates a semantic conflict for same-team workers:

| Scenario | Graph (Layer 1) | Team Filter (Layer 2) | Result |
|----------|:---------------:|:---------------------:|:------:|
| MEMBER→MEMBER (same team) | BLOCKED | Would ALLOW | BLOCKED |
| ARCHITECT→MEMBER (same team) | BLOCKED | Would ALLOW | BLOCKED |
| INTEGRATOR→ARCHITECT (same team) | BLOCKED | Would ALLOW | BLOCKED |

The team filter at `lib/message-filter.ts:160-165` allows same-team members to message each other, but the graph check runs first and blocks worker-to-worker communication.

This means workers in the same closed team **cannot** communicate with each other directly — they must route through ORCHESTRATOR or COS. This may be the intended design (strict chain-of-command), but it contradicts the team filter's implicit assumption that same-team membership grants messaging rights.

**Fix:** If this is intentional:
1. Add a comment in `message-filter.ts` explaining that the title graph is the primary authority and same-team messaging is only allowed for title pairs that the graph permits.
2. Update REFERENCE.md to explicitly state: "Workers in the same team cannot message each other directly — route through ORCHESTRATOR."

If this is NOT intentional:
1. Move the team filter BEFORE the graph check for same-team scenarios.
2. Or add a "same-team override" flag to `validateMessageRoute()`.

---

## 6. Error Code Presence

### 6.1 `title_communication_forbidden` in AMPErrorCode — CORRECT

**File:** `lib/types/amp.ts:458`
The error code is present in the `AMPErrorCode` union type. Matches the usage at `services/amp-service.ts:1112`.

### Issue CG-07 — `title_communication_forbidden` missing from REFERENCE.md error table

**File:** `/tmp/ai-maestro-plugin/skills/team-governance/references/REFERENCE.md:255-262`
**Severity:** MEDIUM
**Description:**

The error codes table in REFERENCE.md lists only:
- `message_blocked` (team filter)
- `access_denied_closed_team`
- `agent_already_in_closed_team`
- `invalid_governance_password`
- `team_not_found`
- `invalid_team_type`

Missing: `title_communication_forbidden` (403). This is the primary error agents will encounter when violating communication rules.

**Fix:** Add to REFERENCE.md error table:
```
| 403 | `title_communication_forbidden` | Sender's governance title cannot message recipient's title |
```

---

## 7. Client-Side Pre-Check (`amp-send.sh`)

### Issue CG-08 — `amp-send.sh` has NO client-side title pre-check

**File:** `scripts/amp-send.sh`
**Severity:** MEDIUM
**Description:**

The design spec (`docs_dev/2026-04-03-communication-graph.md:108`) states:
> `scripts/amp-send.sh` → Pre-checks the sender's title and the recipient's title (via API lookup) before sending. Shows a clear error with routing suggestion.

But `amp-send.sh` does **none of this**. Grep for "title", "governance", "communication", "graph", "canSend", or "validateMessage" returns zero matches. The script simply sends the message to the server without any pre-check.

This means:
1. The agent gets a raw 403 error from the server instead of a friendly pre-check message.
2. The agent wastes a round-trip to the server before learning the route is forbidden.
3. The spec claim is false.

**Fix:**
1. Add a pre-check to `amp-send.sh` that queries `/api/agents/{id}` for both sender and recipient to get their `governanceTitle`, then checks against a local copy of the communication graph.
2. Or, at minimum, update the spec to say "relies solely on server-side enforcement" and remove the claim about client-side pre-checking.

---

## 8. Authentication & Security

### Issue CG-09 — `senderAgent.governanceTitle` undefined falls through silently

**File:** `services/amp-service.ts:1106`
**Severity:** LOW (handled correctly, but subtle)
**Description:**

```typescript
const senderTitle = isMeshForwarded ? (verifiedSenderRole || null) : (senderAgent?.governanceTitle || null)
```

When `senderAgent.governanceTitle` is `undefined` (agent exists but has no title assigned), `senderTitle` becomes `null`. The graph function at line 119 then returns `allowed: false, reason: 'Sender has no governance title'`.

This is **correct behavior** (fail-closed), but the error message could be improved: agents without an explicit title should be told to contact their team's COS or the MANAGER to get one assigned.

**Fix (optional):** Enhance the error message for null senderTitle:
```
"Sender has no governance title. Ask your team's Chief-of-Staff or the MANAGER to assign you a title."
```

### Issue CG-10 — Design spec references wrong service file

**File:** `docs_dev/2026-04-03-communication-graph.md:107`
**Severity:** LOW (documentation only)
**Description:**

The spec says enforcement is in `services/agents-messaging-service.ts` → `routeMessage()`. The actual enforcement is in `services/amp-service.ts` → `routeMessage()` at line 1103-1116. There is no file named `agents-messaging-service.ts`.

**Fix:** Update spec to reference `services/amp-service.ts`.

---

## 9. Missing Tests

### Issue CG-11 — No unit tests for `lib/communication-graph.ts`

**Severity:** HIGH
**Description:**

Searched for test files referencing `communication-graph`, `validateMessageRoute`, or `canSendMessage` — zero matches. The entire communication graph module (the canonical enforcement point for agent-to-agent messaging) has **no test coverage**.

**Fix:** Create `tests/communication-graph.test.ts` covering:
- All 27 allowed connections
- All 22 forbidden connections
- Null/undefined sender and recipient roles
- Unknown roles
- Subagent flag
- User flag
- Routing suggestion completeness (every forbidden pair has a suggestion)

---

## Summary

| ID | File:Line | Severity | Description |
|----|-----------|:--------:|-------------|
| CG-01 | `docs_dev/2026-04-03-communication-graph.md:186-198` | LOW | Spec routing suggestions table incomplete (13/22 pairs) |
| CG-02 | `REFERENCE.md` routing table vs code | LOW | Suggestion wording differs (single vs. dual alternatives) |
| CG-03 | `services/amp-service.ts:1105` | HIGH | `isUserSender` is dead code — user exemption never activates in AMP routing |
| CG-04 | `services/amp-service.ts:1018-1079` | HIGH | Remote delivery path skips graph pre-check (enforced on receiving host only) |
| CG-05 | `services/amp-service.ts:1041-1049` | MEDIUM | Only MANAGER/COS create role attestations — all other cross-host messages fail graph check |
| CG-06 | `services/amp-service.ts:1103-1132` | MEDIUM | Same-team worker-to-worker messaging blocked by graph before team filter can allow it |
| CG-07 | `REFERENCE.md:255-262` | MEDIUM | `title_communication_forbidden` error code missing from error table |
| CG-08 | `scripts/amp-send.sh` | MEDIUM | No client-side title pre-check despite spec claiming it exists |
| CG-09 | `services/amp-service.ts:1106` | LOW | Null governanceTitle error message could be more helpful |
| CG-10 | `docs_dev/2026-04-03-communication-graph.md:107` | LOW | References non-existent `agents-messaging-service.ts` |
| CG-11 | (missing file) | HIGH | No unit tests for `lib/communication-graph.ts` |

### Severity Distribution
- **HIGH:** 3 (CG-03, CG-04, CG-11)
- **MEDIUM:** 4 (CG-05, CG-06, CG-07, CG-08)
- **LOW:** 4 (CG-01, CG-02, CG-09, CG-10)

### What Works Correctly
- Graph definition: 27 connections across 7 roles, consistent across all 4 documentation sources
- `title_communication_forbidden` error code present in `AMPErrorCode` type
- `validateMessageRoute()` handles all edge cases (null, undefined, unknown roles, subagent, user)
- Routing suggestions cover all 22 forbidden pairs (code is actually better than spec)
- Local delivery enforcement is correctly placed BEFORE delivery but AFTER authentication
- Team filter is correctly layered as second check after graph
- Fail-closed default for missing titles (correct security posture)
