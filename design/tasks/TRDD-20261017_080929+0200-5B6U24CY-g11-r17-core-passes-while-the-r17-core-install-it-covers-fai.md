---
trdd-id: 5B6U24CY
title: g11-r17-core passes while the R17 core install it covers fails
column: todo
status: tasked
created: 2026-10-17T08:09:29+0200
updated: 2026-10-17T08:10:35+0200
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
approval-datetime: 2026-10-17T08:09:29+0200
---

# g11-r17-core passes while the R17 core install it covers fails

g11-r17-core is the file that exists to pin the R17 core-plugin install (CreateAgent G11), but its case "plugin-capable client (claude) → G11 runs (no skip marker)" (tests/integration/createagent-g11-r17-core.test.ts:238-256) asserts only that a G11 ops line exists and is not a skip. Measured 2026-10-17 at HEAD by main-agent: that case PASSES while its own run prints "G11: WARN … EXE: Action install failed: …/caps-ok/.claude/settings.local.json exists but does not parse" — the install fails and the test is green (INFERRED, mock body not read: the "Unexpected end of JSON input" error suggests the fs mock reports the file as existing and returns empty content). Intent DECIDED by main-agent: the file pins the install itself, not only dispatch — its describe title is "CreateAgent G11 — R17 core plugin install", and f081750af set the precedent of asserting installed output for g08; read the mock before changing the fixture. The third case (workDir populated → no "No workDir" skip) prints the same failure for wd-set. f081750af fixed this class for g08 (assert installed output instead of logs); g11 was not touched. Found while closing a box on TRDD-RB72KQI2.

## Acceptance

- [ ] the fixture models a parseable settings.local.json (or the write the install performs), so the plugin-capable case reaches a SUCCESSFUL G11
- [ ] the case asserts the install succeeded (installed output or a success ops line), not only that G11 ran
- [ ] neuter: making the install fail (unparseable settings again) turns the case red
- [ ] the two other cases still pass, and the file prints no G11 failure WARN for the plugin-capable case

## Approval log

- 2026-10-17T08:09:29+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
