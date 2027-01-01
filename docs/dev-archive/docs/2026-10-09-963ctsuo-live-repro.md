# TRDD-963CTSUO live repro — 2026-10-09T01:48:55Z
agent name: repro963-1791510535
S1 login: HTTP 200
S2 sudo mint: token_present=yes
S3 registry BEFORE: status counts:
        1 active
        2 deleted
        9 offline
S3 sessions.json entries: 16
S4 POST /api/agents: HTTP 400 (took 0s)
S4 agent id: 
S4 FAILED. Body: {"error":"Cannot find module './chunks/6173.js'\nRequire stack:\n- ~/ai-maestro/.next/server/webpack-runtime.js\n- ~/ai-maestro/.next/server/pages/_document.js\n- ~/ai-maestro/node_modules/next/dist/server/require.js\n- ~/ai-maestro/node_modules/next/dist/server/next-server.js\n- ~/ai-maestro/node_modules/next/dist/server/next.js"}
=== RETRY attempt 1 — 01:49:16Z ===
agent name: repro963-1791510556
POST: HTTP 400
agent id: 
FAILED. Body: {"error":"Cannot find module './chunks/6173.js'\nRequire stack:\n- ~/ai-maestro/.next/server/webpack-runtime.js\n- ~/ai-maestro/.next/server/pages/_document.js\n- ~/ai-maestro/node_modules/next/dist/server/require.js\n- ~/ai-maestro/node_modules/next/dist/server/next-server.js\n- ~/ai-maestro/node_modules/next/dist/server/next.js"}
=== RETRY attempt 2 (final, per step 9 protocol) — 01:49:23Z ===
agent name: repro963-1791510563
POST: HTTP 403
agent id: 
Body: {"error":"sudo_required","reason":"missing","message":"Confirm with your governance password to continue.","devHint":"POST /api/auth/sudo-password with the governance password to obtain a token, then retry with X-Sudo-Token header.","route":"POST /api/agents"}
=== RETRY attempt 2b (fresh token; attempt 2's 403 was a consumed one-shot token) — 01:49:36Z ===
agent name: repro963-1791510576
POST: HTTP 400
agent id: 
attempt 2b 400 body: {"error":"Cannot find module './chunks/6173.js'
Require stack:
- ~/ai-maestro/.next/server/webpack-runtime.js
- ~/ai-maestro/.next/server/pages/_document.js
- ~/ai-maestro/node_modules/next/dist/server/require.js
- ~/ai-maestro/node_modules/next/dist/server/next-server.js
- ~/ai-maestro/node_modules/next/dist/server/next.js"}
VERDICT: BLOCKED — POST /api/agents cannot execute. Every 400 is a STALE BUILD error (Cannot find module './chunks/6173.js' from .next/server/webpack-runtime.js), not a payload validation error.
Context: server .next bundle is missing a webpack chunk; the CreateAgent route module cannot load. Payload was schema-valid per lib/create-agent-schema.ts (name/governanceTitle/pluginName/createSession).
Remedy: yarn build + pm2 restart required before this live repro can run. Not performed here (would restart a shared production server without authorization).
No test agent was created; no cleanup needed. Registry untouched.
# TRDD-963CTSUO live repro — 2026-10-09T02:05:23Z
agent name: repro963-1791511523
S1 login: HTTP 200
S2 sudo mint: token_present=yes
S3 registry BEFORE: status counts:
        1 active
        2 deleted
        9 offline
S3 sessions.json entries: 16
S4 POST /api/agents: HTTP 400 (took 0s)
S4 agent id: 
S4 FAILED. Body: {"error":"THE COMMAND FAILED TO ACCOMPLISH THE REQUESTED OPERATION BECAUSE GATE NUMBER 4 (G06) FAILED, SO NO CHANGES WERE MADE TO THE SYSTEM. Cause: Title assignment failed: Invalid title \"MAINTAINER\". Valid: manager, chief-of-staff, orchestrator, architect, integrator, member, autonomous, maintainer, assistant"}
# TRDD-963CTSUO live repro — 2026-10-09T02:05:32Z
agent name: repro963-1791511532
S1 login: HTTP 200
S2 sudo mint: token_present=yes
S3 registry BEFORE: status counts:
        1 active
        3 deleted
        9 offline
S3 sessions.json entries: 16
S4 POST /api/agents: HTTP 400 (took 0s)
S4 agent id: 
S4 FAILED. Body: {"error":"THE COMMAND FAILED TO ACCOMPLISH THE REQUESTED OPERATION BECAUSE GATE NUMBER 4 (G06) FAILED, SO NO CHANGES WERE MADE TO THE SYSTEM. Cause: Title assignment failed: THE COMMAND FAILED TO ACCOMPLISH THE REQUESTED OPERATION BECAUSE GATE NUMBER 1 (G9a) FAILED, SO NO CHANGES WERE MADE TO THE SYSTEM. Cause: MAINTAINER requires a githubRepo attribute (format: \"owner/repo\")"}
# TRDD-963CTSUO live repro — 2026-10-09T02:05:47Z
agent name: repro963-1791511547
S1 login: HTTP 200
S2 sudo mint: token_present=yes
S3 registry BEFORE: status counts:
        1 active
        4 deleted
        9 offline
S3 sessions.json entries: 16
S4 POST /api/agents: HTTP 201 (took 30s)
S4 agent id: 85f2930b-c25e-4143-9369-556cad5d3152
S5 tmux immediately after POST: repro963-1791511547: 1 windows (created Fri Oct  9 04:06:14 2026)
S6 registry entry immediately:
{
  "status": "active",
  "sessions": [
    {
      "index": 0,
      "status": "online",
      "workingDirectory": "~/agents/repro963-1791511547",
      "createdAt": "2026-10-09T02:06:14.569Z",
      "lastActive": "2026-10-09T02:06:14.569Z"
    }
  ]
}
S6 sessions.json for agent:
1
S6 sessions.json raw grep for id: 1
S7 registry entry after 10s:
{
  "status": "active",
  "sessions": [
    {
      "index": 0,
      "status": "online",
      "workingDirectory": "~/agents/repro963-1791511547",
      "createdAt": "2026-10-09T02:06:14.569Z",
      "lastActive": "2026-10-09T02:06:14.569Z",
      "claudeSessionId": "575954fe-572e-4267-9dea-d908a67f1be1"
    }
  ]
}
S7 tmux after 10s: repro963-1791511547: 1 windows (created Fri Oct  9 04:06:14 2026)
S8 sudo token for DELETE: present=yes
S8 DELETE: HTTP 200 body: {"success":true,"hard":true}
S8 registry after cleanup: GONE
S8 folder exists: no
S8 DONE 02:06:34Z

## VERDICT — REPRO CONFIRMED
Three-way agreement at +0s: tmux session ALIVE, registry status=active with sessions[] non-empty (index 0, status online), sessions.json contains the agent id (1 grep hit). At +10s: unchanged, claudeSessionId populated. Registry reflects active+sessions IMMEDIATELY after POST — no later reconciliation needed.
Cleanup: DELETE ?hard=true&deleteFolder=true → HTTP 200 {success:true,hard:true}; registry entry GONE; folder gone; no tombstone.
Payload notes for the card: governanceTitle must be lowercase ('maintainer'); MAINTAINER requires githubRepo in owner/repo format (Gate G9a); POST took 30s (plugin install).

## POST-CLEANUP SWEEP (final)
Two tombstones from the pre-fix failed attempts (G06 failure had partially registered the agent before erroring) hard-deleted via API: 98cd5898, a7de57f0 → HTTP 200 each.
Final state: registry repro963 entries 0 · sessions.json 0 · tmux sessions 0 · agent folders 0. Fully clean.
