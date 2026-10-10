---
trdd-id: PN9LCNNG
title: The configurable session lifetime is stored and shown but never applied
column: complete
status: archived
created: 2026-10-07T08:31:27+0200
updated: 2026-10-10T03:25:51+0200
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
approval-datetime: 2026-10-07T08:31:27+0200
implementation-commits: [5add9f527]
---

# The configurable session lifetime is stored and shown but never applied

sessionAuth.sessionTtlDays is stored and clamped 1-90 (lib/security-config.ts), validated by PATCH /api/settings/security and shown in Settings (components/settings/SecuritySection.tsx), but lib/session-auth.ts imports nothing from the security config and fixes SESSION_LIFETIME_MS = 7 days (:34, used at :120 and :241). A user who shortens the lifetime in Settings gets no effect while the UI says it applied. Fix: read the configured value when minting and when setting the cookie Max-Age; test that a shorter setting yields a shorter expiry. Source: design/specs/credentials-and-auth-spec.md CRED-GAP-04.

## Approval log

- 2026-10-07T08:31:27+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-10T03:25:51+0200 — COMPLETE by main-agent@ai-maestro. Code read and tests green first-hand 2026-10-10 (13 of 13 across the two session test files); not rebuilt on the running server.

## Acceptance

- [x] The session lifetime is read from sessionAuth.sessionTtlDays each time a session is minted and each time the cookie is built — lib/session-auth.ts sessionLifetimeMs(), used at the mint (expires_at) and in the cookie Max-Age; read first-hand 2026-10-10.
- [x] A shorter setting yields a shorter expiry — tests/unit/session-lifetime-and-password-revocation.test.ts asserts Max-Age drops to 86400 at 1 day and that a session minted then is refused 2 days later; green 2026-10-10. No break run was repeated today, and the running server has not been rebuilt, so the live dashboard may not have this yet.
