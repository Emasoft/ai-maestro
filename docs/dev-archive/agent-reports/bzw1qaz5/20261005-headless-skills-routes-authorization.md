# TRDD-BZW1QAZ5 headless skills routes: authentication and authorization

## Exposure (read, services/headless-router.ts)
- Before the route table: structural gate (`_headlessHasCredential`, ~L4742) answers 401 `auth_required` when no credential-shaped header exists; semantic gate (`_headlessCredentialIsValid`, ~L4798, called in `handle` after matchRoute) answers 401 `invalid_credential` when `authenticateFromRequestAsync` errors. Neither is skipped for the skills routes (not in HEADLESS_AUTH_WHITELIST).
- So a request with NO or a garbage credential never reached these four handlers. The reachable hole was narrower: (a) any authenticated agent (e.g. a MEMBER) could mutate ANOTHER agent's skills, since no 'manage-skills' check ran and the service's own governance runs only on a non-null requester it received as the caller's id (it did check MANAGER/COS for an agent id, so a MEMBER was likely refused by the service, but the service text for the null case is "no governance"); (b) a credential the async gate accepts but the sync `authenticateAgent` rejects (an `eyJ` IBCT is the documented example, router comment ~L4806) produced `auth.error`, which the old line turned into null = ungoverned mutation. (b) is inferred from those comments, not executed.

## Twin checks per verb (app/api/agents/[id]/skills/route.ts, .../skills/settings/route.ts), in order
- PUT settings: isValidUuid 400; JSON body parse 400; authenticateFromRequest 401 (`auth.status || 401`); authorize 'manage-skills' 403; body.settings must be a non-null non-array object 400; service gets body.settings and `auth.agentId || null`.
- PATCH: uuid 400; JSON 400; auth 401; authorize 403; service(id, body, agentId||null).
- POST: same as PATCH, addSkill.
- DELETE: uuid 400; `skill` query missing 400; `type` query default 'auto'; auth 401; authorize 403; removeSkill(id, skill, type, agentId||null).
- No own-id rule and no sudo requirement on any of the four in the twin files (sudo for strict routes is not in these files).

## Change (services/headless-router.ts, only the four handlers plus a why-comment)
Each handler: body (as before), authenticateAgent, 401 `auth.status || 401`, `authorize(auth,'manage-skills',params.id)` -> 403, service with `auth.agentId || null`.
Beyond auth, mirrored where the twin does it: PUT passes `body.settings` (the old headless passed the whole body, wrapper included) and validates it 400 after authorization; DELETE answers 400 on missing `skill` before authentication and passes `query.type || 'auto'`.
NOT mirrored (not asked, left as is): the twin's isValidUuid 400 on the path id (the services validate/404 themselves), and invalid-JSON 400 (headless readJsonBody throws, router answers 500).

## Test: tests/unit/headless-skills-routes-authorization.test.ts (23 tests, all pass)
Per verb: no credentials 401; invalid credentials without status 401; MEMBER on another agent 403 ('member cannot manage-skills other agents'); MANAGER reaches service with its own id (positive control); system owner reaches service with null. Plus 3 twin-validation tests. Service never called on any refusal.
Note: "no credentials" at handler level is modelled as authenticateAgent returning an error (the router's own gate would otherwise answer first and never reach the handler).
`manage-skills` allows: self, MANAGER on any, COS on own team, system owner.

## Neuter (original `auth.error ? null : auth.agentId` line restored for one verb at a time; restore by fastedit join of saved parts, proved with cmp each time)
- PATCH: 4 red (no credentials, invalid credentials, MEMBER 403, owner-null) for PATCH.
- POST: 4 red, same four for POST.
- DELETE: 5 red, same four plus missing-skill 400.
- PUT: 6 red, same four plus both body.settings tests.
The owner-null test reddens because the original passed undefined, not null, to the service.
First neuter attempt used miscounted slices (transform error), discarded; rerun after correcting.

## Checks
- vitest: 53 headless/governance/services test files, 790 tests, all passed (includes the new file); no existing test went red.
- `tsc --noEmit`: exit 0, 0 lines.
- git status: only services/headless-router.ts modified and the new test file untracked. Scratch under /tmp/hsk/ (router.orig.ts, parts).
- Process note: I made one `cp -p` of the project router into /tmp/hsk as a read-only snapshot (then deleted it and rebuilt via fastedit join); no project file was written with cp.
