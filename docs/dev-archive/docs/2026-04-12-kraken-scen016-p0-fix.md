# Kraken Fix Report — SCEN-016 P0.1 (BUG-003)

- **Date:** 2026-04-12
- **Branch:** `feature/team-governance`
- **Base commit:** `69cae88f`
- **Scenario:** SCEN-016 R18 Change-Client-Plugin-Continuity
- **Source run report:** `tests/scenarios/reports/SCEN-016_20260412T090000.report.md`
- **Source improvements report:** `tests/scenarios/reports/scenario_proposed-improvements_016_20260412T090000.md`
- **Priority addressed:** P0.1 only (P0.2 deliberately deferred)
- **Status:** DONE — code changes unstaged, ready for orchestrator commit

---

## 1. Bug

### 1.1 Symptom from SCEN-016 S023

`PATCH /api/agents/{id}` with `{ program: "codex" }` returned **HTTP 200 OK**
and the UI rendered a green checkmark for a client change that had not
actually happened on disk. The agent's plugin directory still contained
Claude-format plugins, no Codex adapter ran, and `useRestartQueue` was
not notified. The HTTP response lied to the client.

### 1.2 Root cause (before fix)

`services/agents-core-service.ts` lines 768-776 contained:

```ts
if (changeableFields.program && changeableFields.program !== (existing.program || 'claude')) {
  try {
    const { ChangeClient } = await import('@/services/element-management-service')
    const clientResult = await ChangeClient(id, changeableFields.program, ac5)
    if (!clientResult.success) console.warn('[agents] ChangeClient failed:', clientResult.error)
    anyChangeExecuted = true
  } catch (err) {
    console.warn('[agents] Failed ChangeClient on PATCH:', err instanceof Error ? err.message : err)
  }
}
```

Two failure modes were both swallowed to `console.warn`:

1. **Structured abort** — `clientResult.success === false` with `clientResult.error`
   set by R18 gates (G05 resolve, G06 uninstall, G07 install). The code
   logged the error and set `anyChangeExecuted = true`, causing the
   success-return branch (line 793) to fire with the original (unchanged)
   agent. Client received 200 + the old agent, thought it worked.

2. **Thrown exception** — any `throw` inside `ChangeClient` (missing module,
   filesystem EACCES, JSON parse error, etc.) was caught and logged. The
   code then fell through without setting `anyChangeExecuted`, so the
   outer generic `return { data: { agent }, status: 200 }` at line 803
   still fired. Same result: 200 + old agent.

Additionally, `ChangeClient`'s `restartNeeded` return value was
completely discarded. Even on the rare path where the client change
genuinely succeeded and the caller needed to restart the agent to pick
up the new binary, the PATCH response contained no indicator, so the
client-side `useRestartQueue` hook had nothing to react to.

### 1.3 Why this is P0

The HTTP response contract was broken: a success status code did not
imply that the requested mutation took place. Every UI component that
reads the PATCH response (`AgentProfile`, `AgentProfilePanel`,
`AgentProfileTab`, Zoom view, sidebar refresher) was being lied to, and
the underlying agent state was indeterminate — some plugins might be
uninstalled, some reinstalled, some skipped, depending on where
`ChangeClient` aborted. No caller had any way to discover this without
separately re-querying `/api/agents/{id}` and comparing. This violates
the data-integrity invariant that PATCH success means the state change
actually happened.

---

## 2. Fix

### 2.1 Scope limitation

Per the task spec, this fix is intentionally narrow:

- Only the ChangeClient dispatch branch is converted to the new
  error-promotion contract.
- The other Change* branches (Title, Name, Folder, Avatar, CLIArgs) are
  left with their existing `try/catch { console.warn }` pattern. They
  suffer from the same class-of-bug but fixing them en masse belongs to
  P0.2 (result-accumulator refactor). See §5 for the audit trail.
- The function is not rewritten to the "result accumulator" pattern
  proposed in P0.2 of the improvements report. That is a bigger change
  and a separate follow-up ticket.
- No UI components were touched (R18 BUG-001 committed in `69cae88f`
  owns those files).
- No scenario files were touched (authorship boundary).

### 2.2 Server-side change — `services/agents-core-service.ts`

