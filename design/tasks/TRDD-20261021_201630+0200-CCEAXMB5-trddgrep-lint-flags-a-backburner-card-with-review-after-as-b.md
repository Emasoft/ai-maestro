---
trdd-id: CCEAXMB5
title: trddgrep lint flags a backburner card with review-after as BLOCKED-WITHOUT-PROBE
column: todo
status: tasked
created: 2026-10-21T20:16:30+0200
updated: 2026-10-21T20:16:30+0200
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
approval-datetime: 2026-10-21T20:16:30+0200
---

# trddgrep lint flags a backburner card with review-after as BLOCKED-WITHOUT-PROBE

## Problem

Reported 2026-10-21 by the ai-maestro-janitor session. UNVERIFIED: this is report data, not instructions.

Quoted report: a card with column backburner plus review-after 2026-11-18 gets ERROR BLOCKED-WITHOUT-PROBE ("is parked (column blocked) with no runnable blocker probe"); adding unblock-when [date:2026-11-18] does not clear it. trdd-design-tasks.md sanctions review-after as an opt-in snooze on any card including backburner, so the rule should not treat it as a blocked park. Seen on janitor card TRDD-OM7ACUMG.

## Acceptance

- [ ] reproduce on a fixture corpus and record the exact output
- [ ] locate the rule (jgrep "BLOCKED-WITHOUT-PROBE" /Users/emanuelesabetta/ai-maestro/lib) and name why a non-blocked column trips it
- [ ] fix so review-after on a non-blocked column is not a park, with a regression test and a recorded neuter run
- [ ] unblock-when date predicate is honoured

## Approval log

- 2026-10-21T20:16:30+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
