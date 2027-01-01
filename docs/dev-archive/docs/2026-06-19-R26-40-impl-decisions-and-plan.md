# R26-R40 implementation — resolved decisions + execution plan (2026-06-19)

> Gitignored (docs_dev/), on-disk → survives compaction. The 5 spec reports are in
> `reports/impl-spec/` (the detailed per-item specs). This file = the orchestrator's
> resolved decisions + ordering. Decisions made under the USER's standing directive:
> "infer the remaining questions yourself — security-first, when in doubt choose the
> most secure option." All deferrable/behavioral risk is gated behind default-OFF
> flags so the running single-operator deployment is NOT destabilized.

## Conflict graph (why this is SEQUENTIAL, not parallel)

Hot shared files across the 5 items:
- `lib/agent-auth.ts` — R36-38 (breaking `isSystemOwner` flip + userId/userTitle), R33-40 (assertAidLedgerBacked), R32/R28 read-only.
- `services/element-management-service.ts` — R28 (G01e), R33-40 (G12/DeleteAgent), R39 (VALID_TITLES + G01b), R36-38 reads.
- `lib/communication-graph.ts` — R36-38 OWNS (rewrites matrix), R39 (assistant node).
- `lib/ecosystem-constants.ts` — R36-38, R39, R33-40.
- `types/ledger.ts` + `lib/ledger-startup.ts` — R28 + R33-40.
- `security-registry.json`, `lib/sudo-auth.ts`, `lib/route-auth.ts`, `types/agent.ts`, `lib/security-config.ts` — multi-item.

⇒ Implement SEQUENTIALLY in the MAIN tree, orchestrator commits + runs `tsc`/tests between phases.
The ONLY parallel-safe sidecar: R39 role-plugin SOURCE (lives in `~/agents/`, disjoint from repo).

## Resolved decisions (security-first defaults)

- **D1 (R32 session routes)** — Option A: resolve session→agentId via sync `getAgentBySession`
  inside the guard so own-team COS restart stays authorized (does NOT weaken authority).
  IBCT `eyJ…` on strict routes: deferred (fails closed; not a current requirement).
- **D2 (R28 gating)** — build the FULL mechanism; ship behind an EMPTY `OPERATIONS_REQUIRING_TOKEN`
  (zero behavior change). Approval-token TTL ≤ `aim_tk_` (1h). Mandate TTL = bounded-until-team-complete.
  USER/UI mint path on the portfolio route = sudo-gated; agent path unconditionally sudo-free (R32).
- **D3 (R36-38)** — build FULL mechanism behind feature flag `governance.userAuthorityModelEnabled`
  **DEFAULT-OFF**. The breaking `isSystemOwner` flip + comm-graph fail-closed activate ONLY when ON.
  Flag OFF = today's single-operator behavior, zero regression. Both paths unit-tested.
  **This flag is what makes R33-40 + R39 safe despite reading `isSystemOwner`.**
- **D4 (ASSISTANT role-plugin)** — NEW local source `ai-maestro-assistant-role-agent` authored into
  `~/agents/role-plugins/ai-maestro-assistant-role-agent/` (quad-match identity per R39.2).
  `git init` locally for RULE-0 recoverability; **NOT published** (no publish.py / no GitHub / no marketplace push).
- **D5 (R33-40 MAESTRO)** — single-operator-as-MAESTRO mapping when flag OFF; real MAESTRO model when ON.
  `enforceAidAssociation` = explicit Settings toggle, default OFF (opt-in). R40.2 restrictable set =
  `{create_agent, create_team}` for v1. Restore-from-backup with archived `aid_associate`: trust the archive read.
- **D6 (R39 phasing)** — Phase A (assistant title + role-plugin + comm-graph node + independent-delete block)
  ships now. Phase B (auto-create per user, cascade-delete, task/perm inheritance R39.6/R39.7) behind the
  `userAuthorityModelEnabled` flag (needs R36-38 substrate).

## Execution order (each phase: implement → `npx tsc --noEmit` 0 errors → `yarn test` green → commit by name → push)

1. **R32** sudo-subsystem refactor (M) — pre-wires no-op `requirePortfolioToken` hook for R28.
   ‖ PARALLEL: **R39 role-plugin SOURCE** authoring (disjoint `~/agents/` tree).
2. **R28** portfolio/secure-enclave tokens (XL) — fills R32's hook; behind empty `OPERATIONS_REQUIRING_TOKEN`.
3. **R36-38** user-authority + comm-graph (XL) — behind `userAuthorityModelEnabled` default-OFF.
4. **R33-40** signed-ledger recovery + foreign-host approval (XL).
5. **R39** repo-side Phase A (L) — assistant title + comm-graph node + delete-block.

Baseline at start: `governance-rules` @ `f2d12df3`, tsc 0 errors, 1554 tests pass, tree clean.
