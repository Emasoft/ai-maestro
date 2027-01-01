# TRDD-A9335BZ6 unit5 — CLI login dev-mode token

## Changes
- `scripts/aimaestro-governance.sh::cmd_login`: non-TTY branch now resolves
  `AI_MAESTRO_DEV_MODE_TOKEN` (env, else sourced from `.env.local`), POSTs
  `{devToken}` via stdin pipe (never argv), fails closed with a clear message when
  absent. TTY password path unchanged in behaviour; both paths now share one
  `login_body` -> curl -> session-file tail. Kept the earlier stdin-jq security fix
  for the password path intact.
- New test: `tests/unit/aimaestro-governance-dev-login.test.ts` — subprocess-driven,
  real ephemeral HTTP server, curl-shim argv capture, real-`$HOME` containment guard.

## Verification
1. `bash -n scripts/aimaestro-governance.sh` -> clean.
2. Fail-closed proof (no TTY, no token, empty CLAUDE_PROJECT_DIR):
   ```
   Error: login has no terminal and no dev-mode token.
          Generate one in Settings -> Security -> Dev Mode Token, then set
          AI_MAESTRO_DEV_MODE_TOKEN=am-... in .env.local (gitignored).
          It is NEVER accepted as a command-line argument — argv is world-readable via ps.
   EXIT=1
   ```
3. `bash scripts/with-node.sh npx vitest run tests/unit/aimaestro-governance-dev-login.test.ts`
   -> 2/2 passed. Second test asserts: 200 from stub server, exact `{devToken}` body
   received, session file written at mode 0600 with the returned cookie value, and
   the curl-argv capture never contains the token string. Real `~/.aimaestro` file
   count delta = 0 in both tests (`afterEach` guard).

## Note
Test file discovered a real bug during authoring: `spawnSync` blocks Node's event
loop, so an in-process `http.Server` could never answer the request — switched the
second test to async `spawn`. First (fail-closed) test kept `spawnSync` since no
server participation is needed there.
