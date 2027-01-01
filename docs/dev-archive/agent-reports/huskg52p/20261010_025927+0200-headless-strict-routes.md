# HUSKG52P headless strict routes

## Meaning of DELEGATED_STRICT_ROUTES
services/headless-router.ts:4825-4834 (comment + const), consulted at :4800 before the `routes` scan. Strict routes served by delegating to the full-mode Next.js twin (delegateNextRoute) so the sudo gate is not forked. Currently one entry: `DELETE /api/agents/cemetery`.

## Test
tests/unit/headless-strict-routes-vs-registry.test.ts (4 tests, all green): positive control (registry strict count > 40 and equals guard tables' union; delegated list non-empty), every delegated entry is strict in security-registry.json, and declared in lib/sudo-guard.ts tables (SYSTEM_OWNER_ONLY_STRICT, AGENT_POLICY_PENDING, STRICT_AGENT_RULES).
Normalised: registry `METHOD_/path` -> `METHOD /path` (first `_` after the method), same replace as lib/sudo-guard.ts readStrictRouteKeys. Nothing else.
Only code change: `export` on DELEGATED_STRICT_ROUTES (headless-router.ts:4834).

## Neuters (restored; git diff --stat services lib = 1 line)
- misspelled entry `.../cemeteryX`: 2 red (every ... strict route in security-registry.json; ... declared in the lib/sudo-guard.ts tables)
- bogus entry `GET /api/bogus-nonstrict`: same 2 red.

## Checks
vitest 4/4 green; tsc --noEmit exit 0 (empty); eslint --quiet exit 0 (empty). Logs in this folder.

## Text-level measurement (NOT verified enforcement)
Method: regex over `method: 'X', pattern: /.../` lines (254 entries found), each strict path template probed with `[x]`->`abc`; "visible check" = sudo|requireSudoToken|delegateNextRoute|isSystemOwner|requireAidTitle within 40 lines after the entry. Entries with other shapes would be missed; check text is a heuristic.
52 strict: 25 with NO headless entry, 7 with entry but no visible check, 20 with a visible check (cemetery DELETE via delegation list).
Sibling file measure.txt holds the lists with line numbers. Summary:

### No headless entry (25)
POST /api/agents/[id]/continuity/compact
POST /api/teams/create-with-project
POST /api/governance/email/configure
DELETE /api/governance/email
DELETE /api/settings/marketplaces
POST /api/agents/[id]/ensure-core
GET /api/agents/[id]/block-state
POST /api/agents/[id]/prompt/answer
POST /api/agents/[id]/queue
POST /api/agents/[id]/panel
POST /api/sessions/[id]/kill
PATCH /api/settings/security
PATCH /api/settings/agent-plugin-whitelist
PATCH /api/settings/auto-update
POST /api/settings/auto-update/run
POST /api/governance/maestro-delegate
DELETE /api/governance/maestro-delegate
POST /api/agents/foreign-approvals/[id]/approve
POST /api/agents/foreign-approvals/[id]/reject
POST /api/system/aid-recover
POST /api/oauth-rotator/reauth/start
POST /api/oauth-rotator/reauth/complete
POST /api/auth/dev-token
PATCH /api/auth/dev-token
DELETE /api/auth/dev-token

### Entry, no visible check (7, file:line of entry in services/headless-router.ts)
DELETE /api/agents/[id]/session @1430
PATCH /api/agents/[id]/session @1414
POST /api/teams @3663
PUT /api/teams/[id]/orchestrator @3546
DELETE /api/teams/[id]/orchestrator @3574
GET /api/agents/[id]/probe @1833
DELETE /api/sessions/[id] @917
