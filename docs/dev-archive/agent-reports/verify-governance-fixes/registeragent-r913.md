# Adversarial verification — registerAgent R9.13 roleMissing flag

**Fix:** #6 registerAgent flags `roleMissing` on the role-less agent it creates from a session (R9.13)
**Commit:** `76fb1684` — `fix(governance): registerAgent flags roleMissing on the role-less agent it creates (TRDD-47effd69)`
**TRDD:** `design/tasks/TRDD-20260621_014935+0200-47effd69-registeragent-r913-rolemissing.md`
**Files:** `services/agents-core-service.ts` (new-agent branch of `registerAgent`), `tests/services/agents-core-service.test.ts` (+2 cases, async-mock fix), `docs/API-CHANGES.md` §12

## VERDICT: CONFIRMED
## Worst severity: NONE

---

## Findings

No correctness, completeness, edge-case, security, consistency, regression, or test flaws were found. The fix is clean.

### Verified non-issues (adversarial probes that came back clean)

- **`.catch` ordering vs `createError` fallback (the claimed CRITICAL invariant).** The `await updateAgent(agentId, { roleMissing: true }).catch(...)` (services/agents-core-service.ts:1146-1148) sits inside the `try` AFTER `agentId = registryAgent.id`. A rejection is swallowed by the inline `.catch`, so it never reaches the `catch (createError)` block (line 1149) that would reset `agentId = uuidv4()` and orphan the just-created agent's registry id. Confirmed `updateAgent` is declared `async` (lib/agent-registry.ts:592 → `Promise<Agent | null>`), so even a *synchronous* throw inside it becomes a rejected Promise — `.catch` always catches; there is no sync-throw escape to `createError`. Claim (1) holds.
- **Scoping (claim 2).** The flag is only in the `else` (no existing agent) sub-branch of `if (body.sessionName && !body.id)`. The existing-agent **link** path (line 1114-1118) and the cloud **full-config** path (line 1162-1170) are untouched. The cloud path does not call the `createAgent` registry primitive at all (it writes a raw `agentConfig = body` JSON file with no registry entry), so it produces no wakeable registry agent — correctly out of scope.
- **Fix premise is real (not redundant).** `createAgent` (lib/agent-registry.ts:458-567) sets `role: request.role || 'autonomous'` (a *messaging* role) but NO `governanceTitle`, NO `rolePlugin`, NO `roleMissing` — so the created agent is genuinely role-less under R9.13 and `roleMissing` was previously unset. RED-verified against `76fb1684^`: the pre-fix new-agent branch had zero `updateAgent` call, so the new test's `toHaveBeenCalledWith('new-id', { roleMissing: true })` would fail (0 calls).
- **The "flag, not install" rationale is accurate.** `createSession: true` only pushes an `offline` session record into `sessions[]` (line 497-505); it does NOT create the workdir on disk. So a role-plugin genuinely cannot be installed at register time — flagging is the system-consistent choice, mirroring ChangeTitle G17 / ChangePlugin PG04 / wake-path corePluginMissing.
- **The gate actually consumes the flag (claim 3).** `app/api/agents/[id]/wake/route.ts:40-52`: `if (agent?.roleMissing)` returns 409 `role_plugin_required` *before* any wake, independent of `governanceTitle` (the title is read only afterward to build the UI's `compatibleOptions`). A title-less, role-less agent is therefore still blocked — no bypass.
- **The flag is persisted, not dropped.** `roleMissing` is a member of `UpdateAgentRequest` (types/agent.ts:574) and of `Agent` (types/agent.ts:285); `updateAgent` builds `updateData = { ...updates, ... }` (lib/agent-registry.ts:640-641) which passes `roleMissing: true` straight through to the merged record. `updateAgent` returns `null` (no throw) for a missing id, but here the agent was just created so it exists.
- **Tests are real, not self-mocking.** `@/services/agents-core-service` is NOT in the `vi.mock` list (only its dependencies — `agent-registry`, fs, uuid, etc. — are mocked), so production `registerAgent` runs for real and the assertion targets the genuine production call site `mockAgentRegistry.updateAgent('new-id', { roleMissing: true })`. The negative test asserts the link path does NOT make that specific call (argument-specific, robust). Both pass; full file 83/83.
- **The async-mock fix is correct, not a code-hiding hack.** The autopsy (mock `mockResolvedValue(undefined)` added in beforeEach) fixed an inaccurate mock — production `updateAgent` returns a Promise, so the mock must too; the production `.catch` was right. Verified the mock change is in the shared `beforeEach` (line 200), not a per-test patch masking behavior.

## Independent verification performed

- `tsc --noEmit`: 0 `error TS` (clean).
- Ran the two new cases (`-t "roleMissing"`): 2 passed / 81 skipped, 0 failed.
- Read the full `registerAgent` (services/agents-core-service.ts:1048-1204) including Gate 0 auth, both branches, and the post-branch UUID validation + file write.
- Read the wake gate (wake/route.ts:1-68) and confirmed it gates on `roleMissing` ahead of wake.
- Read `createAgent` and `updateAgent` registry primitives to confirm role-lessness, async signature, and field persistence.
- Diffed pre-fix source (`76fb1684^`) to confirm the RED state.

## Summary

I traced the entire `registerAgent` flow and its two registry primitives, the wake-route R9.13 gate, the `roleMissing` type plumbing, and the pre-fix baseline. The fix accurately closes a genuine silent R9.13 violation: the system-owner "register agent from session name" path created a role-less registry agent (raw `createAgent`, no role-plugin, `roleMissing` unset, workdir absent at register time) that the wake gate could never block. The one-line `await updateAgent(agentId, { roleMissing: true }).catch(...)` is correctly placed (success-only, inside the createAgent try, before the createError fallback), correctly guarded (`.catch` cannot leak to the orphaning fallback because `updateAgent` is async), correctly scoped (new-agent session path only — link and cloud paths untouched), and correctly persisted (`roleMissing` flows through `updateAgent` into the registry and is consumed by the existing wake gate). The flag-not-install rationale is factually true (`createSession` does not materialize the workdir), the pattern mirrors the codebase's other create/keep-then-flag handlers, and the tests are RED-verified, exercise the real function, and assert the exact production call. `tsc` clean, both new tests green. I could not find a real flaw.
