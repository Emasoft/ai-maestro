---
trdd-id: YBJCY913
title: Classify the real USER root as user; retire the path-segment convention (defect b)
column: complete
status: archived
created: 2026-10-23T13:32:02+0200
updated: 2026-10-23T17:08:52+0200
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
derived: true
derived-kind: eht
npt: []
eht: []
implementation-commits: [3-pillars-tasks-management@8cf05eebcda50e3b71f30bdf73ed3ad00ab75d2c]
---

# Classify the real USER root as user; retire the path-segment convention (defect b)

## Problem

`scopeOfDesignDir` by identity against `userDesignRoot()`; `USER_SCOPE_SEGMENT`/`isUserCorpusPath` removed with every reference swept. Added 2026-10-23: `scopeOfDesignDir` also classifies `~/.claude/projects/<slug>/design` as LOCAL and stops inferring LOCAL from a `.claude/local/` path (that folder now holds the PROJECT index). Half 1 was already true at 8cf05ee; half 2 is TRDD-SQG3WBX8.

## Acceptance

- [x] `lint --rule SCOPE-CONTRADICTS-PATH` on the janitor DATA root reports 0 for G0TDJE4R (1 at the pre-C4 commit c74c84b)
- [x] a neuter reddens

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C4. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [x] Half 1: `~/.claude/projects/<slug>/design` classifies as LOCAL — already true at 8cf05ee (code read of src/lib/pillar/kinds.ts:432 in that commit), 2026-10-23.
- [~] Half 2: stop inferring LOCAL from an in-tree `.claude/local/` path — moved to TRDD-SQG3WBX8, because it must follow the D2 move (TRDD-7N3XAFKS) and a janitor release.

## Approval log

- 2026-10-23T13:32:02+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T17:08:52+0200 — COMPLETE by main-agent@ai-maestro. archived as complete (from column ai_review).

## Implementation log

- 2026-10-23 C4 REPORT from the plugin session (plugin at 8cf05ee, plan copy at c74c84b): the first two acceptance boxes are met per the plugin session. SCOPE-CONTRADICTS-PATH gives 0 findings on the janitor DATA root; the neuters redden A/C and D.
- Note 1, HAZARD for C5: userDesignRoot() returns one host-dependent root, so installing the janitor later flips cards minted in ~/.claude/3-pillars/design to project. C5 must treat every candidate USER root as user, or name one canonical root.
- Note 2: ai-maestro tests/unit/pillar-kinds.test.ts still imports isUserCorpusPath and breaks at the Step 8 repoint; routed to D3 (TRDD-98SYFA1K).
- Note 3: the scopeOfDesignDir docstring still calls the in-tree folder post-migration, inverted by the USER directive (LOCAL is the slug folder); routed to C1 and to the box added to this card on 2026-10-23.
- Note 4: no type-check ran at report time (no tsc in the plugin repository); superseded by the type-check RESULT line below.
- Note 5: npm ignore-scripts=true skips pre-hooks; for C9 and the publish pipeline.
- Note 6, for C7: scopeOfDesignDir recomputes corpusIdentity(userDesignRoot()) per call (about 3 syscalls); memoize once the multi-scope view calls it per row.
- CORRECTIONS from the follow-up: the live lint was re-run on the COMMITTED bundle (0 findings, rc=0); the 4/4 pass on the committed tree was seen by the plugin session itself; the two NEUTER results first reported are worker reports the plugin session did NOT see, so they are SECOND-HAND.
- FIRST-HAND NEUTER (peer, 2026-10-23): HEAD 8cf05ee extracted with git archive to a scratch folder, user branch disabled (if (false && (...)) return 'user'), rebuilt, node --test: A fails, B passes, C fails, D passes; the unmodified tree gives 4/4 passing.
- TYPE-CHECK RESULT (this session, first-hand, 2026-10-23; ai-maestro tsc 5.9.3 + @types/node 20.19.20 on git archive copies, --noEmit --incremental false --types node): type-checked with ai-maestro's TS 5.9.3 + @types/node: 0 errors in kinds.ts; the repo carries 39 pre-existing errors (identical at c74c84b) → D4 (TRDD-HGBAMGGS). Plugin HEAD 8cf05ee: rc 2, 39 errors; the pre-C4 commit c74c84b gives the IDENTICAL 39-line error set (diff empty, both sides 39). The earlier statement that the type-check CANNOT RUN as configured (TS5102 baseUrl removed in tsc 7.0.2; TS2688 no node type definitions; no typescript or @types/node devDependencies; esbuild does not type-check) stays true of the repository's own configuration, and is why D4 exists.
- Also answered: the CLI MAY create <project>/.claude/local/pillar-index/.gitignore (containing *) at runtime; only committing such a file into a consumer repository is forbidden. Bundle diffs of prrdgrep and specgrep carry esbuild renumbering (user-design-root.ts is now bundled in), inspected by the plugin session.
2026-10-23 FIRST-HAND (supervising session's MEASURE fork): box 1 at 8cf05ee rc 0, 0 findings over 9 cards; at c74c84b rc 1, 1 ERROR naming G0TDJE4R; no files written. Box 2 rests on the peer's first-hand neuter above, which this session did not repeat.
