# Headless-parity authorization fixes (governance audit follow-up)

Date: 2026-07-14
Branch: governance-rules
Scope: ONLY headless-parity holes (guard present in full mode, absent in the
`services/headless-router.ts` twin). No new policy. The two already-fixed holes
(mint-MANAGER `a5256fd8`, R17.14 core-plugin-uninstall `89b0d017`) were the pattern.

Result: **fixed 2 · skipped-needs-ruling 1 · commit 1f1a53f1**

Verification: `tsc --noEmit` = 0 errors; `yarn test --run
tests/unit/headless-router-auth-mirror tests/authorization.test.ts` = **88 passed**
(42 authorization + 46 auth-mirror, incl. 8 new).

---

## Fixed

### FIX 1 — PUT /api/teams/[id] · RBAC bypass (manage-team) + strict-body injection

- **Rule:** R3.6 / R3.8 / R1.5 (manage-team → MANAGER-only) and R1.5 / R8 (strict body; `blocked:false` / `id` injection).
- **Hole:**
  - Full mode ENFORCES: `app/api/teams/[id]/route.ts` PUT — `requireSudoToken('PUT','/api/teams/[id]')` → `authorize('manage-team')` (MANAGER-only for agents) at lines 145-150; `UpdateTeamSchema` is `z.…().strict()` (lines 16-40); strips `type`/`chiefOfStaffId`/`orchestratorId` (line 115); runs `ChangeTeam` auto-title transitions on membership change (lines 165-196). The route's OWN comment (lines 123-137) documents that without the gate the request "falls straight through to updateTeamById → checkTeamAccess — which authorizes ANY team MEMBER … an RBAC bypass."
  - Headless was MISSING it: `services/headless-router.ts` old PUT handler (pre-fix lines 2892-2906) — `authenticateAgent` then `updateTeamById(params.id, { ...body, … })` directly. Only authorization was `updateTeamById → checkTeamAccess`, which admits any team member (`lib/team-acl.ts`). Raw rest-spread `{...body}`, no zod `.strict()` → a non-MANAGER member could rename the team, add/remove members, relink `githubProject`, or inject `{"blocked":false}` (clearing the manager-gated freeze).
- **Fix:** forward through the hardened Next.js PUT via `delegateNextRoute` (the same forward used by mint-MANAGER / governance-password / the strict `/api/trdd/*` + `/portfolio` handlers). Inherits the full gate stack — `isValidUuid`, `requireSudoToken → authorize('manage-team')`, zod `.strict()`, field stripping, ChangeTeam. Route is `strict` in `security-registry.json`, so an `X-Sudo-Token` rides along via `forwardAuthHeaders`. Removed the now-unused `updateTeamById` import.
- **Test:** `tests/unit/headless-router-auth-mirror.test.ts` new describe block — credential-less PUT → 401 `auth_required` (no mutation); forged token → 401 (delegated auth, not `auth_required`, no team data); **DELEGATION-proof:** forged token + malformed id → **400** "Invalid team ID format" (full mode runs `isValidUuid` BEFORE auth; the old direct handler authenticated first → would have been 401). The 400-vs-401 gate-order difference is the load-bearing guard that a future "simplify back to a direct `updateTeamById()`" turns red.
- **Commit:** `1f1a53f1`

### FIX 2 — POST /api/sessions/[id]/restart · R10 manager-gate

- **Rule:** R10 (manager-gated team governance — team agents hibernated until a MANAGER exists).
- **Hole:**
  - Full mode ENFORCES: `app/api/sessions/[id]/restart/route.ts` lines 97-107 — after `authorize('restart-session')`, if the target agent is in a team AND `!getManagerId()` → 403 "Cannot restart team agent: no MANAGER exists on this host."
  - Headless was MISSING it: `services/headless-router.ts` restart handler (~895-980) had `authenticateAgent` + `authorize('restart-session', agent?.id)` (both already present from TRDD-HGE9T6VT/BF3JN4TL) but NO manager-gate → a team agent could be relaunched on a MANAGER-less host.
