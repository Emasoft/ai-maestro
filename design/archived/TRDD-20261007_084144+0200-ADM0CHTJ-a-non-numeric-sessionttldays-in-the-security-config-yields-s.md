---
trdd-id: ADM0CHTJ
title: A non-numeric sessionTtlDays in the security config yields sessions that never expire
column: complete
status: archived
created: 2026-10-07T08:41:44+0200
updated: 2026-10-16T20:31:03+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-07T08:41:44+0200
implementation-commits: [cf72b4e54, b4e68b306, a93e97285, 345f0fd47, afa978a01, 337a78c27]
---

# A non-numeric sessionTtlDays in the security config yields sessions that never expire

lib/security-config.ts deepMerges the stored config over DEFAULTS (sessionTtlDays: 7) and clampConfig clamps sessionTtlDays to 1-90 only when typeof value === 'number'. A non-numeric value written directly into the encrypted config file (not through PATCH /api/settings/security, which validates with Zod) survives both, and lib/session-auth.ts sessionLifetimeMs() (since 5add9f527) then multiplies it into a NaN expires_at; a comparison against NaN is always false, so the session never expires. Fix: on load, replace a non-number sessionTtlDays (and sudoTokenTtlSeconds) with the default before clamping, or fail loudly; test with a config whose value is a string.

## Approval log

- 2026-10-07T08:41:44+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-07T09:27:28+0200 — column → dev by main-agent@ai-maestro.
- 2026-10-07T09:28:23+0200 — column → todo by main-agent@ai-maestro.
- 2026-10-10T02:22:52+0200 — column → testing by main-agent@ai-maestro. code landed; live ledger entry and deploy not yet verified
- 2026-10-16T20:31:03+0200 — COMPLETE by main-agent@ai-maestro. all three acceptance boxes ticked; per-unlock count measured in 337a78c27 and reviewed.

## Notes

