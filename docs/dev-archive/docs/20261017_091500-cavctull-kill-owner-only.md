# TRDD-CAVCTULL creation-helper/kill owner-only
- route: enforceAuth -> enforceSystemOwner; ledger entry removed; new test creation-helper-kill-system-owner.test.ts (5 cases)
- verify: vitest 4 files / 54 tests pass; eslint 0; tsc 0; status shows only the 3 intended files
- neuter (enforceAuth restored): MEMBER and MANAGER cases red (2 red / 3 green); restored by copy from backup (not fastedit undo); git diff -- app shows only the intended change
