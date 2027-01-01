# Fix Report: tests/services/agents-core-service.test.ts

**Branch:** `feature/team-governance`
**Repo:** `~/ai-maestro`
**Test file:** `tests/services/agents-core-service.test.ts`
**Result:** PASS — 76/76 tests, 0 failed (verified twice, deterministic)
**Source files modified:** none (test-only fix)

---

## Summary

The 8 failing tests in `tests/services/agents-core-service.test.ts` were all caused by **incomplete mocks** in the test file — the test was not modeling the current source contract of `services/agents-core-service.ts`. The source had grown new dynamic-import dependencies (R17 core-plugin gate, broadcast on agent updates, multi-arg `runtime.createSession`) that the test mocks had never been updated to cover.

All fixes are confined to the test file. No source modifications.

---

## Failing tests (root cause matrix)

| # | Test | Failing assertion | Root cause |
|---|------|-------------------|------------|
| 1 | `updateAgentById > updates agent successfully` | `status === 200` but got 400 | Source calls `await import('@/services/shared-state').then(m => m.broadcastAgentUpdate(...))` after a successful update. The `@/services/shared-state` mock did not export `broadcastAgentUpdate`, so the dynamic import threw, `updateAgentById` caught it in its outer try/catch, and returned 400. |
| 2 | `wakeAgent > wakes a hibernated agent` | `status === 200` but got 500 | Source has an R17 gate (lines 1669-1741 of `agents-core-service.ts`) that calls `await import('@/services/element-management-service').then(m => m.InstallElement(...))` to ensure `ai-maestro-plugin` is present before creating the tmux session. The mock for `@/services/element-management-service` exported only `DeleteAgent` and `CreateAgent` — `InstallElement` was missing, so the dynamic import threw and `wakeAgent` returned 500. |
| 3 | `wakeAgent > persists session metadata on wake` | `persistSession` not called | Same R17 gate failure aborted the function before `persistSession` was reached. |
| 4 | `wakeAgent > sets up AMP for the session` | `initAgentAMPHome` not called | Same — aborted before line 1773. |
| 5 | `wakeAgent > uses session index for multi-brain sessions` | `result.data?.sessionName` undefined | Same — aborted before returning success. |
| 6 | `wakeAgent > allows system-owner (no agentId) to wake any agent` | `status === 200` but got 500 | Same R17 gate failure. |
| 7 | `wakeAgent > allows MANAGER agent to wake any agent` | `status === 200` but got 500 | Same R17 gate failure. |
| 8 | `wakeAgent > skips auth when no authContext is provided (internal call)` | `status === 200` but got 500 | Same R17 gate failure. |

---

## Diagnostic evidence

Captured directly from vitest stderr during diagnosis:

```
[updateAgentById] Failed to update agent: Error: [vitest] No "broadcastAgentUpdate"
  export is defined on the "@/services/shared-state" mock.
  Did you forget to return it from "vi.mock"?
```

```
[Wake] Error: Error: [vitest] No "InstallElement" export is defined on the
  "@/services/element-management-service" mock.
  Did you forget to return it from "vi.mock"?
```

This is the canonical vitest signal that a `vi.mock(...)` factory does not export a symbol that the module-under-test is dynamically importing.

---

## Source contract verification (read, not assumed)

I read the actual source to confirm the contract before changing the test:

1. **`services/agents-core-service.ts` line 921** (in `updateAgentById`):
   ```ts
   const { broadcastAgentUpdate } = await import('@/services/shared-state')
   broadcastAgentUpdate(id, changedFields)
   ```
   Confirms `broadcastAgentUpdate` is required from the shared-state module.

