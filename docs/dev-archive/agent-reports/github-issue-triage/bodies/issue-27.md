# #27 — AMP MessageType: add approval-request / approval-answer + server-issued approval tokens

author: Emasoft · created: 2026-04-22T21:38:07Z · updated: 2026-07-12T07:35:15Z

---

## Summary

Server-side follow-up to [Emasoft/ai-maestro-plugin#1](https://github.com/Emasoft/ai-maestro-plugin/issues/1). The plugin-side doc/code mismatch (`handoff` / `ack` / `system` pruned from `commands/amp-send.md`) shipped in ai-maestro-plugin v2.5.3. This issue tracks **part 2** — the missing `approval-request` / `approval-answer` MessageType values plus a server-issued approval-token protocol so that cross-agent governance approvals are non-forgeable and non-replayable.

## Problem

The current `MessageType` enum in [`lib/types/amp-message.ts`](https://github.com/Emasoft/ai-maestro/blob/main/lib/types/amp-message.ts) has no way to represent a cross-agent approval where the MANAGER's response is cryptographically bound and verifiable.

Any agent can send a plain `response` claiming "MANAGER said yes, go ahead" and the recipient has no way to verify:
- That the approval actually came from the MANAGER (not a spoofer)
- That the approval is for *this* specific action (not a replayed old approval)
- That the approval has not been revoked
- That the approval has not expired

Every other AMP operation is signed/enforced. Governance approvals shouldn't be the one hole.

## Proposed design

### Two new MessageType values

Add to the canonical enum in `lib/types/amp-message.ts`:

```typescript
export type MessageType =
  | "request"
  | "response"
  | "notification"
  | "alert"
  | "task"
  | "status"
  | "update"
  | "approval-request"    // NEW
  | "approval-answer";    // NEW
```

### Flow

1. **`approval-request`** — sent from any agent to the MANAGER. Payload:
   - `requestId` (UUID)
   - `action` (machine-readable: `"modify-team-settings"`, `"spawn-subagent"`, `"hibernate-agent"`, …)
   - `target` (what the action affects)
   - `context` (free-form JSON explaining why)
   - `expiresAt` (ISO timestamp — auto-denied if MANAGER doesn't answer in time)

2. **MANAGER reviews via dashboard** (or via a MANAGER-agent LLM decision). On decision, the ai-maestro server mints an **approval token**:
   - `POST /api/v1/approval-tokens` (authenticated as the MANAGER via AID session token)
   - Body: `{ requestId, decision: "approved" | "denied", reason?, expiresAt }`
   - Response: `{ token: "<base64url>", signature: "<ed25519_host_sig>" }`
   - **The token is signed with the host key** (`lib/host-keys.ts`), **NOT** the MANAGER's AMP agent key. Critical: if the MANAGER's AMP key leaks, the stolen key cannot mint approvals — the host key is server-side only.

3. **`approval-answer`** — sent from MANAGER back to the original requester. Payload:
   - `requestId`
   - `decision`
   - `reason`
   - **`approvalToken`** (the signed blob from step 2)

4. **Recipient verifies** via `POST /api/v1/approval-tokens/verify` with the token. Server checks:
   - Signature matches the host's public key
   - Token is not expired
   - Token was issued for **this specific** `requestId`
   - Token hasn't been revoked

5. Recipient only acts on the approval if verification passes.

## Security properties

- **Non-forgeable** — no agent (not even the MANAGER) can mint tokens directly; only the server can, and only when authenticated as the MANAGER.
- **Non-replayable** — each token is bound to a specific `requestId` + expiry.
- **Non-transitive** — one approval = one action, not a blanket permission.
- **Revocable** — `DELETE /api/v1/approval-tokens/{id}` invalidates a token before expiry.
- **Auditable** — server logs every token mint with `{ managerId, requestId, decision, timestamp }`.
- **Cross-host safe** — if MANAGER is on host A and requester is on host B, host B verifies by calling host A's verify endpoint (cross-host AID verify pattern).

Without this, governance approvals over AMP reduce to "trust the sender" — which is exactly what the communication graph and AMP signing were designed to eliminate for everything else.

## Proposed scope for the implementation PR

- [ ] Add `approval-request | approval-answer` to `MessageType` in `lib/types/amp-message.ts`
- [ ] New governance rule `R9.x` (or `R19`) in `docs/GOVERNANCE-RULES.md` specifying the protocol (expiry, revocation, host-key-vs-AMP-key distinction)
- [ ] New `lib/approval-tokens.ts`: `mint(managerId, requestId, decision, reason?, expiresAt)`, `verify(token)`, `revoke(tokenId)`
- [ ] New endpoints:
  - [ ] `POST /api/v1/approval-tokens` (MANAGER AID auth required)
  - [ ] `POST /api/v1/approval-tokens/verify` (public; returns structured result)
  - [ ] `DELETE /api/v1/approval-tokens/{id}` (MANAGER AID auth required)
- [ ] Router enforcement in `app/api/v1/route/route.ts`: when a message has type `approval-answer`, validate the embedded token and reject delivery (HTTP 400) if it's bad
- [ ] Persistent storage for minted tokens + revocation list (Postgres or wherever host-scoped state lives today)
- [ ] MANAGER dashboard "Approval Inbox" UI — pending `approval-request` messages with Approve / Deny buttons that call the mint endpoint
- [ ] SCEN-018 scenario test: request → response approval flow end-to-end, positive path + replay attack + expired token + revoked token + cross-host verify
- [ ] Update MANAGER agent skill/persona (in `Emasoft/ai-maestro-maintainer-plugin` — or wherever the MANAGER persona lives) to reply with `approval-answer` + minted token when asked to approve
- [ ] Follow-up in [Emasoft/ai-maestro-plugin](https://github.com/Emasoft/ai-maestro-plugin): once the server ships, add `approval-request` and `approval-answer` to the `--type` list in `commands/amp-send.md` with a note pointing at the verify endpoint

## Host-key-vs-AMP-key — why this matters

The host key (`lib/host-keys.ts`) never leaves the server. AMP agent keys live in each agent's local keystore and can be copied by any attacker who compromises the agent process. Signing approval tokens with the host key means an attacker who steals the MANAGER's AMP key **still cannot mint approvals** — they'd have to compromise the server itself. This is the same reason we don't let agents sign their own ACL changes.

## Priority

**P1** — load-bearing for the team-governance model. Team operations that require the MANAGER's blessing (spawning subagents, modifying team settings, waking hibernated agents, etc.) currently rely on the MANAGER either being logged in via the UI or on out-of-band trust. AMP approval tokens close that gap and let governance-gated operations work fully over AMP.

## Non-goals

- NOT revisiting the R6 communication graph — that's settled (see ai-maestro-plugin v2.5.3).
- NOT making every `response` into an approval — this is opt-in via the explicit `approval-request` / `approval-answer` types.
- NOT replacing AMP Ed25519 signatures for general messages — those stay. Host-key signing is additional, only on approval tokens.

## References

- Plugin-side follow-up comment: https://github.com/Emasoft/ai-maestro-plugin/issues/1#issuecomment-4300078054
- Plugin v2.5.3 release: https://github.com/Emasoft/ai-maestro-plugin/releases/tag/v2.5.3
- R6 graph v2 sync (downstream): https://github.com/Emasoft/ai-maestro-plugin/issues/2
