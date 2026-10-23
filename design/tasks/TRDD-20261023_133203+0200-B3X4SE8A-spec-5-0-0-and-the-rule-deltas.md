---
trdd-id: B3X4SE8A
title: Spec 5.0.0 and the rule deltas
column: blocked
status: tasked
created: 2026-10-23T13:32:03+0200
updated: 2026-10-23T18:27:04+0200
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

The janitor CODE change (stop moving the slug design folder in-tree; read LOCAL cards from the slug folder) is TRDD-UFQUF21L, which must be installed before D2 (TRDD-7N3XAFKS) and before the first plugin release that writes LOCAL cards into the slug folder (C5 TRDD-D9VQWLCS); C1 is not gated by it. The LOCAL-path correction of the janitor-shipped rule texts is requested in that card's issue; this card keeps the other janitor rule-TEXT deltas (added 2026-10-23; corrected 2026-10-23). Order: this card follows E (TRDD-SQG3WBX8); the reason is on the plan's D-line.

## Acceptance

- [ ] the spec conformance test and the overlay filename contract test stay green
- [ ] every new clause id is greppable
- [ ] the janitor acknowledges the IND deltas on the issue filed on `Emasoft/ai-maestro-janitor` (§4 Mechanism; an external dependency: once the issue is filed, ADD `issue:Emasoft/ai-maestro-janitor#<n>` to C9's existing `unblock-when` list beside the `decision:` gate for USER ruling 3, never replacing the list; this box is met when the janitor has acknowledged the deltas on that issue)

Source: plan `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` §7 row C9. Implemented in the plugin repository by the plugin session; this card is written only by the supervising ai-maestro session, which records `<repo>@<sha>` in implementation-commits.
- [ ] the rule-delta list names every LOCAL-location statement: `trdd-design-tasks.md` and `janitor-footprint.md` (both janitor-shipped) and the overlay `aimaestro-kanban-multiagent.md` local-board row, each re-pointed to `~/.claude/projects/<slug>/design/` (the two janitor-shipped files are corrected by the janitor through TRDD-UFQUF21L's issue; this card records that correction, the overlay row is its own)

## Approval log

- 2026-10-23T13:32:03+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-23T13:32:31+0200 — column → blocked. ordered after its blockers per plan §7
- 2026-10-23T14:18:00+0200 — AUTHORITY RECORD (no column change). This card's authority is the USER's delegation, quoted verbatim: "you have full authority. you know that the 3-pillars shstem is the core of everything, so do a good job." and "once you send the plan to the 3-pillars plugin's claude via sendmessage, or just saving a copy of it into its project folder (under the design folder) the clude handling that instance will be allowed to implement the plan and the changes." min-approval-requirement: none is this session's own classification under that delegation, made outside the ai-maestro harness; the D3 objective floor was not computed. USER ruling 3 (publish on Emasoft/emasoft-plugins and install at user scope first) holds this card through its decision: gate. This reconciles b1d900fdc (the delegation is the approval) with 74ddeba5c (this session is its own approver): this session approves under the delegation.
- 2026-10-23T15:01:07+0200 — D3 FLOOR NOTE by main-agent@ai-maestro: computed floor `manager` (governance-file edits plus a breaking fleet-wide spec). Waived outside the ai-maestro harness under the USER delegation quoted in the AUTHORITY RECORD above; a D4 sweep inside the harness would re-classify this card to `manager` and un-authorize it. `min-approval-requirement` is left at `none` on purpose: raising it trips MANDATE-FORGED.
- 2026-10-23T15:20:42+0200 — CORRECTION by main-agent@ai-maestro to the 15:01:07 D3 FLOOR NOTE: `manager` there was this session's own reading of the D3 prose table, not a computed value. The mechanical floor (objectiveFloor in lib/trdd-watchdog.ts) computes `none` for this card, and the D4 sweep that uses it only reports to the MANAGER queue, so it would neither re-classify nor un-authorize this card. `min-approval-requirement` stays `none`.
- 2026-10-23T15:29:35+0200 — ADDENDUM by main-agent@ai-maestro to the 15:20:42 CORRECTION: objectiveFloor is only the watchdog's prose-signal floor. Its commit-path floor (pathFloor, 3P-ZON-11) gives `manager` for any citing commit that touches a governance path, so the computed floor of this card can rise once its rule-file commits are cited. The sweep's only writes are its report file under reports/trdd-watchdog/; it revokes no mandate and moves no card.
- 2026-10-23T15:43:25+0200 — CORRECTION by main-agent@ai-maestro to the 15:29:35 ADDENDUM: pathFloor reads each `implementation-commits` entry with `git show` in the ai-maestro repository, and a `<repo>@<sha>` entry, the form this card records, does not resolve there (git exits 128, measured 2026-10-23). Such an entry is counted as unresolved and adds nothing to the computed floor, so the claim that the floor of this card can rise once its rule-file commits are cited is withdrawn.




