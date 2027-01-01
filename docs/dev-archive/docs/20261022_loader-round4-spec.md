# Loader round 4 — TRDD-65ECACCW (review findings 1,3,4,5,7,8)

Files you may edit: ~/ai-maestro/lib/pillar/sqlite-loader.ts and
~/ai-maestro/tests/unit/pillar-sqlite-loader.test.ts. Nothing else.

## 1. Message builder in SqliteUnavailableError (replaces `.split('\n')[0]` + replace)
Measured under Node 26 (`node -e "require('better-sqlite3')(':memory:')"`), the real ABI message is, verbatim
except for the home path:
  "The module '~/proj/node_modules/better-sqlite3/build/Release/better_sqlite3.node'\nwas compiled against a different Node.js version using\nNODE_MODULE_VERSION 127. This version of Node.js requires\nNODE_MODULE_VERSION 147. Please try re-compiling or re-installing\nthe module (for instance, using `npm rebuild` or `npm install`)."
The first-line cut DROPS the version reason. New algorithm (a small exported-or-local pure function is fine):
  a. split on \n; trim each line;
  b. drop empty lines, list items (start with "- " or "→"), and list headers ("Require stack:", any line ending in ":" that is
     followed by a dropped list item);
  c. join with single spaces;
  d. redact POSIX paths ONLY when they start at line start or after whitespace, a quote, "(" or "=":
     `(^|[\s'"(=])(\/[^\s'"]+)` -> prefix + "…/" + basename  (so "22/25" and "and/or" are untouched);
     redact Windows paths `[A-Za-z]:\\[^\s'"]+` -> "…\" + basename;
  e. cap at 300 chars with a trailing "…".
WHY comment: the reason is the version numbers on lines 2-4, so lines are joined, not cut; `{ cause }` still carries the
UNREDACTED error — only `.message` is redacted; any caller that prints the error object (console.error(err), util.inspect)
prints the full path. Keep that sentence.

## 2. Cache comment (finding 8): replace the hedge with the two cases
- Missing PACKAGE: createRequire throws, nothing cached, the next call retries — a later install is picked up without restart.
- Missing BINARY: better-sqlite3's lib/database.js assigns DEFAULT_ADDON only when require('bindings') succeeds (line 48:
  `DEFAULT_ADDON || (DEFAULT_ADDON = require('bindings')(...))`), so the probe retries the addon load each call and a rebuilt
  binary is picked up without restart (read node_modules/better-sqlite3/lib/database.js to confirm before writing this).
- ABI-MISMATCHED binary: whether a re-dlopen after a rebuild succeeds in the same process is NOT verified — say "unverified;
  restart the process after rebuilding".

## 3. Tests
- Replace the synthetic ABI test with one fed the verbatim multi-line message above (as `new Error(msg)` through
  `_setSqliteLoaderForTesting`). Assert: contains "NODE_MODULE_VERSION 127" AND "NODE_MODULE_VERSION 147", contains
  "better_sqlite3.node", not.toContain("/Users/"), not.toContain("\n").
- Add: missing-package shape "Cannot find module 'better-sqlite3'\nRequire stack:\n- ~/a/b.mjs\n- ~/c.js"
  -> contains "Cannot find module 'better-sqlite3'", not "Require stack", not "/Users/".
- Add: Windows "%USERPROFILE%\\proj\\better_sqlite3.node failed" -> not.toContain("someone"), contains "better_sqlite3.node".
- Add: "requires Node 22/25 and/or newer" stays byte-identical inside the message.
- In the test at ~line 170 ("MISSING PACKAGE: index-verify exits 2 with one short actionable stderr line"), add
  `expect(r.stderr.trim().split('\n')).toHaveLength(1)` and fix its comment (no longer "only its first line").

## 4. Checks and neuters (record each in the report)
Run with `bash ~/ai-maestro/scripts/with-node.sh npx vitest run tests/unit/pillar-sqlite-loader.test.ts`
from the repo root (absolute paths). Neuters, each reverted after:
  N1 restore `.split('\n')[0]` (first-line cut) -> the verbatim-ABI test must redden;
  N2 drop the Windows redaction -> the Windows test must redden;
  N3 remove the `(^|[\s'"(=])` anchor -> the "22/25" test must redden;
  N4 join with '\n' instead of ' ' -> the line-count assertion and/or the no-"\n" assertion must redden.
Then `bash scripts/with-node.sh npx tsc --noEmit` (0 lines) and `npx eslint lib/pillar/sqlite-loader.ts tests/unit/pillar-sqlite-loader.test.ts --quiet`.
