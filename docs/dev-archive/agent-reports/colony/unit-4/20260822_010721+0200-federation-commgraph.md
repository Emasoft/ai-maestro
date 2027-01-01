# TRDD-903B7A20 — federation comm-graph bypass — REPRODUCED and FIXED

## Verdict: REPRODUCED

`deliverFederated()` (services/amp-service.ts:1889) delivered a federated
message straight to `deliver()` (local delivery) after signature
verification, with NO call to `validateMessageRoute`/`getAllowedRecipients`.
Compare `routeMessage()` (line 754), whose local-delivery branch always runs
`validateMessageRoute(senderTitle, recipientTitle, ...)` at line 1287 before
calling `deliver()`.

The route `app/api/v1/federation/deliver/route.ts` is a thin wrapper with no
headless twin (confirmed via `grep -rn "federation/deliver" services/*.ts
server.mjs`) — so this is not a full-vs-headless split, it's a second,
separate delivery function (`deliverFederated`) that never wired the graph
check in the first place.

Impact: any external AMP federation provider (or forged `X-AMP-Provider`
header) with a keypair the sender controls could message ANY local agent
regardless of governance title — e.g. a `member` who should only be
reachable from `manager`/`chief-of-staff`/`orchestrator`.

## Fix

services/amp-service.ts, in `deliverFederated`, after local-agent
resolution (~line 1994), before the `deliver()` call: added a
`validateMessageRoute(null, recipientTitle, { recipientIsHuman })` check,
reusing the existing shared helper (no new comm-graph logic written).

`senderRole` is `null` because AMP v1 federation carries no governance-title
attestation (unlike the internal mesh protocol's signed role attestation
consumed by `routeMessage`'s `verifiedSenderRole`). `validateMessageRoute`
already fail-closes on a null senderRole ("Sender has no governance title —
cannot determine communication permissions"), which is the same behavior an
unattested mesh-forwarded sender gets today. This is a strict tightening,
not a new bypass path or a weakened existing check — federated delivery
previously had zero graph enforcement, now it has the safe default.

On failure: `403 title_communication_forbidden`, mirroring the existing
error shape used everywhere else in this file.

## Verification

- `bash scripts/with-node.sh npx tsc --noEmit` — 0 errors
- New test: tests/services/amp-service-federation.test.ts — 1/1 passed
- Existing: tests/services/amp-service.test.ts — 4/4 passed (unaffected)
- Neuter: temporarily wrapped the new guard in `if (false && ...)`, re-ran
  the new test — went RED (403 assertion failed, delivery got through) —
  confirming the test actually pins the guard. Restored immediately after.

## Files touched

- services/amp-service.ts (fix, ~15 lines added)
- tests/services/amp-service-federation.test.ts (new test file)
