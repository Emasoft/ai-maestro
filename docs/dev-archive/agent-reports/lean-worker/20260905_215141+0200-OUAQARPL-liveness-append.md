# OUAQARPL append report

## Appended Approval-log lines (verbatim)
```
- 2026-09-05T21:51:11+0200 — Measured our writer side: lib/server-liveness.ts startServerLiveness()
  line 236, interval `opts.intervalMs ?? 30_000` (line 237), setInterval (line 239), atomic
  tmp+renameSync (lines 209-213), a failed write logs `[server-liveness] heartbeat write failed`
  (line 215); server.mjs:2025-2026 starts it with no override so effective period is 30 s. Live
  sample 21:45-21:49 UTC+2: 8 writes at 36/30/30/37/30/30/30/30 s. pm2 error log carries 0
  `server-liveness` lines all day. No server restart in or near 15:01-19:19 (writer pid alive since
  the 11:16:52 boot; prior boot 2026-08-28). Janitor side (its own session, 21:36/21:45): daemon
  logs only transitions (scripts/daemon.py:3610-3621), reader threshold 90 s and bare-except -> None
  (scripts/lib/harness_backend.py:286-310); its single 86.6 s age sample at 21:13:50 was withdrawn
  after an 18-sample sawtooth at 21:42-21:45 showed ~31 s resets, peak 35 s; its last
  yield/resume transition today is 19:19:17. It filed TRDD-HXZ8B0IS (reason+ts+age on every
  transition line; commit 8bcd2975 on its repo) as the attribution fix on its side. Verdict:
  the flap is NOT explained by writer period, by a restart, or by a logged write failure; remaining
  candidates are a stalled event loop delaying the setInterval tick (three missed beats needed) or
  a reader-side effect. Root cause UNCONFIRMED — boxes stay open. Cross-ref: janitor TRDD-HXZ8B0IS
  (commit 8bcd2975 on its repo). By ai-maestro-hub-session.
- 2026-09-05T21:51:11+0200 — Additional measured datum, leading candidate for box 1 (UNMEASURED
  causal link, not an explanation): the janitor's last transition at 19:19:17 correlates with a
  `[JanitorPublish]` beat 2 s earlier in our pm2 error log. JanitorPublish is the one absorbed chore
  using synchronous main-thread fs calls (writeFileSync/readFileSync/readdirSync/statSync);
  memory-guard, fleet-plugins-update, cache-prune and github-config-audit run async execFile
  subprocesses and cannot stall the setInterval heartbeat the way a sync fs call on the main thread
  can. By ai-maestro-hub-session.
```

## Verify
validate rc=0
grep -c '/Users/' = 0
grep -c '\' = 0
grep -n HXZ8B0IS ->
61:  yield/resume transition today is 19:19:17. It filed TRDD-HXZ8B0IS (reason+ts+age on every
65:  a reader-side effect. Root cause UNCONFIRMED — boxes stay open. Cross-ref: janitor TRDD-HXZ8B0IS
open boxes (grep -c '^- \[ \]') = 3
