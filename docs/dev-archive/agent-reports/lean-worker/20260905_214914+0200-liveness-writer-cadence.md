# server-liveness.json — writer cadence & atomicity investigation

## 1. Writer facts (code)

- File: `lib/server-liveness.ts`
- Constant: `SERVER_LIVENESS_FILE = statePath('server-liveness.json')` (line 28)
- `LIVENESS_STALE_AFTER_S = 90` (line 31) — the threshold the janitor applies.
- **Interval**: `startServerLiveness()` (line 236) — `const intervalMs = opts.intervalMs ?? 30_000` (line 237).
  Called at `server.mjs:2025-2026` as `startServerLiveness()` with **no override** — so the live
  interval is the default **30000 ms = 30 s**, matching the docstring at line 225
  (`/** Beat interval in ms. Default 30000 — a third of the 90 s staleness consumers apply. */`).
  **Docstring vs code: MATCH.**
- Scheduler shape: plain `setInterval(() => { writeServerLiveness() }, intervalMs)` (line 239),
  `timer.unref()`'d. **Not** a recursive `setTimeout`. `writeServerLiveness()` itself is fully
  synchronous (no `await` inside it), so nothing about the write call itself can stretch one tick
  into the next — but because it is a single-threaded event loop, ANY unrelated synchronous
  work elsewhere on the same tick, or a long synchronous stretch inside another scheduler's async
  callback, delays this timer's firing exactly as much as it delays any other timer.
- **Atomicity**: YES — write-to-temp-then-rename.
  `lib/server-liveness.ts:209-213`:
  ```
  const tmp = `${dest}.tmp.${pid}`
  fs.writeFileSync(tmp, JSON.stringify(payload))
  fs.renameSync(tmp, dest) // atomic on POSIX — a reader never sees a half-written file.
  ```
  A failed write is caught, logged via `console.warn('[server-liveness] heartbeat write failed …')`
  (line 215) and swallowed (never throws) — the next beat retries.
- `writeServerLiveness()` is also called once immediately on start (line 238), so the file exists
  the instant the server is up; then every `intervalMs`.

## 2. PID check

- Liveness file's `pid` field: **24895**
- `pm2 jlist` reports pid **24806** for the `ai-maestro` app.
- **Not a mismatch/bug** — `ps -p 24895` shows `ppid=24806`, command
  `node --require …/tsx/dist/preflight.cjs … server.mjs`; `ps -p 24806` shows the `tsx server.mjs`
  wrapper. pm2's `exec_mode: fork` launches `scripts/start-with-ssh.sh` (bash, pid 24806-tracked by
  pm2) which execs the real `tsx`/node process (24895) that runs `server.mjs` and calls
  `process.pid` inside `writeServerLiveness`. Both have been running continuously since
  `elapsed ≈ 10:31:22` (i.e. process start ≈ 11:16 today), matching the last
  `[Startup] Server liveness heartbeat started` log line at `2026-09-05 11:16:52 +02:00` (grep of
  `logs/pm2-out.log`). **No server restart occurred near 19:19** — the next-to-last restart before
  that was `2026-08-28 21:44:53`, then nothing until today's boots at 09:45:13 / 10:10:54 / 11:16:52.
  So the writer identity has been stable and unchanged across the whole 15:01–19:19 window the
  janitor flagged; a restart is ruled out as the cause of any age reset in that window.

## 3. Live measurement (this session)

48 samples at 5 s spacing (4 minutes), `now`, file mtime (`stat -c %Y` — GNU coreutils `stat` is
first on PATH here via homebrew, NOT BSD `stat`; `-f %m` is the wrong flag on this box and returns
a filesystem-status error instead of mtime — a gotcha worth flagging for the next reader), and the
`ts` field (identical to mtime every sample, as expected for a fresh rewrite each beat).

Distinct write moments (mtime deltas) observed in the 4-minute window:
```
36, 30, 30, 37, 30, 30, 30, 30   (seconds between consecutive writes)
```
min = 30 s · median = 30 s · max = 37 s. Max observed **age** of the file at a random read,
just before the next rewrite, was **36 s** (well under the 90 s threshold). No interval in this
window came anywhere close to 90 s. This matches the janitor's own concurrent reader-side sample
(21:42–21:45, 18 samples/10 s): ~31 s resets, one ~35 s gap, peak age 35.0 s.

