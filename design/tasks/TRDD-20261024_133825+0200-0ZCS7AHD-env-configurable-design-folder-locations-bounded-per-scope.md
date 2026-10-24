---
trdd-id: 0ZCS7AHD
title: Env-configurable design folder locations, bounded per scope
column: todo
status: tasked
created: 2026-10-24T13:38:25+0200
updated: 2026-10-24T13:54:25+0200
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
approval-datetime: 2026-10-24T13:38:25+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
blocked-by: []
---

# Env-configurable design folder locations, bounded per scope

## Problem

USER directive, relayed by the plugin session on 2026-10-24, verbatim: "be sure to make the 3 types of design folder paths configurable via env vars (but with limits to the configurability). the env var should already be implemented. or maybe not yet. but some trdd should exists with that task."

The USER chose this option (asked 2026-10-24 04:04 UTC, answered 10:49 UTC), verbatim: "PILLARS_USER_DESIGN_DIR: any absolute path outside every git repo. PILLARS_PROJECT_DESIGN_SUBDIR: only the folder name inside the project (default 'design'), so it never leaves the repo. PILLARS_LOCAL_DESIGN_SUBDIR: only the folder name inside ~/.claude/projects/<slug>/ (default 'design'). A value that breaks a limit stops the command with an error."

Not chosen: "Absolute paths, checked" and "USER only".

At plugin commit 6429eac only PILLARS_USER_DESIGN_DIR exists (userDesignRoot in user-design-root.ts); it accepts any path, resolves a relative one against the current folder, treats an empty value as unset, and makes no repo check. The folder name design is hardcoded in kinds.ts (DESIGN_DIRNAME), design-root.ts (findDesignRoot), state-dir.ts (localLayout, and the LOCAL branch of indexFileFor) and trdd-create.ts (collisionRoots, the slug root). Plan decision DD16 and plan row C10 (plan spec 0.2.13).

## Acceptance

