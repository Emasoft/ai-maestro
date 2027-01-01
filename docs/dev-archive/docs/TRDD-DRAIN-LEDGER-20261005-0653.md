# TRDD drain ledger — 2026-10-05T06:53:43+0200

HEAD 9956f7a74, branch governance-rules. Nothing pushed, built or deployed. Supersedes TRDD-DRAIN-LEDGER-20261005-0621.md.

## Whole suite
- Clean scratch checkout /tmp/aim-wt-suite at 50b24a09c: 595 files / 589 passed, 14 failed tests, tsc 0. 8 known; 3 in tests/authorization.test.ts (regression from 42cae0be0, repaired in e1b19361f); 3 checkout artefacts (pillar-cli-e2e 21 and 26, server-boot-dev-mode-guard — pass in the main checkout).
- Code commits AFTER that run: e7c9f5f57 (cross-host follow-up), 8c965ab81 (three test files), e1b19361f (authorization tests). WHOLE SUITE OWED again after the metadata-clear worker lands. A subset run MUST include tests/*.test.ts, tests/lib, tests/api.

## Uncommitted in the tree (worker a500a320f320a41ad, still running)
- services/element-management-service.ts, services/headless-router.ts, tests/unit/headless-agent-mutations-authorization.test.ts, tests/unit/headless-weaker-handlers-authorization.test.ts, tests/unit/metadata-clear-keeps-system-keys.test.ts: TASK 1 metadata clear keeps system keys in BOTH modes (must show the same status in both modes for four caller classes, else DEFERRED); TASK 2 move GET and DELETE role-plugins above the generic by-id entries. On return: read the router diff hunk by hunk, run the headless subset PLUS top-level tests, neuter per check, commit by path.

## Open boxes per card
- BZW1QAZ5: 22
- A50RC5G8: 16
- 8E6XMDEX: 16
- XTDMQO68: 7
- EVO7T245: 11
- RB72KQI2: 4
- L1DWSSOZ: 3
- TCDIVXPS: 1

## Next, no ruling needed
- A50RC5G8: add { shuffle: false } to the round-trip test describe (line 134); status/code on DeleteAgentResult instead of message substring.
- BZW1QAZ5: read what the generic chat POST and linkAgentSession did with id creation-helper; skills service null requester; guard test for handlers that authenticate without authorizing; lockdown/kill-switch parity in headless.
- 8E6XMDEX: lib/agent-registry loadAgents returns [] on a corrupt file, so the soft-delete check fails OPEN on a corrupt registry (caller enumeration first, then a decision); revive bypasses the hard-delete revocation gate.
- XTDMQO68: remove-from-team / assign-cos / remove-cos rules; executed written before the run; orchestrator must be listed in the team.

## Waiting on the owner
- Questions 1-22 on TRDD-VR4OPNVI (22: who may start/stop the creation helper; 21: move-mode transfer; 20: sudo in the API-only server; 16: session delete). Decisions report: reports/decisions/20261005_061520+0200-decisions-waiting-on-the-user.md (lacks Q22).
- TCDIVXPS, EVO7T245 stage 2, L1DWSSOZ, 35VKIGTC.

## Method lessons
- Commit with: git commit -F msg -- <paths>, then compare HEAD before/after and print staged count. zsh does not split $var in for loops — use bash -c. Never rewrite a gitignored file in place. tldr banner is on stderr. Large files: assemble to scratch, diff against HEAD, then one fastedit create; never fastedit undo on them.
