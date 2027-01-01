# lean-worker: errexit-capture pin test for `plugin marketplace add` (#121 / TRDD-T3FXA0Y0)

**Date:** 2026-09-29
**File touched:** `~/ai-maestro/tests/unit/cli-help-exit-contract.test.ts` (one `it()` appended, imports extended)

## The test body

Added at the end of the `SCRIPT-MANIFEST §6.4` describe block, after "every listed violator still exists":

```ts
it('a failing plugin marketplace add prints a diagnostic to stderr (never exits silently) — pins the errexit-capture fix (#121)', () => {
```

Fixture (all in `mkdtemp` tmp):
- a PATH-shimmed `claude` binary that, for `plugin marketplace add`, prints `boom: simulated claude failure` to stderr and exits 7; other invocations exit 0;
- an empty agent working directory;
- an in-process `http.createServer` fake API answering `/api/sessions` (200), `/api/agents?q=…` (one agent `pinfakeagent01`), `/api/agents/pinfakeagent01` (with `workingDirectory` pointing at the tmp dir).

Spawn: **async `spawn`** (see "One real finding" below), env carrying `AIMAESTRO_API_BASE=http://127.0.0.1:<port>` and the same credential-clearing (`AID_AUTH:''` etc.) the file's other spawn helpers use, plus the shim dir prepended to `PATH`.

Assertions (in order):
1. `expect(code).not.toBe(0)` — a failed add must be a failure.
2. `expect(`${stdout}${stderr}`.trim().length).toBeGreaterThan(0)` — the anti-silence half: the OLD code exited with both streams empty, so this alone fails on the regression.
3. `expect(stderr).toMatch(/Failed to add marketplace/)` — the message half, on the exact diagnostic the fixed code prints.

## Empirical stderr observed (fixed code, driven exactly as the test drives it)

```
exit=1
--- STDOUT ---
Adding marketplace 'nonexistent-source-abc' for agent 'fake-agent-xyz'...

Claude CLI error:

Claude CLI output:
boom: simulated failure
--- STDERR ---
Error: Failed to add marketplace
```

## Discrimination reasoning (per instruction — nothing stashed/reverted)

The old shape was `output=$(run_claude_command … 2>&1)` with no `|| exit_code=$?`, under `set -euo pipefail` (aimaestro-agent.sh:31). When `run_claude_command` returned 7, the ASSIGNMENT's non-zero status fired errexit inside `cmd_marketplace_add`; the CLI died with the claude shim's exit code and wrote **nothing to either stream** — the `print_error "Failed to add marketplace"` branch was never reached. Against the new test: assertion 2 fails (combined output is empty), and assertion 3 would also fail (no stderr at all). Against the fixed code both pass (observed above). The `|| exit_code=$?` comment at agent-plugin.sh:1142 names this exact reason (added in 93a8fb951).

## Why the fake API + shim were necessary

The literal invocation from the task (`bash scripts/aimaestro-agent.sh plugin marketplace add nonexistent-agent-xyz nonexistent-source-abc` with no server) dies at `check_api_running || exit 1` (aimaestro-agent.sh:257) BEFORE dispatch — observed stderr was the 401 "No AID_AUTH is set" diagnostic. That would make the test pass on any code shape, pinning nothing. Reaching the fixed line required all three: the gate passing (fake API), `resolve_agent` finding the agent (fake `/api/agents`), and `claude` failing (shim).

## One real finding worth keeping

**A sync spawn cannot drive this fixture.** First run used `execFileSync` (matching the file's other helpers); the run FAILED with `Cannot connect to AI Maestro` — a sync spawn blocks the vitest worker's event loop, so the same-process fake HTTP server can never accept/respond. My /tmp probe worked because the fake server ran as a separate process. Fixed by switching to async `spawn` with a Promise + `fake.close` in the close callback; the CLI itself is unchanged (it runs in its own process). Comment in the test names the trap.

## Vitest output tail

```
✓ tests/unit/cli-help-exit-contract.test.ts (71 tests) 8560ms
     ✓ a failing plugin marketplace add prints a diagnostic to stderr (never exits silently) — pins the errexit-capture fix (#121) 847ms

 Test Files  1 passed (1)
      Tests  71 passed (71)
   Start at  16:29:16
   Duration  9.01s
```

Command: `bash scripts/with-node.sh yarn vitest run tests/unit/cli-help-exit-contract.test.ts` — exit 0.

**Count note:** the task brief said "was 56 before"; measured before-count was 70 (the `it.each(compliant)` line expands one test per compliant script — 66 of them). After the addition: 71, all passing.

## Not done (deliberately)

- No neuter run against the old assignment shape: the instruction explicitly forbade stashing/reverting, and the discrimination is established by reasoning + the empirical old-code behavior described in commit 93a8fb951's context. A future neuter (revert the line, watch assertions 2+3 red) is the confirmation step if wanted.
- Scratch probes live under /tmp only; nothing else in the repo was touched.
