# Verification report — gov-comm-graph (AMP communication graph enforcement)

**Repo:** ~/ai-maestro (branch `governance-rules`)
**Constitution:** docs/GOVERNANCE-RULES.md §R6 (R6.1–R6.14)
**Scope:** Does ai-maestro ENFORCE the title-based AMP communication graph? Forbidden edge → 403 `title_communication_forbidden` + routing suggestion; user exempt; subagents have no identity.
**Method:** Read the graph data + every `validateMessageRoute` call site + the AMP route handlers in both full (`app/api/v1/route/route.ts`) and headless (`services/headless-router.ts`) modes; traced sender-title derivation back to authentication; compared `ALLOW_EDGES`/`REPLY_ONLY_EDGES` byte-by-byte to the GOVERNANCE-RULES.md adjacency matrix AND the CLAUDE.md v3 matrix.

## Verdict: SUBSTANTIALLY COMPLIANT — the directed graph is correctly modeled, correctly enforced on the in-mesh/local delivery path, and the sender title cannot be forged. One layered-defense gap on the inbound *federated* path (out of strict R6 scope, MEDIUM) and a couple of latent/coverage items.

---

## ✓ VERIFIED — the graph itself matches the spec exactly

`lib/communication-graph.ts:96-137` defines `ALLOW_EDGES` (allow=`Y`) and `REPLY_ONLY_EDGES` (`1`). I expanded every row and compared it against the canonical matrix in `docs/GOVERNANCE-RULES.md:368-378` (identical to the matrix in CLAUDE.md "Communication Rules"). **Every single edge matches**, including self-edges and the 2026-05-04 v3 tightening:

| Sender | Spec row (H/M/COS/ORCH/ARCH/INT/MEM/MAINT/AUTO) | Code (`ALLOW_EDGES` + `REPLY_ONLY_EDGES`) | Match |
|---|---|---|---|
| HUMAN | Y Y Y Y Y Y Y Y Y | allow = all 9 nodes | ✓ |
| MANAGER | Y Y Y · · · · Y Y | allow {human,manager,cos,autonomous,maintainer} | ✓ |
| COS | 1 Y Y Y Y Y Y · · | allow {manager,cos,orch,arch,int,member} + reply {human} | ✓ |
| ORCH | 1 · Y · Y Y Y · · | allow {cos,arch,int,member} + reply {human} | ✓ |
| ARCHITECT | 1 · Y Y · · · · · | allow {cos,orch} + reply {human} | ✓ |
| INTEGRATOR | 1 · Y Y · · · · · | allow {cos,orch} + reply {human} | ✓ |
| MEMBER | 1 · Y Y · · · · · | allow {cos,orch} + reply {human} | ✓ |
| MAINTAINER | Y Y · · · · · · · | allow {human,manager} | ✓ |
| AUTONOMOUS | Y Y · · · · · · Y | allow {human,manager,autonomous} | ✓ |

The implicit-deny default is correct: `getEdgeType()` (`communication-graph.ts:161-165`) returns `'deny'` for any pair not in ALLOW or REPLY-ONLY. R6.2's "MANAGER cannot directly reach in-team non-COS agents" is correctly encoded (orchestrator/architect/integrator/member absent from manager's allow set, `communication-graph.ts:99`).

## ✓ VERIFIED — forbidden edge → 403 `title_communication_forbidden` + suggestion

The local-delivery path in `services/amp-service.ts:1286-1301` calls `validateMessageRoute(senderTitle, recipientTitle, …)` and, on `!allowed`, returns `{ error: 'title_communication_forbidden', message: '<reason> <suggestion>' }` with HTTP **403**. The suggestion is sourced from `ROUTING_SUGGESTIONS` (`communication-graph.ts:217-303`) which R6.7 designates authoritative. Both the full-mode route handler (`app/api/v1/route/route.ts:48`) and the headless router (`services/headless-router.ts:1443-1459`) delegate to the same `routeMessage`, so enforcement is identical in both server modes.

The secondary CLI/UI send path `services/send-message-service.ts:363-400` (agent sender) also runs the graph check and **fails CLOSED** on any thrown error (`graph_check_unavailable`, SVC2-MAJ-19 fix at line 308-311). This is the correct hardening — a broken import no longer becomes a silent bypass.

## ✓ VERIFIED — sender title is authenticated, NOT client-supplied (no forgery)

