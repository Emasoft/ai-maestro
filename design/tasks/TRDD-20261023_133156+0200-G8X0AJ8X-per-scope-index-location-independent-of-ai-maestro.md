---
trdd-id: G8X0AJ8X
title: Per-scope index location independent of ai-maestro
column: dev
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-24T12:50:21+0200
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

pillarIndexDirFor; drop the two rungs and both overrides (DD4); ignore the PROJECT index through design/.gitignore; unwritable → warn + walk; re-point the 4 callers; index-verify --all over the registry. Each scope keeps its index as one file inside that scope's design folder, except that the USER index lives in ~/.claude/3-pillars/design/, a folder the USER picked as the index home even when it holds no cards (USER directive of 2026-10-24T05:58:04+0200, relayed verbatim by the plugin session; it supersedes the 13:53:59Z answer and the PROJECT half of the 13:45:42Z answer. For the USER scope the USER wrote ~/.claude/three_pillars_system/ or whatever was already in use; design/.gitignore and ~/.claude/3-pillars/design are options the plugin session offered, which the USER picked at 06:00:18+0200): local_scope_index_3ps.db in ~/.claude/projects/<slug>/design/, project_scope_index_3ps.db in <project>/design/, user_scope_index_3ps.db in ~/.claude/3-pillars/design/. The LOCAL slug input is the AS-TYPED path of the directory holding design/ (findDesignRoot's lexical result, never realpath) or CLAUDE_PROJECT_DIR as typed, NEVER process.cwd(), which from a subdirectory yields a slug that does not exist (revision plan DD14). A worktree session slugs the worktree path, the same quirk as Claude Code memory; noted, not fixed here.

## Acceptance

- [ ] fixture: the PROJECT index is the file project_scope_index_3ps.db in the project's design folder, and the test names the verb that creates it; the tool writes the exact line project_scope_index_3ps.db* into design/.gitignore (that one line covers the -wal, -shm and -journal files), shown by git check-ignore -v on the index path and on those three sidecar paths, while git check-ignore reports a card .md in the same folder not ignored; the tool creates design/.gitignore when it is absent; an existing design/.gitignore keeps every line it had; a second run leaves design/.gitignore byte-identical; fail-closed: before writing the index the tool checks with git check-ignore that the index path is ignored, and if it is not, it warns and walks the corpus (the same fallback as DD4)
- [ ] the USER index is the file user_scope_index_3ps.db in ~/.claude/3-pillars/design/ under a redirected HOME, a folder the tool may create for that one purpose (a named exception to the no-create box below, label DESIGN: the USER picked it as the index home); this also holds when the USER cards live in the janitor's data design folder (the second branch of userDesignRoot at 3-pillars-tasks-management@f8f64ff), which then puts the USER cards and the USER index in different folders
- [ ] after trddgrep validate, a read verb (show), a write verb (set) and index-verify --all, run under a redirected HOME, nothing exists under ~/.aimaestro or ~/.cache and no pillar-index folder exists in any scope; positive control in the same run: the USER index file of the USER box and the LOCAL index file of the LOCAL box appear under the redirected HOME, so the redirect took effect
- [ ] a neuter (restore the `~/.aimaestro` rung) reddens a test named for it

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C1. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] the LOCAL index is the file local_scope_index_3ps.db in the slug's design folder, ~/.claude/projects/<slug>/design/, under a redirected HOME
- [ ] a scope whose design folder does not exist gets no index file: the tool never creates a design folder just to hold an index, except the USER folder named in the USER box above, and the verbs walk the corpus instead; a test runs the read verbs show and validate and the verb index-verify --all for a LOCAL scope with no slug design folder and finds no such folder afterwards; the verb new --scope local is excluded, because creating that folder is C5's act (TRDD-D9VQWLCS), and the verb set is excluded, because it has no LOCAL card to act on
- [ ] the LOCAL slug equals the LOCAL wikimem slug for the same session: one shared derivation, tested from a session opened via `~/Code` and from one opened via `/Volumes`
Note: once the no-create box above is met, the LOCAL index file can appear only in a slug design folder that already exists; until then the current code creates the slug folder on any index open (approval-log note (b) below). At janitor 3.8.13 _migrate_local_design (on-session-start-trdd-state.py lines 192 to 228) moves an existing slug design folder in-tree, index or not, unless the in-tree folder holds a TRDD or the new in-tree root would not be gitignored (_new_root_would_leak; in ai-maestro that second condition does not fire only because the root .gitignore line 205 ignores .claude/local/); writing LOCAL cards into the slug folder is C5's act, and TRDD-D9VQWLCS carries a publication-order box gated on TRDD-UFQUF21L's install box (line 46 of that card, checked 2026-10-24). Obligation, not tracked by any box: in ai-maestro the generated design/.gitignore stays untracked until the supervising session commits it by name; committing it is the project owner's act and cannot fail a test.
- [ ] publication order: the plugin release that moves the indexes into the scope design folders is not installed on any host until either TRDD-UFQUF21L's install box holds, or a test shows that an index moved together with a slug design folder (including across filesystems) is detected stale and rebuilt instead of being opened from the new location as is; the date and the evidence are recorded here
- [ ] hazard: a design folder that holds only an index file (the USER case, ~/.claude/3-pillars/design/) is not registered by the first-sight registration of C2; the test and its neuter are on the C2 card TRDD-3Z8RW9PB (plan 0.2.12, C2 row)

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-24T05:46:02+0200 — column → dev. plugin commit 7cb3c7f landed; LOCAL branch on hold, follow-ups open

