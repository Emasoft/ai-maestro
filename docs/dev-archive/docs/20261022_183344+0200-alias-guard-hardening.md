# alias guard hardening
- esbuild 0.27.2 emits imports[].original (only when a tsconfig path rewrote it); guard uses original or path starting '@/'.
- esbuild is NOT a direct devDependency (transitive only; tsx is). Recommendation: add as devDependency (package.json untouched).
- Closure test now uses REPO from import.meta.url, sentinels (kinds.ts, index-db.ts / cli.ts), floors 55/15/15. Smoke tests: trddgrep help, prrdgrep env, specgrep env from a tmp cwd, all rc 0.
- cli() in pillar-index-verify deletes TSX_TSCONFIG_PATH.
- trddgrep.mjs line 1079 parenthetical removed; no test pinned 'or rebuild it first'.
- Neuter a (template-literal @/ import in kinds.ts): 3 closure tests red; smoke tests stayed green (b: not reachable at load, import in unused function). kinds.ts restored cmp-identical.
- Neuter c: USQWNS59 assertions pin trddgrep.mjs line 1085 (foreign-builder message). 'or it can corrupt' assertion deleted per coordinator (line 487). Neuter 'first stop'->'first halt': the foreign-index test red. Neuter adding 'restart a stale': same test red. Restored cmp-identical.
- Final: vitest 3 files passed (87 tests then; one fewer assertion), tsc rc 0 (0 lines), eslint --quiet rc 0 (0 lines).
