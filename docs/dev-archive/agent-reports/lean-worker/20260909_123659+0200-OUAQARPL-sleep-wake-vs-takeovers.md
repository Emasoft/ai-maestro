# TRDD-OUAQARPL — sleep/wake vs oauth-rotator-tick daemon takeovers

## VERDICT

**ABSENT in all windows checked.** `pmset -g log` on this host contains **zero**
Sleep / Wake / DarkWake / "Display is turned" / Kernel-Idle / Maintenance
event lines anywhere in its retained range (2026-09-02 through 2026-09-09,
61,071 total lines). The only log domain present is `Assertions`. So none of
the checked windows (13:01-13:31, 22:32-22:52, 23:37-23:57 on 09-08; also
12:00-13:00 on 09-06) show a sleep or wake transition — not because the
windows miss the events, but because the machine (a plugged-in Mac mini,
`hw.model=Mac16,11`) recorded no sleep/wake activity at all in this period.
**sleep-wake windows hit = 0/3 explicit windows (0/4 counting the 09-06 check
too).** This is evidence the host was awake and simply busy/loaded at the
takeover moments, not asleep or waking — the daemon's own "stale liveness"
takeovers are far more likely explained by the server process missing its
30s beat under load than by system sleep.

## 1. pmset -g log — sleep/wake/display events

`pmset -g log` output: 61,071 lines total (see raw dump discarded per
read-only scope; not copied into this report to avoid bulk).

Grep for `\bWake\b|\bSleep\b|\bDarkWake\b|Display is turned|Kernel Idle|Maintenance`
excluding assertion noise (`SystemIsActive`, `PrevIdle`, `PrevSleep`, `kDisp`
substrings, which are just per-assertion state flags, not real transitions):

```
0 matching lines in the ENTIRE log (2026-09-02 .. 2026-09-09)
```

The only log domain observed at all is `Assertions` (60,859 of the ~60,863
real log lines); the file's tail (a few hundred lines) is a static listing of
currently-held assertions with their accumulated hold durations (e.g.
`105:09:01`), not additional log events — those durations are NOT timestamps
and were excluded from the window checks.

### Per-window breakdown (all four windows — 0 hits each)

| Window | Matching Sleep/Wake/DarkWake/Display/Idle/Maintenance lines |
|---|---|
| 2026-09-08 13:01–13:31 | none |
| 2026-09-08 22:32–22:52 | none |
| 2026-09-08 23:37–23:57 | none |
| 2026-09-06 12:00–13:00 | none |

Also checked broadly for any 09-07 takeover-shaped event (16:01, 20:11-21:48
range): none.

## 2. Daemon log — chore-coordination takeover episodes

`daemon.log` + `daemon.log.1`, pattern
`resuming singleton chores|reason=stale|liveness ts=` — **16 matching lines**,
all pasted verbatim below (well under the 120-line cap):

```
[daemon.log:946]   2026-09-08T20:38:54+0200 yielding to active ai-maestro server (liveness ts=1788892716.0 age=18.6s reason=alive)
[daemon.log:1558]  2026-09-08T22:42:20+0200 server no longer confirmed active — resuming singleton chores (liveness ts=1788900049.0 age=91.4s reason=stale(age=91.4))
[daemon.log:1568]  2026-09-08T22:42:49+0200 yielding to active ai-maestro server (liveness ts=1788900142.0 age=27.1s reason=alive)
[daemon.log:1886]  2026-09-08T23:47:17+0200 server no longer confirmed active — resuming singleton chores (liveness ts=1788903939.0 age=98.7s reason=stale(age=98.7))
[daemon.log:1893]  2026-09-08T23:47:53+0200 yielding to active ai-maestro server (liveness ts=1788904050.0 age=23.9s reason=alive)
[daemon.log.1:662]   2026-09-06T14:45:44+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:8357]  2026-09-07T16:01:44+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:9609]  2026-09-07T20:11:57+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:9676]  2026-09-07T20:35:14+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:9721]  2026-09-07T20:46:50+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:9750]  2026-09-07T20:55:47+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:10000] 2026-09-07T21:48:33+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:14305] 2026-09-08T12:22:55+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:14459] 2026-09-08T12:53:14+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:14491] 2026-09-08T12:58:55+0200 server no longer confirmed active — resuming singleton chores
[daemon.log.1:14537] 2026-09-08T13:17:10+0200 server no longer confirmed active — resuming singleton chores
```

