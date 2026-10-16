---
trdd-id: F62H60AV
title: Write the cleaned security config back on unlock so a bad stored value is recorded once
column: proposal
status: proposed
created: 2026-10-16T20:32:37+0200
updated: 2026-10-16T20:37:52+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: user
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
approved: false
---

# Write the cleaned security config back on unlock so a bad stored value is recorded once

## Problem

unlockSecurityConfig (lib/security-config.ts) decrypts the stored config, drops bad values, merges over DEFAULTS and caches the result, but never writes the cleaned config back. So a stored bad value writes one security_config_fallback ledger record on EVERY unlock until something rewrites the file. TRDD-ADM0CHTJ measured this (test commit 337a78c27: exactly one record per bad stored value per unlock, none on reads) and its closing note accepted the repetition. This card keeps the rejected alternative, so the decision can be reversed without reopening a frozen card.

## Corrections to the closed TRDD-ADM0CHTJ (archived cards are immutable, so they are recorded here)

- Its DECISION note says "at most ~200 records/min". That bound is PER BAD VALUE: records are one per bad value per unlock, so N bad values give about 200 x N per minute. It is also only read from code: app/api/auth/login/route.ts:89 resets the per-IP key on success and the global key auth-login:global (200 per 60 s) is not reset there. Nobody checked that nothing else resets the global key, and the limiter is in-memory, so it restarts with the server.
- "Only a successful governance-password login produces one" is partly inferred. What is read: decrypt fails before clampConfig on a wrong password, and the only caller found by grep (lib, services, app, server.mjs) is route.ts:98. What is not read: where line 98 sits relative to the route's own password check. Accurate wording: a password that decrypts the config.
- Its 2026-10-16T20:01:57 note says the card has no acceptance checklist. That became false when the checklist was added the same day.
- Its approval-log line says the closing work was "reviewed". Only the test commit had been reviewed at that point; the closing commit was reviewed afterwards.
- Follow-up, read 2026-10-16 (route.ts:70-99): the unlock call sits after verifyPassword succeeds and is skipped on the dev-token branch, so in the Next.js login route a fallback record is produced only by a successful governance-password login. Still unread: the headless router's login path, whether the config is always encrypted with the governance password, and the default-key decrypt path the WebAuthn route's comment mentions.

## Proposed fix (owner decides whether to build it)

Write the cleaned config back once on unlock (saveSecurityConfig with the unlocking password) when clampConfig dropped anything, so the fallback is recorded once and the stored file is repaired. Risk to weigh: the unlock path then writes the encrypted file, and a write failure there must not lock the owner out.

## Approval log

## Risks the build must handle

- CACHE TRAP (the serious one): saveSecurityConfig ends with _cached = config. Saving the cleaned-but-unmerged config replaces the merged cache with one missing every default the file lacks, so a dropped sessionTtlDays reads as undefined and the session lifetime becomes NaN again — the original ADM0CHTJ bug, reintroduced by the repair. Saving the merged cache instead freezes today's DEFAULTS into the file. The design must state what is written and what is re-cached.
- CONCURRENT WRITES: READ — saveSecurityConfig (writeFileSync then renameSync) and unlockSecurityConfig touch the config file synchronously, so two logins in one process cannot interleave on it (unlock's recordFallback is async but writes the ledger, not the config). INFERRED — a read-modify-write race with PATCH /api/settings/security if that route awaits between load and save (route not opened), or a second process sharing the file; either could overwrite a just-saved owner change with a stale copy.
- FORENSIC LOSS: the ledger records the key name, never the value; overwriting the stored bad value erases the only evidence of what the tampered value was. A deliberate trade-off for the owner.
- SILENT RIDE-ALONG: clampConfig also clamps out-of-range numbers and coerces enforceAidAssociation to a strict boolean without recording either; a write-back persists those too. The trigger must be 'a fallback was recorded', kept separate from those silent changes.
- SCOPE GAP: the caller search covered lib, services, app and server.mjs only; whether the headless router reimplements login and also calls unlockSecurityConfig is unverified.
- LOCKOUT / SILENT FAILURE: READ (app/api/auth/login/route.ts:94-99) — unlockSecurityConfig runs only after verifyPassword succeeds and the route ignores its return value, so any failure inside unlock is invisible to the login: the owner is logged in regardless. INFERRED (depends on where the write-back sits) — saveSecurityConfig(config, password) caches the password before writing, so a failed write leaves the config unlocked but possibly with an empty cache (loadSecurityConfig then returns DEFAULTS instead of the stored settings) until the next unlock. The design must surface the failure.
- WHY min-approval user: the objective D3 floor for this in-scope code is none; it is deliberately raised to user because approving it reverses a decision the main agent made under delegation on a security card. Not a misclassification.
