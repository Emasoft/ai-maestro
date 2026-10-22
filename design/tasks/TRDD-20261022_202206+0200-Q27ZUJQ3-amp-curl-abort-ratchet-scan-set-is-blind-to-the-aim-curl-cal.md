---
trdd-id: Q27ZUJQ3
title: amp-curl-abort-ratchet scan set is blind to the _aim_curl call sites in the six amp-kanban scripts
column: backburner
status: tasked
created: 2026-10-22T20:22:06+0200
updated: 2026-10-22T20:33:57+0200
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
approval-datetime: 2026-10-22T20:22:06+0200
parent-trdd: ZD9R8LEF
derived: true
derived-kind: eht
---

# amp-curl-abort-ratchet scan set is blind to the _aim_curl call sites in the six amp-kanban scripts

## Problem
tests/unit/amp-curl-abort-ratchet.test.ts, test the scan set is real, fails: expected 31 to be greater than 35 (measured 2026-10-22).

## Measured cause
The scan regex at line 60 requires the assignment form VAR=$( curl. Commit 3e1dc1a3f (2026-10-17, TRDD-ZD9R8LEF) moved all API calls in the six scripts/amp-kanban-*.sh scripts to the _aim_curl wrapper, so the regex no longer matches them. That commit did not touch the ratchet test file (last touched by 38416723a). Measured with grep -rlE on assignment lines containing _aim_curl: the six amp-kanban scripts match (edit, list, create-task, get, archive, move), 12 lines in total. This is a real blind spot, not only a stale floor: a future unguarded _aim_curl assignment would pass unseen. The piped form (printf body piped to _aim_curl) is also not matched by the start-anchored regex.

## Proposed fix
Widen the regex to match (?:_aim_)?curl and the piped form, re-measure the site count through the scan itself, re-pin the floor below it, and check the new sites are all guarded with || true (fix any that are not).

## Acceptance
- [ ] regex matches _aim_curl assignments and the piped form
- [ ] floor re-measured and re-pinned from the real scan
- [ ] a seeded unguarded _aim_curl line is reported (positive control)
- [ ] tests/unit/amp-curl-abort-ratchet.test.ts passes

## Approval log

- 2026-10-22T20:22:06+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
2026-10-22 — A/B at 3e1dc1a3f^ vs 3e1dc1a3f: pre 3/3 pass / post 2 pass 1 fail (expected 31 to be greater than 35); cause: the commit rewrote the amp-kanban-*.sh curl sites to _aim_curl, which the scanner regex (=$\(\s*curl) cannot match, so the scan set fell from ~43 to 31.
