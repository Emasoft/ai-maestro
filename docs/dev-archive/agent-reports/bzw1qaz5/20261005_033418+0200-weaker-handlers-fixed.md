# BZW1QAZ5 — weaker headless handlers fixed (services/headless-router.ts)

## BREAKS SHIPPED CALLER: none found (see caller table). All callers found send NO credential at all, so the headless global credential gate already 401s them before and after this change.

## Rows fixed (twin gate -> what was added; tests = refusal + positive control per row)
| row | route | twin gate | added | neuter red set |
|---|---|---|---|---|
| W1 | POST agents/:id/config/deploy | `authorize(auth,'modify-agent',id)` | same authorize, 403 authz.reason, before body read; the old `!auth.agentId -> 401` (stricter than twin for the owner) removed so the gate equals the twin | N2: 1 red (MEMBER case) |
| W4 | GET agents/cemetery/download | `if (auth.agentId) 403 'Only the system owner can access cemetery archives'` | `!buildAuthContext(auth).isSystemOwner` same message | N3: 3 red (member, manager, non-owner user) |
| W4 | GET agents/cemetery (list) | same | same check added | NOT TESTABLE: unreachable (see findings) |
| W5 | POST agents/import | enforceAuth + owner-only strict | isSystemOwner, message of lib/sudo-guard decideAidTitle, before multipart read | N3: 3 red |
| W3 | POST agents | `authorize(auth,'create-agent')` (+sudo, not mirrored) | authorize before body read | N2: 1 red |
| W6 | POST governance/trust, DELETE governance/trust/:hostId | enforceSystemOwner + password | isSystemOwner 'Forbidden — system owner only', before body | N1: 3 red each |
| W9 | GET agents/:id/messages | requireAuth + passes auth.context | authenticateAgent added (there was NO auth call) + `buildAuthContext(auth)` as 3rd arg of listMessages | N3: 5 red |
| W7 | docker/create, create-persona, create-from-toml | `authorize(auth,'create-agent')` | authorize | N2: 1 red each |
| W7 | hosts POST/PUT/DELETE, organization POST, agents/startup, directory/sync, normalize-hosts, webhooks/:id/test, domains/:id PATCH/DELETE, creation-helper/raw-materials POST | enforceSystemOwner | isSystemOwner | N1: 3 red each (39 total), 0 positive controls red |
| W7 | amp/addresses POST/PATCH/DELETE, email/addresses POST/PATCH/DELETE | `authorize(auth,'modify-agent',id)` | authorize before body | N2: 1 red each |
| W8 | POST auth/login | isLockedDown 503 + per-IP `auth-login:<ip>` + global `auth-login:global` cap 200 + resetRateLimit(per-IP) on success | same helpers/keys/messages | N3: 3 red (lockdown, per-source, global) |
| W2 | PATCH agents/:id/session | explicit `{command, requireIdle, addNewline}` | same three fields; raw body no longer forwarded | N3: 2 red (unblock-prompt, view-agent not-forwarded) |

Quoted twin for W2 (app/api/agents/[id]/session/route.ts): `sendAgentSessionCommand(id, { command, requireIdle, addNewline: body.addNewline }, auth.context)`. The twin also has a `commandKey` allowlist (destructive keys need sudo) — NOT mirrored: headless has no sudo, and the service ignores commandKey today. Headless has NO twin of app/api/agents/[id]/prompt/answer (grep for `prompt/answer` in the router: none); that full-mode route is the only place passing `authAction:'unblock-prompt'` (`{command, requireIdle:false, addNewline:true, authAction:'unblock-prompt'}`), so headless forwards authAction nowhere.

Stricter than twin (non-owner user also refused when the user-authority model is on; the twin's own check is the hand-rolled `if (auth.agentId) 403`): W4 cemetery list + download. (Others use enforceSystemOwner, which is buildAuthContext().isSystemOwner — equal. W5's twin refuses agents via the sudo guard; user-model behaviour there is the sudo user path, so also listed as possibly stricter.)

