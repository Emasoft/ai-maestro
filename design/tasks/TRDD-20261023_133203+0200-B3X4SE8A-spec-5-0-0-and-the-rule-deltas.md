---
trdd-id: B3X4SE8A
title: Spec 5.0.0 and the rule deltas
column: blocked
status: tasked
created: 2026-10-23T13:32:03+0200
updated: 2026-10-23T14:04:53+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: docs
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T13:32:03+0200
parent-trdd: 7KY62GNB
blocked-by: [D9VQWLCS, GJ8BIJDJ, TM0D79MZ]
pre-block-column: todo
derived: true
derived-kind: eht
npt: []
eht: []
blocker-probe: sh -c '[ $# -gt 0 ] || { echo PROBE-UNAVAILABLE; exit 1; }; d="$(git rev-parse --show-toplevel 2>/dev/null)/design"; for id in "$@"; do r=$(trddgrep --design-dir "$d" --porcelain show "$id" 2>/dev/null) || { echo PROBE-UNAVAILABLE; exit 1; }; [ "$(printf "%s\n" "$r" | wc -l | tr -d " ")" = 1 ] || { echo PROBE-UNAVAILABLE; exit 1; }; c=$(printf "%s" "$r" | cut -f3); case "$c" in complete|completed|publish|published|deploy|live) ;; superseded|cancelled|failed|refused) echo BLOCKER-NOT-DONE; exit 0;; "") echo PROBE-UNAVAILABLE; exit 1;; *) echo STILL-BLOCKED; exit 0;; esac; done; echo BLOCKERS-CLEARED' _ D9VQWLCS GJ8BIJDJ TM0D79MZ
blocker-holds-if: not-match:^BLOCKERS-CLEARED$
unblock-when: [decision: plugin published on Emasoft/emasoft-plugins and installed at user scope (USER ruling 3)]
---

# Spec 5.0.0 and the rule deltas

## Problem

§3 and §4 text, as a proposal; the removal or rewriting of the EXISTING rule and skill files running instances load (ruling 3, as narrowed in the header) is applied after publish and user-scope install; sets `WORKGROUP_REQUIRED_SINCE` to the 5.0.0 release date

## Acceptance

- [ ] the spec conformance test and the overlay filename contract test stay green
- [ ] every new clause id is greppable
- [ ] the janitor acknowledges the IND deltas on the issue filed on `Emasoft/ai-maestro-janitor` (§4 Mechanism; an external dependency: once the issue is filed, ADD `issue:Emasoft/ai-maestro-janitor#<n>` to C9's existing `unblock-when` list beside the `decision:` gate for USER ruling 3, never replacing the list; this box is met when the janitor has acknowledged the deltas on that issue)

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C9. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.

## Approval log

- 2026-10-23T13:32:03+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:31+0200 — column → blocked. ordered after its blockers per plan §7




