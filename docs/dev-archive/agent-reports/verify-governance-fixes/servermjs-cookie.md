# Adversarial verification — server.mjs cookie deep-validate (fix #3)

- **Fix:** server.mjs full-mode auth gate deep-validates the `aim_session` cookie (presence-only → live-store validation)
- **Commit(s):** `66168dc1` — `fix(security): server.mjs full-mode auth gate deep-validates the session cookie (TRDD-ba9d6df2)`
- **TRDD:** `design/tasks/TRDD-20260621_013945+0200-ba9d6df2-servermjs-cookie-deep-validate.md`
- **Files:** `lib/session-validate-server.mjs` (new), `server.mjs` (2 gate sites + import), `lib/session-auth.ts` (reference store, untouched), `tests/unit/session-validate-server.test.ts` (new)
- **Reviewer mode:** adversarial, read-only (one report file written; no source edited)

## Verdict: CONFIRMED
## Worst severity: NIT

The fix is correct, complete for its stated scope (cookie), and closes the bypass it targets. I actively tried to find a bypass and a legit-user lockout and found neither in any realistic case. The single divergence I uncovered is a false-negative-only edge that cannot occur with an RFC 6265-conformant `Cookie` header and errs in the security-safe direction.

## Findings

### NIT-1 — regex extractor diverges from canonical extractor on leading-whitespace cookie (false-negative only, unreachable in practice)
- **Severity:** NIT
- **Location:** `lib/session-validate-server.mjs:40` (`extractSessionToken`, regex `(?:^|;\s*)aim_session=([A-Za-z0-9_+/=\-]+)`)
- **Description:** The canonical extractor `extractSessionFromCookie` (`lib/session-auth.ts:263`) splits on `;` and `.trim()`s each pair before `startsWith('aim_session=')`, so it tolerates leading whitespace before the *first* cookie-pair (e.g. `"  aim_session=<hex>"`). The new regex anchors the name to `^` or `;\s*`, so a leading-whitespace-prefixed first cookie yields `null` → the gate rejects a token the canonical browser-route path would accept. I confirmed this empirically: 11 of 12 probe inputs MATCH the canonical extractor; the lone DIFFER is `"  aim_session=<64-hex>"` (regex→null, canonical→token). Impact is a *false negative* (rejection), never a *false positive* (bypass): both paths still require `sha256(token)` to be present in the shared Map, and an attacker cannot produce that without a real token. A well-formed `Cookie:` request header per RFC 6265 (`cookie-pair *( ";" SP cookie-pair )`) has no leading whitespace before the first pair, so a browser never triggers this; and rejecting a malformed header is the correct posture for an auth gate.
- **Recommendation:** Optional only. For byte-for-byte parity with the canonical extractor, either reuse a split+trim extraction or change the anchor to `(?:^|;)\s*aim_session=`. Not required for correctness or security; leave as-is is acceptable.

## What I checked (summary)

I traced `validateSessionCookie` against the TRDD claim and the reference `validateSession` (`lib/session-auth.ts:152`) and confirmed all four critical claims. **(1) Mirror exactness:** same store (`globalThis.__aiMaestroSessionsMap` — verified it is the single store, no second Map), same `sha256(token)` hex key, same `Date.now() > expires_at` → `delete`+`false`, same present→`true`. **(2) Bearer-presence-by-design is sound, not a hole that negates the fix:** the bearer branch is byte-identical in the diff (context lines, unchanged), so the fix strictly tightens the cookie path and introduces no new bearer hole; the rationale (one-shot `aim_tk_` AID tokens must not be consumed at a pre-handshake gate; AID tokens aren't even in this Map) is technically correct, and the residual is documented as a derived follow-up. **(3) No legit lockout:** all browser-shaped headers (`aim_session=<hex>` alone, surrounded by other cookies, leading/trailing) validate `true` against a seeded real session; a stale cookie after `pm2 restart` correctly 401s by design. **(4) Cannot throw on malformed/absent inputs:** null/empty/undefined cookie → `false`; absent Map (`!map || typeof map.get !== 'function'`) → `false`; no try/catch needed because every path is total — verified empirically.

**Security probe:** 0 bypasses across 10 adversarial cookies including off-by-one truncation (`<real>x`, `<real>` minus 1 char), empty-then-forged (`aim_session=; aim_session=forged`), array-style (`aim_session[]=x`), and prototype-pollution-style (`__proto__=x; aim_session=forged` — Map `.get` is not prototype-sensitive). **Completeness:** both gate sites converted (`server.mjs:614` pty-sessions inline, `server.mjs:1043` `wsHasCredential`); `git grep` confirms zero remaining presence-only `aim_session` regex. **Build/tests:** `node --check` clean on both `.mjs`; the 6-case test runs GREEN and is genuine (seeds the real global Map and calls the real validator — no mocking of the unit under test; the forged-token case at `tests/unit/session-validate-server.test.ts:45` is the load-bearing bypass assertion, plus expiry+evict and absent-Map); `tsc --noEmit` is clean (0 errors, none referencing the new module). `lib/session-auth.ts` is untouched, so the `a11d1bfb` browser-route path has no regression. The single NIT does not undermine any TRDD claim.