**Both independent live samples agree: the writer today, right now, is firing every ~30-37 s —
comfortably inside the 90 s budget, with 30 s nominal + a few seconds of scheduler jitter.**

## 4. The reported 86.6 s sample and the 15:01–19:18 window

- `pm2-error.log` has **zero** lines matching `server-liveness` in the whole file (`grep -c` = 0),
  and specifically zero in the 15:00–19:30 window today. `writeServerLiveness()`'s only failure
  signal is that `console.warn('[server-liveness] heartbeat write failed …')` line — its total
  absence means **no observed write ever failed** (at least not in a way that reached this log;
  the write is swallowed on error, so a failure never crashes the process, but it does always log).
- No process restart occurred in or near that window (see §2) — ruling out "a fresh process hadn't
  written yet" as the explanation for a stale read.
- 579 non-`server-liveness` stderr lines were logged 15:00-19:30 today, dominated by
  `[memory-guard]` (238), `[JanitorPublish]` (141), `[FleetLiveness]` (123), plus smaller counts
  from `[TmuxServerKeychainWatchdog]`, `[FleetContinuity]`, `[oauth-supervisor]`, `[safe-storage]`,
  `[github-config-audit]`, `[trdd-watchdog]`, `[RefreshAllMarketplaces]`, `[fleet-plugins-update]`,
  `[cache-prune]` — all of these are periodic background chores whose modules (per their own header
  comments, e.g. `fleet-plugins-update.ts:304`, `cache-prune.ts:403`, `github-config-audit.ts:540`)
  explicitly coordinate with `server-liveness.ts`'s capability advertisement, so their presence in
  the log is routine chatter, not evidence of a crash.
- `memory-guard` runs on its own `setInterval` at `DEFAULT_INTERVAL_MS = 120_000` (2 min;
  `lib/memory-guard.ts:54,415`) via an **async** `beat()` function (line 393) — I did not find a
  synchronous subprocess call (`execSync`/`spawnSync`) inside it in this pass, so it is not an
  obvious event-loop-blocking culprit, though I did not fully trace every function `beat()` calls
  (out of scope for a read-only, time-boxed pass).
