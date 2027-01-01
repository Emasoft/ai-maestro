# decideTrddVerb split finish
- Import at scripts/trddgrep.mjs:1678 now -> ../lib/trdd-verb-decision.ts (line 1079 untouched).
- trdd-verb-decision.ts: wrapper comment fixed, warn prefix [trdd-verb-decision], doc comment on str.
- TOCTOU: HELD. scripts/trddgrep.mjs ~1666 `withTrddLock(designDir, id, async () => {` wraps decideTrddVerb (1679-1683) and archiveTrdd (~1690); reentrant with archiveTrdd's own lock.
- Bundle node_modules packages: fast-json-patch, uuid, @phc/format, node-gyp-build, argon2, bcryptjs, kind-of, is-extendable, extend-shallow, section-matter, gray-matter, strip-bom-string.
  FINDING: argon2 (native, via node-gyp-build) is bundled -> deny-list assertion LEFT OUT per instructions. No bcrypt/better-sqlite3/node-pty/sharp (bcryptjs is pure JS).
- Test regex tightened to /node_modules\/(@next\/|next\/)/ (both tests).
- Tests: no-next + trddgrep-archive-verb 25 pass; toctou+archivable-states+archived-correction: 24 pass, 1 FAIL.
  FAIL: tests/unit/trdd-archivable-states.test.ts test (c) line 23-28 greps trddgrep.mjs for import('../lib/trdd-authz.ts'); needs updating to trdd-verb-decision.ts (out of my scope).
- tsc --noEmit: 0 lines; eslint --quiet on touched lib/test files: clean.
- Neuter (import back to trdd-authz): trddgrep-archive-verb + archivable-states 26 pass; restored.
