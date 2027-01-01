# TRDD-91TLL7DW inventory
Files: tests/helpers/agent-id-binding-scan.ts (new, shared scan+ledgers), tests/unit/agent-id-binding-ledger.test.ts (imports only, 6/6), tests/security/agent-id-binding-inventory.test.ts + .snap.txt (172 rows: next 100, headless 72; callerCheck none: next 8, headless 17; 0 UNLEDGERED).
Neuters: (a) 1 ledger reason line changed (ensure-core) -> inventory test red "matches the generated inventory snapshot"; (b) 1 snapshot row edited -> same red. Restored byte-identical.
Checks: vitest 7/7, tsc 0, eslint 0. Ledger header comment still says "REVIEWED_UNBOUND below" (now in helper).
