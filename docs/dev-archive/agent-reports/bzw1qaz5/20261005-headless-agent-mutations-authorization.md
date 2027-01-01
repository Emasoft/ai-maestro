# Headless agent mutations vs twins (TRDD-BZW1QAZ5, 2026-10-05)

Lines are in services/headless-router.ts before my edit (metadata 1896-1925, transfer 1746, PATCH/DELETE agent 2089/2105).
Twins: app/api/agents/[id]/metadata/route.ts, app/api/agents/[id]/transfer/route.ts, app/api/agents/[id]/route.ts.

## Step 1 — table

| route | headless checked (in order) | twin checks (in order) | service enforces by itself | authorize() for a signed-in non-owner user with no agentId (model ON) | verdict |
|---|---|---|---|---|---|
| PATCH metadata | NOTHING: `readJsonBody` then `updateAgentById(id,{metadata})` with no requester (:1905-1915). The semantic gate in handle() proves only a valid credential exists. | uuid check 400; `authenticateFromRequest` error -> `auth.status\|\|401`; JSON parse 400; `ChangeMetadata(id, md, buildAuthContext(auth), {mode:'merge'})`; error map 404/403/400 | updateAgentById with null requester: no governance check at all. ChangeMetadata gate0Auth('modify-agent'): owner ok; otherwise authorize(): self / MANAGER / owning COS | denied: `User "user" is not authorized to modify-agent via the AI Maestro API` (authorize M1/U1 branch; gate0Auth forwards userId/userTitle). With the headless null requester this caller was NOT refused: it wrote metadata. | WEAKER: no authentication, no modify-agent authorization. FIXED. |
| DELETE metadata | NOTHING: `updateAgentById(id,{metadata:{}})` (:1916) | same as PATCH with `{mode:'clear'}` | same | same | WEAKER. NOT FIXED (DELETE path, per instruction). Same fix as PATCH applies (authenticate + ChangeMetadata clear); delegation not needed, the twin has no sudo. |
| POST transfer | NOTHING: `readJsonBody` then `transferAgent(id, body)` (:1746). No authentication in-handler. | `enforceAuth` (authenticate + write-block); `requireSudoToken('POST','/api/agents/[id]/transfer')` (sudo-guard.ts:382 maps it to action change-title on target id); uuid 400; JSON 400 | transferAgent takes no requester and checks none: only agent exists, target URL in hosts.json (SSRF), mode | for the sudo action 'change-title' the user branch denies; headless never reaches an authorize | WEAKER (no auth, no sudo). NOT FIXED (TRANSFER path). Delegation WOULD apply cleanly: `delegateNextRoute(req,res, mod.POST, '/api/agents/'+id+'/transfer', {method:'POST', params:{id}, withBody:true})` from an in-table handler (same as hard delete at :2118); it forwards Authorization/Cookie/X-Agent-Id/X-Sudo-Token. Fail closed: headless mints no sudo token. It would reddening the two pin tests below (neither-list loses `POST_/api/agents/[id]/transfer`, delegated list gains it). Caller: components/TransferAgentDialog.tsx:126 (fetch; credentials by cookie). |
| PATCH agent | `authenticateAgent` error -> `auth.status\|\|401`; `updateAgentById(id, body, auth.agentId)` with NO AuthContext (:2089-2103). The comment "no headers = no governance" was stale: authenticateAgent returns 401 with no credentials since SEC-PHASE-6. | uuid 400; authenticate 401; JSON 400; if `bodyHasChangeableField(body)` -> `requireSudoToken('PATCH','/api/agents/[id]')`; `updateAgentById(id, body, auth.agentId\|\|null, buildAuthContext(auth))` | updateAgentById: with a requester id, non-MANAGER/non-COS/non-owning-COS gets 403 (layer 5). With NO requester id: no check on plain fields. Change* pipelines read `authContext`, falling back to `{agentId, isSystemOwner: !requestingAgentId}` when none is passed. | for 'modify-agent'/'change-title' denied (as above). Via the headless call: requester null AND no AuthContext, so the Change* fallback built `isSystemOwner:true`: the non-owner user was treated as the owner. Plain fields (label/tags): a null requester is unchecked in the twin too (parity, not fixed by this change). | WEAKER: (a) no sudo confirmation for Change* fields (name, title, folder, avatar, program, programArgs, githubRepo); (b) AuthContext not passed (non-owner user read as owner; title/team absent). FIXED by delegating to the twin handler. |
| DELETE agent | (already handled earlier today) hard delete delegated; soft: authenticate + DeleteAgent with context | | | | not in scope |