## Implementation log

- 2026-10-24 — Verified first-hand on a git archive copy of 3-pillars-tasks-management@7cb3c7f (report reports/7KY62GNB/20261024_054213+0200-c1-7cb3c7f-verify.md, gitignored): the PROJECT and USER index locations, the nested ignore file, the removal of the index-dir env vars and the LOCAL throw are as described; npm run typecheck passes against its fixed 27-error baseline with no error in a pillar file. Still open: the kinds.ts docstring still calls the in-tree local design folder LOCAL; the DD4 unwritable-index-dir warning is untested; the LOCAL index branch is on hold; npm test, the Node selection and the fresh-clone binding are tracked on TRDD-2WMZFP1T and are not C1 acceptance boxes; a C1 box can be proven by a test run on any tree whose better-sqlite3 binding was built for the picked Node, and on a fresh copy that first needs TRDD-2WMZFP1T box 3. The acceptance boxes stay open; see the 849a661 and e356d63 entries below.
- 2026-10-24 — 3-pillars-tasks-management@849a661 (C1 review follow-ups) and @e356d63 (LOCAL index beside the LOCAL cards) checked on git archive copies (reports/7KY62GNB/20261024_054801+0200-verify-849a661.md and reports/7KY62GNB/20261024_055306+0200-verify-e356d63.md, gitignored). Verified in the source at e356d63: the LOCAL index of a slug-layout corpus is ~/.claude/projects/<slug>/pillar-index (superseded since: the USER has directed, in words the plugin session relayed verbatim, that each scope keep its index as one file inside that scope's design folder, named local_scope_index_3ps.db, project_scope_index_3ps.db or user_scope_index_3ps.db; neither the code nor this card's boxes say so yet); the slug is the as-typed path with every character outside A-Z, a-z and 0-9 replaced by a dash, consistent with the slug folders on disk, where dots appear as dashes and no slug contains an underscore; the unconditional LOCAL throw is gone (an error remains only when neither spelling shows a LOCAL layout); the in-tree layout keeps working until TRDD-SQG3WBX8; the kinds.ts docstring is fixed; a test covers the DD4 unwritable-index-dir fallback for trddgrep, and the 849a661 check found that test asserting the warning prints once. Typecheck and build exit 0 on Node 22; the e356d63 diff carries no literal home path.
- 2026-10-24 — Not yet met at e356d63. No box is proven yet by a test run this session checked: a fresh git archive copy installed with ignore-scripts=true has no better-sqlite3 binding and npm test passes 7 of 15 (TRDD-2WMZFP1T box 3); the plugin session's 15 of 15 ran on its own tree, whose binding came from a hand run of better-sqlite3's install script outside the USER-consented path. Box 4 (the neuter) has not been run. Box 6 is not met: the test re-derives the slug rule and asserts that two spellings give two different slug folders, but nothing ties the slug to the folder Claude Code itself creates for a session, and no test opens a session through both spellings. C1 stays in dev; the plugin session proposed testing.
- 2026-10-24 — Plugin-session review notes on e356d63 kept here: (a) when a symlink hides the LOCAL layout from the as-typed path, the slug falls back to the realpath spelling, so the commit message's never-realpath claim is too strong; (b) opening an index under any spelling creates its slug folder, including one Claude Code never creates for a session; (c) the tests re-derive the slug regex instead of asserting it equals the session's wikimem slug (box 6). In this session's reading, the commit message's claim that the realpath slug names a folder Claude Code never creates should read: the realpath slug may differ from the session's own slug. Still unchecked: that trddgrep resolves the design path lexically on the walk-up path.
- 2026-10-24 — At 3-pillars-tasks-management@f8f64ff (reports/7KY62GNB/20261024_060652+0200-verify-f8f64ff.md, gitignored) the 8 tests in tests/index-location.test.mjs pass under node --test tests/*.test.mjs with a copied better-sqlite3 binding, but they assert the pillar-index layout that the USER directive supersedes; no test of the per-scope file layout exists yet, so no box is met.
- 2026-10-24 — Plan 0.2.9 (ai-maestro commit 1253b851a) withdrew the walk-up half of the hazard box (DD3), because a walk-up skip could resolve an ancestor's corpus and blocked trddgrep new in a specs-only design folder (review r5 H3). Under the plan the corpus test gates the index build and the C2 registration only, never the corpus-root resolver, so the walk-up resolves a folder that fails the corpus test. The box keeps the registration half; its test and neuter are box 4 of TRDD-3Z8RW9PB.
- 2026-10-24 — The hazard box now cites plan 0.2.10, whose C2 row carries the index-only case (ai-maestro commit b8a5eb47d).
- 2026-10-24 — Hazard box now cites plan 0.2.12 (ai-maestro commit cbc3b92a5), whose C2 row adds a positive control holding a card at the USER index home in each arm, because once this card lands both arms are user scope (reviews of f03f0123e and 79b1bd392).
