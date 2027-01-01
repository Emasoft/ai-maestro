# TRDD-RB72KQI2 bisect: createagent-g06-g07-ordering

First bad commit: 49f411162 (fix(title): a failed token revocation fails the title change instead of being swallowed, TRDD-8E6XMDEX).
Bisect: 0f0e49400 = 10/10 pass; 49f411162 = 2 failed / 8 passed (the two named tests). 6e1b24aa0 is test-only in another file, so it cannot be the cause.

Mechanism: CreateAgent G06 (default AUTONOMOUS) calls ChangeTitle; its gate G14b dynamically imports the REAL `@/lib/aid-token` (not mocked in the test), which does `import fs from 'fs'`; the test's `vi.mock('fs', ...)` has no `default` export, so it throws. Before 49f411162 the catch swallowed it (`G14b: WARN`); now it rethrows, G14b fails, G06 fails and reverts. Ops log (scratch debug): `G06: FAILED — Default AUTONOMOUS assignment failed: ... GATE NUMBER 8 (G14b) FAILED ... AID token revocation failed — [vitest] No "default" export is defined on the "fs" mock`, then G06/G05/G04/G03 reverted, so no G07 line / no G07c DENIED.

Verdict: (a) TEST mock incomplete. Production is right: real fs has a default export; the old swallow was hiding a real fault class, which is what the commit fixes. Not a CreateAgent regression.

Minimal test change (proven in scratch worktree: 10/10 pass), add before `vi.mock('@/lib/security-config'`:
```
vi.mock('@/lib/aid-token', () => ({
  revokeTokensForAgentCompensable: vi.fn(async () => ({ count: 0, restore: async () => 0 })),
}))
```

Other integration reds: /tmp/aim-wt-pre.out (run at 1878fd0b6) shows 10 failed in 4 files: g05c-gitignore (1), g08-cross-client (4), g11-r17-core (2), pillar-cli-e2e (3). All pre-date the session.

Scratch worktrees: /tmp/bis-wt-49f411162 (contains the test fix, uncommitted), /tmp/bis-wt-0f0e49400. Outputs in /tmp/bis/.