- **Fix:** mirror the exact full-mode check inline immediately after the `restart-session` authorize — `if (agent && !getManagerId() && isAgentInAnyTeam(agent.id))` → 403, same message. `getManagerId` was already statically imported; added `isAgentInAnyTeam` to the existing `@/lib/team-registry` import. The `/stop` route has no such gate in full mode and is left unchanged.
- **Test:** forged-token adversarial cases for `/stop` and `/restart` (401, not `auth_required`, no `success`) guard the auth-layer parity the R10 gate builds on. NOTE — the manager-gate itself runs after authenticate+authorize, so the forged-token harness cannot reach it; its condition is byte-identical to full mode's and is exercised there by the governance suite (not touched per task constraint).
- **Commit:** `1f1a53f1`

---

## Skipped — needs a USER ruling

### R32.2 / R32.3 — USER-side sudo re-entry on strict routes in headless (whole-router)
`services/headless-router.ts` deliberately has NO sudo layer of its own (self-documented at line ~585: "this router has no sudo layer of its own"). A system-owner **session cookie** performs strict operations (delete agent/team, patch agent, stop session) with no governance-password re-entry, whereas full mode's `requireSudoToken` re-prompts the human. The R28-R32 audit itself states this does **not** violate R32.2's literal wording — R32.2 *permits* but does not *mandate* the sudo prompt. Whether headless MUST re-prompt (or whether the strict routes should universally forward through the Next.js handlers so the sudo gate runs) is a **new policy decision**, not a parity mirror of a decided full-mode answer. Skipped. (The one concrete instance that was ALSO a pure RBAC bypass — team PUT — is closed by FIX 1, which happens to inherit the sudo gate via delegation.)

---

## Skipped — verified NOT a parity hole (no ruling needed; recorded for the map/audit)

- **POST /api/agents/role-plugins/install** (audit candidate: "install pipeline bypass"). Headless (lines ~3206-3226) ALREADY has `authenticateAgent` + `authorize('manage-skills')` — the AUTHORIZATION decision is mirrored. The only divergences are (a) the router-wide, deliberately-absent sudo layer (same as the R32.2 ruling item) and (b) bypassing the `ChangePlugin` gate PIPELINE, whose remaining gates are correctness/invariant checks (marketplace/quad-identity), not authorization guards. No missing *authorization* guard → not a headless-parity authz hole. If full mode's `ChangePlugin` enforces an install-time INVARIANT headless should also enforce (symmetric to the R17.14 uninstall guard), that is a separate correctness task, not this category.
- **Session stop / restart "missing authorize()"** (audit candidates H2 as originally phrased). FALSE on verification: `authorize('send-command', …)` (stop, line ~881) and `authorize('restart-session', …)` (restart, line ~905) are ALREADY present in headless (added by TRDD-HGE9T6VT / TRDD-BF3JN4TL). The report's cited mechanism was stale; the real residual gap was the restart manager-gate → closed as FIX 2.
- **R12/R16 "whole-router no requireSudoToken/requireAidTitle" umbrella.** The concrete RBAC instance (team PUT) is closed by FIX 1. The general "router has no sudo layer" is deliberate architecture → folds into the R32.2 ruling item above.

---

## Map rows to update (I did NOT edit `docs/GOVERNANCE-ENFORCEMENT-MAP.md` — per task)

These rows move UNENFORCED → ENFORCED in headless as of commit `1f1a53f1`:

| Rule | Route | Headless before | Headless after |
|---|---|---|---|
| R3.6 / R3.8 / R1.5 (manage-team, MANAGER-only) | PUT /api/teams/[id] | UNENFORCED (any team member via checkTeamAccess) | ENFORCED (delegated → authorize('manage-team')) |
| R1.5 / R8 (strict body; `blocked:false` / `id` injection) | PUT /api/teams/[id] | UNENFORCED (raw rest-spread) | ENFORCED (delegated → zod `.strict()`) |
| R10 (manager-gate on team-agent restart) | POST /api/sessions/[id]/restart | UNENFORCED (no manager-gate) | ENFORCED (mirrored inline) |
