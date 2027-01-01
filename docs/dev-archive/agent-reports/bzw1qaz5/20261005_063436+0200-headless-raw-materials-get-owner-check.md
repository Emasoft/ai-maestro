# Headless GET raw-materials owner check (TRDD-BZW1QAZ5)
- Proof: agent/manager/bad-credential GET all returned 200 before the fix (3 red, owner control green).
- Fix: services/headless-router.ts GET handler now authenticates (401), then 403 unless system owner; `_req` -> `req`. Hunk-only diff verified (+5/-1). Used the two-step splice (no fastedit edit attempt).
- Tests added (4 its, end of tests/unit/headless-weaker-handlers-authorization.test.ts): member 403 + exact body, manager 403, bad credential 401, owner 200 with state keys. File: 107/107 pass.
- Neuter (owner line removed): 2 red (member 403, manager 403); restored, cmp identical.
- Broad headless run: 54/55 files, 842/843 tests. Only failure: tests/unit/headless-handler-auth-ledger.test.ts "ledger carries no stale entries" — the GET raw-materials entry (line 219, `'GET /^\\/api\\/agents\\/creation-helper\\/raw-materials$/'`) must now be deleted from UNGUARDED_LEDGER. That file is outside my write scope: ORCHESTRATOR must delete that line.
- tsc --noEmit: 0 lines.
- Outputs under /tmp/rawmat/.

## Extension pass (creation-helper session x3 + response)
- Router: owner-only gate (authenticateAgent -> 401 -> 403 unless isSystemOwner) added to GET/POST/DELETE creation-helper/session and GET creation-helper/response; chat POST untouched.
- FOUND: the three session handlers were SHADOWED by the generic `/api/agents/([^/]+)/session` entries (id = "creation-helper"); they were dead code (agent saw 'member cannot delete-session other agents' / 400 / 404). Moved them, with a why-comment, above the generic Session block (before the `// Session` comment, ~line 1368). The response route was not shadowed and stays in place.
- Tests added (8 its, new describe at end of test file; creation-helper-service mocked at its boundary): per route, MEMBER -> 403 + OWNER_REASON + service not called; owner {} -> 200 + service called once. File: 115/115.
- Neuter (removed DELETE session owner line): 1 red = "DELETE session: a MEMBER agent is refused 403 and the service is not called"; restored, cmp identical.
- Broad headless run: 53/55 files, 849/851. Failures: (1) headless-handler-auth-ledger "no stale entries": 5 entries now guarded -> delete from UNGUARDED_LEDGER: GET raw-materials, GET/POST/DELETE creation-helper/session, GET creation-helper/response (file outside my scope). (2) agent-route-authorization-coverage "collection ledger contains no route since fixed": not mine; git status shows another worker modified app/api/agents/creation-helper/{session,response}/route.ts and added tests/unit/creation-helper-routes-owner-only.test.ts.
- tsc --noEmit: 0 lines.

## Follow-up: creation-helper CHAT shadowing + order pin
- PROOF (before move): ORDER PIN test "POST chat" red — system owner POST /api/agents/creation-helper/chat returned 200 but sendCreationHelperMessage was called 0 times; the request was answered by the generic `POST /api/agents/([^/]+)/chat` entry (id "creation-helper"), i.e. sendChatMessage (services/agents-chat-service), which is a tmux send-keys into an agent pane.
- FIX: chat POST entry moved (body unchanged) next to the three session entries, above generic Session and generic Chat blocks; why-comment now says "session AND chat". Diff vs HEAD = only moves plus earlier owner gates.
- SHADOW SWEEP (scripted: every `/api/agents/<literal>…` entry vs every EARLIER entry with same method, regex-tested on a sample path; 254 entries; instrument positive-controlled on HEAD: found 6 = 3 session + chat + 2 role-plugins):
  - After fix, remaining (static entry, line) x (preceding generic, line): GET /api/agents/role-plugins @3814 x GET /api/agents/([^/]+) @2169; DELETE /api/agents/role-plugins @3828 x DELETE /api/agents/([^/]+) @2203. NOT moved (report only). Everything else (cemetery, import, startup, directory, docker/create, browse-dir, raw-materials, response, create-persona, role-plugins/install|sync-defaults|status|required, POST role-plugins) has no earlier match. Script: /tmp/rawmat/shadow.cjs.
- ORDER PIN: new describe in test file, 7 its (session GET/POST/DELETE, chat POST, response GET, raw-materials POST -> wizard service called once, generic getAgentSessionStatus/linkAgentSession/unlinkOrDeleteAgentSession/sendChatMessage never; raw-materials GET -> state body). Neuter: restored chat below generic -> exactly 1 red, "POST chat: the system owner reaches the WIZARD service once and no generic per-agent service"; restored, cmp identical.
- Results: test file 122/122; headless subset 55/55 files, 858/858 (other worker's ledger edits now in tree); tsc 0 lines.