- **I could not reproduce or directly explain the 86.6 s (or the 15:01–19:19 flap) from static
  code or the logs available.** No write failure, no restart, and no uncaught-exception/EMFILE/
  sqlite-busy line appears in the error log for that window. The two live measurements (mine and
  the janitor's, both today, both showing ~30-37 s cadence) show the CURRENT writer running well
  inside budget. The most defensible reading: the 86.6 s sample was very likely a transient
  outlier — either a single delayed `setInterval` tick under momentary event-loop contention
  (consistent with the small +6-7 s jitter already observed in clean samples, just a larger one
  on that occasion) or a read racing a not-yet-rewritten file — rather than a sustained failure
  mode, since nothing in the surrounding hours of logs or the current live cadence supports a
  recurring stall anywhere near 90 s.

## 5. Aliasing arithmetic — does the 30 s writer explain a 90 s-adjacent read?

The writer (~30 s, occasionally 36-37 s per this and the janitor's live samples) and the reader
(60 s poll, 90 s threshold) are both periodic, so a read's age is NOT a uniform random draw on
`[0, I)` — it is bounded by however late the most recent write actually was. With `I` observed at
30-37 s, the file's age at ANY read should almost never approach 90 s under steady-state jitter
alone: three consecutive missed/delayed beats (~90-110 s) would be needed to put a read within the
90 s stale window, and nothing in the 4-hour error-log window or either live sample shows an
interval anywhere near that. So: **if `I` truly stayed at ~30 s throughout 15:01–19:19, the flap
needs an actual STALL (a blocked event loop delaying the `setInterval` tick) or a swallowed write
FAILURE that produced no log line for some other reason** — phase/period arithmetic alone cannot
produce a 90 s-adjacent age from a 30 s cadence without one of those. I found no log evidence for
either during that window, so the root cause of the historical flap remains **unconfirmed** by
this investigation; only the *current* writer behavior (healthy, ~30-37 s) is confirmed.

## Verdict

The writer's CODE is correct and matches its docstring exactly: 30 s default interval
(`server.mjs` starts it with no override), atomic tmp-file + rename (never a torn read), and a
non-throwing failure path that always logs on write failure. Two independent live measurements
today (mine: 30-37 s; the janitor's: ~31 s, peak 35 s) confirm the writer is currently well inside
the 90 s budget with no failed writes and no restart in or near the flagged window. The originally
reported 86.6 s sample and the described 15:01–19:19 flap are **not reproduced or explained** by
the evidence gathered here (no `[server-liveness]` failure log, no restart, no obvious blocking
culprit conclusively identified) and should be treated as an unresolved, likely transient,
single-sample event rather than a defect in the writer's design.

## 6. Addendum — restart correlation at 19:19:17, and chore execution model

**(1) Restart correlation.** `pm2-out.log` around 19:19:17 ±60 s (19:18:17–19:20:17) has **no**
`[Startup]` or `Server liveness heartbeat started` line — only routine `[oauth-rotator]` chatter at
19:14:42 and 19:20:32 (a ~5m50s gap between those two lines, itself unremarkable — the oauth
rotator only logs when it has something new to say). `pm2-error.log` in the same window shows:
```
19:19:15  [JanitorPublish] 3 written; 9 refused: ...
19:19:22  [TmuxServerKeychainWatchdog] the tmux server is keychain-blind; ...
```
So the janitor's 19:19:17 transition lines up almost exactly with a `[JanitorPublish]` beat
(19:19:15, 2 s earlier) — **not** with any process restart. **Restart is ruled out** as the
explanation for the janitor's "larger yielded set" at that timestamp; if capabilities grew, it was
not from a fresh `startServerLiveness()` call re-advertising a bigger `capabilities` array.

**(2) Chore execution model — inline-await vs subprocess/worker.** Checked the four
absorbed-chore modules the header comments named, by grepping for `execSync`/`spawnSync` (would
block the main thread) vs `execFile`/`child_process` (async, off-thread) vs `new Worker`:

| Chore | Mechanism |
|---|---|
| `memory-guard.ts` | `execFile` (promisified) → `vm_stat`, `sysctl`, `ps` — **async subprocess**, not blocking |
| `fleet-plugins-update.ts` | `execFile` (promisified) → `claude plugin update …` — **async subprocess** |
| `cache-prune.ts` | `execFile` (promisified) → `ps` — **async subprocess** |
| `github-config-audit.ts` | `execFile` (promisified) → `gh …` — **async subprocess** |

All four use `promisify(execFile)` + `await`, i.e. the actual work runs in a child OS process via
libuv, not synchronously on the JS main thread — so **none of these four is a plausible source of
main-thread starvation** by itself; only CPU-bound JS work parsing their (typically small) stdout
afterward could cost main-thread time, and that is brief.

The one exception found in this pass: **`janitor-daemon-publisher.ts`** (the `[JanitorPublish]`
chore — the one that fired 2 s before the janitor's 19:19:17 transition) uses **synchronous fs
calls directly on the main thread**: `fs.writeFileSync` (line 77), `fs.readFileSync` +
`JSON.parse` (line 112), `fs.readdirSync` + `fs.statSync` per file (lines 145-147). This is
genuine inline synchronous work that WOULD delay any `setInterval` timer (including the liveness
heartbeat) for as long as it runs. Whether it runs long enough to matter is unmeasured here — the
corpus it iterates in the observed log line was small (3 written, 9 refused, all local dirs), so a
single beat is very unlikely to cost tens of seconds; I have **not** timed it directly and treat
"JanitorPublish causes a multi-second stall" as an **unconfirmed hypothesis**, not a finding — the
only concrete new fact is that it is the one absorbed chore in this set that runs synchronously on
the main thread, and its 19:19:15 firing is the closest correlate to the janitor's 19:19:17 mark
that this pass could find (a 2 s proximity, not a proven causal link).

**Revised bottom line:** the 19:19:17 event is NOT a restart. It correlates in time with a
`JanitorPublish` beat, the one chore among those checked that does synchronous main-thread I/O
rather than an async subprocess — a plausible but unmeasured stall candidate. The other four
named chores (memory-guard, fleet-plugins-update, cache-prune, github-config-audit) are
async-subprocess-based and are not, by this mechanism, plausible starvation sources.
