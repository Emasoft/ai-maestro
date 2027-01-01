# Portfolio mint: issuer_team_id from the registry (TRDD-8E6XMDEX)

Claim CONFIRMED. route.ts POST stamped `ctx.teamId`; for an AID governance token (agent-auth.ts:~194) that is `aidRecord.team_id`, the claim stamped at token mint.
Proof (before fix): new test, credential team-A / registry team-B stamped 'team-A' (2 of 3 red: A/B case, and no-team case stamped 'team-A').

Helper used: `getTeamsForAgent` (lib/team-registry.ts:642; matches agentIds, chiefOfStaffId, orchestratorId). First match, same as agent-auth's private resolveTeamId. Throws on a corrupt teams file (fail fast, generic 500).

Change (route.ts): import getTeamsForAgent; `issuerTeamId = ctx.agentId ? getTeamsForAgent(ctx.agentId)[0]?.id ?? null : null`; stamp uses it. No team in registry -> issuer_team_id omitted (same as the old absent-ctx.teamId behaviour). System owner (no agentId) -> omitted, as before.
Authorization NOT changed. canIssue does not read ctx.teamId (the CoS branch already uses the registry, portfolio-issue-guard.ts:~89), so no separate finding there.
Note: a method for the file write: fastedit --replace POST with full body, then `fastedit create --force` from a /tmp copy for the one import line (import lines are not symbols). git diff --stat: 6 insertions, 1 deletion.

Tests (tests/unit/portfolio-mint-issuer-team-from-registry.test.ts, real team registry + store in temp HOME): 3 pass.
Neuter (stamp from ctx.teamId): red = "credential says team A, registry says team B" and "registry says the issuer is in no team"; restored, cmp identical.
All portfolio test files: 13 files / 144 tests pass. tsc --noEmit: 0 lines.
