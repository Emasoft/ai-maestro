---
trdd-id: SQG3WBX8
title: Stop inferring LOCAL scope from an in-tree .claude/local path after the migration
column: blocked
status: tasked
created: 2026-10-23T17:07:55+0200
updated: 2026-10-24T07:38:06+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: refactor
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T17:07:55+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
blocked-by: [7N3XAFKS, UFQUF21L]
unblock-when: [trdd:7N3XAFKS terminal, trdd:UFQUF21L terminal]
blocker-probe: sh -c 'for id in 7N3XAFKS UFQUF21L; do f=$(find design -iname "*${id}*.md" 2>/dev/null | head -1); c=$(grep -m1 -h "^column:" "$f" 2>/dev/null); echo "$id $c"; done | grep -qviE "column:[[:space:]](published|complete|live)$" && echo NOT-ALL-DONE || echo ALL-DONE'
blocker-holds-if: not-match:^ALL-DONE$
pre-block-column: todo
---

# Stop inferring LOCAL scope from an in-tree .claude/local path after the migration

## Problem

Half 2 of C4 (TRDD-YBJCY913) box 3: the plugin's scopeOfDesignDir still classifies <project>/.claude/local/design as LOCAL (src/lib/pillar/kinds.ts:431 at 8cf05ee). Under the 2026-10-23 USER ruling LOCAL cards live only in ~/.claude/projects/<slug>/design, and under the 2026-10-24 USER directive each index lives in its own scope's design folder (the PROJECT index is <project>/design/project_scope_index_3ps.db), so after D2 nothing of the pillars belongs under the in-tree .claude/local/. The branch must go, but only after D2 (TRDD-7N3XAFKS) has emptied the old in-tree design folders, and after the janitor stops moving the slug folder in-tree (TRDD-UFQUF21L carries that janitor change; D2 is gated on it too).

## Scope

Plugin code: remove the `.claude/local/design` branch from `scopeOfDesignDir` and the doc-comment sentence that keeps the old layout (kinds.ts:384-389). D1 (TRDD-QMM0UIE9) keeps detecting the retired location by PATH, never by scope. The ai-maestro server copy (`lib/pillar/kinds.ts`) is aligned by D3 (TRDD-98SYFA1K), not here. It also removes C3's (TRDD-9N8A11A2) transitional in-tree collision root. The `corpusRootFor` local retarget is C5's (TRDD-D9VQWLCS), not this card's. Order: C9 (TRDD-B3X4SE8A) follows this card, because C9 waits on USER ruling 3, an unbounded human gate. Limitation: D1 and D2 cover this machine; on another machine whose LOCAL cards the janitor already moved in-tree, this refusal fires until they are moved to the slug folder, by hand or by the reverse move proposed in TRDD-UFQUF21L's issue; the refusal message names the replacement path.

## Acceptance

- [ ] D1 reports 0 retired-location cards before the change lands, over the same enumeration as TRDD-7N3XAFKS's census box (every project, not only those D2 migrated). Enumerate with `find ~ <each external volume Code root> -path "*/.claude/local/design/TRDD-*.md" -not -path "*/.trashcan/*" -not -path "*/node_modules/*" -not -path "*/fixtures/*"`; `find` does not follow the `~/Code` symlink, so name the volume root once, not both spellings, or each project counts twice. List every remaining hit with its project.
- [ ] scopeOfDesignDir REFUSES <project>/.claude/local/design with an error naming the retired location, the replacement path ~/.claude/projects/<slug>/design, and D1's finding text "LOCAL card in retired location" (no ai-maestro TRDD id: the plugin runs on machines where that id means nothing), and returns local for ~/.claude/projects/<slug>/design, with a test for each. Decision (supervising session, 2026-10-23): refuse instead of falling through to return 'project' (kinds.ts:434 at 8cf05ee). After D2 and E no design folder may exist under .claude/local/, which holds nothing of the pillars; classing a stray card there as project would put a machine-private card on the project board without a word (fail fast).
- [ ] D1 still flags a fixture card under `<project>/.claude/local/design` after the change.
- [ ] Two neuters, each reddening the refusal test of box 2: (a) restore the old `.claude/local/design` to local branch; (b) delete the refusal so the path falls through to `return 'project'`.
- [ ] C3's transitional in-tree root is gone from collisionRoots(), and on an empty-scaffold fixture (<project>/.claude/local/ holding only an empty design/) new and board run without the refusal firing, also on a second variant in which that in-tree design/ holds only a local_scope_index_3ps.db file, the shape a janitor move of a slug design folder holding only the index leaves.
Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md`, the D-line naming E. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T17:07:55+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Notes

- 2026-10-24 — From the plugin session's e356d63 review, not verified here: localLayout and scopeOfDesignDir each decide whether a path is LOCAL, by two separate derivations; when this card removes the in-tree LOCAL inference, fold them into one.
