---
trdd-id: 3CJPBPWT
title: trddgrep set write path never parse-checks the resulting frontmatter
column: backburner
status: tasked
created: 2026-10-09T05:39:09+0200
updated: 2026-10-09T05:39:49+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-09T05:39:09+0200
---

# trddgrep set write path never parse-checks the resulting frontmatter

## Approval log

- 2026-10-09T05:39:09+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

Found by the 2026-10-09 payment round (review P4): `trddgrep set` accepted a blocker-probe value containing single-quoted paths with colons, which made the card's frontmatter UNPARSEABLE (2 UNPARSEABLE errors) — the write gate polices seven field predicates (lib/trdd-store.ts introducedViolations) but never parse-checks the RESULTING frontmatter, so a writer can park a card in an unreadable state that only `validate` notices afterward. Measured: set → UNPARSEABLE at validate; no refusal at write time.

## Proposed fix

In `setTrddField` (lib/trdd-store.ts, the locked write path at ~:1085-1115), after composing `content`, run the same frontmatter parser the reader uses (candidateFrontmatter or the YAML loader trdd-doctor trusts) over the candidate and refuse with 422 when it returns null or throws — the lenient-reader lesson (a reader that returns [] on an unparseable file) applied at the WRITE side, before the bytes land. Add one test: set a field to a value containing ': ' inside quotes → refused, file unchanged.

## Acceptance

- [ ] setTrddField parse-checks the composed content before atomicWriteSync and refuses (422) an unparseable result, citing the offending line.
- [ ] Test: a value with a quoted colon-bearing path is REFUSED and the file byte-identical; a normal value still writes; a neuter removing the parse-check reds exactly the refusal test.
