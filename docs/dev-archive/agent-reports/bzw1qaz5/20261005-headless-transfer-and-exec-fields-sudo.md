# BZW1QAZ5 — headless transfer and execution-field update delegated to full-mode handlers

## Changes (services/headless-router.ts)
- Transfer: the in-table `POST /api/agents/:id/transfer` handler now delegates the whole route (delegateNextRoute, withBody) to app/api/agents/[id]/transfer/route. The DELEGATED_STRICT_ROUTES table is exact-string keyed (`METHOD pathname`) and cannot hold a path with an id, so the in-handler form (as for hard delete) was used. Nothing is authenticated or parsed before delegating. The `transferAgent` import became unused and was removed.
- Agent update: `PATCH /api/agents/:id`: after readJsonBody, a body with an own key among program, programArgs, workingDirectory is delegated AS A WHOLE to the full-mode PATCH (before any authentication in the table handler). Other bodies unchanged.
- Body hand-over: a consumed request stream cannot be re-read (readRawBody would hang on a real stream), so readJsonBody now stores the raw text in a WeakMap (`consumedBodies`) and delegateNextRoute(withBody) uses it before falling back to readRawBody. This extends delegateNextRoute and readJsonBody (both in the router file).
- Field list: `EXEC_FIELD_NAMES = CHANGEABLE_FIELDS.filter(in a hard-coded set)`, with a load-time throw if the filter does not yield all three. HARD-CODED: exactly 'program', 'programArgs', 'workingDirectory'. agents-core-service exports no alias for these three (CHANGEABLE_FIELD_ALIASES is ['alias'], which maps to `name`), so no alias is listed. types/agent.ts has no deprecated alias for them either. The brief asked for "one legacy alias each": none exists, so no such test cases.

## Service-vs-detector (brief item 3)
The service reads `body.program`, `body.programArgs`, `body.workingDirectory` at the top level by exact key; no case folding, no unwrapping. Detector uses own-key presence (same as bodyHasChangeableField). Tests: Program / PROGRAMARGS / workingdirectory and `{agent:{program}}` / `{updates:{workingDirectory}}` are NOT delegated and the service would not act on them (so ignoring them is consistent). `{program:null}` is delegated (key present; the service acts on a null programArgs and ignores a null program; stricter is fine).

## Finding (important): agents never face the sudo gate
lib/sudo-guard.ts requireSudoToken: an agent caller (Bearer token) skips the sudo token and is authorized by title (requireAidTitle; transfer maps to action change-title). Only the system owner needs the token. So, with delegation: owner without token -> 403 sudo_required (tested); ordinary agent -> 403 aid_title_forbidden (tested, transfer); MANAGER agent without token -> reaches the service (tested, transfer and program update). This is exact parity with full mode, but it means a MANAGER agent can still transfer an agent to a destination URL of its choosing, and can still set program/programArgs/workingDirectory, in headless mode. The brief's expectation "MANAGER without token refused" does not hold in full mode either; I tested the real behaviour. Needs an owner/orchestrator decision.

## Callers (who is affected)
- Transfer: components/TransferAgentDialog.tsx:126 uses plain fetch, no sudoFetch, no token. In full mode it is already refused for the owner; it can never supply a token. Headless now behaves the same (owner UI transfer unavailable). No script calls it.
- PATCH with program/programArgs/workingDirectory: components/AgentProfilePanel.tsx (program), AgentProfile.tsx, zoom/AgentProfileTab.tsx use sudoFetch (can supply a token from the UI; headless has no route to mint one, /api/auth/sudo-password is not served, so unavailable in headless unless a token is held). scripts/agent-commands.sh (update ~1238, rename ~1348, directory ~1412) sends no sudo header; agents run it with AID_AUTH, so they are judged by title, owner CLI use gets 403 sudo_required.
- Not audited and NOT touched by this change (other launch-affecting routes): rename (`name`), title change (`governanceTitle`), config/deploy (agents-config-deploy-service route), skills add. Change 2 does not close the launch-injection risk; these are unaudited.

## Tests
New: tests/unit/headless-transfer-and-exec-fields-require-sudo.test.ts, 27 tests, real router, real Readable body. Covers owner/MANAGER/ordinary transfer, any mode, positive control with token (service called with id and whole body), bad UUID and bad JSON with token, each exec field, null, mixed body refused whole, mixed body with token reaches service once with both fields, plain name/title/label not delegated, empty body, casing, wrappers.
Inventory updates (stale because of this change): headless-strict-route-authz-coverage.test.ts — `PATCH_/api/agents/[id]` and `POST_/api/agents/[id]/transfer` moved from the NEITHER pin to the DELEGATED breakdown (both [requireSudoToken]); headless-handler-auth-ledger.test.ts — removed the stale `POST .../transfer` UNGUARDED_LEDGER entry. headless-agent-mutations-authorization.test.ts: no case contradicts; unchanged.

## Neuters (good copy /tmp/hts/good.ts, restored with fastedit join, cmp identical)
- A (transfer delegation replaced by direct transferAgent call): 7 red — owner-without-token, ordinary-agent, the 3 "old handler cannot be reached" modes, bad UUID, bad JSON.
- B (execution list emptied): 6 red — program, programArgs, workingDirectory, program:null, ordinary-agent workingDirectory, mixed body.

## Checks
- vitest (all files containing "headless" in tests/unit, governance, services): 55 files, 837 tests, 0 red (after the inventory updates; before them 3 red, all the two stale entries above).
- tsc --noEmit: 0 lines.
- eslint on the router and new test --quiet: 1 error at router line ~3876, "Definition for rule 'deprecation/deprecation' was not found" — pre-existing config issue on an untouched line.
- Unverified: no live server run; sudo token faked as in the hard-delete test.
