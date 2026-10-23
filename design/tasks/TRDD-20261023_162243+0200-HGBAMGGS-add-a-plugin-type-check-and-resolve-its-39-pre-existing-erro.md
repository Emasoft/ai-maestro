---
trdd-id: HGBAMGGS
title: Add a plugin type-check and resolve its 39 pre-existing errors
column: backburner
status: tasked
created: 2026-10-23T16:22:43+0200
updated: 2026-10-23T16:23:10+0200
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
---

# Add a plugin type-check and resolve its 39 pre-existing errors

## Problem

The 3-pillars plugin repository has no type-check: no typescript or @types/node devDependency, and the host tsc 7.0.2 stops at TS5102 (Option baseUrl has been removed, tsconfig.json:7) and, with that suppressed, at TS2688 (no type definition file for node). esbuild does not type-check.

## Scope (plugin repository)

Add typescript and @types/node as exact-pinned devDependencies (npm install --save-exact, with ignore-scripts=true), fix tsconfig.json for TS 7 (drop baseUrl, keep the @/* paths mapping relative), add an npm run typecheck script, and run it in the publish pipeline before release. D4 does not gate the pipeline.

SCOPE OF THE CLEAN-UP, measured 2026-10-23 with ai-maestro's TS 5.9.3 and @types/node 20.19.20 on git archive copies (--noEmit --incremental false --types node): plugin HEAD 8cf05ee gives rc 2 and 39 errors: 22 TS2307 unresolved RELATIVE imports (../types/json-patch x7, ../types/ledger, ../types/team, ./agent-auth, ./marketplace, ./team and others), 16 TS2339 and 1 TS2345 on discriminated result types in index-db, index-verify, json-io, agent-registry, team-registry, trdd-store and edit-guard (cause not diagnosed). The pre-C4 commit c74c84b gives the IDENTICAL 39-line error set, and 0 errors name kinds.ts. D4 makes npm run typecheck pass, i.e. resolves these 39; the dangling imports likely mean type files the extraction did not copy (verify, do not assume).

## Acceptance

- [ ] typescript and @types/node are pinned devDependencies, installed with --save-exact and ignore-scripts=true.
- [ ] npm run typecheck exits 0.
- [ ] The publish pipeline runs npm run typecheck before release.

## Approval log

- 2026-10-23T16:22:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

- 2026-10-23 — The pinned devDependency install (typescript and @types/node, --save-exact, ignore-scripts=true; one network npm install) is AUTHORIZED under the USER's full-authority grant (decided 2026-10-23, advisor). D4 does not gate the pipeline.
