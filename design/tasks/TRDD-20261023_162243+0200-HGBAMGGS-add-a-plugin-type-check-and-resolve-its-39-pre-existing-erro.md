---
trdd-id: HGBAMGGS
title: Add a plugin type-check and resolve its 39 pre-existing errors
column: todo
status: tasked
created: 2026-10-23T16:22:43+0200
updated: 2026-10-24T06:23:15+0200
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
implementation-commits: [3-pillars-tasks-management@1cd9282b559b6357849baf758441c9803e7f28d8]
---

# Add a plugin type-check and resolve its 39 pre-existing errors

## Problem

The 3-pillars plugin repository has no type-check: no typescript or @types/node devDependency, and the host tsc 7.0.2 stops at TS5102 (Option baseUrl has been removed, tsconfig.json:7) and, with that suppressed, at TS2688 (no type definition file for node). esbuild does not type-check.

## Scope (plugin repository)

Add typescript and @types/node as exact-pinned devDependencies (npm install --save-exact, with ignore-scripts=true), fix tsconfig.json for TS 7 (drop baseUrl, keep the @/* paths mapping relative), add an npm run typecheck script, and run it in the publish pipeline before release. D4 does not gate the pipeline.

SCOPE OF THE CLEAN-UP, measured 2026-10-23 with ai-maestro's TS 5.9.3 and @types/node 20.19.20 on git archive copies (--noEmit --incremental false --types node): plugin HEAD 8cf05ee gives rc 2 and 39 errors: 22 TS2307 unresolved RELATIVE imports (../types/json-patch x7, ../types/ledger, ../types/team, ./agent-auth, ./marketplace, ./team and others), 16 TS2339 and 1 TS2345 on discriminated result types in index-db, index-verify, json-io, agent-registry, team-registry, trdd-store and edit-guard (cause not diagnosed). The pre-C4 commit c74c84b gives the IDENTICAL 39-line error set, and 0 errors name kinds.ts. D4 makes npm run typecheck pass, i.e. resolves these 39; the dangling imports likely mean type files the extraction did not copy (verify, do not assume).

## Acceptance

- [x] typescript, @types/node and @types/better-sqlite3 are devDependencies pinned to exact versions (no caret or tilde range) in package.json.
- [ ] tsc reports 0 errors with no baseline file (the npm run typecheck gate added at 1cd9282 exits 0 only by tolerating a fixed 27-error baseline).
- [ ] The publish pipeline runs npm run typecheck before release.

## Approval log

- 2026-10-23T16:22:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

- 2026-10-23 — The pinned devDependency install (typescript and @types/node, --save-exact, ignore-scripts=true; one network npm install) is AUTHORIZED under the USER's full-authority grant (decided 2026-10-23, advisor). D4 does not gate the pipeline.
- 2026-10-24T05:46:22+0200 — column → dev. plugin commit 1cd9282 landed the pins and the typecheck gate
- 2026-10-24T06:01:01+0200 — column → todo. no worker on boxes 2 and 3; box 3 needs a plugin publish pipeline that no card owns yet

## Implementation log

- 2026-10-24 — Per the plugin session, 3-pillars-tasks-management@1cd9282 pins typescript 7.0.2, @types/node 22.20.5 and @types/better-sqlite3 9.6.0 to exact versions with ignore-scripts=true in force from an npm config outside the repository, which itself does not set it; whether the install also passed --ignore-scripts explicitly is unconfirmed, and a later worker ran the better-sqlite3 install script by hand under Node 22. The commit also fixes tsconfig for TS 7, and adds an npm run typecheck gate that exits 0 against a fixed 27-error baseline file. Checked on a git archive copy at 7cb3c7f, which contains 1cd9282 (report reports/7KY62GNB/20261024_054213+0200-c1-7cb3c7f-verify.md): the gate's 27 errors are all outside the pillar files. Box 1 is reworded in the next entry. Box 2 is not met: raw tsc reports 27 errors (measured at 7cb3c7f; at f8f64ff the typecheck gate still matched its 27-error baseline); the title's 39 was counted before the tsconfig change for TypeScript 7, so the drop is not a count of fixed errors. Box 3 is not started: the plugin repository has no .github/workflows directory and no publish script (verified by the plugin session).
- 2026-10-24 — Boxes 1 and 2 reworded after review: box 1 named how an install was run, which the repository cannot show, so it now names the exact pins, checked in package.json at e356d63 and ticked; box 2 read as met by the baseline gate, so it now names the raw tsc count. Outside the authorization line: the @types/better-sqlite3 9.6.0 pin (accepted after the fact by the supervising session, under the USER's full-authority grant for TRDD-7KY62GNB: dev-only types, exact pin, installed with scripts off) and, per the plugin session, a hand run of better-sqlite3's own install script under Node 22 in the plugin session's tree (not covered: the USER's 2026-10-22 consent on TRDD-7KY62GNB covers that script only through ensure-deps). The Node selection of the typecheck gate is tracked on TRDD-2WMZFP1T box 1. Boxes 2 and 3 have no worker yet; box 3 needs a plugin publish pipeline, which no card owns.
