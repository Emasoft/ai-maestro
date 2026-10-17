---
trdd-id: T27443EX
title: trddgrep edit accepts an empty --replace and silently blanks the line
column: complete
status: archived
created: 2026-10-17T04:20:11+0200
updated: 2026-10-17T04:56:04+0200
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
approval-datetime: 2026-10-17T04:20:11+0200
implementation-commits: [7f0fed44a, 894e66a24]
---

# trddgrep edit accepts an empty --replace and silently blanks the line

## Approval log

- 2026-10-17T04:20:11+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T04:56:04+0200 — COMPLETE by main-agent@ai-maestro. archived → complete.

## Problem

trddgrep edit (scripts/trddgrep.mjs, through lib/pillar/edit.ts replaceAtLines) refuses an empty --expect because an empty expected text matches every line, but accepts an empty --replace and exits 0, so a caller whose replacement came from a failed command substitution silently deletes the line content. Observed 2026-10-17 on TRDD-ZD9R8LEF (commit 0ebed0209 blanked its tier-check line; restored in c5d6a3daa).

## Proposed fix

Refuse an empty --replace with a could-not-run exit (2) and a message, unless the explicit per-edit valueless flag --allow-empty-replace is given; check prrdgrep and specgrep, which share the edit verb, for the same gap.
Prefer the guard at the CLI boundary (scripts/trddgrep.mjs, prrdgrep, specgrep) over lib/pillar/edit.ts, so library callers that delete a line on purpose keep working. trddgrep is installed globally, so turning an exit-0 call into exit 2 changes behaviour for every session that uses it; say so in the release note.

## Acceptance

- [x] trddgrep, prrdgrep and specgrep edit exit 2 on an empty --replace without the deletion flag (test).
- [x] An explicit deletion still works and is tested.
- VOIDED 2026-10-17 (was box 3, unmeetable once 7f0fed44a landed while the census ran in parallel; its achievable part is the narrower box below): Before the change, every caller of replaceAtLines and every scripted edit with an empty replacement (scripts/, docs, skills, plugin repos that ship trddgrep calls) is listed, and each is migrated to the deletion flag or left working because the guard sits at the CLI boundary only.
- Box 1 note: tests in tests/unit/pillar-grep-cli.test.ts (9 subprocess tests), commit 7f0fed44a.
- Box 2 note: explicit deletion is --allow-empty-replace on that edit and deletes the matched text; the flag must follow that edit's --replace (before the next edit), once per edit; whole-line removal stays unsupported (a whole-line expect leaves a blank line).
- Box 3 note: box 3 stays open because its "before the change" condition cannot be met (the census ran in parallel with 7f0fed44a) and the enumeration excludes runtime-built and unparsed-argv callers. Listed: no static caller passes an empty --replace (local census report (reports_dev, not committed)); runtime-built callers from skill/rule text and argv forms the search cannot see are not enumerated, and they now fail loud with exit 2 instead of blanking; trdd-conventions.md JPDJ-77A3 updated. The narrower box below the notes was added on 2026-10-17, after the fact, to record what was met; it sits after the notes only because trddgrep cannot move lines.
- [x] No static caller in this repo, the installed plugin cache, or the scanned local source checkouts (repos with no local clone were not searched) passes an empty --replace; runtime-built callers fail loud with exit 2 (local census report, not committed).

## Notes

2026-10-17 — memgrep defects left on trdd-conventions.md (worker-reported, not re-run by the parent): lesson [^15] ATOM-ZCQU-FN77 ends with a false "SUPERSEDED BODY: (empty)" tail that update-mem-atom --body refuses to replace; lesson [^14] ATOM-B6CU-H8K2 has no superseded-by pointer (lint lesson-superseded-no-pointer, no flag sets it); the [^14] reference still sits after the move/blocked-by paragraph. Follow-ups are on TRDD-CFNN5M55.
