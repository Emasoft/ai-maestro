# B review fixes
Items 1-3 done in tests/unit/pillar-index-verify.test.ts and tests/unit/pillar-closure-no-alias.test.ts (regex duplicated, not shared). Control uses a tsconfig paths map (external-only fixture did not discriminate: neuter stayed green). Neuter (imp.path only): control reddened, 1 fail/6 pass; restored. Final: 2 files, 44 tests pass; tsc 0, eslint 0.
