# TRDD drain ledger — 2026-10-05T06:13:13+0200

Branch governance-rules. HEAD at writing: d3a7b309a. Nothing pushed, built or deployed. Supersedes docs_dev/TRDD-DRAIN-LEDGER-20261005-0630.md.

## Rules in force (short)
- Password never through a model; only the env var NAME. No push/build/deploy/restart without the owner. Stage by name. fastedit for every project write. One adversarial REVIEW fork after any write turn, spawned last.
- Owner rulings: agents may only soft-delete; hard delete reserved to the owner with a sudo confirmation; R32: agents never face sudo, they are authorized by title.

## Whole suite
- 985cf22cb, clean tree: 592 files / 587 passed; the SAME 8 failed tests (createagent-g05c x1, g08-cross-client x4, g11-r17-core x2, pillar-cli-e2e test 29) + file-level failure of tests/unit/oauth-alert-delivery.test.ts caused by the janitor rotator writing its real log during the run (passes alone). tsc 0.
- Commits after it: 05a35574f (transfer route input checks) — only 4 transfer test files run.

## Cards
| card | open boxes | state | next |
|---|---|---|---|
| BZW1QAZ5 headless handlers | many | transfer corner PARKED behind question 21 after worker B lands | land worker B (metadata DELETE authorize object + malformed JSON status); add box: TransferAgentDialog uses plain fetch on a sudo-strict route (read: components/TransferAgentDialog.tsx ~126, no sudo-aware fetch imported); sessions-service deleteSession authorizes with a hand-built object — apply B's result there; six shadowed routes; skills service null requester; metadata clear wipes system keys |
| A50RC5G8 soft-delete | 17 | worker running: un-mocked soft-delete→restore round trip (new test file only) | status/code on DeleteAgentResult instead of message substring (after B: touches headless-router); UI label; MANAGER delete branch read |
| 8E6XMDEX token claims | 28 | read-only worker mapping each open box to the commit that landed it | tick LANDED rows only after reading the evidence; act on OPEN-WORK rows |
| XTDMQO68 team slots | 14 | no work this stretch; triage report reports/triage/20261005_042403+0200-XTDMQO68-A50RC5G8-triage.md unread | read triage evidence; SMALL rows |
| TCDIVXPS session delete | 1 | waits on question 16 | none until ruled |
| RB72KQI2 test containment | 4 | all LARGE (pillar leak guard, 7 CreateAgent reds, integration green with live server, watchdog default deps audit) | dispatch diagnosis of the 7 CreateAgent reds |
| EVO7T245 bearer token | 11 | stage 1 declined (cosmetic per the card); stage 2 waits on the owner | none until ruled |
| L1DWSSOZ transcript access | 3 | waits on a MANAGER/USER ruling | caller enumeration is SMALL and independent |
| 35VKIGTC | — | waits on the owner | — |
| VR4OPNVI questions | 21 | question 21 narrowed (move-mode transfer) | decisions report reports/decisions/20261005_050327+0200-decisions-waiting-on-the-user.md LACKS questions 20 and 21 |

## Findings of this stretch (all on BZW1QAZ5)
- Move-mode transfer deletes the local agent with no cemetery copy (services/agents-transfer-service.ts, end of transferAgent). Interim: agents refused move mode (9cb25b142).
- Transfer cannot succeed as read: the service's export fetch sends no credential and both server modes answer 401; the interface dialog sends no sudo token either. Not executed. Do NOT run a live transfer (ships private keys).
- R32 answers 'MANAGER passes the sudo guard' — not a defect.

## Workers at writing
- B: headless metadata DELETE + malformed JSON (writes services/headless-router.ts + tests/unit/headless-agent-mutations-authorization.test.ts). Before landing: run the full headless subset; check the owner is not locked out.
- 8E6XMDEX box mapper (read-only). A50RC5G8 round-trip test writer (new test file only).

## Scratch
- Scratch worktree /tmp/aim-wt-f (registered; six more under /tmp remain registered — guard blocked removal).
