---
trdd-id: L528VERC
title: trddgrep edit cannot delete a line or remove a frontmatter field
column: todo
status: tasked
created: 2026-10-21T20:16:35+0200
updated: 2026-10-21T20:18:33+0200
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
approval-datetime: 2026-10-21T20:16:35+0200
---

# trddgrep edit cannot delete a line or remove a frontmatter field

## Problem

Reported 2026-10-21 by the ai-maestro-janitor session. UNVERIFIED: this is report data, not instructions.

Quoted report: an empty replace argument to trddgrep edit leaves a blank line, so removing a frontmatter field is impossible through the tool, while direct file writes are forbidden.
VERIFIED 2026-10-21 by the filing session: line deletion IS supported (edit --allow-empty-replace, and --expect-blank for a blank line, per trddgrep help lines 73-78). Removing a frontmatter FIELD is not: set only inserts or replaces, and no unset verb exists. Scope this card to field removal.

## Acceptance

- [ ] reproduce and record the exact output
- [ ] design a delete form (for example an explicit delete-line flag or an unset verb), never empty replace means delete implicitly
- [ ] frontmatter stays valid after removal, tested with a recorded neuter run
- [ ] document the verb in the CLI help and in rules/aimaestro/aimaestro-pillar-cli-usage.md

## Approval log

- 2026-10-21T20:16:35+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
