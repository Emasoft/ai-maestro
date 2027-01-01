# deleteSession target resolution test

File: tests/unit/delete-session-target-resolution.test.ts (8 tests, 1 file, all pass).
Real getAgentBySession/getAgent from lib/agent-registry over a temp-HOME registry.json; mocked: runtime, persistence, team-registry, governance, and ONLY deleteAgentBySession.

Cases: both exist -> alpha_1 resolves to alpha_1 (CoS of team-b allowed, CoS of team-a 403); base "alpha" still alpha; only alpha -> alpha_1 resolves to alpha; cloud: deleteAgentBySession gets id-alpha1 / id-alpha, no kill; cloud CoS of alpha team refused on alpha_1; unauthorized MEMBER on alpha_1 (local and cloud): 403, no kill, no unpersist, no delete, registry.json bytes unchanged.
No mismatch found: code behaves as the cases state. Note: local branch passes the SESSION NAME (not agent id) to deleteAgentBySession, so local target is observed via authorization and killSession name.

Neuter (weaker than a production neuter, as instructed): changed expected cloud id id-alpha1 -> id-alpha in my test; 1 failed / 7 passed; restored byte-identical (cmp vs /tmp/dsr/t.ts), 8/8 pass again.

tsc --noEmit: 2 lines, both in app/api/agents/[id]/portfolio/route.ts (Cannot find name portfolioStoreFault / portfolio_unreadable) - pre-existing in another file, not touched by me; none in the new test.
