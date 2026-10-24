---
trdd-id: D9VQWLCS
title: workgroup field and declared-scope precedence
column: todo
status: tasked
created: 2026-10-23T13:32:02+0200
updated: 2026-10-24T07:38:06+0200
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
approval-datetime: 2026-10-23T13:32:02+0200
parent-trdd: 7KY62GNB
blocked-by: []
pre-block-column: 
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ YBJCY913
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
---

# workgroup field and declared-scope precedence

## Problem

mint `--scope`/`--workgroup`; one shared scope module `$P/src/lib/pillar/scope.ts` (with the `WORKGROUP_REQUIRED_SINCE` constant, DD8); the lint renames/additions of §5.1 including `WORKGROUP-NAME-INVALID` (Q9); the SAME change in ai-maestro's server `lib/pillar` copy in the same release window, or that copy removed first (§5.5)

## Acceptance

- [ ] a fixture matrix (declared × path × absent) gives the DD8 verdicts
- [ ] each new lint has a seeded violation in every shape the corpus uses and a neuter
- [ ] the server doctor and the plugin doctor give the same SCOPE verdicts on one fixture corpus

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C5. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] the DD8 path rows include `~/.claude/projects/<slug>/design` to local, with a neuter that removes that branch (kinds.ts:432 at 8cf05ee; wherever `scopeOfDesignDir` lives after C5); the `<project>/.claude/local/design` row pins today's verdict, local, which TRDD-SQG3WBX8 later turns into a refusal (added 2026-10-23 by the supervising session; corrected 2026-10-23)
- [ ] `corpusRootFor(designDir, kind, 'local')` returns `~/.claude/projects/<slug>/design` for the as-typed project path (DD14; at 8cf05ee it returns the in-tree `.claude/local/design`, kinds.ts:368), and `new --scope local` writes there, with a neuter that restores the in-tree branch (decided 2026-10-23 by the supervising session: this card's `--scope` is the first caller that passes a scope)
- [ ] the release carrying this card is published only after TRDD-UFQUF21L's install box holds and a `ps -eo pid,lstart,command` snapshot shows every `claude` process started after that install (the same check as TRDD-7N3XAFKS); both dates are recorded here. The USER publishes, so this box records the order; nothing enforces it.

## Approval log

- 2026-10-23T13:32:02+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:28+0200 — column → blocked. ordered after its blockers per plan §7
- 2026-10-23T17:10:51+0200 — column → todo by main-agent@ai-maestro. blocker YBJCY913 is complete Cleared blocked-by (all blockers terminal).

## Notes

- 2026-10-24 — From the plugin session's e356d63 review, not verified here: the LOCAL slug is derived from the design path as typed; CLAUDE_PROJECT_DIR, which Claude Code uses for the session's own slug, is not an input. Decide in this card whether the slug writer should take it.
- 2026-10-24 — Hazard, code read at janitor 3.8.13 (on-session-start-trdd-state.py lines 192 to 228): the janitor moves an existing slug design folder in-tree, whatever it holds, unless the in-tree folder holds a TRDD or the new in-tree root would not be gitignored (_new_root_would_leak). In a project whose in-tree folder holds no TRDD (all of them once D2 runs), the slug LOCAL cards that this card's new --scope local writes would be moved in-tree at the next session start; a LOCAL index file inside that folder is moved together with it.
- 2026-10-24 — C1 TRDD-G8X0AJ8X carries its own publication-order box again, gated on TRDD-UFQUF21L's install box or on a test showing a moved index is detected stale. This card's publication-order box (acceptance, gated on TRDD-UFQUF21L's install box) is present at line 46, checked by grep on 2026-10-24, and covers the release order of the LOCAL card writes.
