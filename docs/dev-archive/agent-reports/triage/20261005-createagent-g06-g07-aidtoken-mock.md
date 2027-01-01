# TRDD-RB72KQI2: createagent-g06-g07-ordering fix
- Mechanism re-verified: before.txt = 2 failed / 8 passed (the two named tests); cause per bisect report ops log (G14b "AID token revocation failed - no default export on fs mock"). Production right to fail closed.
- Change: added vi.mock('@/lib/aid-token') (revokeTokensForAgentCompensable -> {count:0, restore}) with a 2-line why-comment, only in tests/integration/createagent-g06-g07-ordering.test.ts. Helper aidTokenMock needs a ChangeTitleWorld, so the inline mock from the bisect was used.
- After: 10 passed (/tmp/g67/after.txt).
- Neuter (revoke throws): the same 2 tests red again: "no title + no team -> G06 defaults to AUTONOMOUS (R9.13 fallback)", "G07 undo: a gate that aborts AFTER a successful team join takes the agent back out of the team". Restored, cmp + shasum match.
- Siblings unchanged: g05c 1 failed/4 passed; g08 4 failed; g11 2 failed/1 passed. None mention aid-token and none show the G14b/fs-default error (first failures are assertion errors: expected undefined to be defined / false to be true), so the missing-mock mechanism does NOT explain them.
