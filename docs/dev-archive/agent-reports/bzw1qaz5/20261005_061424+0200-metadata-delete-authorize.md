# metadata DELETE authorize - findings (no write landed)

## 1. Fields authorize reads (lib/authorization.ts)
authorize(auth: AgentAuthResult, action, targetAgentId, trdd) reads only: auth.error, auth.userId, auth.userTitle, auth.agentId,
auth.governanceTitle, auth.teamId (grep of `auth.*` in lib/authorization.ts; teamId read twice). It does NOT read ibctScope,
ibctMaxDepth or status (AgentAuthResult, lib/agent-auth.ts:33-56). Handler: services/headless-router.ts:1950-1975 builds
{agentId, governanceTitle, teamId, userId, userTitle} from buildAuthContext(auth), so TODAY no read field is dropped
(error is dropped but auth.error was already handled by the 401 return). It is drift-prone only: ibctScope/ibctMaxDepth are dropped.
Neighbours (router lines ~1639, 1803, 1812) call authorize(auth, 'modify-agent', params.id).

## 2. Handler change - NOT APPLIED
Intended: keep `if (!ctx.isSystemOwner)` guard, call authorize(auth, 'modify-agent', params.id), with a why-comment.
`fastedit edit services/headless-router.ts` (no symbol: handlers live inside the `routes` array) cannot do it:
 - deterministic merge only INSERTED (old block kept) - undone, git diff clean;
 - the model-merge path was killed rc=137 three times (the tool sends the whole ~5000-line file, "61025 > 40960 tokens").
Stopped per the no-fallback instruction. File unchanged (git diff --stat services/headless-router.ts empty).

## 3. Malformed JSON on PATCH metadata (read, not yet tested)
readJsonBody (router:353-395) rejects parse errors with err.status = 400 (NOT statusCode). The global catch (router ~5036-5042)
honours only `error?.statusCode === 413`, everything else -> 500 'Internal server error'. So the client gets 500 (read from code;
the comment at router:635-638 states the same). Proposed single-place fix: in that catch,
`const statusCode = error?.statusCode === 413 ? 413 : error?.status === 400 ? 400 : 500` with message 'Invalid JSON body' for 400.
Not applied (same fastedit limitation; an `after`/`replace` symbol would have to be `createHeadlessRouter`, i.e. a model merge of the whole function).

## 4/5. Tests and checks: not done (they depend on 2/3). Note the existing test file already covers metadata DELETE:
other agent -> 400 refused; self -> 400 refused; MANAGER and owner -> updateAgentById called; non-owner user -> 403. Only the malformed-JSON test is missing.
Suite file /tmp/suite5-full.txt ended exit=1 (not investigated; out of scope).
