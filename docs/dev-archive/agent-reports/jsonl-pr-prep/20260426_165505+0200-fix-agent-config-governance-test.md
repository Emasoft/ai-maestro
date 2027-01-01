# Fix Report — agent-config-governance.test.ts

**Branch:** `feature/team-governance`
**File:** `tests/agent-config-governance.test.ts`
**Status:** DONE — 7/7 passing
**Constraint:** test-only edit (no source touched)

---

## Failing Tests (4 of 7, before fix)

1. `allows update when requestingAgentId is null (backward compatibility)` — got 400, expected 200
2. `allows update when requestingAgentId is MANAGER` — got 400, expected 200
3. `allows update when requestingAgentId is Chief-of-Staff` — got 400, expected 200
4. `allows update when requestingAgentId is COS of a closed team the target belongs to` — got 400, expected 200

The 3 passing tests all early-returned before reaching the broken code path:
- `blocks self-update` → 403 at line 731
- `rejects update when requestingAgentId is a regular member` → 403 at line 731
- `returns 404 when target agent does not exist` → 404 at line 711

---

## Root Cause

The source under test (`services/agents-core-service.ts:694` `updateAgentById`) dynamically imports `broadcastAgentUpdate` from `@/services/shared-state` after every successful field change to push WebSocket status updates to UI subscribers:

```
services/agents-core-service.ts:921
services/agents-core-service.ts:941
  const { broadcastAgentUpdate } = await import('@/services/shared-state')
  broadcastAgentUpdate(id, simpleChangedFields)
```

The test's mock for `@/services/shared-state` exposed only `sessionActivity`:

```ts
vi.mock('@/services/shared-state', () => ({
  sessionActivity: new Map(),
}))
```

When `updateAgentById` reached the broadcast call, vitest's mock-resolver threw:

```
[vitest] No "broadcastAgentUpdate" export is defined on the
"@/services/shared-state" mock.
```

That throw was caught by the `try/catch` at the bottom of `updateAgentById` (line 953-957), which returns `{ status: 400, error: <message> }`. Hence the 400-vs-200 mismatch on every test that progressed past the governance gate.

The 3 passing tests never reached the broadcast line — the 403 / 404 returns happen in the early validation block before any broadcast.

---

## Fix

Single-hunk edit to the test file's `@/services/shared-state` mock — added `broadcastAgentUpdate: vi.fn()` so the dynamic import resolves to a no-op stub:

```ts
vi.mock('@/services/shared-state', () => ({
  sessionActivity: new Map(),
  broadcastAgentUpdate: vi.fn(),
}))
```

Inline comment documents WHY the stub is required (which lines of the source dynamically import it, and what the function does in production).

This is a legitimate test-only fix: the source contract added a side-effect (WebSocket broadcast) that the unit test's mock surface had not been kept in sync with. No source change required — `broadcastAgentUpdate` is correctly invoked behind a successful update, the test simply needed the mock to declare it.

---

## Verification

```
$ yarn test tests/agent-config-governance.test.ts

 ✓ tests/agent-config-governance.test.ts  (7 tests) 7ms
 Test Files  1 passed (1)
      Tests  7 passed (7)
```

All 7 tests pass. No other tests were touched. No source files were touched.

---

## Files Changed

- `tests/agent-config-governance.test.ts` — added `broadcastAgentUpdate: vi.fn()` to the `@/services/shared-state` mock plus an explanatory comment (test file only, no source changes).