- [ ] PILLARS_PROJECT_DESIGN_SUBDIR takes one folder-name segment only: no / or \, not "." and not "..". Default design. Any other value exits 2 with an error naming the variable and the rule. Each sub-rule (a separator, ".", "..") has a violating fixture and its own neuter that reddens a named test, and a positive control shows a valid non-default name is accepted and used. The name may not start with a dot, which also refuses .git (session decision).
- [ ] PILLARS_LOCAL_DESIGN_SUBDIR follows the same one-segment rule, with the same fixtures, neuters and positive control, and applies only to the slug layout ~/.claude/projects/<slug>/<name>. Default design. The retired in-tree folder <project>/.claude/local/design stays fixed: it is a detector input (D1, TRDD-QMM0UIE9), never configurable. The name may not start with a dot, and may not be memory, the LOCAL wikimem store in the same slug folder (session decisions; memory alone is a stopgap, the general collision rule with the slug folder entries is plan 0.2.14 work).
- [ ] PILLARS_USER_DESIGN_DIR must be absolute; a relative value exits 2. It exits 2 when the realpath of the value itself when it exists, else of its nearest existing ancestor, or any ancestor of that realpath, holds an entry named .git, a file or a directory (the walk of plan DD2). The rule checks the variable only; the default root ~/.claude/3-pillars/design and the janitor DATA rung are not checked. Each limit (relative, .git directory, .git file) has a violating fixture, its own neuter and a positive control (an absolute path outside every repo is accepted).
- [ ] All three variables are validated once, before the verb runs, for every verb of trddgrep, prrdgrep and specgrep except help, --help and -h, so a bad value exits 2 even when the verb would not read that variable. A test drives every verb in each CLI dispatch table.
- [ ] One config module answers every design-folder question in the plugin. kinds.ts (DESIGN_DIRNAME, scopeOfDesignDir, corpusRootFor), design-root.ts (findDesignRoot), state-dir.ts (indexFileFor, localLayout), user-design-root.ts (userDesignRoot) and trdd-create.ts (collisionRoots) read it, and no other plugin source file spells the default name as a path segment. prrdgrep and specgrep, which share findDesignRoot, follow the configured PROJECT name, and a characterization test pins each.
- [ ] The ai-maestro server copy (this repository's lib/pillar: findDesignRoot in design-root.ts, DESIGN_DIRNAME in kinds.ts, userDesignRoot in user-design-root.ts) gets the same change in the same release window, because plan section 5.5 keeps that copy running until a separate card removes it; if that removal lands first, the removal meets this box. The change in this repository is made by the supervising session, not by the plugin session.
- [ ] Index placement (a requirement; at 6429eac the LOCAL index path hardcodes design): the PROJECT index lives in the configured project folder, the LOCAL index in the configured slug folder, and the USER index stays at the fixed path of plan DD3.
- [ ] With a non-default name for each scope, scopeOfDesignDir classifies as with the default, the index lands as the box above states, and the id-collision check as implemented at the plugin commit that lands this card (collisionRoots in trdd-create.ts) re-rolls exactly as with the default.
- [ ] Every test that sets one of these variables runs under a fake HOME. The suite hashes each real file it could touch before and after (~/.claude/3-pillars/corpora.json, every file under ~/.claude/3-pillars/design, and the janitor DATA design folder) and fails when one changes. Positive control: the hash set is taken from the real HOME before the redirect and must be non-empty, and changing one file of a fixture protected set makes the check fail.
- [ ] The release notes (the GitHub release body of the publish that carries C10) of the plugin version that ships this card state two behaviour changes of PILLARS_USER_DESIGN_DIR: a value inside a git repo, accepted at 6429eac, now exits 2; a relative value, resolved against the current folder at 6429eac, now exits 2. An empty value is unchanged (still unset). The plugin tree has no CHANGELOG file at 215246d.

## Notes

- Ordering: this card edits state-dir.ts, which C1 (TRDD-G8X0AJ8X) also changes. Implement it on top of C1's code in the plugin tree. There is no blocked-by edge, because C1 stays open until its release items close. This card lands before the first publish, with C1-C8 (plan Q4).
- C3 (TRDD-9N8A11A2) and C5 (TRDD-D9VQWLCS) both resolve the LOCAL root this card makes configurable. Neither carries a blocked-by edge to this card yet: the box above tests C3's collision check, so an edge from C3 to this card would close a cycle, and C5's dependence on this card's module (corpusRootFor for the local scope) is not measured. Plan 0.2.14 measures both before any edge is added.
- Empty value: treating an empty value as unset is a session decision that keeps the 6429eac behaviour, not the USER's words; the USER's rule covers a value that breaks a limit.
- Not prevented here: the one-segment rule names a folder. It does not stop a design folder that is a symlink into another repo (the index and design/.gitignore then land in the target repo), and the walk-up of findDesignRoot from the working folder can reach a configured name in an ancestor folder, as it can reach the default today.
- Consumers outside the plugin spell design and do not follow a non-default name; this card does not change them. Named by the review, not measured here: ai-maestro's own trddgrep path, TRDD watchdog and kanban, the janitor's trdd-drift detector and its local-design migration, and the text of the IND rules.
- The janitor's local-design migration (J, TRDD-UFQUF21L) looks for the default name; how it treats a configured LOCAL name is not measured.
- Index thrash (plugin session report): changing PILLARS_USER_DESIGN_DIR without a HOME redirect evicts and rebuilds the real USER index; alternating roots share one fixed USER index.
- Tests that set PILLARS_USER_DESIGN_DIR today: in the plugin at 215246d, tests/index-location.test.mjs, tests/index-resilience.test.mjs, tests/registry.test.mjs and tests/scope-classifier.test.mjs; in ai-maestro, lib/pillar/user-design-root.ts and tests/unit/pillar-user-design-root.test.ts. The janitor at 3.8.13 sets none. Each must still pass under the PILLARS_USER_DESIGN_DIR box.
- Known conflict, not decided here: tests/registry.test.mjs (plugin 215246d) sets PILLARS_USER_DESIGN_DIR under the plugin's own tests_dev folder, inside the plugin git repo, so the repo limit makes that run exit 2, and C2's rule against registering a corpus under the system temp folder rules out the obvious move. Options named by the measurement: no USER root in the tests that need registration, or temp-folder fixtures for the tests that do not.
- None of the test boxes can be checked until the USER rules on running the plugin test suite (it needs the better-sqlite3 install script).
- C3 (TRDD-9N8A11A2) keeps its own registry-root extension (moved here from box 8).
- The registry.test.mjs fix and the ai-maestro server-copy change are siblings under TRDD-7KY62GNB, never children of this card (derived depth is 1).

## Approval log

- 2026-10-24T13:38:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-24T13:38:29+0200 — AUTHORITY: filed by the supervising session under the USER full-authority grant recorded on TRDD-7KY62GNB, with min-approval-requirement none, as C1-C9. The design choice is the USER own answer, quoted verbatim in Problem. No approval field was set by hand.
- 2026-10-24T13:54:24+0200 — TRANSITION backburner to todo by the supervising session: a Tier-0 mandate at floor none has no approval column to pass; its design is plan DD16, AI-reviewed in the Round 1 review; design_ai_review and design_human_review are skipped at floor none (overlay B2 table, PRRD G6.1 and G7.1).
