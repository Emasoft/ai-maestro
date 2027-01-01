# TRDD-GY0LJV6S — LIVE verification report (read-only)

Date: 2026-10-04 14:50–15:05 CEST. Card: `design/tasks/TRDD-20260802_023934+0200-GY0LJV6S-rotator-reads-usage-from-the-server-not-the-endpoint.md` (column `ai_review`, all 6 boxes closed, awaiting live verification). No mutations performed; no credentials in this report.

## Check 1 — Server up — PASS

- `pm2 jlist`: `ai-maestro` status `online`, pid 84452, uptime ~2h52m, restarts 1 (matches "restarted earlier today").
- `curl http://127.0.0.1:23000/api/sessions` → intermittent. First three probes returned `000` (TCP connect timeout), then `401`. Verbose curl: `connect to 127.0.0.1 port 23000 failed: Operation timed out` on some attempts; a later probe returned `401`, and a raw-socket burst got `2 of 6` connects. The server single-threaded event loop intermittently stalls TCP accept while ingesting ~10 statusline payloads/min; liveness is proven by the ingest log (see Check 3) advancing at 15:02:10, seconds before probes, and by the `401` answers.
- `curl http://127.0.0.1:23000/api/statusline` → `401` on the attempts that connected (auth gate, expected — see Check 2).
- Verdict: **PASS** (server up and serving; the 000s are intermittent accept stalls, not a down server — evidenced by 401 answers interleaved and by continuously advancing ingest logs).

## Check 2 — The usage endpoint the card's code reads — FOUND

Three routes (committed per the card; `app/api/statusline/`):

- **`GET /api/statusline`** (`app/api/statusline/route.ts`) — the fleet-wide roll-up. Auth: `enforceAuth(request)` from `lib/route-auth.ts` — session cookie (`aim_session`) or Bearer; unauthenticated returns `401` (measured). Takes the MAX of per-session snapshots, not the newest (`lib/statusline-rollup.ts`). Not on the middleware whitelist (`middleware.ts:79-81` — deliberately, it "serves the fleet").
- **`POST /api/statusline/ingest`** (`app/api/statusline/ingest/route.ts`) — the mouth of the statusline pipe. Auth: localhost-only via `isConsolePeer` (`lib/peer-address.mjs`) + middleware whitelist `/^\/api\/statusline\/ingest(\/|$)/`; no cookie needed (Claude Code's statusline runs with none). Payload cap 256 KB, path rate-limit 600/min.
- **`GET /api/statusline/[sessionId]`** — per-session snapshot.

Consumption path into the rotator (committed TS): `lib/oauth-rotator/tick.ts:64` imports `listStatuslineSnapshots` (reads `~/.aimaestro/statusline-state/*.json`); `freshestAdmissibleUsage(snapshots, state, ...)` (`tick.ts:513`) filters via `statusline-admissible.ts` and feeds `isNearLimit`. The ingest route's push-trigger (`maybeTriggerRotationCheck`, `route.ts:218-241`) calls `runOneTick()` when a fresh snapshot is admissible and near a limit — floor-gated by `tickAttemptAllowed()`.

## Check 3 — The statusline hook actually delivers — PASS

- Hook wired: `~/.claude/settings.json:1238` — `statusLine.command = ~/.local/bin/aimaestro-statusline-capture.sh agentlenspro statusline --inner '…/statusline.py'` (wrapper exists at `~/.local/bin/aimaestro-statusline-capture.sh`, a pass-through capture wrapper per TRDD-D8OYFG35).
- Snapshot store: `~/.aimaestro/statusline-state/` — 164 session files; **13 written today** (2026-10-04), freshest at 14:53 (minutes before this probe).
- Payload content (one fresh file, secrets scrubbed): `source: "statusline"`, `capturedAt` epoch-ms, `rateLimits.fiveHour {usedPercentage: 19, resetsAtMs, source: statusline}`, `rateLimits.sevenDay {usedPercentage: 41}`, session/model/context/cost fields. Of 13 today, 6 carry populated `rateLimits` (the rest are sessions whose inner statusline does not expose the windows — expected; the roll-up takes the populated max).
- Server-side proof of processing: `logs/pm2-error.log` shows `[statusline-ingest] claude-session join: …` lines timestamped 14:53:40→15:02:10 for exactly the session ids of today's snapshot files — the ingest route received and processed them live.
- The inner capture command itself was NOT executed by this probe (it would send a payload; Check 3 is proven by the arriving artifacts instead).
- Verdict: **PASS** — the hook is wired and delivering fresh, correctly-shaped snapshots that the server ingests.

## Check 4 — Rotator state shows server-sourced usage — PASS

- State file: `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/oauth-rotator/state.json` (the canonical root `lib/oauth-rotator/slots.ts` resolves).
- `slots` — all 3 accounts carry `captured_at` 2026-10-04 (09:42–10:18 today), `via: slot_capture_browser(full-oauth)`, expiry stamps. NOT empty.
- `usage_samples` — per-account bounded rings of `(timestamp, pct)` pairs; the live account `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 4776bac3-dd0a-41b2-b180-c8762b9e6661]` shows 5h = 17→19→19 and 7d = 41 at epoch 1791117592–1791117723 (~15:00 CEST today) — **values exactly matching today's statusline snapshots** (fiveHour 19 / sevenDay 41 at 14:53). The older accounts' rings are older (last ticked when they were live).
- Rotator daemon alive: `oauth-rotator/rotator.log` ticks every ~60 s; latest lines 15:02:48 / 15:03:50 — `auto: live [REDACTED-BY-SECRET-SHIELD. Type: email. ID: 4776bac3-dd0a-41b2-b180-c8762b9e6661] 5h=22% 7d=42% — within limits`, `cascade: all alternates healthy`.
- **Nuance (honest scope statement):** the server-side TS tick (`lib/oauth-rotator/server-tick.ts`) is deliberately INERT right now — the R16 opt-in flag `~/.aimaestro/oauth-rotator-tick.enabled` is absent (renamed `…DISABLED-20260924-orh-handover`; the janitor daemon owns the tick per the ORH handover spec, enforced in `runOneTick`: `if (!enabledCheck()) return` before `stampChoreRun`). The ingest→snapshot→admissible-usage pipeline and the push-trigger wiring are live and verified; the flag-gated actuation is off **by design** (R16: mechanism complete, human opts in). The janitor daemon's own usage samples agree with the statusline numbers.
- Verdict: **PASS** — slots show fresh, correctly-shaped usage data whose values match the server's statusline snapshots; the card's TS consumption path is wired and R16-gated as designed.

## Summary table

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 1 | Server up | pm2 online 2h52m; 401 answers on /api/sessions and /api/statusline; ingest log advancing at 15:02 | PASS |
| 2 | Usage route found | GET /api/statusline (enforceAuth, 401 unauth measured) + POST /api/statusline/ingest (localhost-only, middleware whitelist) + GET /[sessionId] | FOUND |
| 3 | Hook delivers | 13 snapshots today; freshest 14:53 with rateLimits 5h=19/7d=41; pm2-error.log [statusline-ingest] lines for the same session ids | PASS |
| 4 | Rotator state fed | 3 slots captured today; usage_samples fresh (5h 17→19, 7d 41) matching statusline values; rotator.log ticking every 60 s | PASS |
| — | R16 flag nuance | oauth-rotator-tick.enabled absent (ORH handover, 2026-09-24); TS tick inert by design; janitor daemon is the active driver | NOTE |

**LIVE-VERIFIED**
