---
trdd-id: WFO35L9T
title: digest PRAGMA identifier quoting uses JSON.stringify not SQLite quoting
column: backburner
status: tasked
created: 2026-10-22T18:11:00+0200
updated: 2026-10-22T18:27:21+0200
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
approval-datetime: 2026-10-22T18:11:00+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# digest PRAGMA identifier quoting uses JSON.stringify not SQLite quoting

## Problem

lib/pillar/index-schema-digest.ts:177 builds q = JSON.stringify(t) and splices it into PRAGMA main.table_xinfo(q) / index_list(q) (lines 186, 195); line 204 does the same for index_xinfo(JSON.stringify(i.name)). JSON quoting escapes a double quote as backslash-quote and a backslash as two backslashes, while SQLite identifier quoting doubles the double quote. The hash input is NOT affected: the JSON.stringify strings are only PRAGMA arguments, and the hash input is the final JSON.stringify(canon({tables, extras})) at line 234 over the PRAGMA results. MEASURED 2026-10-22 (audit docs_dev/20261022_premise-audit-and-provenance.md) with the repo's better-sqlite3: a table name with a double quote gives a LOUD error (near "b": syntax error); a table name with a backslash silently returns 0 columns; plain and space names are fine. So the latent defect is real but narrow: loud for a double quote, silent only for a backslash. Current schema names are plain identifiers, so it is latent only.

## Proposed fix

Quote PRAGMA identifier arguments with a small helper that doubles double quotes, used at all three sites; keep JSON.stringify for the hash input.

## Acceptance

- [ ] PRAGMA identifier arguments in index-schema-digest.ts use SQLite quoting at every site
- [ ] a test with a table and an index whose names contain a double quote yields non-empty columns in deriveStructuralDigest
- [ ] SCHEMA_DIGEST in lib/pillar/index-db.ts unchanged (or deliberately bumped with a SCHEMA_VERSION ladder step)
- [ ] a neuter run (revert the helper to JSON.stringify) is recorded and reddens exactly the new test

## Approval log

- 2026-10-22T18:11:00+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
