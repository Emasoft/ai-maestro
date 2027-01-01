# Blocked-column triage (read-only)

Enumerated via `grep -l "^column: blocked" design/tasks/*.md` = 13. Matches board's reported 13.

| trdd-id | title (short) | bucket | blocked-by -> blocker column | pre-block-column |
|---|---|---|---|---|
| 47A35BA2 | Remediate 19 audit findings | GENUINELY BLOCKED | 0EJKEU2C(backburner), ACA7013M(backburner), GA53VW1Q(backburner) | complete |
| F181A4AE | Package scenario-UI-testing plugin | GENUINELY BLOCKED | 44RGLOO8(human_review) | published |
| JT3U4ZVM | Fleet blocker — role-plugin tags | GENUINELY BLOCKED | 9Z2P2SDA(todo) | ai_review |
| 8K68E16G | COS may delete own team agents w/ MANAGER approval | GENUINELY BLOCKED | F1SL03CK(planned) | planned |
| KCRMSNL7 | Absorb janitor continuity family A | GENUINELY BLOCKED | H24DF6ZC(design), 1GGQ4HWY(itself blocked — see below), 9ZIF82HI(planned), CHN16JXZ(human_review) | design |
| 1GGQ4HWY | Server OAuth manager cascade | GENUINELY BLOCKED | H24DF6ZC(design) | design |
| 5CIL7A07 | Per-client terminal-continuity automaton | GENUINELY BLOCKED | Y8VPE3NS(todo), U6AS2YWB(todo), 8C1Z42GV(design) | dispatch |
| SPS63XHA | R39.5/R39.7 text-code drift | GENUINELY BLOCKED | HW72YBZW(human_review) | planned |
| GY0LJV6S | Rotator reads usage from server | GENUINELY BLOCKED | MVZTEKX4(todo) | dev |
| T3FXA0Y0 | Exit-status contract, frozen CLI | GENUINELY BLOCKED | YU37A3M4(todo) | dev |
| IALQ43QP | Automatic model-scoped window fallback | GENUINELY BLOCKED | DPPYVLVH(human_review) | testing |
| MN0Q1IA2 | USER 9-point fleet-hardening directive | GENUINELY BLOCKED | DPPYVLVH(human_review) | dev |
| 17K0SHDQ | Close ai-maestro#46 remaining items | GENUINELY BLOCKED | U4N18CRY(column: proposal, in design/proposals/) | dev |

No card had an empty/absent `blocked-by:`. No card had `unblock-when:`. No blocker id was dangling (unresolvable). No blocker resolved to a terminal column (complete/completed/cancelled/superseded/published/live) or lived in design/archived/ or design/refused/ — so no card is RELEASABLE or PARTIAL.

Note: KCRMSNL7 lists 1GGQ4HWY as a blocker, and 1GGQ4HWY is itself `blocked` (on H24DF6ZC) — a chained dependency, not a defect of either card.

## Bucket counts

- FALSE-BLOCK: 0
- RELEASABLE: 0
- PARTIAL: 0
- GENUINELY BLOCKED: 13
- DANGLING: 0

Sum = 0+0+0+13+0 = 13, matches total enumerated (13). Consistent.
