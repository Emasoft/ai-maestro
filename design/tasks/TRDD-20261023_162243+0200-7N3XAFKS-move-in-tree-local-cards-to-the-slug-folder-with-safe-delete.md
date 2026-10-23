---
trdd-id: 7N3XAFKS
title: Move in-tree LOCAL cards to the slug folder with safe-delete
column: blocked
status: tasked
created: 2026-10-23T16:22:43+0200
updated: 2026-10-23T17:25:36+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T16:22:43+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
blocked-by: [G8X0AJ8X, QMM0UIE9, UFQUF21L, "decision: plugin-with-C1-published-and-installed-at-user-scope"]
unblock-when: [trdd:G8X0AJ8X terminal, trdd:QMM0UIE9 terminal, trdd:UFQUF21L terminal, decision:plugin-with-C1-published-and-installed-at-user-scope]
pre-block-column: todo
blocker-probe: sh -c 'for id in G8X0AJ8X QMM0UIE9 UFQUF21L; do f=$(find design -iname "*${id}*.md" 2>/dev/null | head -1); c=$(grep -m1 -h "^column:" "$f" 2>/dev/null); echo "$id $c"; done | grep -qviE "column:[[:space:]](published|complete|live)$" && echo NOT-ALL-DONE || echo ALL-DONE'
blocker-holds-if: not-match:^ALL-DONE$
---

# Move in-tree LOCAL cards to the slug folder with safe-delete

## Problem

LOCAL cards sit in two places today: in-tree under <project>/.claude/local/design/ (the retired location) and in ~/.claude/projects/<slug>/design/ (the LOCAL root decided by the USER on 13:47:54Z and ~14:00Z). ai-maestro alone has 3 in-tree cards plus 1 (BAXXIG0J) in its slug folder. 28 in-tree cards were measured across 9 projects at maxdepth 7 on 2026-10-23.

## Scope

A one-shot move of every in-tree LOCAL card to the slug folder: copy, verify with cmp, then safe-delete the source. Each project's own session moves its own cards; ai-maestro's 3 are moved from this session. Re-measure the counts when D2 runs, not from the numbers above.

TWO-SPELLING projects (both a -Users-...-Code-* and a -Volumes-...-Code-* slug folder exist) are also gated on the slug decision recorded on TRDD-7KY62GNB (one LOCAL root, slug of the AS-TYPED path): pick the target spelling per project when D2 runs. ai-maestro is single-spelling, so it needs no spelling decision; its 3 in-tree cards are gated as blocked-by lists.

RULE 0 basis: the in-tree LOCAL cards are gitignored, so RULE 0 would require written USER approval to delete them. safe-delete is a move into .trashcan/ with a manifest (recoverable, rule use-safe-delete), and the copy is cmp-verified first, so no file is lost and no approval is asked.

The janitor (3.8.13, `scripts/hooks/on-session-start-trdd-state.py` `_migrate_local_design`) moves `~/.claude/projects/<slug>/design` into `<project>/.claude/local/design` at every SessionStart when the in-tree folder is empty or only a scaffold (rmtree of the in-tree folder, then move). So emptying the in-tree folder, which is this card's job, is undone at the next session start until the janitor changes; hence the gate on TRDD-UFQUF21L, which carries that janitor change. A target path that already exists is compared with cmp: equal, safe-delete the in-tree copy only; different, stop and report, never overwrite. BAXXIG0J is already in the slug folder and byte-identical (cmp rc 0, 2026-10-23), so ai-maestro has 2 cards to copy (LMHV9EIC, AJ7F4YQY) and 1 duplicate to remove.

Why the publish-and-install decision: C1 reaching complete means the code is done in the plugin repository, not that the published plugin is installed on this machine; moving the cards before the installed plugin reads the slug folder would leave running sessions unable to find them (the reasoning of USER ruling 3). The supervising ai-maestro session clears that decision after recording the published version and confirming the user-scope install, by removing the ref from blocked-by and unblock-when.

## Acceptance

- [ ] The per-project counts are re-measured at run time and recorded here.
- [ ] Every moved card is byte-identical (cmp) at its new slug-folder path before its source is safe-deleted.
- [ ] After the run, the retired-location lint (D1) reports 0 for every project moved.

## Approval log

- 2026-10-23T16:22:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
