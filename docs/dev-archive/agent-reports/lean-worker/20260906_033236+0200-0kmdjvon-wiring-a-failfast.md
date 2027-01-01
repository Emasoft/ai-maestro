# Row40 fail-fast fix — R31 freeze gate in createNewTeam

## DEFECT 1 — removed silent-swallow try/catch around the freeze call

`services/teams-service.ts` — replaced the wrapped block that read:

```ts
try {
  const { freezeIncompleteTeam } = await import('@/lib/team-registry')
  const freezeResult = await freezeIncompleteTeam(team.id)
  if (freezeResult.frozen) {
    freezeUndo = { teamId: team.id, hibernated: freezeResult.hibernated }
  }
} catch (err) {
  console.warn('[teams] Failed to enforce R31 incomplete-team freeze:', err instanceof Error ? err.message : err)
}
```

with the two statements bare inside the outer try (no local catch), and rewrote the
preceding comment to state the WHY: R31 is an enforcement gate, not an enrichment
step, so a throw must propagate to the outer catch (which already runs the
freeze-undo compensation and every other rollback) instead of being logged and
forgotten. Removed the sentence "a failed freeze must not fail team creation."
The `freezeUndo` compensation logic in the outer `catch (error)` block is
unchanged — best-effort logging on the UNDO side stays correct.

## Test (d) added

`tests/unit/create-team-freezes-incomplete.test.ts` — test:
`'a throwing freeze fails team creation instead of being swallowed (fail-fast, row40)'`

Wrapped `freezeIncompleteTeam` from `@/lib/team-registry` in a `vi.fn` (alongside
the existing `getTeam` wrap) so the test can force it to throw once via
`mockImplementationOnce`. Asserts: `result.status === 500` with the thrown
message surfaced in `result.error`; `killedSessionNames` stays empty and
`wakeAgent` is never called (freeze threw before `freezeUndo` was armed, so
there is nothing to compensate — the pre-existing compensation logic correctly
stays inert); and the team record on disk is not left `frozen: true`.

## Neuter run (mandatory, performed via Edit tool, not sed)

Temporarily re-wrapped the freeze call in `try { ... } catch (err) { console.warn('[teams] NEUTER-TEMP swallow:', ...) }`.
Ran `vitest run tests/unit/create-team-freezes-incomplete.test.ts -t "row40"`:

```
❯ tests/unit/create-team-freezes-incomplete.test.ts (4 tests | 1 failed | 3 skipped)
FAIL tests/unit/create-team-freezes-incomplete.test.ts > createNewTeam wires the R31 freeze (TRDD-0KMDJVON) > a throwing freeze fails team creation instead of being swallowed (fail-fast, row40)
Tests  1 failed | 3 skipped (4)
```

Exactly the named test reddened. Reverted the neuter via the Edit tool back to
the bare fail-fast form; confirmed on disk (`grep -n "Enforcing R31" -A6`) that
the block matches the intended fix with no stray try/catch.

## Verification

`vitest run tests/unit/create-team-freezes-incomplete.test.ts tests/services/teams-service.test.ts tests/governance/r1-teams-service.test.ts`:

- `tests/unit/create-team-freezes-incomplete.test.ts` — 4/4 GREEN (new test included).
- `tests/governance/r1-teams-service.test.ts` — all GREEN.
- `tests/services/teams-service.test.ts` — **5 pre-existing tests now FAIL** (500
  instead of 201): `creates a team successfully`, `creates a team with description
  and agentIds`, the two `createNewTeam — progress callback (TRDD-AGHPMRVI)` tests,
  and `createNewTeam — R40 create_team foreign-user gate (M3) > ZERO-REGRESSION`.
  Root cause: this file's own `vi.mock('@/lib/team-registry', () => mockTeams)`
  (`mockTeams` hoisted object, lines ~29-35) never declares a `freezeIncompleteTeam`
  export. Before the fix, destructuring it as `undefined` and calling it threw a
  TypeError that the now-removed inner try/catch silently swallowed (test saw 201).
  After the fix, that throw is fail-fast and correctly surfaces as 500 — exactly
  the DEFECT-1 contract, but it breaks these 5 tests because their fixture never
  modelled `freezeIncompleteTeam` at all.
  **This file is OUTSIDE this worker's write scope** (`services/teams-service.ts`,
  `tests/unit/create-team-freezes-incomplete.test.ts`, the TRDD card, and
  reports/lean-worker/ only) — not touched. Coordinator/next worker needs to add
  `freezeIncompleteTeam: vi.fn(() => Promise.resolve({ frozen: false, hibernated: [] }))`
  to `mockTeams` in `tests/services/teams-service.test.ts` (and re-run to confirm
  the 5 tests go green again) before this branch's suite is fully clean.
- `tsc --noEmit`: rc=0, empty output file (no errors anywhere, including
  element-management-service.ts).

## Card

Appended to `## Approval log` of TRDD-0KMDJVON via `trddgrep append` (no direct
edit). Not committed — coordinator commits per instructions.
