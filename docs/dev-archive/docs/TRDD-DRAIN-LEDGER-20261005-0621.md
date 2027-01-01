# TRDD drain ledger — 2026-10-05T06:21:26+0200

HEAD 013b9004a, branch governance-rules, tree clean. Nothing pushed, built or deployed. Supersedes TRDD-DRAIN-LEDGER-20261005-0613.md.

## Code commits since the last whole-suite run (985cf22cb) — WHOLE SUITE OWED, started in background at this HEAD
05a35574f transfer route input checks · fb676e33c round-trip test · b555d389c headless malformed JSON 400 · 398b1721d import/export drop the stored session secret

## Open boxes per card (counted by grep at this HEAD)
| card | open | state / next |
|---|---|---|
| BZW1QAZ5 headless handlers | 33 | transfer corner PARKED behind question 21. Needs the same hygiene pass 8E6XMDEX got (read-only mapper dispatched). Real work left: six shadowed routes; skills service null requester; metadata clear wipes system keys; guard test for handlers that authenticate without authorizing |
| A50RC5G8 soft-delete | 17 | round trip done; session secret fixed. Open: AMP keys survive a restore (owner decision); status/code on DeleteAgentResult instead of message substring; restore ROUTE not driven by any test; UI label; hygiene mapper dispatched |
| 8E6XMDEX token claims | 16 | hygiene done (15 notes ticked, verified line by line). Open work, no ruling needed: issuer_team_id from the registry; real-registry portfolio test; demoted-MANAGER token test; resolver fault-path test; other credential paths for a soft-deleted agent (AMP key path unread) |
| XTDMQO68 team slots | 14 | hygiene mapper dispatched; triage report reports/triage/20261005_042403+0200-XTDMQO68-A50RC5G8-triage.md still unread by me |
| EVO7T245 bearer token | 11 | stage 1 declined (card calls it cosmetic); stage 2 waits on the owner |
| RB72KQI2 test containment | 4 | all LARGE, NOT SCHEDULED |
| L1DWSSOZ transcript access | 3 | waits on a ruling |
| TCDIVXPS session delete | 1 | waits on question 16 |
| 35VKIGTC | — | waits on the owner |

## For the owner
- Decisions report (corrected copy): reports/decisions/20261005_061520+0200-decisions-waiting-on-the-user.md — 19 ranked questions plus Q20 and Q21 appended unranked, one finding, one decision. The earlier file lost its title line in my in-place rewrite and was MOVED to reports_dev/decisions/ (…DAMAGED-title-line-lost.md). TRDD-VR4OPNVI and older notes may still cite the old name.

## Lessons of this stretch (cost real errors)
- zsh does not split $var in a for loop: a 15-tick loop ticked nothing and the card claimed it had. Use bash -c, keep output visible, count before/after.
- tldr body prints its banner on stderr: never strip a first line from its piped output.
- Never rewrite a gitignored file in place; write a new timestamped file.
- Rebuilding a large file: assemble to scratch, diff against HEAD, then one fastedit create.
- A load average above 100 (several workers running vitest) produces timeouts that look like regressions; re-run when quiet.
