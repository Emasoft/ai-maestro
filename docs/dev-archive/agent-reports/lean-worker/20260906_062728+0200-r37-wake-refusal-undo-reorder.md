# row37 — wakeAgent refuses a frozen team's non-COS member + undo reorder (TRDD-0KMDJVON, R31)

## 1. Refusal gate — services/agents-core-service.ts:2210-2223 (Gate 1c, in `wakeAgent`)

```ts
    // ── Gate 1c: R31 frozen-team refusal — an incomplete team's non-COS member
    // cannot be woken. freezeIncompleteTeam() hibernates every member but the
    // COS; without this gate, wakeAgent would happily undo that hibernation one
    // agent at a time and the freeze would protect nothing. UNCONDITIONAL — no
    // isSystemOwner exemption, because that is exactly the surface R31 exists to
    // close (the dashboard owner waking a frozen member). The COS itself is
    // exempt: it was never hibernated, and it is the one path back to a repair.
    const frozenTeam = loadTeams().find(t => t.frozen && t.agentIds.includes(agentId))
    if (frozenTeam && frozenTeam.chiefOfStaffId !== agentId) {
      return {
        error: `team_frozen: Team "${frozenTeam.name}" is frozen (R31: incomplete roster) — ${agentName} cannot be woken until the team is complete`,
        status: 409,
      }
    }
```

Placed after Gate 1b (`roleMissing`), before `workingDirectory` computation. Uses the
already-statically-imported `loadTeams` (no redundant dynamic import). No `reason` field
exists on `ServiceResult`, so the stable token `team_frozen:` prefixes the error string
per the prompt's fallback instruction. Unconditional — no `isSystemOwner` exemption.

## 2. Headless-router measurement

`grep -n "wakeAgent\|/wake" services/headless-router.ts` → line 1331:
`sendServiceResult(res, await wakeAgent(params.id, { ...body, authContext: buildAuthContext(auth) }))`.
Calls the service directly. **Nothing to patch** — the gate is inherited automatically.

## 3. Reorder — 5 undos measured, 4 needed reordering, 1 was already correct

| Site | Old order | Action |
|---|---|---|
| `element-management-service.ts` G23 undo (~4428-4471) | wake loop, then clear `frozen` | reordered: clear first, then wake |
| `element-management-service.ts` G04e undo (~7403-7448) | wake loop, then clear `frozen` | reordered |
| `element-management-service.ts` G07b undo (~7585-7627) | wake loop, then clear `frozen` | reordered |
| `element-management-service.ts` G04b undo (~9785-9830, per-entry loop) | wake loop, then clear `frozen`, per team entry | reordered |
| `teams-service.ts` `createNewTeam` outer catch (~585-623) | clear `frozen`, then wake loop | **already correct** — measured, no change made |

Each reorder adds a one-line WHY comment: *"Clear `frozen` BEFORE waking anyone — wakeAgent
refuses a frozen team's non-COS member (R31), so waking first would have every one of these
wakes refused."* The `createNewTeam` WHY comment above its `wakeAgent(` call (R51 authority
symmetry) was left untouched per the prompt's constraint.

## 4. Tests

- **NEW** `tests/unit/wake-refuses-frozen-team-member.test.ts` — self-contained mock harness
  (mirrors `tests/services/agents-core-service.test.ts`'s pattern, plus a mocked
  `@/services/element-management-service::InstallElement` to keep the R17 core-plugin
  invariant from shelling out to `execFile`). 4 cases: (a) non-COS member of a frozen team →
  409 `team_frozen`, no session start; (b) COS of the same frozen team → passes; (c) member
  of an unfrozen team → passes; (d) `isSystemOwner: true` does NOT bypass the refusal.
- `tests/unit/roster-mutation-refreeze.test.ts` — added `H.wakeFrozenChecks`: the mocked
  `wakeAgent` now reads the REAL team store at call time and records `frozen !== true`.
  Test 3 ("a later gate failing after the freeze wakes every agent…") now asserts
  `wakeFrozenChecks.length === 3` and `every(Boolean) === true`.
- `tests/unit/create-team-freezes-incomplete.test.ts` — same pattern: mocked `wakeAgent`
  reads `loadTeams()` at call time into `wakeFrozenChecks`. The rollback test ("a downstream
  failure after the freeze wakes every hibernated agent…") asserts `length === 3` and
  `every(Boolean) === true`.

## 5. Neuters (each reverted via Edit immediately after)

1. Removed the Gate 1c refusal entirely → `tests/unit/wake-refuses-frozen-team-member.test.ts`:
   `refuses to wake a non-COS member of a frozen team — 409, no session start` and
   `the refusal is UNCONDITIONAL — isSystemOwner does not bypass it (R31's primary surface)`
   reddened (2 failed / 2 passed). Restored.
2. Restored OLD order (wake-then-clear) in G04b's undo only → `tests/unit/roster-mutation-refreeze.test.ts`:
   `a later gate failing after the freeze wakes every agent the freeze hibernated and clears the frozen flag`
   reddened (1 failed / 5 passed). Restored.
3. Restored OLD order (wake-then-clear) in `createNewTeam`'s undo only → `tests/unit/create-team-freezes-incomplete.test.ts`:
   `a downstream failure after the freeze wakes every hibernated agent and clears the frozen flag`
   reddened (1 failed / 3 passed). Restored.

## 6. Verification

- `vitest run tests/unit/wake-refuses-frozen-team-member.test.ts tests/unit/roster-mutation-refreeze.test.ts tests/unit/create-team-freezes-incomplete.test.ts tests/services/agents-core-service.test.ts tests/services/teams-service.test.ts` → **rc=0, 5 files / 217 tests passed**.
- `tsc --noEmit -p .` → **rc=0, 0 output lines**.
- `grep -c "/Users/"` on every edited/created file → **0** for all 6.

## Files touched

- `services/agents-core-service.ts` (Gate 1c)
- `services/element-management-service.ts` (4 undo reorders: G23, G04e, G07b, G04b)
- `services/teams-service.ts` (measured only — no change; already correctly ordered)
- `tests/unit/wake-refuses-frozen-team-member.test.ts` (new)
- `tests/unit/roster-mutation-refreeze.test.ts` (order-asserting addition)
- `tests/unit/create-team-freezes-incomplete.test.ts` (order-asserting addition)