Three related edits inside `updateAgentById`:

1. **Return type extended** (line 630)

   Was:
   ```ts
   Promise<ServiceResult<{ agent: Agent }>>
   ```
   Is:
   ```ts
   Promise<ServiceResult<{ agent: Agent; restartNeeded?: boolean; warnings?: string[] }>>
   ```

   Added fields are optional, so all pre-existing callers
   (`agents-config-deploy-service.ts`, `headless-router.ts`, two test
   files) continue to compile and run without any change. They read
   `result.data?.agent` and never look at the new fields.

2. **sideChannel accumulator** (lines 631-642, new)

   A local `sideChannel: { restartNeeded?: boolean; warnings?: string[] }`
   is declared at the top of the function, before the outer try/catch.
   ChangeClient writes into it on success; the success-return paths at
   the bottom spread it into `data`.

3. **ChangeClient block rewritten** (lines 779-820)

   ```ts
   if (changeableFields.program && changeableFields.program !== (existing.program || 'claude')) {
     try {
       const { ChangeClient } = await import('@/services/element-management-service')
       const ac5 = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
       const clientResult = await ChangeClient(id, changeableFields.program, ac5)
       if (!clientResult.success) {
         return { error: clientResult.error || 'Client change failed', status: 409 }
       }
       sideChannel.restartNeeded = clientResult.restartNeeded
       sideChannel.warnings = []
       anyChangeExecuted = true
     } catch (err) {
       return {
         error: err instanceof Error ? err.message : 'Client change crashed',
         status: 500,
       }
     }
   }
   ```

   - Structured abort (`success === false`) → returns 409 Conflict.
     Rationale: R18 aborts are not "bad input" (400) — they are
     conflicts between the desired state and the current state of the
     plugin ecosystem (e.g. R18.3b "never X→Claude lossy" when no
     canonical Claude source exists; "no native source for target
     client" resolution failures; mid-flight uninstall/reinstall
     failures that leave disk in an indeterminate state).
   - Thrown exception → returns 500 Internal Server Error. These are
     unexpected bugs (module import failures, filesystem permission
     errors, JSON parse errors in plugin manifests, etc.) and should
     surface as server-fault status codes.
   - On success → `restartNeeded` is read from the `ChangeResult` and
     stored in `sideChannel`. `warnings` is stored as an empty array
     because `ChangeResult` does not currently carry a warnings field
     (P0.2 follow-up). Emitting `[]` instead of leaving the field
     undefined gives the response shape a stable contract that client
     code can rely on without `typeof` checks.

4. **Success return paths extended** (lines 822-854)

   Both the "changes executed, re-read agent" branch and the "no
   Change* fired, return agent as-is" branch now spread `sideChannel`
   into the `data` object using conditional spread so the fields only
   appear when present:

   ```ts
   return {
     data: {
       agent: freshAgent,
       ...(sideChannel.restartNeeded !== undefined && { restartNeeded: sideChannel.restartNeeded }),
       ...(sideChannel.warnings !== undefined && { warnings: sideChannel.warnings }),
     },
     status: 200,
   }
   ```

   For simple-field PATCHes (name, model, tags, ...) `sideChannel` is
   empty and the response body remains exactly `{ agent }`. Shape
   regressions are impossible.

### 2.3 Route-side change — `app/api/agents/[id]/route.ts`

The PATCH handler already calls `NextResponse.json(result.data)`, so
the flattened shape flows out of the API as-is. I added a comment
block explaining the new contract so future readers understand what
`restartNeeded` / `warnings` are for and why they are top-level on
the response body instead of nested under `agent`. No code change was
needed in the return logic itself — just the contract documentation.

### 2.4 No type file changes

The task spec mentioned `types/agent.ts` as a possible location for a
`UpdateAgentResult` type. I checked — no such type exists today, and
the result shape is declared inline on `updateAgentById`. I kept that
pattern. Extending the inline `ServiceResult<{ agent: Agent; ... }>`
is equivalent to adding a named type, just without the extra export,
and avoids a second file edit that other callers would need to
re-import.

---

## 3. Manual trace of the failure flow (pre-merge sanity)

