# Fix: tests/services/sessions-service.test.ts

**Branch:** `feature/team-governance`
**Result:** DONE — 60/60 tests pass.

## Summary

Two `createSession` tests were asserting an outdated 2-arg signature for
`mockRuntime.createSession`. The source under test
(`services/sessions-service.ts:728`) now invokes the runtime with 3
arguments — `(actualSessionName, cwd, initialEnv)` — where `initialEnv` is
an object that always carries `AGENT_WORK_DIR` and `AIM_AGENT_NAME`
(lowercased), and conditionally `AMP_DIR`, `AIM_AGENT_ID`, `AID_AUTH`.

Per Rule 1 (SOURCE = contract), I updated the two test assertions to
match what the source actually does. No source changed; only the test
file changed.

## Files modified

- `tests/services/sessions-service.test.ts`
  - `createSession > normalizes name to lowercase` — assert 3 args, env
    bag contains `AIM_AGENT_NAME: 'myagent'`.
  - `createSession > uses provided working directory` — assert 3 args,
    env bag contains `AGENT_WORK_DIR: '/custom/path'`, and second
    positional arg is the literal `/custom/path`.

Both assertions use `expect.objectContaining(...)` so future additions
to the env bag (e.g. `AID_AUTH`, R17-related keys) don't re-break the
tests.

## Verification

```bash
yarn test tests/services/sessions-service.test.ts
# Test Files  1 passed (1)
#       Tests  60 passed (60)
```

Both previously-failing tests are now green:
- `createSession > normalizes name to lowercase` — PASS (305 ms)
- `createSession > uses provided working directory` — PASS (303 ms)

## Source contract reference (read-only — NOT modified)

`services/sessions-service.ts:728`

```ts
await runtime.createSession(actualSessionName, cwd, initialEnv)
```

`initialEnv` is built at lines 682–724:
- Always: `AGENT_WORK_DIR = cwd`, `AIM_AGENT_NAME = agentName`
- Conditional: `AMP_DIR` (after `initAgentAMPHome`), `AIM_AGENT_ID` (if
  registry create succeeded), `AID_AUTH` (if session secret generated)

`agentName` is the lowercased + sanitized session name, computed at
line 571: `const normalizedName = name.toLowerCase()`.

## Scope respected

- WRITE: only `~/ai-maestro/tests/services/sessions-service.test.ts` and this report under `~/ai-maestro/reports/jsonl-pr-prep/`.
- No source files under `services/`, `lib/`, or `app/` were touched.
- No commits, no pushes, no branches.
