# teams-service.test.ts — missing vi.mock export fix (TRDD-0KMDJVON)

## Defect
`createNewTeam` in `services/teams-service.ts` calls
`const { freezeIncompleteTeam } = await import('@/lib/team-registry')`.
`tests/services/teams-service.test.ts` mocks `@/lib/team-registry` via `vi.mock`
with a factory (`mockTeams`) that did not define `freezeIncompleteTeam`, so the
destructure threw `No "freezeIncompleteTeam" export is defined on the
"@/lib/team-registry" mock` and 5 tests got `expected 500 to be 201`.

## Fix — before
```ts
mockTeams: {
  loadTeams: vi.fn(),
  createTeam: vi.fn(),
  getTeam: vi.fn(),
  updateTeam: vi.fn(),
  deleteTeam: vi.fn(),
  TeamValidationException: _MockTeamValidationException,
},
```

## Fix — after
```ts
mockTeams: {
  loadTeams: vi.fn(),
  createTeam: vi.fn(),
  getTeam: vi.fn(),
  updateTeam: vi.fn(),
  deleteTeam: vi.fn(),
  // TRDD-0KMDJVON: createNewTeam now calls this; a missing export on a vi.mock THROWS at the destructure
  freezeIncompleteTeam: vi.fn(async () => ({ frozen: false, hibernated: [] })),
  TeamValidationException: _MockTeamValidationException,
},
```

## Verification
```
bash scripts/with-node.sh yarn --cwd . -s vitest run tests/services/teams-service.test.ts tests/governance/r1-teams-service.test.ts
```
rc=0

```
 Test Files  2 passed (2)
      Tests  104 passed (104)
```

No residual failures.
