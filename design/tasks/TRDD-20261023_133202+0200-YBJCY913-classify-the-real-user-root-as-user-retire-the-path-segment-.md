---
trdd-id: YBJCY913
title: Classify the real USER root as user; retire the path-segment convention (defect b)
column: ai_review
status: tasked
created: 2026-10-23T13:32:02+0200
updated: 2026-10-23T16:26:31+0200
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
---

# Classify the real USER root as user; retire the path-segment convention (defect b)

## Problem

`scopeOfDesignDir` by identity against `userDesignRoot()`; `USER_SCOPE_SEGMENT`/`isUserCorpusPath` removed with every reference swept. Added 2026-10-23: `scopeOfDesignDir` also classifies `~/.claude/projects/<slug>/design` as LOCAL and stops inferring LOCAL from a `.claude/local/` path (that folder now holds the PROJECT index).

## Acceptance

- [x] `lint --rule SCOPE-CONTRADICTS-PATH` on the janitor DATA root reports 0 for G0TDJE4R (1 today)
- [x] a neuter reddens

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C4. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] `scopeOfDesignDir` classifies `~/.claude/projects/<slug>/design` as LOCAL and no longer infers LOCAL from a `.claude/local/` path (added 2026-10-23, after the plugin delivered the USER-root part; not yet implemented)

## Approval log

- 2026-10-23T13:32:02+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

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