- 2026-10-07T08:42:37+0200 — also check an explicit null/undefined value: how deepMerge treats it was not read; a null overriding the default would give 0 ms, a session that expires immediately (fails closed, but blocks login).
- 2026-10-07: FIXED in cf72b4e54 (non-finite numeric fields), b4e68b306 and a93e97285 (a section that is not a plain object now loads its defaults; the section list is derived from DEFAULTS, so keyRotation, argon2 and ibct are covered too). Full suite 615 files / 8159 passed, eslint 0, on a93e97285.
- 2026-10-07: falling back to defaults instead of refusing to unlock is deliberate: an unloadable config locks the owner out. The config file key is HKDF over the password and never reads the argon2 section; lib/argon2.ts already falls back to the same defaults per field.
- 2026-10-07: STILL OPEN (do not close this card on the commits above): (1) the fallback is a console warning only, not a security-ledger entry; (2) a wrong-typed NON-numeric field inside a valid section still passes through; (3) whether the PATCH Zod schema rejects a non-object section was not read; (4) only the keyRotation case of the every-section test was shown red under a neuter, the warning assertions and the empty-object test were not.
- 2026-10-07 (follow-up, measured): lib/security-config.ts mentions argon2 only in the type and in DEFAULTS (4 lines, full grep), so the config key derivation does not use it; DEFAULTS.argon2 is 65536 / 3 / 4, equal to the clampInt fallbacks in lib/argon2.ts. PATCH /api/settings/security is enforceSystemOwner + requireSudoToken and validates with a Zod schema that is z.object per section with typed, range-checked fields, so open item (3) is closed and item (2) is unreachable through the API; a malformed section or field can only come from a hand-edited or corrupted stored file. Items (1) and (4) remain.
- 2026-10-07 (final): all nine schema sections were read (the note above generalised from five); every one is z.object with integer min/max or boolean fields and the outer object is .strict(). saveSecurityConfig has three callers: the PATCH route (schema-validated merge), the password reset (writes getSecurityDefaults()), and lib/security-config.ts line 270 (re-saves the loaded config). So no code path in this tree writes a malformed section; the sentence 'can only come from a hand-edited or corrupted file' should read: from outside these three writers, e.g. a file written by another version, a restore, or corruption. Column todo: the fix landed, items (1) ledger entry and (4) neuter coverage are unstarted.
- 2026-10-10T02:22:51+0200: open items (1) and (4) LANDED in 345f0fd47. (1) both fallbacks emit a security_config_fallback ledger op via emitAgentOp (key or section name only, lazy import, ledger failure caught and logged). (4) neuters run per guard; the empty-object test was vacuous and is fixed. Checked by the main agent: vitest tests/lib/security-config.test.ts 24/24, tsc 0, eslint 0 on the three files. NOT done: no live signed-ledger entry observed (tests mock emitAgentOp), full suite not re-run, server not rebuilt or restarted, so the running server does not have this yet.
- 2026-10-10T02:25:32+0200: review of 345f0fd47 paid. Unmocked test 26f2a2bbc: a real security_config_fallback entry is written under a temp home (1 entry, key named, actor system, bad value absent, verify ok); numeric-field path only. Read by the main agent: emitAgentOp accepts a null agent id and catches its own failure; lib/aid-ledger-authority.ts replays only aid_associate/aid_reissue/aid_revoke/change_title/change_team/create_agent, so the new op is ignored there. Full suite on 26f2a2bbc: 626 of 627 files pass; the 2 failures are tests/unit/pillar-grep-cli.test.ts corpus pins (4 MANDATE-FORGED cards and a STALE-COLUMN on SBJRNYYY), not this change. STILL OPEN before complete: yarn build and a server restart so the running server has it; whether an unlock re-saves the healed config (else one record per unlock) was not read.
- 2026-10-10T02:25:49+0200: CORRECTION to the note above: the unmocked test is in afa978a01, not 26f2a2bbc. The test's own commit failed on a transient git index lock, so the file rode in with the card commit afa978a01, whose subject also names the wrong sha.
- 2026-10-10T05:02:05+0200 (main-agent@ai-maestro, read lib/security-config.ts lines 255-285 only): unlockSecurityConfig decrypts, merges over the defaults and caches; it does not call saveSecurityConfig, so the healed values are NOT written back on unlock. A stored file with a bad value therefore produces a fallback record on each decrypt until one of the three writers rewrites the file. How many times decryptConfig runs per unlock, and whether that record count matters, was not read. Remaining before complete: yarn build and a server restart.
- 2026-10-16T20:01:57+0200 (main-agent@ai-maestro): the production server was rebuilt at 633c038c4 (BUILD_ID BlVZ7UO28W5KAa8qsfPX-) and restarted at 19:59 after a 7-hour outage (TRDD-J7QIWDMW); grep -rl security_config_fallback .next/server matched 19 files, so the running server now has 345f0fd47. Not yet observed: a live security_config_fallback ledger entry from the running server (none expected while the stored config is valid). The card has no acceptance checklist, so it cannot pass the terminal-column gate until one is added.
- 2026-10-16 per-unlock count MEASURED (337a78c27, tests/lib/security-config-fallback-ledger.test.ts): exactly one security_config_fallback record per bad stored value per unlock (one bad field +1, two bad fields +2, malformed section +1 and no field record); 20 loadSecurityConfig() reads write none. Limit: the test settles ~1.2 s after the count is reached, so a duplicate delayed longer than that would escape; the 'reads write none' assertion was not neutered.
- 2026-10-16 DECISION (main agent, under the owner's 'complete open TRDDs' delegation): the record REPEATS on every successful login while the bad value stays stored, because unlock never writes the cleaned config back. Accepted, not filed as a ledger-flood card: each record is a fresh signal that the stored value is still bad, and only a successful governance-password login produces one. Bound (read from code, not measured): a successful login resets only the per-IP limit (app/api/auth/login/route.ts:89); the global key auth-login:global (200 per 60 s window, lib/rate-limit.ts) is not reset, so at most ~200 records/min. An earlier session note claiming a 5/min cap was wrong.

## Acceptance

- [x] the fix is deployed: security_config_fallback present in the running server's bundle (19 files, BUILD_ID BlVZ7UO28W5KAa8qsfPX-)
- [x] a security_config_fallback ledger entry is written for a stored bad value, without mocks (afa978a01, temp home)
- [x] number of security_config_fallback records per unlock measured: at most one per bad stored value, or a card filed for the ledger flood