This is the load-bearing security property and it holds:
- **Local sender:** `auth = authenticateRequest(authHeader)` → `validateApiKey(apiKey)` returns `record.agent_id` (`lib/amp-auth.ts:457-484`). Then `senderAgent = getAgent(auth.agentId)` (`amp-service.ts:861`) and `senderTitle = senderAgent.governanceTitle` (`amp-service.ts:1223-1225`) — the title is read from the **registry**, keyed by the **authenticated** agent id. The `X-AMP-Sender-Role` request header is **never** used to derive the local title.
- **Mesh-forwarded sender:** `senderTitle = verifiedSenderRole` (`amp-service.ts:1224`), and `verifiedSenderRole` is set ONLY after `verifyRoleAttestation(attestation, forwardingHost.publicKeyHex)` succeeds (`amp-service.ts:780-790`). The attestation is an Ed25519 signature over `agentId|role|…` verified against the forwarding host's registered public key, with timestamp-freshness + optional recipient-host binding (`lib/role-attestation.ts:68-86`). An absent/invalid attestation leaves `verifiedSenderRole = null` → fail-closed.

I confirmed there is no code path where the raw `X-AMP-Sender-Role` header (passed in `attestationHeaders.senderRole`) is read as the effective sender title.

## ✓ VERIFIED — user exempt; subagent block present

- **User exempt:** legacy path returns `{ allowed: true }` via the `isUserMessage` flag (`communication-graph.ts:430-432`); under the user-authority model the relational `userSender` branch decides (R38.2). With the model OFF (default) the `human` row is full-`Y`, matching R6.6. A `human` sender with neither flag nor relational block is **fail-closed** (`communication-graph.ts:443-455`).
- **Subagents:** the `isSubagent: true` branch denies unconditionally (`communication-graph.ts:331-336`). The PRIMARY enforcement of R6.9 is that subagents have no AMP identity — registration (`app/api/v1/register/route.ts`) issues a key per *registered agent*; subagents are never registered, so `authenticateRequest` returns 401. (`isSubagent` is a redundant belt — see latent finding L1.)

## Findings (details in gov-comm-graph.findings.json)

1. **MEDIUM / partial — inbound federated delivery bypasses the comm-graph AND team-isolation filter.** `deliverFederated` (`amp-service.ts:1867-1986`) verifies an Ed25519 signature over the envelope against the **body-supplied** `sender_public_key`, replay-protects, rate-limits — then calls `deliver()` (`lib/message-delivery.ts:43`) which writes straight to the recipient inbox/WS/tmux with **no** `validateMessageRoute` and **no** `checkMessageAllowed`. `providerName` (`X-AMP-Provider`) is used only as a rate-limit key + display label; there is **no trusted-provider allowlist**. Scoped honestly to THIS dimension: federated senders carry no *local governance title*, so the title↔title graph (R6) is not strictly applicable to them; the real exposure is that the team-isolation layer is also skipped (that belongs to a team-isolation dimension). Network-layer (`isAllowedSource()` localhost+Tailscale) limits reachability. owner=ai-maestro.

2. **LOW / partial — reply-only (`1`) edge unlocked by any truthy `inReplyToMessageId`.** `communication-graph.ts:485-512` (and the explicit empty-string guard at 535-542) only checks the field is a non-empty string; it does NOT load the referenced message, verify its sender/recipient pair, or prevent multiple replies. This is documented in R6.10 and code comments (AUTH-MAJ-02), and is currently **dead** because no flow routes messages to the human user (`recipientIsHuman` is always false today). Becomes load-bearing with Phase 2 maestro auth. Tracked in TRDD-80557822. owner=ai-maestro.

3. **LOW / latent — `isSubagent` enforcement flag is never set true by any production caller.** Only `tests/unit/communication-graph-user-routing.test.ts:201-203` passes it. The real R6.9 floor is "no key → 401", so this is acceptable defense-in-depth, but the comment in CLAUDE.md/R6.8 implies layer-1 actively rejects subagents, which is technically not the case (it would if a subagent ever obtained a key). owner=ai-maestro.

4. **INFO / compliant — no dedicated parity test asserting the agent-title matrix matches R6.** Tests exist for the assistant + user-routing branches (`communication-graph-assistant.test.ts`, `communication-graph-user-routing.test.ts`) but I found none that asserts every agent↔agent edge equals the GOVERNANCE-RULES.md matrix. The matrix is correct today (verified manually here), but a parity test would catch future drift. owner=ai-maestro.

## Files examined
- `lib/communication-graph.ts` (graph data + `validateMessageRoute` + suggestions)
- `services/amp-service.ts` (`routeMessage` local/mesh/remote, `deliverFederated`, auth + title derivation)
- `services/send-message-service.ts` (CLI/UI send path graph check)
- `lib/amp-auth.ts` (`authenticateRequest`), `lib/role-attestation.ts` (`verifyRoleAttestation`)
- `lib/message-filter.ts` (`checkMessageAllowed` layer-2), `lib/message-delivery.ts` (`deliver`)
- `app/api/v1/route/route.ts`, `app/api/v1/federation/deliver/route.ts`, `app/api/v1/mesh/chat/route.ts`
- `services/headless-router.ts` (`/api/v1/route` handler), `app/api/v1/register/route.ts`
- `docs/GOVERNANCE-RULES.md` §R6
