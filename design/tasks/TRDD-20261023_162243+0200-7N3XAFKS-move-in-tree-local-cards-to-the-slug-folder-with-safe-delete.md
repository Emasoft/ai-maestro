---
trdd-id: 7N3XAFKS
title: Move in-tree LOCAL cards to the slug folder with safe-delete
column: blocked
status: tasked
created: 2026-10-23T16:22:43+0200
updated: 2026-10-24T07:38:06+0200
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

TWO-SPELLING projects (both a -Users-...-Code-* and a -Volumes-...-Code-* slug folder exist) are also gated on the slug decision recorded on TRDD-7KY62GNB (one LOCAL root, slug of the AS-TYPED path): pick the target spelling per project when D2 runs. ai-maestro is single-spelling, so it needs no spelling decision; its 3 in-tree cards are gated by the blocked-by list above.

RULE 0 basis: the in-tree LOCAL cards are gitignored, so RULE 0 would require written USER approval to delete them. safe-delete is a move into .trashcan/ with a manifest (recoverable, rule use-safe-delete), and the copy is cmp-verified first, so no file is lost and no approval is asked.

The janitor (3.8.13, `scripts/hooks/on-session-start-trdd-state.py` `_migrate_local_design`) moves `~/.claude/projects/<slug>/design` into `<project>/.claude/local/design` at every SessionStart when the in-tree folder is empty or only a scaffold (rmtree of the in-tree folder, then move). So emptying the in-tree folder, which is this card's job, is undone at the next session start until the janitor changes; hence the gate on TRDD-UFQUF21L, which carries that janitor change. A target path that already exists is compared with cmp: equal, safe-delete the in-tree copy only; different, stop and report, never overwrite. BAXXIG0J is already in the slug folder and byte-identical (cmp rc 0, 2026-10-23), so ai-maestro has 2 cards to copy (LMHV9EIC, AJ7F4YQY) and 1 duplicate to remove.

Why the publish-and-install decision: C1 reaching complete means the code is done in the plugin repository, not that the published plugin is installed on this machine; moving the cards before the installed plugin reads the slug folder would leave running sessions unable to find them (the reasoning of USER ruling 3). The supervising ai-maestro session clears that decision, under the USER's full-authority grant to that session (2026-10-23, verbatim: "you have full authority. you know that the 3-pillars shstem is the core of everything, so do a good job."), only when the acceptance box beginning "Before any card moves, in a scratch project" holds, by removing the ref from blocked-by and unblock-when. D3 (TRDD-98SYFA1K) is not a gate unless the box beginning "Before any card moves, record whether the ai-maestro server" finds otherwise: until it lands, the ai-maestro server may not list the moved cards, while trddgrep run with `--design-dir <slug>/design`, and the janitor from TRDD-UFQUF21L's release on, still find them.

## Acceptance

- [ ] Before any card moves, in a scratch project with HOME redirected to a scratch folder (nothing is written under the real `~/.claude/projects/`): a fixture LOCAL card placed only in the slug folder is listed by `trddgrep --design-dir <slug>/design` run from the scratch project root, with the trddgrep that `command -v trddgrep` resolves to (the published user-scope install), and by the janitor's `trdd_files()` at the installed janitor version. Record the trddgrep path and version, which must be the user-scope install (not a repository build) at or above the plugin release carrying C1 (TRDD-G8X0AJ8X) and D1 (TRDD-QMM0UIE9), and the janitor version, which must be at or above the release recorded on TRDD-UFQUF21L. If either tool misses the card, or a version is below its floor, stop.
- [ ] The per-project counts are re-measured at run time and recorded here.
- [ ] Every moved card is byte-identical (cmp) at its new slug-folder path before its source is safe-deleted.
- [ ] After the run, the retired-location lint (D1) reports 0 for every project moved.
- [ ] The run-time measurement lists every project holding in-tree LOCAL cards, enumerated as the union of the project paths Claude Code lists in `~/.claude.json` under `projects` and a bounded `find -L` from the home folder for `.claude/local/design` folders (record the command and its depth); each project has its named owner (the session that moves its cards) and its target slug spelling.
- [ ] Each emptied `<project>/.claude/local/design` folder is itself safe-deleted, so no empty scaffold is left.
- [ ] Before any card moves, `ps -eo pid,lstart,command` is saved to a snapshot file and every `claude` CLI process in it (the `claude` binary, or node running Claude Code's `cli.js`; not Claude.app GUI helpers), including the measuring session itself, started after the janitor install date recorded on TRDD-UFQUF21L; each older process is restarted first, because SessionStart also fires on /clear and on compaction, and a process started before the install runs the old hook, which moves the slug folder back in-tree. A session that only reloaded plugins counts as old (conservative). Record the snapshot path and the counts. The restart is a USER action.
- [ ] Before any card moves, record whether the ai-maestro server's kanban lists in-tree LOCAL cards today (code read of `lib/trdd-store.ts` plus one API read); if it does, D3 (TRDD-98SYFA1K) becomes a gate of this card and the decision is not cleared until it lands.
- [ ] The in-tree .claude/local/design may also hold a local_scope_index_3ps.db that a janitor move brought with it; the index is a regenerable cache, so the run safe-deletes it (a move into .trashcan/ with a manifest, not an rm) together with the emptied folder, and records the file name and size found, or that none was found.

## Approval log

- 2026-10-23T16:22:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Implementation log

- 2026-10-24 — The index-file cleanup started here as a note and is now the last acceptance box.