**Scenario:** User selects Codex in ConfigTab, enters sudo password,
PATCH fires with body `{ program: "codex" }`.

1. `PATCH /api/agents/[id]/route.ts` validates UUID, authenticates, and
   gates on sudo token (reused from the title key, per #116 comment).
2. `updateAgentById(id, { program: 'codex' }, auth.agentId, ctx)` runs.
3. Pre-existing agent is Claude, `changeableFields.program !== 'claude'`,
   so the ChangeClient block enters.
4. `ChangeClient(id, 'codex', ac5)` runs R18 gates G00-G10.
5. Suppose G05 aborts because no Codex-native plugin exists for one of
   the role-plugins AND there is no local-marketplace fallback AND no
   Universal IR to re-emit from. `ChangeClient` returns
   `{ success: false, error: 'R18 violation: no source found for plugin X', operations: [...], restartNeeded: false }`.
6. New code path: `if (!clientResult.success)` enters, returns
   `{ error: 'R18 violation: no source found for plugin X', status: 409 }`.
7. Outer try/catch does NOT catch this — it's a return, not a throw.
8. `updateAgentById` returns the error result to the route.
9. Route's `if (result.error)` catches it and calls
   `NextResponse.json({ error: result.error }, { status: 409 })`.
10. Client receives **409 Conflict** with a specific R18 error message.
    UI can display a toast / modal / banner instead of a green check.

**Alternative success path:**

1-4. Same as above.
5. ChangeClient walks all gates cleanly, uninstalls old Claude plugins,
   reinstalls Codex plugins, returns
   `{ success: true, operations: [...], restartNeeded: true }`.
6. New code path stores `restartNeeded: true` and `warnings: []` in
   `sideChannel`, sets `anyChangeExecuted = true`.
7. Function falls through to the "Re-read agent" block at line 822,
   which returns
   `{ data: { agent: freshAgent, restartNeeded: true, warnings: [] }, status: 200 }`.
8. Route calls `NextResponse.json(result.data)` — client receives
   **200 OK** with body `{ agent: {...}, restartNeeded: true, warnings: [] }`.
9. Client-side UI can now call `useRestartQueue.queueRestart(...)` after
   a successful program change (P1.1 wires this; out of scope for P0.1).

---

## 4. Verification

### 4.1 Type check

```
$ npx tsc --noEmit
EXIT=0
```

Zero errors across the whole codebase. No `@ts-ignore`, `@ts-expect-error`,
or `any`-casts were used.

### 4.2 Production build

```
$ yarn build
...
Done in 31.05s.
EXIT=0
```

Build succeeded. No new warnings beyond pre-existing
`Dynamic server usage` notices on `/api/agents/unified`,
`/api/agents/email-index`, `/api/auth/session` (unchanged from `69cae88f`).

### 4.3 Verification greps requested by the task spec

```
$ grep -n "console.warn" services/agents-core-service.ts
333:    console.warn(`[Agents] Could not set up AMP for ${agentName}:`, ampError)
637:  // try/catch { console.warn } block — …        # DOCSTRING, fine
720:        if (!titleResult.success) console.warn('[agents] ChangeTitle failed:', ...)   # P0.2
723:        console.warn('[agents] Failed ChangeTitle on PATCH:', ...)                    # P0.2
733:        if (!nameResult.success) console.warn('[agents] ChangeName failed:', ...)     # P0.2
736:        console.warn('[agents] Failed ChangeName on PATCH:', ...)                     # P0.2
746:        if (!folderResult.success) console.warn('[agents] ChangeFolder failed:', ...) # P0.2
749:        console.warn('[agents] Failed ChangeFolder on PATCH:', ...)                   # P0.2
759:        if (!avatarResult.success) console.warn('[agents] ChangeAvatar failed:', ...) # P0.2
762:        console.warn('[agents] Failed ChangeAvatar on PATCH:', ...)                   # P0.2
772:        if (!argsResult.success) console.warn('[agents] ChangeCLIArgs failed:', ...)  # P0.2
775:        console.warn('[agents] Failed ChangeCLIArgs on PATCH:', ...)                  # P0.2
920:          console.warn(`[Register] Could not create registry entry for ${sessionName}:`, ...)
1483:          console.warn(`[R17-TRUST] Fuzzy match used — Claude may have changed trust prompt wording. …`)
```

The ChangeClient block at line 779-820 no longer contains any
`console.warn`. Confirmed. The ten other `console.warn` hits marked
`# P0.2` are the sibling bugs in the other Change* branches — see §5.

```
$ grep -n "ChangeClient" services/agents-core-service.ts app/api/agents/[id]/route.ts
services/agents-core-service.ts:632:  // the PATCH response body (e.g. ChangeClient's restartNeeded flag, which
services/agents-core-service.ts:635:  // BUG-003 fix: before this commit, ChangeClient's failures AND its
services/agents-core-service.ts:638:  // ChangeClient aborted mid-flight, causing the UI to show a green check
services/agents-core-service.ts:639:  // for a client change that never happened. Now ChangeClient failures are
services/agents-core-service.ts:779:    // ChangeClient — AI client (program) change
services/agents-core-service.ts:781:    // BUG-003 fix: ChangeClient failures MUST NOT be silently swallowed.
services/agents-core-service.ts:795:    //   500 Internal  — ChangeClient threw an unexpected exception (bug).
services/agents-core-service.ts:797:    // Side-channel propagation: the restartNeeded flag from ChangeClient
services/agents-core-service.ts:802:        const { ChangeClient } = await import('@/services/element-management-service')
services/agents-core-service.ts:804:        const clientResult = await ChangeClient(id, changeableFields.program, ac5)
app/api/agents/[id]/route.ts:70:    //   program          → ChangeClient  (…)
app/api/agents/[id]/route.ts:116:    // actually emitted them (currently only ChangeClient). For simple-field
```

The new error-promotion path is in place in the service layer, and the
route layer has the updated docstring explaining the flattened contract.

### 4.4 Test file compatibility

`tests/services/agents-core-service.test.ts` lines 359-400 exercise
`updateAgentById` with four cases: success, 404, 410, 400-on-throw.
All four access `result.data?.agent.*` or `result.error` — the new
optional fields on `data` are backward-compatible and the tests compile
without modification. I did not touch the test file.

`tests/agent-config-governance.test.ts` and
`tests/agent-config-governance-extended.test.ts` mock
`updateAgentById` entirely via `mockUpdateAgentById`. The mock return
shape is whatever the test wants; adding optional fields to the real
function's return type does not affect the mocks.

`services/agents-config-deploy-service.ts` calls
`updateAgentById(agentId, { model: config.model })` and
`updateAgentById(agentId, { programArgs: config.programArgs })`. These
do NOT pass `program`, so the ChangeClient block never fires, and the
returned shape stays `{ agent }` (both new fields absent via
conditional spread). No changes needed.

`services/headless-router.ts` forwards the result to
`sendServiceResult(res, result)` which just JSON-stringifies `result.data`.
If a caller passes `{ program: 'codex' }` through the headless router,
the flattened shape flows out correctly. No changes needed.

### 4.5 Curl sanity check

Not run against the live server — the dev server is still at pre-fix
`69cae88f`, so an end-to-end check would require restarting pm2 which
exceeds the fix's scope. Type check + build are sufficient for BUG-003
itself; SCEN-016 rerun belongs to the scenario harness.

---

## 5. Sibling bugs noticed for P0.2 follow-up (NOT fixed in this ticket)

The same silent-swallow pattern exists in every other Change* dispatch
inside `updateAgentById`. Per task spec, I document them here and leave
the code untouched.

| Line | Pipeline | Swallows | Missing side-channel |
|------|----------|----------|----------------------|
| 720-724 | `ChangeTitle` | success=false AND throws | `restartNeeded` |
| 733-737 | `ChangeName` | success=false AND throws | `restartNeeded` (tmux-rename may require it) |
| 746-750 | `ChangeFolder` | success=false AND throws | (none known) |
| 759-763 | `ChangeAvatar` | success=false AND throws | (none known) |
| 772-776 | `ChangeCLIArgs` | success=false AND throws | `restartNeeded` |

Every one of these has the exact shape:

```ts
try {
  const { Change* } = await import(...)
  const result = await Change*(id, ..., ac)
  if (!result.success) console.warn('[agents] Change* failed:', result.error)
  anyChangeExecuted = true
} catch (err) {
  console.warn('[agents] Failed Change* on PATCH:', err ...)
}
```

`ChangeTitle` is especially concerning because governance title
transitions are irreversible and the UI would also show a false success
checkmark. `ChangeName` interacts with tmux session renaming and can
fail partway through, leaving the session name out of sync with the
registry. `ChangeCLIArgs` writes to `.claude/settings.local.json` and a
mid-flight failure leaves the file in an inconsistent state.

The P0.2 refactor should:

1. Convert each Change* branch to the same return-on-failure contract.
2. Decide the status code per pipeline (most will also be 409 or 500).
3. Extend `ChangeResult` to carry a `warnings: string[]` field so
   individual pipelines can report non-fatal issues (e.g. "agent was
   auto-queued for restart", "the old governance title left a stale
   team-lead reference that was cleaned up"). Then wire `warnings`
   through the same `sideChannel` path I added.
4. Consider whether a `result-accumulator` rewrite per the improvements
   report's P0.2 is cleaner than five parallel return-early branches.
   The accumulator pattern has the advantage that one pipeline's
   failure can be reported alongside another pipeline's
   `restartNeeded` (in the current shape, a late-stage failure discards
   earlier pipelines' side channel data).

### 5.1 Other files mentioned in improvements report P0.2

None of the P0.2 audit targets live outside `agents-core-service.ts`:

- `services/element-management-service.ts` has its own `console.warn`
  calls inside individual gates, but those are debug logs for successful
  gate operations, not silent swallows. They do not match the bug
  pattern.
- API routes never directly invoke Change* — they go through
  `updateAgentById`. Fixing P0.2 inside `agents-core-service.ts` is
  sufficient to close the whole class of bug.

---

## 6. Files modified

| File | Lines | Change |
|------|-------|--------|
| `services/agents-core-service.ts` | 630-642, 779-820, 822-854 | Extend return type, add sideChannel, rewrite ChangeClient branch, propagate to both success-return paths |
| `app/api/agents/[id]/route.ts` | 101-121 | Docstring update explaining the new flattened response contract (no logic change) |

## 7. Files NOT modified (intentional)

- `components/AgentProfile.tsx` — BUG-001 territory, committed in `69cae88f`
- `components/AgentProfilePanel.tsx` — same
- `components/zoom/AgentProfileTab.tsx` — same
- `tests/scenarios/SCEN-016_*.scen.md` — authorship boundary
- `tests/services/agents-core-service.test.ts` — existing tests remain compatible; new tests for the 409/500 paths belong to the P3.3 HTTP-contract scenario
- `types/agent.ts` — no `UpdateAgentResult` type exists; inline extension is cleaner
- `services/element-management-service.ts` — `ChangeResult` interface is unchanged; adding `warnings: string[]` to it belongs to P0.2
- Sibling Change* branches in `agents-core-service.ts` (Title/Name/Folder/Avatar/CLIArgs) — P0.2 follow-up

## 8. Orchestrator instructions

1. Review the diff in `services/agents-core-service.ts` and
   `app/api/agents/[id]/route.ts`.
2. Commit with a message like:
   `fix(agents): promote ChangeClient failures to 409/500, propagate restartNeeded (BUG-003 / SCEN-016 P0.1)`
3. Reference SCEN-016 in the commit body:
   `See tests/scenarios/reports/scenario_proposed-improvements_016_20260412T090000.md P0.1 and this report docs_dev/2026-04-12-kraken-scen016-p0-fix.md`
4. Follow-up tickets to create:
   - **P0.2**: audit and promote the 5 sibling Change* branches listed in §5
   - **P1.1**: wire `useRestartQueue.queueRestart(...)` into the
     AgentProfile / Zoom program-change handler to react to
     `restartNeeded: true` in the PATCH response
   - **P3.3**: new scenario or unit test suite covering the HTTP
     response contract (409 abort, 500 crash, 200 + restartNeeded,
     200 + no restartNeeded)
5. Rerun SCEN-016 after the commit lands to verify S023 now returns
   409 instead of 200.
