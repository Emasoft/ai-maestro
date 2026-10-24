---
trdd-id: G8X0AJ8X
title: Per-scope index location independent of ai-maestro
column: dev
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-24T06:31:44+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T13:31:56+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
implementation-commits: [3-pillars-tasks-management@7cb3c7f9a01f80d1b42485f7c0b460ac6deecd1f, 3-pillars-tasks-management@849a661cf8c25303017d994a2d6fb74fe37a425c, 3-pillars-tasks-management@e356d6365537d051aa5cb97d23590553a796dd0e]
---

# Per-scope index location independent of ai-maestro

## Problem

pillarIndexDirFor; drop the two rungs and both overrides (DD4); nested `*` gitignore; unwritable → warn + walk; re-point the 4 callers; `index-verify --all` over the registry. The LOCAL index goes in `~/.claude/projects/<slug>/pillar-index/` (USER answer 13:53:59Z). The LOCAL slug input is the AS-TYPED path of the directory holding design/ (findDesignRoot's lexical result, never realpath) or CLAUDE_PROJECT_DIR as typed, NEVER process.cwd(), which from a subdirectory yields a slug that does not exist (revision plan DD14). A worktree session slugs the worktree path, the same quirk as Claude Code memory; noted, not fixed here.

## Acceptance

- [ ] fixture: the PROJECT index lands in `.claude/local/pillar-index/` and `git status --porcelain --ignored` shows it ignored
- [ ] the USER index lands in `~/.claude/3-pillars/pillar-index/` under a redirected HOME
- [ ] nothing is created under `~/.aimaestro` or `~/.cache`
- [ ] a neuter (restore the `~/.aimaestro` rung) reddens a test named for it

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C1. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] the LOCAL index lands in `~/.claude/projects/<slug>/pillar-index/` under a redirected HOME
- [ ] the LOCAL slug equals the LOCAL wikimem slug for the same session: one shared derivation, tested from a session opened via `~/Code` and from one opened via `/Volumes`

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-24T05:46:02+0200 — column → dev. plugin commit 7cb3c7f landed; LOCAL branch on hold, follow-ups open

## Implementation log

- 2026-10-24 — Verified first-hand on a git archive copy of 3-pillars-tasks-management@7cb3c7f (report reports/7KY62GNB/20261024_054213+0200-c1-7cb3c7f-verify.md, gitignored): the PROJECT and USER index locations, the nested ignore file, the removal of the index-dir env vars and the LOCAL throw are as described; npm run typecheck passes against its fixed 27-error baseline with no error in a pillar file. Still open: the kinds.ts docstring still calls the in-tree local design folder LOCAL; the DD4 unwritable-index-dir warning is untested; the LOCAL index branch is on hold; npm test, the Node selection and the fresh-clone binding are tracked on TRDD-2WMZFP1T and are not C1 acceptance boxes; a C1 box can be proven by a test run on any tree whose better-sqlite3 binding was built for the picked Node, and on a fresh copy that first needs TRDD-2WMZFP1T box 3. The acceptance boxes stay open; see the 849a661 and e356d63 entries below.
- 2026-10-24 — 3-pillars-tasks-management@849a661 (C1 review follow-ups) and @e356d63 (LOCAL index beside the LOCAL cards) checked on git archive copies (reports/7KY62GNB/20261024_054801+0200-verify-849a661.md and reports/7KY62GNB/20261024_055306+0200-verify-e356d63.md, gitignored). Verified in the source at e356d63: the LOCAL index of a slug-layout corpus is ~/.claude/projects/<slug>/pillar-index (superseded since: the USER has directed, in words the plugin session relayed verbatim, that each scope keep its index as one file inside that scope's design folder, named local_scope_index_3ps.db, project_scope_index_3ps.db or user_scope_index_3ps.db; neither the code nor this card's boxes say so yet); the slug is the as-typed path with every character outside A-Z, a-z and 0-9 replaced by a dash, consistent with the slug folders on disk, where dots appear as dashes and no slug contains an underscore; the unconditional LOCAL throw is gone (an error remains only when neither spelling shows a LOCAL layout); the in-tree layout keeps working until TRDD-SQG3WBX8; the kinds.ts docstring is fixed; a test covers the DD4 unwritable-index-dir fallback for trddgrep, and the 849a661 check found that test asserting the warning prints once. Typecheck and build exit 0 on Node 22; the e356d63 diff carries no literal home path.
- 2026-10-24 — Not yet met at e356d63. No box is proven yet by a test run this session checked: a fresh git archive copy installed with ignore-scripts=true has no better-sqlite3 binding and npm test passes 7 of 15 (TRDD-2WMZFP1T box 3); the plugin session's 15 of 15 ran on its own tree, whose binding came from a hand run of better-sqlite3's install script outside the USER-consented path. Box 4 (the neuter) has not been run. Box 6 is not met: the test re-derives the slug rule and asserts that two spellings give two different slug folders, but nothing ties the slug to the folder Claude Code itself creates for a session, and no test opens a session through both spellings. C1 stays in dev; the plugin session proposed testing.
- 2026-10-24 — Plugin-session review notes on e356d63 kept here: (a) when a symlink hides the LOCAL layout from the as-typed path, the slug falls back to the realpath spelling, so the commit message's never-realpath claim is too strong; (b) opening an index under any spelling creates its slug folder, including one Claude Code never creates for a session; (c) the tests re-derive the slug regex instead of asserting it equals the session's wikimem slug (box 6). In this session's reading, the commit message's claim that the realpath slug names a folder Claude Code never creates should read: the realpath slug may differ from the session's own slug. Still unchecked: that trddgrep resolves the design path lexically on the walk-up path.
