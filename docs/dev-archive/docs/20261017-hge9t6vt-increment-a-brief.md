# TRDD-HGE9T6VT increment A — worker brief (2026-10-17)

Owning card: design/tasks/TRDD-20260714_155255+0200-HGE9T6VT-authentication-is-substituting-for-authorization.md, section "## Increment A spec" (commit e0a1252fa). This brief AMENDS it per the round-2 review:
- Item (2) of the spec (widening PATCH /api/agents/[id] delegation) is OUT of this increment. PATCH /api/agents/[id] is EXCLUDED from the central gate (add it to the defer set with a WHY comment: "known gap, plain-field bodies looser than full mode; widening delegation changes owner sudo, the governanceTitle pipeline and the response shape — increment B").
- Split-route rule: a route is gated unless it is FULLY delegated (only DELEGATED_STRICT_ROUTES and handlers that always delegate). DELETE /api/agents/[id] stays gated; its hard half is then checked twice (accepted, decideAidTitle is pure today).
- headlessStrictDecision takes its tables (registry strict set, STRICT_AGENT_RULES, SYSTEM_OWNER_ONLY_STRICT, AGENT_POLICY_PENDING, defer set) as an optional injected parameter defaulting to the real ones, so no-rule/drift tests use injected tables, not vi.mock.
- The encoded-slash test asserts the gate's specific 403 reason/error code, not merely "not 200".
- If existing tests expect 400/404 from strict headless routes for agent callers: report the count and list; full mode puts requireSudoToken first, so update those tests to the gate's answer only when full mode gives the same answer for that request; otherwise STOP and report.

Measurements to read first: reports/trdd-hge9t6vt/20261017_114714+0200-measure-headless-strict.md, 20261017_133054+0200-measure-delta-table.md, 20261017_133850+0200-measure-proposal-A.md.