## Audit rows that did NOT match / findings
- GET /api/agents/cemetery (list) is UNREACHABLE in headless: it is registered at L4161 after `GET /api/agents/([^/]+)` (L1968), which matches `cemetery` first (test run returned 404 from the agent lookup). Pre-existing shadowing; the added gate is untestable through the router. Fix = move the cemetery routes above the :id route (not done, out of the row).
- W1: audit said `if (!auth.agentId) 401`; correct, and it was STRICTER than the twin for the owner; removed (owner now allowed as in the twin).
- cemetery POST/DELETE use `if (auth.agentId)` (model-ON non-owner user not refused) — not in my rows, left; listed as remaining.
- vitest cannot see the user-authority flag in buildAuthContext (it uses a runtime `require('./governance')` that the mock does not reach; it reads OFF). My test therefore applies the model-ON flip in a wrapper exactly per lib/agent-auth.ts:395-399; the real buildAuthContext still runs for model OFF. Noted limit.
- W9 test: the real listMessages denial (denyForeignMailbox, runs before any disk access) answers the foreign-mailbox cases; allowed calls are stubbed. Own mailbox succeeds (200, service receives `{agentId, isSystemOwner:false}`); foreign refused 403 'Forbidden — you may only access your own mailbox'; MANAGER agent also refused on a foreign mailbox (matches twin: `auth.agentId !== id`).

## Rows left for a service change / not done
- PATCH/DELETE agents/:id/metadata (twin ChangeMetadata + gate0Auth): needs the service call to change (requestingAgentId/context) — not touched.
- POST agents/:id/transfer: service has no authz and does an unauthenticated self-fetch — not touched.
- W10 skills routes: service-level (checkConfigGovernance self-reconfigure) — not touched.
- Remaining cross-cutting: write-block/kill-switch (recordAuthFailure/Success on login too), sudo for headless.

## Callers of tightened routes (searched: ~/ai-maestro/scripts, server.mjs, lib/*.mjs; `plugin/` does not exist; ~/.claude/plugins/cache for *.sh *.py *.mjs *.js *.md)
| route | callers found | credential | refused after change? |
|---|---|---|---|
| POST agents/import | scripts/import-agent.sh:186; cached plugin docs (REFERENCE.md) name `aimaestro-agent.sh import` | none (curl -F, no auth header) | already 401 in headless (no credential); no change |
| POST normalize-hosts | server.mjs:2313 (startup fetch) | none | already 401 in headless; owner-only after. NOTE: in headless mode the startup normalization/sync already fails (no credential) — pre-existing |
| POST directory/sync | server.mjs:2331 | none | same |
| POST agents/:id/amp/addresses | scripts/amp-register.sh:350 (best-effort, `|| true`) | none | already 401 in headless; with a bearer it would be refused as self-modify by authorize (twin does the same) |
| POST auth/login | scripts/aimaestro-governance.sh:484 | password in body | allowed unless rate-limited/locked down (same as full mode) |
| GET organization / hosts reads | amp-helper.sh:449, server.mjs hosts fetches, shell helpers | none | NOT changed (reads only) |
| config/deploy, cemetery, governance/trust, messages, webhooks test, domains, raw-materials, docker/create, create-persona, create-from-toml, email/addresses, POST agents (curl callers only for reads: scripts/list-agents.sh, agent-helper.sh GET /api/agents) | none found in the searched trees | - | n/a |

## Existing tests corrected
- tests/unit/headless-strict-route-authz-coverage.test.ts (outside my file set; edited because it pinned the hole): assertion `expect(neither).toEqual([... 'POST_/api/agents', ...])` failed (POST_/api/agents now calls authorize) — removed it from `neither` and added it to `direct`. That test's comment recorded it as "genuinely unguarded ... Not fixed in this change".
- tests/unit/headless-handler-auth-ledger.test.ts: 23 ledger lines removed (one dated comment lists them).

## Checks
- tsc --noEmit: 0 lines (final). eslint (3 test files, --quiet): clean.
- vitest: new file 95 tests; with ledger, chief-of-staff and strict-route-coverage files: 4 files / 114 tests pass. Ran also 10 other router-driving files (headless-router-auth-mirror, teams-put-delegation, governance-aid-traversal, session-rename, amp-forwarded-from-peer-auth, sessions-me-parity, trdd-ordering, sync-defaults, r10-restart-manager-gate-parity, cemetery-purge-cascade): all pass.
- Neuters (router backed up to scratch, hash proven restored 360ac44d... after each): N1 owner checks 39 red / 0 positive red; N2 authorize checks 11 red / 0 positive; N3 import+cemetery-download+messages ctx+W2+login 16 red.
- shasum: services/headless-router.ts 360ac44d18180e721037d8f94ea5bb6f4b904bcf; headless-weaker-handlers-authorization.test.ts 3fd6168c550947253065a7075ed3671e8796251b; headless-handler-auth-ledger.test.ts cc5a8865853bbc0f04a8755d5fe83361a1650eb0; headless-strict-route-authz-coverage.test.ts 813d8f5e5eb0ad3476eb56d2e5eaef39efa33d32.
- Unverified: no neuter proving `isSystemOwner` vs bare `!auth.agentId` (argued by construction: PLAIN_USER has no agentId); not run: full suites.