## Step 2 — what changed (services/headless-router.ts only, two handlers)

1. `PATCH /api/agents/:id/metadata`: authenticate (401), `ChangeMetadata(..., buildAuthContext(auth), {mode:'merge'})`, twin error map. Response `{metadata}` read back via `getAgentById`.
2. `PATCH /api/agents/:id`: in-table handler now delegates to app/api/agents/[id]/route PATCH via `delegateNextRoute` (withBody).

Neither transfer nor DELETE metadata touched.

## Callers (grep of scripts/ components/ app/ hooks/ lib/)

- PATCH /api/agents/:id (all send credentials; UI via sudoFetch with cookie and retries with X-Sudo-Token on 403 sudo_required; shell via auth_args):
  components/AgentProfilePanel.tsx:272 `{preferences:{autoContinue}}` (plain), :339 `{programArgs}` (Change*), :403 `{program}` (Change*); components/AgentProfile.tsx:149 `{[field]:value}` (any field); components/zoom/AgentProfileTab.tsx:164 `{name,label,avatar,owner,team,program,...}` (Change*); scripts/agent-commands.sh:1238, :1348, :1412 (`-X PATCH` with `auth_args`, body `$payload`/`{workingDirectory}`), no sudo token (comment says agents cannot earn one, and 403 is handled there).
- PATCH /api/agents/:id/metadata: NO caller found under scripts/ components/ app/ hooks/ lib/ (only the twin and the router). 
- POST /api/agents/:id/transfer: components/TransferAgentDialog.tsx:126 only.

## Two lists

### AUTHORIZATION changes
- metadata PATCH: unauthenticated -> 401 (previously wrote); non-modify-agent callers refused (a MEMBER on another agent gets 400 as in the twin, whose status map only knows forbidden/authoris(z)e; a model-ON non-owner user gets 403).
- agent PATCH: Change*-owned fields now need an accepted X-Sudo-Token (headless cannot mint one: a headless caller without one now gets 403 sudo_required; shell callers with an agent token were already unable to earn one and handle 403). The Change* pipelines now receive the real AuthContext (non-owner user no longer reads as owner).

### PAYLOAD / behaviour changes
- agent PATCH: malformed/empty JSON now answers the twin's 400 `Invalid JSON body` (before: readJsonBody error -> 500); non-UUID id 400 (twin) instead of 404; non-JSON content is read by the twin, not readJsonBody (1 MB cap no longer applies there: the twin's `request.json()` has no explicit cap in this route).
- metadata PATCH: I kept the headless body tolerance (`?? {}` for an empty body, so an empty body is a 200 no-op where the twin answers 400); a malformed JSON body still goes through readJsonBody (see note) -> 500. A non-UUID id returns the service 404 where the twin returns 400. No request or response shape change otherwise: response `{metadata}`.

## readJsonBody
Caps the body at 1 MiB (destroys the request, error `statusCode: 413`, mapped to 413). Empty body -> null. Malformed JSON rejects with an Error carrying `status = 400`, BUT handle()'s catch only maps `statusCode === 413`; every other error becomes 500 `Internal server error`. So malformed JSON is a 500 on every handler that uses it (twins answer 400). Not changed.

## Tests
New: tests/unit/headless-agent-mutations-authorization.test.ts (15 tests, real router; real ChangeMetadata gate 0 for the refusal cases; authenticate seam, sudo token store and observed services replaced at module boundary). Passes 15/15; tsc: 0 lines.

Neuters (one at a time, original lines put back, restored by fastedit join, cmp-proved):
- metadata PATCH original: 9 red (all 9 metadata tests, incl. both 401 cases, MEMBER, non-owner, MANAGER, owner, 3 status-map).
- agent PATCH original: 4 red (sudo_required for name; owner context; agent non-owner context; non-owner user context). The 401 case stays green by design (the old handler also refused).

