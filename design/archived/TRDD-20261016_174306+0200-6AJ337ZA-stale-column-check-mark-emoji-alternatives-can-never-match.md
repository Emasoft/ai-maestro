---
trdd-id: 6AJ337ZA
title: STALE-COLUMN check-mark emoji alternatives can never match
column: complete
status: archived
created: 2026-10-16T17:43:06+0200
updated: 2026-10-16T19:24:33+0200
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
approval-datetime: 2026-10-16T17:43:06+0200
implementation-commits: [3e7e2749a]
---

# STALE-COLUMN check-mark emoji alternatives can never match



## Problem
In lib/trdd-doctor.ts the STALE-COLUMN rule decides that an open card's STATE "reads as finished" with STATE_READS_DONE. Since TRDD-4PDRRODA (076bf6a0a) it is two regexes: a case-sensitive \bRESOLVED\b, and a case-insensitive group containing the alternatives ✅\s*(DONE|COMPLETE|SHIPPED). That group starts with \b, and \b before a non-word character such as ✅ requires a word character immediately before it. So "✅ DONE" at the start of a line or after a space never matches: the emoji alternatives are dead and have never fired. This predates TRDD-4PDRRODA (the old single regex had the same leading \b).
## Proposed fix
SUPERSEDED by the delete decision (see Notes): Drop the left anchor for the emoji alternatives: ✅\s*(DONE|COMPLETE|SHIPPED)\b inside the case-insensitive regex (✅ is itself a distinctive marker, so it needs no boundary before it; an anchor such as (?:^|\s) would still miss markdown-wrapped forms like **✅ DONE** or (✅ DONE), and without the m flag ^ means start of the window, not of a line). Keep EXECUTION COMPLETE and DEPLOYED + LIVE-VERIFIED with their \b. Keep STATE_READS_DONE the single owner.
## Verification
SUPERSEDED by the delete decision (see Notes): Unit tests in tests/unit/trdd-doctor.test.ts next to the TRDD-4PDRRODA tests: "✅ DONE" at line start and after a space in an open card's STATE now warns. Also pin a markdown-wrapped form: **✅ DONE** in an open card STATE warns. A neuter (restore the leading \b) reds them. Because this ENABLES a warning that has never fired, run trddgrep validate before and after and record every STALE-COLUMN finding that appears; each new one must be checked by hand (a card genuinely finished but left open, or a false positive).
## Notes
Found while implementing TRDD-4PDRRODA; recorded as its own card because 4PDRRODA is complete (frozen) and this change shifts findings corpus-wide. Residual false-positive surface after 4PDRRODA, for context: uppercase RESOLVED used in prose (e.g. a quoted enum value) inside an open card's STATE window still warns. Tier none because STALE-COLUMN is WARN-only and blocks nothing.
- Dropping the anchor opens a false-positive class: STATE blocks often list finished sub-steps with a check mark (e.g. a per-item ✅ Done inside a still-open card), and prose quoting the marker itself would fire too. Alternative fix: DELETE the emoji alternatives — they have never fired, so nothing depends on them, and reviving them may add more noise than signal. Let the corpus delta decide between reviving and removing them.
- DECISION (coordinator, supersedes the revive plan): DELETE the ✅ alternatives from STATE_DONE_ANYCASE; do not revive. Evidence: open cards use ✅ as per-item sub-step markers (HW72YBZE and MN0Q1IAx in human_review mark a table row and a section; H18PO5Y in todo reads "✅ P0 LANDED"); finished cards close with a broad vocabulary (IMPLEMENTED, CONFIRMED, COMPLETED, SIGNED OFF, DECIDED, ROUTE CHOSEN); DONE/COMPLETE/SHIPPED match only ~3 of ~17 ✅ lines on terminal cards (approximate scan, 1200-char STATE window), so reviving adds a false-positive-shaped rule at low recall. Deleting changes no behaviour because they never matched. Acceptance box 1 (revive) is SUPERSEDED by this delete decision: struck through and ticked as superseded.
- Neuter (re-adding unanchored |✅\s*(DONE|COMPLETE|SHIPPED)): red = "STALE-COLUMN — ✅ DONE at line start in an open card STATE does not warn" and "STALE-COLUMN — - step 2 ✅ Done sub-step in an open card STATE does not warn"; restored, file green 148/148. Positive control for the surviving alternatives is the existing lowercase "execution complete" test.
- trddgrep validate before/after: STALE-COLUMN lines identical (one pre-existing: SBJRNYYY, column planned); tsc and eslint clean.
- Judgement, not observation: no open card was ever seen carrying ✅ DONE/COMPLETE/SHIPPED (n=0); the delete rests on the vocabulary evidence that open cards use ✅ for sub-steps.
## Acceptance
- [x] ~~"✅ DONE" (line start and after a space) in an open card STATE triggers STALE-COLUMN~~ — SUPERSEDED: delete chosen (see Notes); "✅ DONE" in an open card STATE is now pinned NOT to warn
- [x] neuter run recorded
- [x] corpus before/after STALE-COLUMN delta recorded, each new finding checked by hand

## Approval log

- 2026-10-16T17:43:06+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-16T19:24:33+0200 — COMPLETE by main-agent@ai-maestro. fix landed in 3e7e2749a; all acceptance boxes checked; delete decision recorded in Notes.
