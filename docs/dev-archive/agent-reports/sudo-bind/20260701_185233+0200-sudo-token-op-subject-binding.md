# TRDD-bb344037 — Sudo token op+subject binding + authenticate-before-consume

Worker branch: `wt/sudobind-bb344037`  ·  Result: DONE  ·  tsc 0 errors, 93 sudo tests pass

## VERIFY-FIRST findings

The op+subject binding was **already largely implemented** on this branch:
- `SudoRecord.operation` field, `issueSudoToken(pw, subject, operation?)` stores it, mint route
  (`app/api/auth/sudo-password/route.ts`) normalizes literal→template + binds, `lib/sudo-fetch.ts`
  sends the op, per-subject quota (`countBySubject` + cap 2), and the R32.2 agent-refusal gate.
- The guard (`lib/sudo-guard.ts`) and both webauthn routes already authenticated the SESSION first
  (SUDO-04: a forged cookie cannot reach the consume).

## The real gap (the task's core) — token-burn on op/subject mismatch

All three consume sites called `validateAndConsumeSudoToken(token)`, which **deleted the token
(one-shot) as soon as it was valid**, and only *afterwards* checked subject and operation. So a
valid token presented for the WRONG op or WRONG subject was **still burned** before the mismatch
403 — a token-burn DoS, and a direct violation of "verify op+subject BEFORE burning it / a
mismatched attempt must NOT burn the token." The existing guard/model-on tests never caught it
because they mock the store.

## Fix — atomic verify-before-consume at the data layer

Replaced `validateAndConsumeSudoToken(rawToken)` with:

```
verifyAndConsumeSudoToken(rawToken, { operation, acceptSubject })
```

It peeks the record, then verifies validity → expiry → `acceptSubject(subject)` → operation, and
runs the single `tokens.delete` **only on a full match**. A wrong-subject / wrong-op attempt returns
`subject_mismatch` / `operation_mismatch` **without deleting** the still-valid token. Fully
synchronous → no peek-then-consume race. The "who is the owner subject" decision (model-off
`{system-owner}`; model-on `+ active-maestro id`, fail-secure) stays with the caller as the
`acceptSubject` predicate — computed BEFORE the consume in the guard and both webauthn helpers.

### 5 authz-hole patterns applied
1. Handler self-authenticates first (unchanged, preserved) — middleware is shape-only.
2. op + subject are bound at MINT from the verified auth context and verified against the ROUTE's
   own `(method, pathTemplate)` + governance state — never a spoofable body field.
3. headless-router parity is automatic: it has **no sudo layer**, it forwards `x-sudo-token` to the
   same Next.js route handlers (`services/headless-router.ts` L546-558), so the fix covers headless.
4. No IDOR — a token consumed for a different op/subject fails closed.
5. Pattern 5 itself — op+subject-bound sudo token, authenticate-before-consume, fail-closed.

## Files changed (8)
- `lib/sudo-auth.ts` — `verifyAndConsumeSudoToken` + `SudoConsumeSpec`; removed `validateAndConsumeSudoToken`.
- `lib/sudo-guard.ts` — USER path: compute accepted-subjects, verify-then-consume, map reasons.
- `app/api/auth/webauthn/register/route.ts`, `.../credentials/route.ts` — `consumeOwnerSudoToken` uses the atomic store fn.
- `tests/lib/sudo-auth.test.ts` — migrated + 4 store-level "must-not-burn" tests.
- `tests/lib/sudo-guard.test.ts` — mock→`verifyAndConsumeSudoToken`, reason-mapping + spec-shape assertions.
- `tests/lib/sudo-guard-model-on.test.ts` — 2 end-to-end (real store+guard) "must-not-burn" tests.
- `tests/unit/sudo-auth-per-user.test.ts` — migrated 4 refs.

## Gate
`npx tsc --noEmit` → exit 0, 0 errors.
`vitest run` sudo suite → 61 passed; adjacent (portfolio-no-sudo, headless-router-auth-mirror) → 32 passed.

## Note
TTL clamp (SUDO-03) was in the wider proposal but out of this task's scope (op+subject binding +
auth-before-consume + tests); quota (SUDO-05) was already implemented. Not touched.
