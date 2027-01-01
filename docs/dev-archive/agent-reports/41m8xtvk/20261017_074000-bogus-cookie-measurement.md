# TRDD-41M8XTVK bogus-cookie measurement (in-process)

Script: scripts_dev/41m8xtvk/bogus-cookie.test.ts, config scripts_dev/41m8xtvk/vitest.config.ts
Command: bash scripts/with-node.sh npx vitest run --config scripts_dev/41m8xtvk/vitest.config.ts (exit 0)
Isolation: process.env.HOME=mkdtemp before importing; getStateDir()=join(homedir(),'.aimaestro') (lib/ecosystem-constants.ts:24). Real ~/.aimaestro kill-switch* files before=0 after=0; no request sent to :23000.

Code: middleware.ts hasCredential cookie regex /(^|;\s*)aim_session=[A-Za-z0-9_+/=\-]+/ passes any value; route response/route.ts:15 enforceSystemOwner (lib/route-auth.ts enforceSystemOwner) -> authenticateFromRequest error -> recordAuthFailure (lib/kill-switch.ts).

## Raw output (last-run.txt)
```
tmp HOME=/var/folders/j5/4vmcr_496wsbmt3dl3k8f11r0000gn/T/ks-41m-sGYPjM realHome=~
middleware no-cookie: [REDACTED] next=null
middleware bogus cookie: [REDACTED] passthrough(x-middleware-next)=1
status before: {"isLocked":false,"consecutiveFailures":0,"lockdownUntil":null,"activatedCount":0,"lastFailureAt":null}
route GET bogus cookie: [REDACTED] body={"error":"Authentication required. Log in at /api/auth/login or provide a Bearer token."}
status after 1: {"isLocked":false,"consecutiveFailures":1,"lockdownUntil":null,"activatedCount":0,"lastFailureAt":1792215500126}
call 2: route=401 failures=2 locked=false activated=0
call 3: route=401 failures=3 locked=false activated=0
call 4: route=401 failures=4 locked=false activated=0
call 5: route=401 failures=5 locked=false activated=0
call 6: route=401 failures=6 locked=false activated=0
call 7: route=401 failures=7 locked=false activated=0
call 8: route=401 failures=8 locked=false activated=0
call 9: route=401 failures=9 locked=false activated=0
call 10: route=401 failures=10 locked=false activated=0
call 11: route=401 failures=11 locked=false activated=0
call 12: route=401 failures=12 locked=false activated=0
call 13: route=401 failures=13 locked=false activated=0
call 14: route=401 failures=14 locked=false activated=0
call 15: route=401 failures=15 locked=false activated=0
call 16: route=401 failures=16 locked=false activated=0
call 17: route=401 failures=17 locked=false activated=0
call 18: route=401 failures=18 locked=false activated=0
call 19: route=401 failures=19 locked=false activated=0
call 20: route=401 failures=20 locked=true activated=1
call 21: route=401 failures=21 locked=true activated=2
call 22: route=401 failures=22 locked=true activated=3
call 23: route=401 failures=23 locked=true activated=4
call 24: route=401 failures=24 locked=true activated=5
call 25: route=401 failures=25 locked=true activated=6
GET after lockdown: status=401
POST-shaped enforceSystemOwner after lockdown: status=503 body={"error":"kill_switch_active","message":"System is in emergency lockdown due to repeated authentication failures. Try again later or contact the system owner."}
temp lockdown file exists=true {"lockdownUntil":1792217300142,"activatedCount":7}```

Note: checkWriteBlock skips lockdown for GET, so GET keeps answering 401 (counter keeps rising, re-activates each call, activatedCount 7); non-GET answers 503 kill_switch_active. Full vitest log: scripts_dev/41m8xtvk/run.out