## Existing tests that went red (the finding; pins are shrinking ledgers, I may not write those files)
Run of the headless corpus: 54 files, 2 failed, 3 tests red, 802 green.
1. tests/unit/headless-handler-auth-ledger.test.ts > "the ledger carries no stale entries": UNGUARDED_LEDGER entry `PATCH /^\/api\/agents\/([^/]+)\/metadata$/` is guarded now; delete it from the ledger.
2. tests/unit/headless-strict-route-authz-coverage.test.ts > "pins the exact set of strict routes ... NEITHER": `PATCH_/api/agents/[id]` left the list (now delegated); remove it from the expected `neither` array (11 remain; `POST_/api/agents/[id]/transfer` stays).
3. same file > "reports the DELEGATED routes": add `'PATCH_/api/agents/[id] -> app/api/agents/[id]/route [requireSudoToken]'` to the breakdown (sorted: after `DELETE_/api/agents/[id]...`).
These record intended progress; nothing was weakened. Stderr noise `[ChangeMetadata] FAILED ... getAgent export is not defined` comes from other pre-existing tests with partial registry mocks, not from this change.

---
# ADDENDUM (coordinator decision, same day) — SUPERSEDES the agent PATCH parts above

The agent PATCH is NO LONGER delegated. Sections above that describe delegation, the sudo requirement for headless agent PATCH, the payload changes for agent PATCH, the agent PATCH neuter result and the 3 red pin tests are superseded by this addendum. Metadata PATCH is unchanged.

## What the agent PATCH handler does now
In-table handler kept: read body, authenticate, 401 on auth.error, then `updateAgentById(params.id, body, auth.agentId || null, buildAuthContext(auth))` — the arguments the twin passes (twin route :120-ish). updateAgentById already accepts `(id, body, requestingAgentId?, authContext?)`, so no parameter was invented. Nothing else changed.

## Two lists (final)
### AUTHORIZATION changes
- metadata PATCH: unauthenticated -> 401 (previously wrote); modify-agent enforced by ChangeMetadata gate 0 (MEMBER on another agent: 400 as the twin's status map; model-ON non-owner user: 403).
- agent PATCH: the Change* pipelines now receive the real AuthContext, so a signed-in non-owner user (model ON) is no longer read as the system owner (real updateAgentById/ChangeName refuses it with 409 "not authorized to modify-agent") and gates see title/team. Requester argument is `auth.agentId || null` (was undefined; same meaning).
### PAYLOAD / behaviour changes
- agent PATCH: none (same body handling, same errors, same status codes).
- metadata PATCH: empty body stays a tolerated no-op 200 (twin: 400); malformed JSON stays 500 via readJsonBody (twin: 400); non-UUID id gets the service 404 (twin 400). Response shape `{metadata}` unchanged.

## OPEN QUESTION FOR THE USER (not a defect fixed here)
Full mode requires a sudo confirmation for Change*-owned fields (name, title, folder, avatar, program, programArgs, githubRepo) on PATCH /api/agents/[id]; headless does not, and headless cannot mint a sudo token. Closing that gap by delegation would make those fields unchangeable in headless mode; the owner's ruling covers hard delete and purge only. Decision needed.

## Still WEAKER and NOT fixed
- POST /api/agents/:id/transfer: no authentication, no sudo (twin: enforceAuth + requireSudoToken). Delegation via delegateNextRoute would apply cleanly (would move `POST_/api/agents/[id]/transfer` from the NEITHER pin to the delegated breakdown in headless-strict-route-authz-coverage.test.ts).
- DELETE /api/agents/:id/metadata: no authentication, no authorization (`updateAgentById(id,{metadata:{}})`). Same inline fix as PATCH (authenticate + ChangeMetadata mode 'clear', twin has no sudo).

## Tests / neuter / final counts
- tests/unit/headless-agent-mutations-authorization.test.ts rewritten for the new shape: 14 tests (9 metadata, 5 agent PATCH): bad credentials 401; owner and authorized MANAGER change `name` without a sudo token; non-owner user (model ON) gets isSystemOwner false in the context; non-owner user changing `name` is refused 409 by the real updateAgentById/ChangeName (registry row stubbed). The sudo-token fixture was dropped.
- Neuter, agent PATCH: old call `updateAgentById(id, body, auth.agentId)` put back -> 4 red: owner context, authorized agent context, non-owner context, non-owner refused end to end. Restored via fastedit join, cmp proved. Metadata neuter from before (9 red) unchanged.
- tests/unit/headless-handler-auth-ledger.test.ts: removed the metadata PATCH entry from UNGUARDED_LEDGER (1 line; nothing else touched).
- tests/unit/headless-strict-route-authz-coverage.test.ts: NOT edited — with no delegation the agent PATCH classification did not change and its two tests pass as they were.
- Final: 54 headless test files, 804 tests, 0 red; `tsc --noEmit` 0 lines.
