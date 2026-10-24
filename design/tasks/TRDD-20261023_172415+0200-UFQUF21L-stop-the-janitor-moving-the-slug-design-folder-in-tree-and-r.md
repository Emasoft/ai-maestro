---
trdd-id: UFQUF21L
title: Stop the janitor moving the slug design folder in-tree and read LOCAL cards from the slug folder
column: blocked
status: tasked
created: 2026-10-23T17:24:15+0200
updated: 2026-10-24T07:44:12+0200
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
approval-datetime: 2026-10-23T17:24:15+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
blocked-by: ["decision: user-go-ahead-to-file-the-janitor-issue"]
unblock-when: [decision:user-go-ahead-to-file-the-janitor-issue]
pre-block-column: todo
blocker-probe: sh -c "n=$(gh issue list --repo Emasoft/ai-maestro-janitor --state all --search \"TRDD-UFQUF21L in:body\" --json number --jq length 2>/dev/null); [ \"${n:-0}\" -ge 1 ] 2>/dev/null && echo FILED || echo NOT-FILED"
blocker-holds-if: not-match:^FILED$
---

# Stop the janitor moving the slug design folder in-tree and read LOCAL cards from the slug folder

## Problem
Measured in janitor 3.8.13: `_migrate_local_design` (`scripts/hooks/on-session-start-trdd-state.py:149-237`) moves
`~/.claude/projects/<slug>/design` into `<project>/.claude/local/design` at every SessionStart when the in-tree folder
holds no `TRDD-*.md`; otherwise it logs a DRIFT "human must resolve" line at every session (no done-marker exists;
the `MOVED-TO.txt` it writes is read by no production code; only the janitor's own test file references it). `trdd_common.py` `local_design_root` returns the in-tree folder,
`design_roots()` and `trdd_files()` read it, and `ensure_local_design` scaffolds it. Under the 2026-10-23 USER ruling
LOCAL cards live in the slug folder. Two later steps would not hold, because the next SessionStart moves the slug folder back in-tree: D2 (TRDD-7N3XAFKS) emptying the in-tree folders, and the first plugin release that writes a LOCAL card into the slug folder (C5 TRDD-D9VQWLCS: its new --scope local is the first caller of corpusRootFor with a scope; at plugin 8cf05ee no caller passes one, code read and scratch run 2026-10-23). So this change must ship and be installed before either. C1 (TRDD-G8X0AJ8X) is gated by it only for its release, through its own publication-order box; its no-create box keeps the LOCAL index out of any slug design folder that does not already exist. At janitor 3.8.13 _migrate_local_design (on-session-start-trdd-state.py lines 192 to 228) moves an existing slug design folder in-tree whatever it holds, unless the in-tree folder holds a TRDD or the new in-tree root would not be gitignored (_new_root_would_leak, which does not fire in ai-maestro today only because the root .gitignore line 205 ignores .claude/local/). In ai-maestro the move refuses today, because the in-tree folder holds TRDDs; in a project whose in-tree folder holds no TRDD (all of them once D2 runs) and whose new in-tree root would be gitignored, a LOCAL card written to the slug folder is moved in-tree at the next session start.
## Scope
Janitor code, in the janitor repository (Emasoft/ai-maestro-janitor), requested through an issue filed there; this card
tracks it. The LOCAL-path correction of the janitor-shipped rule texts (`trdd-design-tasks.md`, `janitor-footprint.md`) is requested in the same issue, a text update and not a removal; C9 (TRDD-B3X4SE8A) keeps the other rule-text deltas. Implemented in the janitor repository by its
maintainer; this card is written only by the supervising ai-maestro session.
Requested change: `_migrate_local_design` moves nothing; `local_design_root` resolves `~/.claude/projects/<slug>/design` with the slug of the as-typed project path (plan DD14: symlinks not resolved, never `process.cwd()`); during the transition `design_roots()` and `trdd_files()` read both folders, deduplicate by trdd-id, let the in-tree copy win a same-id conflict and log one line naming both paths when the bytes differ; `ensure_local_design` stops creating the in-tree folder. The in-tree read is removed only once D2 (TRDD-7N3XAFKS) has emptied every in-tree folder on this machine and the reverse move proposed in the issue has shipped. The dual-root read keeps every LOCAL card findable to the janitor's readers, and to trddgrep run with `--design-dir` on either folder, in the interval (analogous to USER ruling 3's no-void principle). In-tree wins a same-id conflict because, until the rule texts change, in-tree is where agents following the current rules write, so it holds the newest copy.
## Acceptance
- [ ] an issue is filed on Emasoft/ai-maestro-janitor and its number is recorded here; its body contains `TRDD-UFQUF21L`, opens with the G1.1 self-identification line with no `@` character in it, names with file:line at 3.8.13 `_migrate_local_design` (`scripts/hooks/on-session-start-trdd-state.py:149`) and, in `scripts/lib/trdd_common.py`, `local_design_root` (:203), `design_roots` (:219), `trdd_files` (:252), `ensure_local_design` (:268) and the comment block stating the LOCAL location (:27-60, the location itself at :34); it requests the LOCAL-path correction of `trdd-design-tasks.md` and `janitor-footprint.md`, and proposes a one-shot reverse move (in-tree to slug, refusing on a same-id conflict) for machines whose cards were already moved in-tree, and states why the in-tree copy wins a same-id conflict
- [ ] the janitor release that carries the change is named here, and at that tag `_migrate_local_design` no longer moves the slug folder in-tree (code read at the tag)
- [ ] at that tag `local_design_root` resolves `~/.claude/projects/<slug>/design`, the slug derived from the as-typed project path (DD14) and equal to the plugin's slug for the same as-typed path: measured for one project reached through a symlinked spelling and through its real spelling (each spelling gives its own slug; the janitor and the plugin agree on each); and record whether that slug equals the folder name Claude Code itself uses under `~/.claude/projects/` for a session started in that spelling (a mismatch is reported on TRDD-7KY62GNB, not fixed here)
- [ ] measured on a scratch project: LOCAL cards in the slug folder, with an empty in-tree folder, stay in place across a SessionStart
- [ ] every janitor entry in this machine's installed_plugins.json (user scope and any project-scope pin) is at or above that release, recorded here with the date first seen installed; D2 (TRDD-7N3XAFKS) and the first plugin release that writes a LOCAL card into the slug folder (C5 TRDD-D9VQWLCS) both run on or after that date
- [ ] at that tag `design_roots()` and `trdd_files()` read both the slug folder and the in-tree folder, deduplicated by trdd-id; for a same-id pair the in-tree copy wins, and when the bytes differ one log line names both paths (a line distinct from the DRIFT `human must resolve` line); code read at the tag plus one fixture run
- [ ] at that tag ensure_local_design no longer creates <project>/.claude/local/design, and leaves the rest of <project>/.claude/local/ unchanged, including the root .gitignore line that ignores .claude/local/ (line 205 in ai-maestro), which stays in place while any file remains under .claude/local/ until D2 and E have run (code read at the tag plus one fixture run)
- [ ] positive control recorded now: `.janitor/logs/dispatch.log` holds 148 `human must resolve` DRIFT lines since 2026-10-22, the last at 2026-10-23T18:17:30+0200; after the install, a SessionStart in a `claude` process started after the install adds none
- [ ] the janitor-shipped rule texts `trdd-design-tasks.md` and `janitor-footprint.md` name `~/.claude/projects/<slug>/design` as the LOCAL card root at that tag (a text update, not a removal)

