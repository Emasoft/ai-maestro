# log-permissions report
## baseline
exit=0
 Test Files  1 passed (1)
      Tests  5 passed (5)
## neuter i (delete chmodSync(dir))
lines changed: 1
exit=1
     × tightens an existing 0755 directory to 0700 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/unit/log-permissions.test.ts > lockDownLogsDir (TRDD-X5MVYUTO) > tightens an existing 0755 directory to 0700
 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
restored
## neuter ii (delete file chmod)
sed: couldn't edit /dev/null: not a regular file
lines changed: 1
exit=1
     × tightens an existing 0644 regular file to 0600 6ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/unit/log-permissions.test.ts > lockDownLogsDir (TRDD-X5MVYUTO) > tightens an existing 0644 regular file to 0600
 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
restored
## neuter iii (lstat->stat)
lines changed: 1
exit=1
     × does not follow a symlink to a file outside the directory 9ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/unit/log-permissions.test.ts > lockDownLogsDir (TRDD-X5MVYUTO) > does not follow a symlink to a file outside the directory
 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
restored
## checks
node --check exit=0
function
import exit=0
tsc exit=2 errors=1 mine=1
eslint exit=0
 M CLAUDE.md
 M server.mjs
?? lib/log-permissions.mjs
?? tests/unit/log-permissions.test.ts
## recheck after removing unused ts-expect-error
tsc exit=0 errors=0
eslint exit=0
 Test Files  1 passed (1)
      Tests  5 passed (5)
 M CLAUDE.md
 M server.mjs
?? lib/log-permissions.mjs
?? tests/unit/log-permissions.test.ts
