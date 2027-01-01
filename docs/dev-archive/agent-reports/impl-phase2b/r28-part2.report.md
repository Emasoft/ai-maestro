# R28 PART-2 — Portfolio / Secure-Enclave token system: remaining work

**Branch:** governance-rules  **Part-1 base commit:** 792021b3
**Mode:** security-first; D2 — everything inert behind an EMPTY
`OPERATIONS_REQUIRING_TOKEN`, so live behavior is UNCHANGED (zero regression).

## Status: COMPLETE — all gates green

- `npx tsc --noEmit` → **0 errors** (exit 0).
- `npx eslint` on all 4 edited source files + 7 new test files → **0 errors/warnings**.
- Tests: **86/86 pass** = 67 new portfolio tests + the existing 19 `tts/lib/sudo-guard.test.ts`.
- Adjacent suites (regression check): teams-service (77), element-management ×4 (120),
  team-api (24), sudo-guard (19) → **221/221 + 19 = all green**, including a combined
  10-file/187-test run (no cross-file `Module._resolveFilename` leakage).

## Source edits (the 4 allowed files only)

### 1. `lib/sudo-guard.ts` — filled the `requirePortfolioToken` seam
- Imports `OPERATIONS_REQUIRING_TOKEN` (from `portfolio-check`), `findActiveTokens`
  (store), `verifyPortfolioToken` (sign), `PortfolioToken` type.
- Added `STRICT_ROUTE_TO_PORTFOLIO_OP` (route→op map: `POST /api/teams`→`CreateTeam`,
  `POST /api/agents`→`CreateAgent`) and a one-line `guardScopeSatisfies` helper.
- The seam is now a **synchronous, deliberately COARSE pre-check** (it had to stay
  sync — 21 strict routes call `requireSudoToken` synchronously; making the chain
  async would break every `if (sudoErr) return sudoErr`). It maps the route to an op,
  looks it up in `OPERATIONS_REQUIRING_TOKEN`; **empty map ⇒ undefined ⇒
  `{ allowed: true }` no-op (D2 shipped state).** When an op is enabled, it bypasses
  system-owner + MANAGER and coarse-screens for a host-signed, active, scope-satisfying
  token. The **authoritative** check (R34 ledger anchor + one-shot consume) stays in the
  async service-layer `matchPortfolioToken` (CreateAgent G01e / createNewTeam) — the
  guard is a defence-in-depth pre-screen, matching the file's existing "coarse, the
  pipeline re-runs the fine check" philosophy. `requireSudoToken`/`requireAidTitle`
  control flow otherwise unchanged (existing 19-test sudo-guard suite still passes).

### 2. `services/teams-service.ts` — CreateTeam portfolio check (mirrors CreateAgent G01e)
- Prerequisite already met: `CreateTeamParams.authContext?: AuthContext` exists; no
  signature change needed.
- After the MANAGER/web-UI title gate and BEFORE `createTeam` persists: a G-portfolio
  block runs `matchPortfolioToken(params.authContext ?? { isSystemOwner: true },
  'CreateTeam')`, refuses on non-ok (403), threads the matched one-shot id.
- Consume-after-success added just before the final reload/return (after team + COS +
  orchestrator + project links persisted), identical to the CreateAgent G-consume tail.

### 3. `lib/ledger-startup.ts` — register the portfolio ledger
- Added `…/agents/portfolios/portfolios.json` to `LEDGER_PATHS` → verified at boot by
  the existing `verifyAllLedgers` (server.mjs:1518), no new wiring.
- Added a **boot-only, all-verified-OK guarded** `reconstructPortfoliosFromLedger()`
  call (R33) with a module-level `_portfoliosReconstructed` flag so it does NOT re-run
  on every `/api/system/ledger-health` hit (verifyAllLedgers is also called there).
  Best-effort: a failure never blocks startup or a health check.

### 4. `app/api/teams/route.ts` — thread the AuthContext
- `createNewTeam(...)` now passed `authContext: buildAuthContext(auth)` (imported
  `buildAuthContext`). Web-UI session (no agentId) + MANAGER both bypass inside
  `matchPortfolioToken`; delegated callers gate once an op is enabled.

