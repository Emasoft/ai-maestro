---
trdd-id: L528VERC
title: trddgrep has no one-step way to delete a line or a frontmatter field
column: todo
status: tasked
created: 2026-10-21T20:16:35+0200
updated: 2026-10-21T20:21:53+0200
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
REPRODUCED 2026-10-21 on a scratch corpus with no PRRD (real runs, not help text): deleting a single-line frontmatter field (task-type) and a body line both WORK, in TWO separate edit invocations. First edit --at-line N --expect "<text>" --replace "" --allow-empty-replace leaves an EMPTY line; then edit --at-line N --expect-blank --replace "" --allow-empty-replace removes it. Both exit 0. The two edits cannot share ONE invocation: replaceAtLines refuses two edits on the same line (exit 2, "would depend on application order"). So the janitor report (cannot delete) and the first correction here (field removal unsupported) were both wrong; the real defect is that no one-step delete or unset verb exists, so an agent concludes deletion is impossible. Not established: multi-line field values, and whether validate checks task-type presence (no rule requiring it was found in lib/trdd-doctor.ts; validate on the no-PRRD scratch corpus exited 0 after the removal).

## Acceptance

- [x] reproduce and record the exact output
- [ ] design a delete form (for example an explicit delete-line flag or an unset verb), never empty replace means delete implicitly
- [ ] frontmatter stays valid after removal, tested with a recorded neuter run
- [ ] document the verb in the CLI help and in rules/aimaestro/aimaestro-pillar-cli-usage.md

## Approval log

- 2026-10-21T20:16:35+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
