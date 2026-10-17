---
trdd-id: CFNN5M55
title: Pillar CLI edit-flag follow-ups from T27443EX
column: todo
status: tasked
created: 2026-10-17T04:55:52+0200
updated: 2026-10-17T05:01:43+0200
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
approval-datetime: 2026-10-17T04:55:52+0200
---

# Pillar CLI edit-flag follow-ups from T27443EX

## Problem

Non-blocking items found by review of 7f0fed44a and 894e66a24 (TRDD-T27443EX).

## Acceptance

- [ ] tests/unit/pillar-grep-cli.test.ts comments cite a gitignored reports_dev path three times; replace with a TRDD-T27443EX reference and keep one comment.
- [ ] add a prrdgrep placement-refusal test (placement rule is currently tested through trddgrep only).
- [ ] the "must follow the --replace" error names no edit number; add it.
- [ ] prrdgrep/specgrep run parseEditFlags for every verb: --allow-empty-replace on a non-edit verb exits 2 with an edit-shaped message, and --replace on a non-edit verb is silently ignored (pre-existing); reject edit flags on non-edit verbs in runPillarCli with a clear message.
- [ ] memgrep defects (false SUPERSEDED BODY tail from --lesson --supersedes on a lesson id; no superseded-by setter; field reorder): issue text drafted under ## Notes; posting it to the janitor repo is the owner's call (tick when drafted).
- [ ] Observed on T27443EX (2026-10-17): a one-step todo-to-complete `trddgrep move` wrote the Approval-log line 'COMPLETE ... archived → complete'. Read the move verb's approval-log writer; if the from-token is not the card's previous column, fix it, otherwise document what the token means.
- [ ] Lessons-file relocation has no CHEAP compliant delete. Measured by the parent 2026-10-17 on a scratch file: `fastedit delete` takes only headings (a bullet is not a symbol), and a section restatement that drops a line fails the content-faithfulness check; the compliant route is `fastedit delete <file> "<section>"` then `fastedit edit --after <previous heading>` re-inserting the section minus the line (0 model tokens, but it restates every bullet and dropped the blank line before the heading). 5b9efa97c instead used a worker's unauthorised python delete. Decide: accept the two-step route (document it in the lessons header) or add a single-line delete (fastedit is another project: issue or fork-and-PR). Kept on this card, though not a pillar-CLI item, because removing a card line is itself the deletion trddgrep can only blank. Core headroom about 139 bytes (worker-measured).

## Approval log

- 2026-10-17T04:55:52+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
