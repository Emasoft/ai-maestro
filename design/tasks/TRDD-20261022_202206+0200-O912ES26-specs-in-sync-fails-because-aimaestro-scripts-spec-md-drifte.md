---
trdd-id: O912ES26
title: specs-in-sync fails because aimaestro-scripts-spec.md drifted from the statusline-capture header
column: backburner
status: tasked
created: 2026-10-22T20:22:06+0200
updated: 2026-10-22T20:28:00+0200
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
approval-datetime: 2026-10-22T20:22:06+0200
parent-trdd: 4BMUJT4Z
derived: true
derived-kind: eht
---

# specs-in-sync fails because aimaestro-scripts-spec.md drifted from the statusline-capture header

## Problem
tests/governance/specs-in-sync.test.ts fails. Command node scripts/gen-specs.mjs --check prints DRIFT: design/specs/aimaestro-scripts-spec.md and exits 1 (measured 2026-10-22).

## Measured cause
Commit 56f6968c7 (2026-10-21, TRDD-4BMUJT4Z) changed the header of scripts/aimaestro-statusline-capture.sh (five properties, new env var AIMAESTRO_STATUSLINE_LEASE_DIR) without regenerating the generated spec. The spec still says FOUR PROPERTIES. The DRIFT line was reproduced; the cause is from docs_dev/20261022_195325+0200-full-suite-5-failures-diagnosis.md.

## Proposed fix
Run bash scripts/with-node.sh node scripts/gen-specs.mjs and commit design/specs/aimaestro-scripts-spec.md alone.

## Acceptance
- [ ] gen-specs.mjs --check exits 0
- [ ] tests/governance/specs-in-sync.test.ts passes
- [ ] only aimaestro-scripts-spec.md is in the commit

## Approval log

- 2026-10-22T20:22:06+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
