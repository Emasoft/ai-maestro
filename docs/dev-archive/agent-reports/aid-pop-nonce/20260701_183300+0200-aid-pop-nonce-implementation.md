# AID PoP nonce-challenge — implementation report (TRDD-15ff13ae)

**Branch:** `wt/aidnonce-15ff13ae`  **Worktree:** `/private/tmp/aim-wt-aidnonce`
**Gate:** `npx tsc --noEmit` = 0 errors; 84 tests pass.

## What changed
Replaced the AID proof-of-possession's replayable ±300s timestamp window with a
server-issued, single-use, subject-bound NONCE challenge for
`POST /api/v1/auth/token`.

| File | Change |
|---|---|
| `lib/aid-nonce.ts` (new) | In-memory nonce store: `issueNonce(fp)` / `consumeNonce(nonce, fp)`. Single-use (consume-on-find, atomic via JS single-thread), 30s TTL, fingerprint-bound (constant-time compare), 10k hard cap (fail-closed, no eviction), prune-expired-on-issue. |
| `lib/aid-token.ts` | Added `verifyNonceProof` / `verifyNonceProofWithPublicKeyHex` + `NonceProofResult`. Proof = `[sig64][nonce str]`, signing input `aid-token-exchange\n{nonce}\n{serverUrl}`. Nonce returned ONLY on valid sig. Timestamp path (`verifyProofOfPossession*`) kept UNCHANGED for IBCT. |
| `app/api/v1/auth/challenge/route.ts` (new) | Anonymous nonce issuer. Validates `fingerprint` shape, rate-limits (400/min global + 60/min per-fp), issues bound nonce, `Cache-Control: no-store`. |
| `app/api/v1/auth/token/route.ts` | Switched to `verifyNonceProofWithPublicKeyHex`; step 6b consumes nonce AFTER verify (authenticate-before-consume), bound to `identity.fingerprint`. Replayed proof → `invalid_nonce` 401. All existing gates (registered-key verify, serverUrl pin, ledger gate, rate limits) preserved. |
| `middleware.ts` + `services/headless-router.ts` | Whitelisted `/api/v1/auth/challenge` (anonymous bootstrap, mirrors `/api/v1/register`); added the challenge route handler to headless-router (parity). |
| `scripts/aid-maestro-token.sh` | Fetches a challenge nonce (POST fingerprint), signs the nonce instead of a timestamp, embeds nonce in the proof. Fail-fast on missing fingerprint / challenge failure. |
| `tests/token-route-ledger-gate.test.ts` | Updated mocks to the new nonce verifier + `consumeNonce` (route contract changed). |
| `tests/unit/aid-nonce.test.ts` (new, 10) | Store: single-use/replay, unknown, subject-binding + consume-on-find, empty-fp, TTL expiry, prune, fail-closed cap. |
| `tests/aid-token-nonce-pop.test.ts` (new, 5) | Route-level with REAL Ed25519 + REAL store: happy path mints; **replay rejected**; unknown-nonce rejected; wrong-key rejected (no nonce burn); fingerprint-mismatch rejected. |

## 5 authz-hole patterns applied
1. Handler self-auth — token route Ed25519-verifies the proof; challenge is intentionally anonymous (issues only an opaque nonce).
2. No IDOR from body — identity proven by Ed25519 against the REGISTERED key; nonce bound to claimed fp but claim is not trusted (verify proves it).
3. Parity — challenge route + whitelist mirrored in `services/headless-router.ts`.
4. Authorize actor vs subject — nonce is subject-bound (fingerprint), constant-time checked.
5. One-shot token bound to op+subject, authenticate-before-consume — nonce bound to operation (`aid-token-exchange` prefix) + subject (fp); consumed ONLY after a valid proof; consume is atomic single-use.

## Findings / notes for reviewers
- **DISCOVERED (out of scope, NOT changed):** neither the middleware nor the headless credential-shape gate whitelists `/api/v1/auth/token`, yet the client sends no header credential — so token reachability through the gate is a pre-existing condition. I whitelisted ONLY my new anonymous `challenge` endpoint and left every existing gate byte-identical (zero relaxation). If the token route is currently unreachable anonymously, that pre-existing gap should be fixed separately (add `/api/v1/auth/token` to both whitelists as a bootstrap peer of `/register`).
- **FOLLOW-UP:** `POST /api/v1/auth/ibct` uses the same timestamp-window verifier and carries the identical replay gap; it should migrate to the nonce path in a follow-up (its client was not part of this proposal).
- **PHASE-1 limitation (documented in code, mirrors `lib/rate-limit.ts`):** nonce store is process-local; a PM2 cluster would need a shared store. AI Maestro runs single-process today.
