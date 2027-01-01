# TRDD-OUAQARPL — liveness-flap re-measurement (2026-09-09)

## Window evidence

MEASURED: current `daemon.log.1` (~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/global-state/daemon.log.1)
starts at `2026-09-06T12:34:02+0200` (first line) — it does **not** cover the 2026-09-05 15:00-19:20
window at all (`grep -c "2026-09-05"` = 0). Current `daemon.log` starts 2026-09-08T17:35. The
oauth-rotator-tick / yielding lines for the flap window have been rotated out and no longer exist
on disk (only one rotation depth, `.log` + `.log.1`, is kept).

MEASURED: `oauth-rotator/rotator.log.1` DOES cover 2026-09-05 15:00-19:20 (31 lines), but this file
never contains the strings `oauth-rotator-tick` or `yielding` — those are daemon.log task-marker
lines, a different log stream that rotator.py does not write. rotator.log.1's own lines in-window
are cascade/beacon/repair/capture entries (identity-probe activity), none of which name a liveness
read or a stale/fresh verdict.

MEASURED (already on the card, same-day, 2026-09-05T21:51:11+0200, by `ai-maestro-hub-session`,
while daemon.log still held the window): the janitor's own reader-side sampling that evening found
an 18-sample sawtooth at 21:42-21:45 resetting ~31 s (peak 35 s) and a single earlier 86.6 s age
sample at 21:13:50 that was withdrawn as unrepresentative; **last yield/resume transition that day
was 19:19:17**, matching the card's stated "continuous yielding from 19:19:17".

## Reader

MEASURED — `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.4.15/scripts/lib/harness_backend.py`:
- `LIVENESS_STALE_AFTER_S = 90` (line 300)
- `server_liveness_probe()` (line 360): reads `~/.aimaestro/server-liveness.json`, computes
  `age = now - ts` (lines 386-387), returns `reason="stale"` iff `age > 90` (lines 390-391),
  `reason="alive"` otherwise (392-397). `FileNotFoundError` -> `"absent"` (372-373); any other
  read/parse exception -> `"read-error"` (374-375, 399-400); non-dict JSON or malformed
  `ts`/`capabilities` -> `"malformed"` (378-384). No caching, no smoothing — every probe is a
  fresh `age = now - ts` compare against the file on disk at call time.
- Simple threshold logic; nothing in this function itself batches, retries, or holds a stale
  in-memory copy. A false "stale" verdict from this code requires either (a) the ON-DISK `ts`
  genuinely being > 90 s old at the moment of the read, or (b) a read racing a partial/torn write
  (rare, self-heals next tick, and the file uses atomic rename per the writer's own commit message
  below — so a torn read is unlikely to be the recurring cause of a 4-hour flap).

## Writer

MEASURED — `~/ai-maestro/lib/server-liveness.ts`:
- `startServerLiveness()` (line 238), `intervalMs = opts.intervalMs ?? 30_000` (239),
  `setInterval(...)` writes every 30 s (247-255). Atomic write via tmp+`renameSync`
  (lines 209-213 per the card's 21:51:11 measurement — not re-read here since the file is
  unchanged since that commit). A failed write logs `[server-liveness] heartbeat write failed`.
- `server.mjs:2025-2026` starts it with no interval override, so the live cadence is 30 s —
  well under the reader's 90 s staleness window (3 missed beats needed before the reader would
  ever see "stale" from cadence alone).
- The "late beat" instrument (gap > 2x interval, i.e. > 60 s) at lines 242-255 was added by
  commit `aa961973` on **2026-09-05T22:09:53+0200** — AFTER the 15:00-19:20 flap window. It was
  NOT active during the window under investigation, so it cannot retroactively attribute this
  specific flap; it only instruments the *next* one.
- pm2 error log (`~/.pm2/logs/ai-maestro-error.log`): 0 occurrences of "late beat" (checked now,
  2026-09-09) — consistent with (but not proof of, since the log itself is stale, see below) no
  late-beat event since the instrument landed.

## Verdict

VERDICT: UNDETERMINED

The primary evidence needed to attribute this flap — the daemon.log lines for 2026-09-05
15:00-19:20 showing exactly which chore-coordination decision (own-tick vs yield) fired at which
second, correlated second-by-second against `server-liveness.json`'s `ts` at those same moments —
no longer exists on disk: `daemon.log.1` (the only retained rotation) starts 2026-09-06T12:34:02,
four days after this measurement was requested, and `daemon.log` itself starts 2026-09-08T17:35.
This is not a new finding contradicting the card; it reproduces the same conclusion the card's own
same-day measurement (2026-09-05T21:51:11+0200) already reached with the *un-rotated* logs
available at the time: "the flap is NOT explained by writer period, by a restart, or by a logged
write failure; remaining candidates are a stalled event loop delaying the setInterval tick (three
missed beats needed) or a reader-side effect. Root cause UNCONFIRMED." Neither the writer's atomic
tmp+rename discipline nor the reader's plain 90 s threshold shows an obvious bug in isolation; the
card's own leading, still-UNMEASURED candidate (a synchronous main-thread fs call in
`JanitorPublish` stalling the server's `setInterval` heartbeat around the 19:19:17 transition)
remains the most concrete lead and was never closed out. This re-measurement adds no new evidence
because the window's own log data is gone; it confirms the card's boxes are correctly still open.

## Not measured

- `daemon.log` lines for 2026-09-05 15:00-19:20 (own-tick / yield sequence, second-by-second) —
  rotated out of existence; only `daemon.log` + one `.log.1` rotation are retained on this machine.
- `server-liveness.json`'s historical `ts` values during that window — the file is overwritten
  every 30 s and holds only the current snapshot; no history is retained anywhere on disk.
- pm2 `ai-maestro-error.log`/`ai-maestro-out.log` for 2026-09-05 — the files currently on disk
  were last written Jul 11 and Jul 29 respectively (stale/rotated by an external mechanism), so
  they cannot be searched for that date either; this mirrors the card's own note that its
  same-day pm2 read found "0 server-liveness lines all day," but that same-day read is itself now
  unverifiable from current files.
- The card's leading candidate (JanitorPublish's synchronous fs calls stalling the setInterval
  tick around 19:19:17) — would require reproducing or instrumenting a live stall, out of scope
  for this read-only measurement.
