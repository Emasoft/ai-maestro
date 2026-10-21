---
trdd-id: L528VERC
title: trddgrep has no one-step way to delete a line or a frontmatter field
column: todo
status: tasked
created: 2026-10-21T20:16:35+0200
updated: 2026-10-21T20:27:42+0200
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
REPRODUCED 2026-10-21 on a scratch corpus with no PRRD (real runs; output condensed under "Reproduction output" below — not a raw transcript): deleting a single-line frontmatter field (task-type) and a body line both WORK, in TWO separate edit invocations. First edit --at-line N --expect "<text>" --replace "" --allow-empty-replace leaves an EMPTY line; then edit --at-line N --expect-blank --replace "" --allow-empty-replace removes it. Both exit 0. Two one-invocation forms were tried and both are refused (exit 2): two edits on the same line (replaceAtLines, "would depend on application order"), and one --expect spanning two lines (STALE; the error message compares line N alone — inferred from that message, replaceAtLines not read). The janitor's observation (an empty replace leaves a blank line) is true; its conclusion (removal is impossible) is wrong, and so was the first correction here (field removal unsupported). The real defect is that no one-step delete or unset verb exists, so an agent concludes deletion is impossible. Not established: multi-line field values, other one-invocation forms, and whether validate checks task-type presence (no rule requiring it was found in lib/trdd-doctor.ts; validate on the no-PRRD scratch corpus exited 0 after the removal).

## Acceptance

- [x] reproduce and record the exact output
- [ ] design a delete form (for example an explicit delete-line flag or an unset verb), never empty replace means delete implicitly
- [ ] frontmatter stays valid after removal, tested with a recorded neuter run
- [ ] document the verb in the CLI help and in rules/aimaestro/aimaestro-pillar-cli-usage.md

## Approval log

- 2026-10-21T20:16:35+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Reproduction output (condensed from a raw capture, 2026-10-21)

- A1 (line 10): edit --at-line 10 --expect "task-type: bugfix" --replace "" --allow-empty-replace -> "edited tasks/TRDD-...-I9MRPURO-probe-card.md", hunk "@@ line 10 @@ -task-type: bugfix +" (empty line left), rc=0
- A2 (line 10): edit --at-line 10 --expect-blank --replace "" --allow-empty-replace -> "edited tasks/TRDD-...-I9MRPURO-probe-card.md", hunk "@@ line 10 @@ -" (line removed; line 10 now reads "min-approval-requirement: none"), rc=0
- B (both edits on line 10, one invocation) -> "trddgrep: could not run — replaceAtLines: two edits target line 10. Their combined result would depend on application order, which breaks determinism — issue them as separate, re-read batches.", rc=2
- C (one --expect spanning lines 10-11, replace with the line-11 text) -> "STALE trddgrep: could not run — The content of the TRDD/PRRD/SPEC file changed since your command was enqueued. Please reread the file first." with "line 10 expected to contain: task-type: bugfix\nmin-approval-requirement: none / line 10 actually reads: task-type: bugfix", rc=2, file unchanged
- D (body line 22, the same two invocations as A1 and A2) -> both "edited ... @@ line 22 @@", rc=0; the line is gone and the surrounding blank lines are kept
- Placement: this section follows the Approval log because append --create adds a new section at the end of the file. Recording it inside Problem with edit was possible and not done.
