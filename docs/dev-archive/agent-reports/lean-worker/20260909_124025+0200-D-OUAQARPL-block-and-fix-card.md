# D1/D2 run — STOPPED on post-mint verification mismatch

## D1 — mint command
```
created 8148P30S  design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md
  zone=tasks  column=todo
  git add design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md && git commit
```

## D1 — post-mint verification
- acceptance headings: 1 (expected 1)
- approval-log headings: 2 (expected 1) — MISMATCH
- unchecked boxes: 3 (expected 3)
- STATE blocks: 1 (expected 1)

## Root cause
The supplied body file already ended with an empty "## Approval log" heading
(placeholder for the section). "trddgrep new" appends its own "## Approval log"
section (containing the auto-generated mandate line) unconditionally, producing
TWO "## Approval log" headings in the minted file (lines 41 and 43) instead of one
merged section. This is a real corpus defect in the minted card, not a cosmetic
difference — a later `trddgrep append NEW "## Approval log" ...` call is ambiguous
about which heading it targets.

## Full frontmatter of the new card
```
---
trdd-id: 8148P30S
title: server-liveness heartbeat goes more than 90 s without a write while the server is alive, handing the rotator tick to the janitor
column: todo
created: 2026-09-09T12:39:54+0200
updated: 2026-09-09T12:39:54+0200
current-owner: governance-rules-session
created-by: governance-rules-session
task-type: bugfix
min-approval-requirement: none
assignee: governance-rules-session
mandate: true
mandated-by: none
approved: true
approval-judge: governance-rules-session
approval-datetime: 2026-09-09T12:39:54+0200
---
```

## Decision
Per instructions ("If a step cannot be done as written, STOP and report — never
improvise"), stopping here. D1's append step and all of D2 (which depends on citing
NEW=TRDD-8148P30S from OUAQARPL, and was to run after D1 completed cleanly) were NOT
attempted. No files under design/ were touched beyond the mint itself; OUAQARPL is
untouched.

## git status design/
```
?? design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md
```

---

# RESUMED — coordinator confirmed the duplicate heading was removed

Re-check: `grep -c '^## Approval log'` on design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md = 1 (now 1, confirmed).

## D1 — trddgrep append (Approval log)
```
8148P30S  appended to ## Approval log
  design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md
```

## D2a — reassign owner/assignee
```
OUAQARPL  assignee: governance-rules-session
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
OUAQARPL  current-owner: governance-rules-session
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
```

## D2b/c — checklist edits (trddgrep edit, batch)
```
edited tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
@@ line 43 @@
-- [ ] The 4-hour window is explained with file:line evidence
+- [ ] ~~The 4-hour window is explained with file:line evidence~~ PARTIAL (log line 2026-09-09): the 09-05 window's own daemon logs rotated out (daemon.log.1 starts 09-06 12:34) and are unrecoverable; the 09-08 recurrences are explained at the write-gap level, see TRDD-8148P30S. Stays OPEN.
@@ line 44 @@
-- [ ] The responsible side is named and the fix (or cross-repo issue) is linked
+- [ ] ~~The responsible side is named and the fix (or cross-repo issue) is linked~~ PARTIAL: side = the SERVER writer (write gap of 91 s or more while the pid was alive; the reader side is excluded by the janitor's own age lines); fix = TRDD-8148P30S, whose stage 2 may still route to the janitor. Stays OPEN until that card closes.
```

## D2d — box verification
- unchecked (- [ ]): 3 (expected 3)
- checked (- [x]): 0 (expected 0)

## D2e — trddgrep append (Approval log)
```
OUAQARPL  appended to ## Approval log
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
```

## D2f — blocked-by / unblock-when / move
```
OUAQARPL  blocked-by: [TRDD-8148P30S]
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
OUAQARPL  unblock-when: [trdd:TRDD-8148P30S]
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
OUAQARPL → column blocked
  design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
```
Frontmatter after move:
```
4:column: blocked
18:blocked-by: [TRDD-8148P30S]
19:unblock-when: [trdd:TRDD-8148P30S]
20:pre-block-column: live_auditing
```
(pre-block-column was set automatically by `trddgrep move` to live_auditing — no manual `set` was needed.)

## D2g — trddgrep validate --min-severity error
rc=1 (expected 0) — STOPPED here per instructions ("if not, paste the ERROR lines and STOP (do not fix)").
```
ERROR	BLOCKED-WITHOUT-PROBE	OUAQARPL	design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md	is parked (column blocked) with no runnable blocker probe — its blocker is a VALUE with a silent timestamp and will rot while reading as current. Add `blocker-probe: <argv>` + `blocker-holds-if: exit-0|exit-nonzero|match:<re>|not-match:<re>` (take the needle from the EMITTER's source, never from vocabulary seen elsewhere)
```

## git status design/ (final)
```
 M design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
?? design/tasks/TRDD-20260909_123954+0200-8148P30S-server-liveness-heartbeat-goes-more-than-90-s-without-a-writ.md
```
