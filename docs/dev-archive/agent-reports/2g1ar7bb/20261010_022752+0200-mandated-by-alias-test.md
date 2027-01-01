# mandated-by alias test (TRDD-2G1AR7BB)
FINDING: setTrddField refuses mandated-by=self AND =none with: 'mandated-by: is written only by the create/approve code paths' (record-only, #168).
This is pinned as intended by tests/unit/trdd-store.test.ts:545-555 (it.each self,none,manager,nonsense-rank all refused). The box premise (set accepts self/none) contradicts that existing green test and the code; needs a decision: reword the box, or change the guard.
New file tests/unit/trddgrep-set-mandated-by-alias.test.ts: 2 accept cases RED (as above), neuter case green (but banana is refused by the same record-only gate, so it does not discriminate ladder vs record-only). tsc/eslint not run (test is red; no lib change).
Raw vitest: reports/2g1ar7bb/vitest.txt