## Approval log

- 2026-10-23T17:24:15+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Notes

- 2026-10-24 — From the plugin session's e356d63 review (not verified here): when the janitor's _migrate_local_design moves the slug design folder in-tree across filesystems, the LOCAL index may go stale at every session start. Check this when this card is worked.
- 2026-10-24 — Reproducer measured on this host: TRDD-BAXXIG0J sits both in the ai-maestro slug design/tasks/ and in the in-tree .claude/local/design/tasks/; cmp of the two copies exits 0 (byte-identical, 7588 bytes each, measured 2026-10-24). The next session start refuses the move because the in-tree folder already holds TRDDs (3 TRDD files there at that measurement), which follows from any in-tree TRDD and not from the duplicate; the duplicate matters for the dual-root box, whose differing-bytes log line does not fire for an identical pair. .claude/local is ignored by the root .gitignore (line 205). Search for old plugin-era pillar-index folders, read-only: find over ~/.aimaestro, ~/.cache, ~/.claude/projects, the janitor data folder, the project .claude and design folders and the 3-pillars-tasks-management plugin tree, with -maxdepth 4 -name pillar-index, skipping node_modules. It found only ~/.aimaestro/pillar-index, the pre-plugin server index folder; no pillar-index folder exists in the project, in a slug folder or in the USER location, so no cleanup owner is needed for the plugin-era layouts. Other projects' trees were not searched.
