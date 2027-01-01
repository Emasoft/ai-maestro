# Issue #155 — persist Claude Code session id onto the agent's session record

**Date:** 2026-09-29 · **Worker:** lean-worker (Sonnet 5.5) · **Scope files touched:** 3 + 1 new test

## What changed per file

### 1. `types/agent.ts`
Added to `AgentSession` (after `lastActive`, trailing comment style matched):

```ts
claudeSessionId?: string          // Claude Code session id (statusline hook payload); joins agentlens usage records
```

### 2. `lib/agent-registry.ts`
New exported function `recordClaudeSessionId(agentIdOrName, claudeSessionId, sessionIndex = 0): Promise<boolean>`, placed immediately after `updateAgentWorkingDirectory` (the function it was modeled on):

- Wrapped in `withLock('agents', …)` like every other registry read-modify-write.
- Finds the agent by **id OR name** (`a.id === agentIdOrName || a.name === agentIdOrName`).
- Returns `false` (no throw) when: agent not found; agent has no `sessions` array; or no session with the requested `sessionIndex` exists. Default session index 0.
- Sets `sessions[sessionIdx].claudeSessionId` and calls `saveAgents(agents)`.
- **Does NOT touch `lastActive`** — documented in the function's JSDoc as an observation, not activity.
- Returns `saveAgents(agents)`'s boolean, so a failed disk write also reports `false`.

### 3. `app/api/statusline/ingest/route.ts`
Imported `recordClaudeSessionId` and `loadAgents` from `@/lib/agent-registry`. Added a best-effort join block **after `maybeTriggerRotationCheck(snapshot)`** (which is itself after `writeStatuslineSnapshot` succeeds) and **before the prune**, so:

- It never runs unless the snapshot was persisted (placement requirement met — verified by re-read).
- The response JSON (`{ ok, sessionId, capturedAt, pruned }`) is untouched — no join fields appear in it (verified by re-read).
- Entire block wrapped in `try/catch`; any failure `console.warn`s one line and the ingest still returns 200.

**Resolution precedence (judgment call):**
1. `snapshot.session.agentName` (payload carries `agent.name` when the session runs under `--agent` — lib/statusline-normalize.ts:142) — direct, unambiguous; used first when present.
2. Else `snapshot.session.cwd` — matched against the registry via `loadAgents()` (lock-free read, same as other read-only callers). Match predicate: `!a.deletedAt && a.workingDirectory === cwd` — soft-deleted agents excluded, mirroring `getAgentByName`'s convention. First match wins (the issue's known limitation: two agents can claim one workdir; when `agentName` is present that ambiguity does not arise, and when it is absent the cwd match is the only candidate).
3. Else (neither name nor cwd) → warn.

Every miss path warns one line naming the sessionId and why (no agent matched / agent has no session 0 / payload carries neither field) — a visible null, per the brief.

### 4. `tests/unit/claude-session-join.test.ts` (new)
5 tests against the REAL `agent-registry` module over a fixture registry file in a fake `$HOME`:

| Test | Asserts |
|---|---|
| sets claudeSessionId on session 0 and persists it | field readable from disk after the call |
| resolves by NAME as well as id | name lookup works |
| returns false for an unknown agent — no throw, no write | false + registry unchanged on disk |
| second call overwrites — last-seen wins | overwrite semantics |
| does NOT bump lastActive — an observation is not activity | lastActive byte-identical before/after |

Setup follows the established `agent-teardown.test.ts` pattern: `os.homedir()` mocked via `vi.mock('os', …)` with the fake home created in `vi.hoisted` (the mock factory runs during the import chain — `agent-registry` computes `REGISTRY_FILE` from `getStateDir()` → `homedir()` at module load — so a `beforeEach`-created home hits a TDZ ReferenceError; that was the one red run during development, named in the error as `Cannot access 'FAKE_HOME' before initialization`). Each test re-seeds `~/.aimaestro/agents/registry.json` with one fixture agent; assertions read the file **from disk**, not through the module cache, so a no-op write cannot pass vacuously.

## Verification

1. `bash scripts/with-node.sh npx tsc --noEmit` → **exit 0** for my scope. (A single error exists in `tests/unit/cli-help-exit-contract.test.ts` — `AddressInfo` import — but that file was modified by another agent in this shared working tree between my verification runs; I never touched it. With it filtered, zero errors.)
2. `bash scripts/with-node.sh yarn vitest run tests/unit/claude-session-join.test.ts` → **1 file passed, 5/5 tests green** (exit 0).
3. Re-read the route edit: join block sits after `writeStatuslineSnapshot` + `maybeTriggerRotationCheck`, before the prune; response JSON unchanged; whole block try/caught.

## Judgment calls

- **agentName over cwd**: the payload names the agent directly when running under `--agent`; that is authoritative. cwd is the fallback because the issue filer measured it as unreliable (2.4% coverage, one workdir claimed by 2 agents) — but when `agentName` is absent it is still the only join signal available, so first-match-on-cwd is taken rather than skipping the join entirely. Misses are warned.
- **Soft-deleted agents excluded** from the cwd match (registry convention elsewhere; a deleted agent must not absorb live join data).
- **`false` ≠ throw** for missing agent/session: the route treats it as a warn-worthy miss, per "best-effort, never fail the ingest".
- **No lock read for the cwd match**: `loadAgents()` is the same lock-free read other read-only call sites use; the write half is fully locked.
- **lastActive untouched**: the brief was explicit; the test pins it.