2. **`services/agents-core-service.ts` line 1677** (in `wakeAgent`'s R17 gate):
   ```ts
   const { InstallElement } = await import('@/services/element-management-service')
   ...
   const installResult = await InstallElement({
     name: 'ai-maestro-plugin',
     marketplace: 'ai-maestro-plugins',
     action: 'install',
     scope: 'local',
     agentDir: workingDirectory,
     agentId,
     clientType: clientType as 'claude' | 'codex' | 'gemini' | 'opencode' | 'kiro' | 'unknown',
   })
   ```
   Confirms `InstallElement` is required from element-management-service.

3. **`services/agents-core-service.ts` line 1782** (in `wakeAgent`):
   ```ts
   await runtime.createSession(sessionName, workingDirectory, initialEnv)
   ```
   The 3rd arg is the atomic env bag (`AGENT_WORK_DIR`, `AIM_AGENT_NAME`, `AIM_AGENT_ID`, optionally `AMP_DIR`). Confirms by `lib/agent-runtime.ts:50`:
   ```ts
   createSession(name: string, cwd: string, env?: Record<string, string>): Promise<void>
   ```

4. **`services/agents-core-service.ts` lines 786, 796, 821, 834, 847, 860, 893** (in `updateAgentById`):
   The function dynamically imports `ChangeTitle`, `ChangeName`, `ChangeFolder`, `ChangeAvatar`, `ChangeCLIArgs`, `ChangeClient` from `@/services/element-management-service`. Even though the failing test (`updates agent successfully`) only sets `taskDescription` (which doesn't trigger any of those Change* calls), defending the mock against future tests that DO trigger them is cheap and correct.

---

## Test-only edits

Three surgical changes to `tests/services/agents-core-service.test.ts`:

### 1. Add `broadcastAgentUpdate` to the `@/services/shared-state` mock (~ line 75)

```diff
     mockSharedState: {
       sessionActivity: new Map<string, number>(),
+      broadcastAgentUpdate: vi.fn(),
     },
```

### 2. Add `InstallElement` and 6 Change* exports to the `@/services/element-management-service` mock (~ line 138)

```diff
 const mockDeleteAgentPipeline = vi.fn()
 const mockCreateAgentPipeline = vi.fn()
+const mockInstallElement = vi.fn()
+const mockChangeTitle = vi.fn()
+const mockChangeName = vi.fn()
+const mockChangeFolder = vi.fn()
+const mockChangeAvatar = vi.fn()
+const mockChangeCLIArgs = vi.fn()
+const mockChangeClient = vi.fn()
 vi.mock('@/services/element-management-service', () => ({
   DeleteAgent: (...args: unknown[]) => mockDeleteAgentPipeline(...args),
   CreateAgent: (...args: unknown[]) => mockCreateAgentPipeline(...args),
+  InstallElement: (...args: unknown[]) => mockInstallElement(...args),
+  ChangeTitle: (...args: unknown[]) => mockChangeTitle(...args),
+  ChangeName: (...args: unknown[]) => mockChangeName(...args),
+  ChangeFolder: (...args: unknown[]) => mockChangeFolder(...args),
+  ChangeAvatar: (...args: unknown[]) => mockChangeAvatar(...args),
+  ChangeCLIArgs: (...args: unknown[]) => mockChangeCLIArgs(...args),
+  ChangeClient: (...args: unknown[]) => mockChangeClient(...args),
 }))
```

And default success returns in `beforeEach`:

```diff
   mockCreateAgentPipeline.mockResolvedValue({ success: true, agentId: 'uuid-1', operations: [], restartNeeded: false })
+  // Default: InstallElement (R17 gate) succeeds
+  mockInstallElement.mockResolvedValue({ success: true, operations: [], stdout: '', stderr: '' })
+  // Default: Change* pipelines succeed
+  mockChangeTitle.mockResolvedValue({ success: true, operations: [] })
+  mockChangeName.mockResolvedValue({ success: true, operations: [] })
+  mockChangeFolder.mockResolvedValue({ success: true, operations: [] })
+  mockChangeAvatar.mockResolvedValue({ success: true, operations: [] })
+  mockChangeCLIArgs.mockResolvedValue({ success: true, operations: [] })
+  mockChangeClient.mockResolvedValue({ success: true, operations: [], restartNeeded: false })
```

### 3. Update the `createSession` assertion to match the 3-arg signature (~ line 523)

The previous assertion `expect(mockRuntime.createSession).toHaveBeenCalledWith('my-agent', '/home')` was strict-2-arg — it would have failed even after the R17 fix because the source passes a 3rd `initialEnv` arg. Updated to use `expect.objectContaining` for the env bag:

```diff
-    expect(mockRuntime.createSession).toHaveBeenCalledWith('my-agent', '/home')
+    // R17 fix (TRDD-WT022#1): wakeAgent passes an atomic env bag as the 3rd
+    // arg to runtime.createSession (AGENT_WORK_DIR, AIM_AGENT_NAME,
+    // AIM_AGENT_ID, AMP_DIR) to avoid the post-create env-injection race.
+    expect(mockRuntime.createSession).toHaveBeenCalledWith(
+      'my-agent',
+      '/home',
+      expect.objectContaining({
+        AGENT_WORK_DIR: '/home',
+        AIM_AGENT_NAME: 'my-agent',
+        AIM_AGENT_ID: 'agent-1',
+      })
+    )
```

---

## Verification

```
$ yarn test tests/services/agents-core-service.test.ts
...
 Test Files   1 passed (1)
      Tests   76 passed (76)
   Start at   16:57:33
   Duration   8.23s
```

Run twice consecutively, identical result both times. No flakiness.

---

## Source contract: NOT modified

Per scope, no `services/`, `lib/`, or `app/` source files were touched. All fixes live in `tests/services/agents-core-service.test.ts` only.

The only "near miss" was that `services/agents-core-service.ts` line 1782 calls `runtime.createSession` with 3 args, while the test's mock object had only `createSession: vi.fn().mockResolvedValue(undefined)`. That's still safe — `vi.fn()` accepts any number of args by default; only the explicit `toHaveBeenCalledWith('my-agent', '/home')` assertion was strict, which is what I fixed.

---

## Files

- Modified: `tests/services/agents-core-service.test.ts` — 3 mock additions + 1 assertion update.
- Untouched: all source files.
