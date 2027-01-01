# TRDD-BZW1QAZ5 — cemetery GET + download owner check

Before (read): GET list `app/api/agents/cemetery/route.ts:49` and download `app/api/agents/cemetery/download/route.ts:21` both used `if (auth.agentId)` (plain agentId test, no buildAuthContext, no enforceSystemOwner). security-registry.json lists only `POST_/api/agents/cemetery` and `DELETE_/api/agents/cemetery` as strict; GET list and download are not listed, so the handler check is their only gate.

Change: both now `if (!buildAuthContext(auth).isSystemOwner)`; same 403 status and text ('Only the system owner can access cemetery archives'). download/route.ts import extended with buildAuthContext. Model OFF = legacy `!agentId`, unchanged.

Tests (tests/unit/cemetery-route-owner-check.test.ts, now 13, all pass): per handler (a) model-ON maestro owner 200 (listing / exact archive bytes), (b) model-ON signed-in plain user 403 with error text (download: body lacks archive bytes), (c) manager agent 403, (d) model OFF plain user 200.
Neuters (restore `if (auth.agentId)`): GET -> exactly "model ON: a signed-in non-owner user is refused 403 by the handler (no sudo guard on GET)" red, 12 green; download -> exactly "model ON: ... refused 403 and no archive bytes are returned" red, 12 green. Restored; shasum matches pre-neuter.

Caveat: the POST/DELETE handler owner checks remain un-isolatable from the sudo guard for a model-ON non-owner user (guard refuses first); restoring `if (auth.agentId)` there still leaves tests green. Only agent cases pin them.

Checks: tsc --noEmit 0 lines; vitest on all 14 test files mentioning cemetery: 14 passed / 254 tests (the earlier element-management-assistant-title failure did not reproduce). Scratch: /tmp/cem/. No git writes.
