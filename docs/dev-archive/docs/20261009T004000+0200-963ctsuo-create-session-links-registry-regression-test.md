# TRDD-963CTSUO box 2 — createSession→linkSession regression test

**File:** `tests/unit/create-session-links-registry.test.ts` (170 lines, 2 tests)

## Result
PASS — `bash scripts/with-node.sh npx vitest run tests/unit/create-session-links-registry.test.ts`
→ Test Files 1 passed (1), Tests 2 passed (2), 594ms.

## What it pins
The full `createSession` integration (services/sessions-service.ts) against the REAL
`lib/agent-registry`, on a temp state root. Commit cbe131d44 added the `linkSession` call at
services/sessions-service.ts:1098; before it, createSession left registry.json at
`status: 'offline', sessions: []` and the agent was invisible to boot-restore (which selects
on `status === 'active'`).

1. **test 1 (the pin):** seed one agent (`test-agent-963` / `scen963agent`, `hostId` matching the
   mocked hostname, `status: 'offline'`, `sessions: []`), drive real `createSession({ name,
   workingDirectory: TMP_HOME/agents/scen963agent, program: 'none' })`, then assert on the RAW
   registry.json file (not the module cache): `status === 'active'`, one session with
   `status: 'online'`; and through `getAgentByName` (boot-restore's read path) the same flip.
2. **test 2 (negative control):** an invalid name (`'bad name!'`) refuses with 400 before any
   registry write — the agent stays `offline` with `sessions: []`.

If `linkSession` is removed from createSession, test 1 fails on the raw `status === 'active'`
assertion — linkSession is the only writer of `status = 'active'` on this path.

## Doubles (everything else real)
- `os` — `homedir` → mkdtemp under real tmpdir; `hostname` → `'aim-create-link-host'` so
  `getSelfHostId()` matches the seeded row's `hostId` (house pattern from
  `tests/unit/soft-deleted-check-fails-closed-on-unreadable-registry.test.ts`).
- `@/lib/agent-runtime` — `getRuntime()` returns a stub (`sessionExists: false`,
  no-op `createSession`/`setEnvironment`/`unsetEnvironment`, `listSessions: []`) so no real tmux.
- `@/services/element-management-service` — `InstallElement`/`ChangeMetadata` success stubs:
  the R17 defense-in-depth install and the AID_AUTH secretHash persistence via the AIO pipeline
  must not run in a unit test; createSession treats their failure as non-blocking anyway.
- `program: 'none'` skips the launch block entirely (resolveLaunchArgs, prepareShellForLaunch,
  keychain `preflightPaneKeychain`, R17-TRUST) — no keychain or network touched.
- Registry writes use the template's mtime-bump trick (utimesSync +2s per write) so the
  registry's mtime cache never masks a rewrite.

## Notes
- The seeded workdir is under `TMP_HOME/agents/` — outside the BLOCKED_TREE (`process.cwd()`,
  `/tmp`) and neither `/` nor `$HOME`, so the directory-guard gates pass.
- The pre-cbe131d44 behavior is documented in the file docstring; the negative control covers
  the "refuse before session start ⇒ no registry flip" half.
