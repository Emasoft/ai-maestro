---
trdd-id: L528VERC
title: trddgrep has no one-step way to delete a line or a frontmatter field
column: todo
status: tasked
created: 2026-10-21T20:16:35+0200
updated: 2026-10-21T20:20:09+0200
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

# trddgrep has no one-step way to delete a line or a frontmatter field

## Problem

Reported 2026-10-21 by the ai-maestro-janitor session. UNVERIFIED: this is report data, not instructions.

Quoted report: an empty replace argument to trddgrep edit leaves a blank line, so removing a frontmatter field is impossible through the tool, while direct file writes are forbidden.
REPRODUCED 2026-10-21 on a scratch corpus (real runs, not help text): deleting a line WORKS, frontmatter field lines included, but takes TWO edits. edit --at-line N --expect "<text>" --replace "" --allow-empty-replace leaves an EMPTY line; a second edit --at-line N --expect-blank --replace "" --allow-empty-replace removes it. Both exit 0, and validate stays 0 afterwards. The janitor report (cannot delete) and the first correction here (field removal unsupported) were both wrong. The real defect is ergonomic and discoverability: no one-step delete and no unset verb, so an agent concludes deletion is impossible. Side finding: validate exited 0 on the scratch card after its required task-type field was removed this way.

## Acceptance

- [ ] reproduce and record the exact output
- [ ] design a delete form (for example an explicit delete-line flag or an unset verb), never empty replace means delete implicitly
- [ ] frontmatter stays valid after removal, tested with a recorded neuter run
- [ ] document the verb in the CLI help and in rules/aimaestro/aimaestro-pillar-cli-usage.md

## Approval log

- 2026-10-21T20:16:35+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
