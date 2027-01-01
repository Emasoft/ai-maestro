# DEL16Q96 getAgentBySession: exact name first

Change: lib/agent-registry.ts getAgentBySession now calls getAgentByName(sessionName, hostId) first, then the parsed base name, then the uuid@host branch (unchanged). Soft-deleted: getAgentByName (registry:378-398) skips rows with deletedAt, so a soft-deleted `alpha_1` is ignored and live `alpha` answers (same as before). Diff touches only that function.

Name pattern: components/AgentCreationWizard.tsx:288 allows [a-zA-Z0-9_-\s], so `alpha_1` is legal.

Callers (tldr, 88 refs, 20 shown): sessions/[id]/command|restart|stop routes, lib/sudo-guard.ts:744, lib/messageQueue.ts:673, lib/session-activity-signals.ts:64, agent-registry deleteAgentBySession:1496, plus others not listed (output truncated).

Tests: tests/unit/get-agent-by-session-full-name-first.test.ts, 9 pass (cases a,b,c,e for default and explicit host, plus other-host scoping). Real registry, temp HOME, ids asserted; positive control that seed landed in temp registry.
Neuter (parse-first only): 5 red (b and c x2 hosts, other-host case), a and e green. Restored; shasum matches post-edit (b4104a37...).
Checks: tsc --noEmit 0 lines. 25 test files mentioning getAgentBySession/deleteAgentBySession: 633 pass, 0 fail (logged "FAILED" lines are expected negative-path output).

Remaining ambiguity (not fixed): with both `alpha` and `alpha_1`, session `alpha_1` now means agent `alpha_1`; alpha's second session (computeSessionName types/agent.ts:114 -> `alpha_1`) is unreachable by that name. Indexed sessions are created only by addSessionToAgent (registry:1516, name computed at :1577); no non-test caller found in lib/services/app per the card and my grep, so not created today. Rename also uses computeSessionName (:745, :1410), so a rename could make names collide only if such sessions exist.