## Tests written (the 7 the spec lists)

| File | Cases |
|---|---|
| `tests/unit/portfolio-store.test.ts` (14) | issue+load round-trip, O(1) index, consume one-shot vs mandate no-op, revoke by token/subject/issuer/team, prune-on-load + cache-invalidation, replaceAll |
| `tests/unit/portfolio-sign.test.ts` (7) | host-sig round-trip, tamper on signed fields, excluded post-issue fields don't break sig, omit-when-absent canon |
| `tests/unit/portfolio-check.test.ts` (15) | op-not-gated no-op, system-owner/no-agentId/MANAGER bypass, COS with/without mandate, expired/revoked, target pin, **R34 unanchored forgery (2 cases)**, scope wildcard, demoted-issuer re-check |
| `tests/unit/portfolio-issue-guard.test.ts` (15) | full canIssue matrix (MANAGER/sys-owner mint any; COS own-team-MEMBER mandate only; deny team:create / non-member / approval / non-allowed scope / no-team; MEMBER/autonomous/title-less denied) |
| `tests/unit/portfolio-ledger.test.ts` (7) | monotonic seq, ledgerHasIssue bind seq↔token (+ wrong-seq + non-issue-op), reconstruct replay==store, chain verifies under host key |
| `tests/unit/portfolio-no-sudo.test.ts` (4) | **R32**: MANAGER agent POST with NO X-Sudo-Token → 201; no `sudo_required`; static: route never imports/calls `requireSudoToken`; route not strict in security-registry |
| `tests/services/portfolio-create-agent-authz.test.ts` (5) | integration: COS denied→MANAGER mints mandate→granted (repeatable); one-shot approval granted→consumed→2nd denied; target-pinned approval |

## Key technical decision worth flagging (test infra)

`portfolio-check.ts` and `portfolio-issue-guard.ts` (part-1 code) reach the registries
via runtime **`require('@/lib/...')`**. **vitest's `resolve.alias` rewrites only ESM
`import`, NOT runtime `require('@/...')`** — verified empirically: even a plain
`require('@/lib/validation')` of a real module throws "Cannot find module" under vitest,
and `vi.mock('@/lib/agent-registry')` does NOT make it resolvable. Since `vitest.config.ts`
was out of edit scope, the tests redirect those two specifiers via a per-file
`Module._resolveFilename` patch to two CJS stubs
(`tests/unit/__portfolio_stubs__/{agent,team}-registry.cjs`, `__setAgents`/`__setTeams`
controllable). This lets the REAL `canIssue`/`issuerStillValid` run against controllable
registry data. (Side note: part-1's source files carry a pre-existing eslint error —
`@typescript-eslint/no-var-requires` disable directive for a rule the repo's
eslint-config doesn't register; I deliberately used bare `require` with no disable
comment in the new tests, matching `groups-service.ts`, so the new files lint clean.)

## NOT done (correctly out of scope)

Spec §3 also lists DeleteAgent + DeleteTeam portfolio-revoke hooks in
`services/element-management-service.ts` — that file is NOT in my allowed edit set
(part-1 added only the ChangeTitle G14e revoke). Those revoke cascades remain for the
orchestrator/another part. Did NOT touch `lib/agent-auth.ts`, `lib/route-auth.ts`,
`lib/communication-graph.ts`, `security-registry.json`, `types/ledger.ts` (the 3
portfolio ops were already present), or `vitest.config.ts`.

## Files
- Edited source: `lib/sudo-guard.ts`, `services/teams-service.ts`, `lib/ledger-startup.ts`, `app/api/teams/route.ts`
- New tests: `tests/unit/portfolio-{store,sign,check,issue-guard,ledger,no-sudo}.test.ts`, `tests/services/portfolio-create-agent-authz.test.ts`
- New test fixtures: `tests/unit/__portfolio_stubs__/{agent,team}-registry.cjs`
