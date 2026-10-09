---
trdd-id: 3CJPBPWT
title: trddgrep write primitive never parse-checks the resulting frontmatter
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

Guard the WRITE PRIMITIVE, not the call sites (lenient-reader lesson): `setFrontmatterField` (lib/trdd-store.ts:301) is the shared composer BOTH `setTrddField`'s locked path (~:1085-1115) and `editAfterMove` (promoteTrdd/approve path) call, so the parse-check lives THERE or in a helper both call — placing it only in setTrddField would leave the API path (`editTrdd` via validateTrddFieldEdits) with the same hole. The check runs the frontmatter parser the reader uses (candidateFrontmatter or the YAML loader trdd-doctor trusts) over the composed candidate and refuses (HTTP 400, matching the route's existing client-error vocabulary — review F4) when it returns null or throws, before the bytes land. Test seed is the INCIDENT SHAPE: an UNQUOTED YAML value containing ': ' (shell quoting is invisible to YAML; a double-quoted colon value parses fine and would make the refusal test vacuous — review F3).

## Acceptance

- [ ] The shared composer (setFrontmatterField or a helper both it and editAfterMove call) parse-checks the composed frontmatter before the write lands and refuses (400) an unparseable result, citing the offending line.
- [ ] Test (incident shape): an UNQUOTED value containing ': ' is REFUSED and the file byte-identical; a normal value still writes; a neuter removing the parse-check reds exactly the refusal test.