Note: the daemon.log.1 lines for 2026-09-08 carry no explicit `liveness
ts=`/`reason=stale(age=..)` suffix (older log format), but context around
line 14537 (`daemon.log.1`) confirms this is the 13:17:10 takeover the
question's "13:11, 13:21" pair refers to (both fall inside the same
13:01-13:31 window; 13:17:10 is the actual logged transition timestamp).

### Episodes (consecutive "resuming" lines <15 min apart = one episode)

| Day | Episode boundaries (first–last resuming timestamp) | Episode count |
|---|---|---|
| 2026-09-06 | 14:45:44 (isolated) | **1** |
| 2026-09-07 | 16:01:44 (isolated) · 20:11:57 (isolated, next gap 23m17s) · 20:35:14→20:46:50→20:55:47 (gaps 11m36s, 8m57s — one episode) · 21:48:33 (isolated) | **4** |
| 2026-09-08 | 12:22:55 (isolated, gap to next 30m19s) · 12:53:14→12:58:55 (gap 5m41s — one episode) · 13:17:10 (isolated, gap 18m15s from prior) · 22:42:20 (isolated) · 23:47:17 (isolated) | **5** |

**Episode count per day: 09-06=1, 09-07=4, 09-08=5.**

## 3. oauth-rotator-tick write surface (read-only code inspection)

Chore entry point: `daemon.py:963 task_oauth_rotator_tick()` — spawns
`oauth_rotator/rotator.py tick --only-if-claude-running` as a **subprocess**
(not in-process), so the daemon itself performs no direct state writes for
this chore beyond invoking the subprocess.

Writes found inside `oauth_rotator/rotator.py` (file:line, capped at 15):

```
rotator.py:240   os.replace(tmp, dst)
rotator.py:292   tmp.write_text(json.dumps(payload), encoding="utf-8")
rotator.py:293   os.replace(tmp, STUCK_FILE)
rotator.py:340   os.replace(LOG_FILE, ROOT / "rotator.log.1")
rotator.py:833   tmp.write_text(payload)
rotator.py:835   os.replace(tmp, target)
rotator.py:952   tmp.write_text("%d" % int(now if now is not None else time.time()))
rotator.py:953   os.replace(tmp, target)
rotator.py:990   tmp.write_text(data)
rotator.py:992   os.replace(tmp, cf)
rotator.py:1243  tmp.write_text(json.dumps(blob, separators=(",", ":")))
rotator.py:1245  os.replace(tmp, p)
rotator.py:1667  tmp.write_text(json.dumps(...))
rotator.py:1672  os.replace(tmp, target)
rotator.py:2588  tmp.write_text(str(proc.pid), encoding="utf-8")
```
(one more write at rotator.py:2589 `os.replace(tmp, pid_path)` exceeds the
15-entry cap and is omitted)

All writes follow the tmp-file + `os.replace` atomic-rename pattern
consistently.

## 4. Server-side liveness writer (`lib/server-liveness.ts`)

```
191: export function writeServerLiveness(deps: WriteServerLivenessDeps = {}): void {
212:   fs.writeFileSync(tmp, JSON.stringify(payload))
213:   fs.renameSync(tmp, dest) // atomic on POSIX — a reader never sees a half-written file.
241:   writeServerLiveness()
247:   const timer = setInterval(() => {
254:     writeServerLiveness()
```

Beat interval is **30,000 ms** (`intervalMs ?? 30_000`), and the writer
self-logs `[server-liveness] late beat: gap ...` whenever the actual gap
exceeds 2x the interval (60s) — i.e. the writer itself has an internal
lateness detector, distinct from the janitor's own staleness threshold
(the 91.4s / 98.7s ages the janitor observed both exceed the writer's own
60s late-beat threshold, meaning the write was genuinely late server-side,
not merely a slow poll on the reader side).
