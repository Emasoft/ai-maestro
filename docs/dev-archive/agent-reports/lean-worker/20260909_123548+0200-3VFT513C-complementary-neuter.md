# TRDD-3VFT513C — complementary neuter of ledger-deletion pin

File: tests/unit/headless-handler-auth-ledger.test.ts

## Baseline
```
 Test Files  1 passed (1)
      Tests  4 passed (4)
```

## Neuter (inserted `'POST /^\\/api\\/v1\\/route$/',` after the register line in UNGUARDED_LEDGER)
```
 Test Files  1 failed (1)
      Tests  1 failed | 3 passed (4)
```

Failing test:
```
TRDD-8Q5EVGV1 — headless per-handler auth ledger > the ledger carries no stale entries (a guarded handler must be deleted from it)
AssertionError: these are guarded now (or renamed) — delete them from UNGUARDED_LEDGER: expected [ 'POST /^\/api\/v1\/route$/' ] to deeply equal []
```

## Restore
```
restore_rc=0
```

## Post-restore re-run
```
 Test Files  1 passed (1)
      Tests  4 passed (4)
```
