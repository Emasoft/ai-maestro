# TRDD-8E6XMDEX — resolver made loadable (Step A only; Step B withdrawn by coordinator)

## A1 — the lazy requires
lib/agent-auth.ts had lazy `require("./governance" | "./agent-registry" | "./team-registry")` in findAgentBySessionSecret, resolveGovernanceContext, resolveTeamId. Stated reasons in the file: "Dynamic import to avoid circular dependency with agent-registry" / "Dynamic imports to avoid circular dependencies". A comment at ~550-554 already records that a runtime require does not resolve the .ts under vitest nor see vi.mock, and that static imports were used for security-config / agent-registry (getAgentRecord) for that reason.

## A2 — cycle trace (node import-graph walk over non-type static imports, output in scratchpad cycle.txt)
Closures (static, non-type): governance 23 files, team-registry 23, agent-registry 18. None reaches lib/agent-auth.ts or lib/authorization.ts. grep for "agent-auth|authorization" in agent-registry/team-registry/aid-ledger-authority/security-config/session-auth finds comments only. Remaining lazy requires inside the closures (governance -> user-registry, agent-registry -> aid-ledger-authority) are not load-time edges. No cycle, so no fallback pattern needed.

## A3 — Step A change (lib/agent-auth.ts only)
Static imports added: loadAgents (agent-registry), isManager/isChiefOfStaffAnywhere (governance), loadTeams (team-registry); resolveGovernanceContext uses getAgentRecord (already static). The three lazy requires in findAgentBySessionSecret / resolveGovernanceContext / resolveTeamId removed. Note: findAgentBySessionSecret also needed converting (the session-secret test cannot find its agent otherwise). Other lazy requires (user-registry, ./governance at ~95 and ~377) untouched. Edit tool used (fastedit cannot target inner spans). Behaviour unchanged in production by construction; NOT verified with `yarn build` / a running server.

## A4 — tests/unit/resolve-governance-context-live.test.ts (new, 4 tests, all mocks at module boundary; security-config and aid-ledger-authority mocked too)
member -> member; manager pointer -> manager; COS of team-y -> chief-of-staff + team-y; no row -> autonomous/null. 4/4 green.
Neuters: (a) original lazy file: 4/4 red (proves the old path was untestable and the test is not vacuous). (b) `throw` at top of resolveGovernanceContext try: 3 red (member, manager, COS), "no row -> autonomous" stays green by design (it equals the fallback). Restored; shasum d52b78e66482bcd072c9e223cc168bf3243cfa4c == pre-neuter copy.

## A5 — checks
tsc --noEmit exit 0. eslint --quiet on agent-auth.ts + new test: exit 0. vitest over 103 files (all tests importing lib/agent-auth, all calling issueGovernanceToken/authenticateFromRequest, plus the four named): 103 files / 1353 tests passed. No existing test was passing for the wrong reason at Step A; none broke. (stderr noise like "No getAgent export on mock" in ChangeMetadata tests is pre-existing log text in passing tests.)
STEP A COMPLETE — lib/agent-auth.ts + new test, all green.

## Step B — applied then REVERTED on coordinator order
I had applied the Case 3a change and restored the parked test; run showed 26 failures (24 authorization.test.ts, 1 agent-auth.test.ts, 1 r20). Reverted: lib/agent-auth.ts restored to Step A copy (0 "liveContext" hits); tests/unit/aid-token-title-is-resolved-live.test.ts moved with mv to tests_dev/aid-token-title-is-resolved-live.test.ts.parked2 (its docstring there carries a correction: statically imported stores, 4th test = least privilege). No fixture edited. Parked original still in tests_dev/…parked.
`git diff --stat`: my changes = lib/agent-auth.ts and untracked tests/unit/resolve-governance-context-live.test.ts. Other modified files (services/headless-router.ts, tests/unit/headless-handler-auth-ledger.test.ts) belong to other workers.

## Read-and-report for Step B
(1) Fault behaviour. resolveGovernanceContext catch (agent-auth.ts ~499): `console.warn("[agent-auth] resolveGovernanceContext failed, falling back to autonomous:", {agentId, err}); return { title: "autonomous", teamId: null }`.
- teams file unreadable (corrupt JSON / EACCES): loadTeams rethrows everything except ENOENT -> isChiefOfStaffAnywhere throws -> catch -> autonomous/no team, for EVERY caller, including the real manager (isManager runs first only if governance loads; resolveTeamId throwing is caught inside itself returning null, but isChiefOfStaffAnywhere is not).
- governance.json corrupt / bad version: loadGovernance does NOT throw; returns defaults (managerId null) (corrupt: backs up and rewrites defaults). So the real manager silently resolves via registry title; if that title is not manager, manager checks fail with no resolver warning.
- ENOENT teams file: [] , fine.
If Step B were applied, a governance-token caller during such a fault would get title autonomous (teams unreadable) or its registry title (governance defaults) instead of the stamped title: agents lose authority for the duration, with only a warn log; with a corrupt governance.json the manager pointer is lost permanently after the heal.
(2) Mint title (app/api/v1/auth/token/route.ts ~164-215): minted title = agent.governanceTitle from the REGISTRY (fallback autonomous), teamId = first team listing the agent in agentIds/chiefOfStaffId/orchestratorId; with enforceAidAssociation ON and ledger recovery, both are overridden by the ledger-reconstructed values. It differs from the live resolver when: the manager pointer (governance.json managerId) is set for an agent whose registry title is not manager (resolver says manager); the agent is chiefOfStaffId of any team but registry title differs (resolver says chief-of-staff); the registry title or team membership changed after mint (token stale up to 3600 s); the ledger-recovered title differs from the registry; the agent is soft-deleted (getAgent excludes it -> autonomous).

## shasum
d52b78e66482bcd072c9e223cc168bf3243cfa4c lib/agent-auth.ts
fba4816058bbcbfd5bac097e480e7d86e9182b3a tests/unit/resolve-governance-context-live.test.ts
