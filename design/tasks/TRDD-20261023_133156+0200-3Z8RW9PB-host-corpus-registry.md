---
trdd-id: 3Z8RW9PB
title: Host corpus registry
column: blocked
status: tasked
created: 2026-10-23T13:31:56+0200
updated: 2026-10-24T12:50:19+0200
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
blocked-by: [G8X0AJ8X]
pre-block-column: todo
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ G8X0AJ8X
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
implementation-commits: [3-pillars-tasks-management@f8f64ff46fa9bec91399969ffef3c9a6e51c4319]
---

# Host corpus registry

## Problem

`~/.claude/3-pillars/corpora.json`; a corpus is appended (tmp+rename under a lockfile) the first time any invocation sees it, the only read-path write; `missing` is marked lazily, only by write verbs and `index-verify`, reads report a vanished corpus on stderr and write nothing (DD12); `env` lines

## Acceptance

- [ ] two fixture corpora both appear after one run each
- [ ] a removed one shows `missing` after a write verb or `index-verify`, not absent, and a read-only verb leaves the registry byte-identical
- [ ] a neuter (skip the append) reddens

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C2. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] neither a specs-only design folder (no zone folder, no card) nor a design folder holding only a file named user_scope_index_3ps.db is in the registry after a run; that file is seeded as a zero-byte file, which SQLite opens as an empty database (the corpus test reads names, not content); the index-only folder is seeded before its run as ~/.claude/3-pillars/design/ under a fake HOME (the USER index home: U11 and the plan's scope table), with PILLARS_USER_DESIGN_DIR unset, in two arms: no janitor data design folder under the fake HOME (userDesignRoot rung (c)), and one present and empty (rung (b), as on the planning host), there only so that rung (b) resolves and never a run's design folder; each folder is run once with the read verb next and once with a write verb, meaning a verb the registry block runs in write mode, that adds no card (for example set on an absent id: the registry block runs before the verb, so the run registers or skips the folder before set fails), never env or a help verb; each of these runs, and each positive-control run, gets its own freshly seeded fake HOME and registry, one per folder, arm and verb; a positive control is run in each arm under each verb: the same ~/.claude/3-pillars/design/ holding the same index file and a tasks folder with one valid card is registered, so a skip keyed on scope, on the 3-pillars path prefix or on equality with userDesignRoot reddens at least one run; a second neuter, which removes the corpus-test check, makes the specs-only and index-only folders appear under each verb (plan 0.2.12 C2 row, DD2, DD3, U11; the two arms, the two verbs, the per-run fake HOME, the zero-byte index file and the positive control are a session decision, from the reviews of 2026-10-24)

## Approval log

- 2026-10-23T13:31:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:26+0200 — column → blocked. ordered after its blockers per plan §7

## Implementation log

- 2026-10-24 — Checked at 3-pillars-tasks-management@f8f64ff on a git archive copy (reports/7KY62GNB/20261024_060652+0200-verify-f8f64ff.md, gitignored), Node 22 with HOME and TMPDIR redirected: 21 of 21 tests pass. Caveat: ignore-scripts left no better-sqlite3 binding, so the prebuilt binding was copied in from the plugin tree, its version not checked; no install script was run. Box 1 is met by the test "two corpora both appear after one read run each" (tests/registry.test.mjs line 47); re-check if the answer to policy item 5 removes first-sight registration.
- 2026-10-24 — Box 2 stays open. The tests for a removed corpus after a write verb and after index-verify, and the test "a read-only verb leaves the registry byte-identical, also after a registered corpus vanished", all pass. But a read run in an unregistered corpus writes the registry on first sight (box 1 needs that write), and whether the box's byte-identical clause allows it is a policy question sent to the plugin session and not yet answered; the box is not reworded until it is.
- 2026-10-24 — Box 3 is met by a manual run: with the append skipped, 5 of the 6 tests in tests/registry.test.mjs went red (reports/7KY62GNB/20261024_060652+0200-verify-f8f64ff.md, line 38, gitignored). The f8f64ff commit message says 6 tests, including a neuter of the append, but none of the 6 committed tests removes a guard (same report, lines 5 and 15), so the neuter is not repeatable in CI.
- 2026-10-24 — Boxes 1 and 3 unticked (round 4, review finding F3). Both ticks rested on a run with a copied better-sqlite3 binding whose version was not checked, the evidence standard that C1's e356d63 log line refuses (the plugin tree's binding came from a hand run of better-sqlite3's install script outside the USER-consented path). Both boxes pass with a copied binding (version unchecked); the ticks wait on TRDD-2WMZFP1T boxes 3 and 4 and on policy item 5, a question in the plugin session's open-questions list (items 4 to 7; not recorded on any card, not verified here). Box 1 is also conditional: first-sight registration on a read run is box 1's mechanism and the suspected violation in box 2. Box 3 was met by one manual neuter run and no committed test would go red again; a box for a committed neuter is not added by this edit. This card landed (implementation-commits f8f64ff) ahead of its blocker C1 G8X0AJ8X. Whether the registry stores index paths is not verified; if it does, C1's index rename can void the box 1 evidence.
- 2026-10-24 — Box 4 added from plan 0.2.9 (ai-maestro commit 1253b851a, C2 row): the first-sight append is to skip a folder that fails the corpus test. Not implemented yet: at 3-pillars-tasks-management@f8f64ff the registry block (src/scripts/trddgrep.mjs lines 382-393) runs for every verb except help, env included, and observeCorpus (src/lib/pillar/registry.ts lines 54-85) appends any existing design folder with no corpus test. Box 4 goes beyond the C2 row (the index-only fixture, the read and write verbs, the positive control); the row needs the same amendment in plan 0.2.10.
- 2026-10-24 — Plan 0.2.10 (ai-maestro commit b8a5eb47d) amended the C2 row to the shape of box 4, and box 4 now names the index-only fixture's location and its two userDesignRoot arms (review 2026-10-24).
- 2026-10-24 — Box 4 revised from plan 0.2.12 (ai-maestro commit cbc3b92a5, C2 row), after the reviews of f03f0123e and 79b1bd392: once C1 lands both arms are user scope, so the arms alone catch a skip keyed on equality with userDesignRoot but not one keyed on scope or on the 3-pillars path prefix; a positive control holding one valid card at the same path, in each arm under each verb, catches all three. The write verb is one the registry block runs in write mode (at 3-pillars-tasks-management@f8f64ff, src/scripts/trddgrep.mjs line 385: STRICT_PARSE_VERBS plus fix and index-verify); set on an absent id qualifies because that block (lines 386-389) runs before the verb. Each run gets its own fake HOME. The rung (b) janitor data folder is present and empty and is never a run's design folder, so the second neuter is asserted only on the specs-only and index-only folders. The index file is a zero-byte file, which SQLite opens as an empty database. Since 0.2.10 the box restores never env, which 0.2.9 dropped: the registry block runs for env, so an env run would register the fixture by itself. An empty zone folder is not used as a negative fixture: DD2 makes a zone folder alone a corpus root.
