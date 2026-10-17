---
trdd-id: T27443EX
title: trddgrep edit accepts an empty --replace and silently blanks the line
column: todo
status: tasked
created: 2026-10-17T04:20:11+0200
updated: 2026-10-17T04:21:27+0200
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
---

# trddgrep edit accepts an empty --replace and silently blanks the line

## Approval log

- 2026-10-17T04:20:11+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

trddgrep edit (scripts/trddgrep.mjs, through lib/pillar/edit.ts replaceAtLines) refuses an empty --expect because an empty expected text matches every line, but accepts an empty --replace and exits 0, so a caller whose replacement came from a failed command substitution silently deletes the line content. Observed 2026-10-17 on TRDD-ZD9R8LEF (commit 0ebed0209 blanked its tier-check line; restored in c5d6a3daa).

## Proposed fix

Refuse an empty --replace with a could-not-run exit (2) and a message, unless an explicit deletion flag (e.g. --delete-line) is given; check prrdgrep and specgrep, which share the edit verb, for the same gap.
Prefer the guard at the CLI boundary (scripts/trddgrep.mjs, prrdgrep, specgrep) over lib/pillar/edit.ts, so library callers that delete a line on purpose keep working. trddgrep is installed globally, so turning an exit-0 call into exit 2 changes behaviour for every session that uses it; say so in the release note.

## Acceptance

- [ ] trddgrep, prrdgrep and specgrep edit exit 2 on an empty --replace without the deletion flag (test).
- [ ] An explicit deletion still works and is tested.
- [ ] Before the change, every caller of replaceAtLines and every scripted edit with an empty replacement (scripts/, docs, skills, plugin repos that ship trddgrep calls) is listed, and each is migrated to the deletion flag or left working because the guard sits at the CLI boundary only.
