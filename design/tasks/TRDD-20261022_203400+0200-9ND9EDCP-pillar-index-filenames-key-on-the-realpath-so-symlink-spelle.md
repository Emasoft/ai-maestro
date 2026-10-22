---
trdd-id: 9ND9EDCP
title: pillar index filenames key on the realpath so symlink-spelled index files are orphaned and two builders may respell paths alternately
column: backburner
status: tasked
created: 2026-10-22T20:34:00+0200
updated: 2026-10-22T20:34:07+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-22T20:34:00+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# pillar index filenames key on the realpath so symlink-spelled index files are orphaned and two builders may respell paths alternately

## Problem

(1) On first touch, a pre-stamp index (application_id 0) had its stored paths respelled from the /Users/.../Code symlink spelling to the /Volumes/... realpath and files.indexed_at rewritten (observed in TRDD-7KY62GNB Step 3). (2) Index files whose NAME derived from the symlink spelling are now orphaned, because the filename key (corpusKeyFor in lib/pillar/index-db.ts:384-392) hashes the realpath from corpusIdentity. (3) OPEN UNVERIFIED RISK: if the server .next build and the plugin CLI spell paths differently, alternating between them could rewrite the index every time.

## What to measure

Read so far: lib/pillar/index-db.ts:376-393 (corpusKeyFor: slug from basename of dirname of corpusIdentity(root), sha256 of that realpath, 12 hex chars) and lib/pillar/index-orphans.ts:60-90 (classifyIndexes marks an index orphan only when ALL stored target paths no longer exist, so a symlink-spelled index whose targets still resolve through the symlink is classed live and is never reaped). Both builders import corpusIdentity from lib/corpus-identity (index-db.ts:33, kinds.ts:28); its body and the stored-path spelling site are still to be read. Preliminary count (scratchpad script, read-only: walk ~/Code to depth 3 for design dirs, hash the lexical and the realpath spelling with sha256 first 12 hex, compare against the suffix of ~/.aimaestro/pillar-index/*.sqlite): 47 design dirs, 22 index files match the symlink spelling, 21 match the realpath spelling, 271 sqlite files in total. Re-measure with a committed command.

## Acceptance

- [ ] Orphan count measured and the command recorded
- [ ] Server bundle and CLI shown to derive the same path spelling (cite both code sites, file:line)
- [ ] Reaper handles symlink-spelled orphans, or a fix is proposed
- [ ] A test proves alternating builders do not rewrite the index

## Approval log

- 2026-10-22T20:34:00+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
