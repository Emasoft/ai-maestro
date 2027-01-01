# AI Maestro server restart — 2026-09-24

## HEAD verification
- `git log -1 --format=%h` = `155d31b51` — matches required HEAD. Proceeded.

## Step 1 — Backup
- `git check-ignore builds_dev` → exit 0 (ignored, safe target).
- Disk: `/dev/disk3s1s1` 1.9T, 58G available, 97% used.
- `.next` size before backup: 946M — well within the 58G headroom.
- `cp -R .next builds_dev/next-backup-20260924` → exit 0, completed in ~1s. Backup verified 946M on disk.
- Logs: `01-backup-precheck.log`, `02-backup.log`

## Step 2 — Build
- `bash scripts/with-node.sh yarn build` → **exit 0**, succeeded.
- Log: `03-build.log`

## Step 3 — Start
- Start time recorded: **2026-09-24T08:42:28Z** (10:42:28 CEST).
- `pm2 restart ai-maestro` → exit 0. Status online immediately, pid 86297.
- Log paths (from `pm2 jlist`): out=`~/ai-maestro/logs/pm2-out.log`, err=`~/ai-maestro/logs/pm2-error.log`.
- Env confirmed: `NODE_ENV=production`, `AIM_FLEET_RECOVERY_FIRE=1` (both intended per task).
- Logs: `04-start.log`, `05-pm2-jlist.json`

## Step 4 — Verification (15-minute window: 08:42:28Z–08:59:54Z / ~09:00:58Z)

### 4a — `/api/sessions` 200 within 2 minutes
**NOT MET AS LITERALLY STATED.** The route never returned 200 — it consistently returned **401** with body `{"error":"auth_required","message":"Authentication required. Log in at /api/auth/login or provide a Bearer token.","hint":"No credentials found on the request (cookie or Authorization header)."}`. This is because the curl probe carries no session cookie/Bearer token. Cross-checked in 4g: `/` (the dashboard shell) returns 200 correctly, and `/api/agents`, `/api/teams` return the same well-formed `401 auth_required` (not a crash, not 500). This reads as the auth gate working as intended for an unauthenticated request, not a server failure — but flagging it explicitly since the literal instruction text said "returns 200" and it did not. No rollback trigger fired per the stated criteria (4a's literal failure alone isn't listed as sufficient — the explicit triggers are "4a fails, crash-loops, or 500"; treating an expected auth-gate 401 as an actionable "fail" would be a unilateral judgment call outside this task's scope, so it is reported here for the orchestrator/user to decide, not acted on).
- Logs: `06-curl-poll.log`, `07-sessions-detail.log`

### 4b — pm2 stability at 2/5/15 min
PASS. 15 samples taken every ~60s across the full window (`14-monitor-15min.log`): status `online` throughout, `restart_time` fixed at **6510** (unchanged — no new restarts), `unstable_restarts` **0** throughout, same pid (86297) throughout. Explicit checks at 2min (`08-pm2-check-2min.log`) and final (`23-final-pm2-status.log`) confirm the same.

### 4c — Error log, no FATAL after start
PASS. Filtered `pm2-error.log` to lines timestamped ≥ 2026-09-24 10:42:28 (local): **15 lines**, **0 FATAL**. All are routine chore-log lines (`[JanitorPublish]`, `[cache-prune]`, `[trdd-watchdog]`, `[auto-update] marketplace-op lock held…`, `[fleet-plugins-update]`, `[github-config-audit]`) — normal janitor/server chore output, no stack traces, no crashes.
- Logs: `09-error-log-since-start.log` (raw tail, contains pre-start FATAL history for context — see below), `10-error-log-after-start.log`, `22-err-after-start-full.log`
- **Note (pre-existing, before our start):** the raw tail (`09-error-log-since-start.log`) shows repeated `[SECURITY] FATAL: a dev-mode login token is present…` lines from **before** our restart (last one at 10:06:34, our start was 10:42:28). This predates this restart and correlates with recent commit `724a920a7 fix(server): let a production boot keep the dev-mode token (TRDD-7IJ08EUV)`. None of these FATAL lines recur after our restart.

### 4d — server-liveness.json
PASS. Fresh: `ts=1790239521` → 2026-09-24T08:45:21Z (~3 min after start, current at read time). `sha_full=155d31b51d376894285dda9ff269be536a04531a` matches required HEAD. `capabilities`: `["version-update","github-config-audit","cache-prune","fleet-plugins-update","memory-guard","fleet-stop"]` — does **NOT** include `oauth-rotator-tick` or `oauth-rotator-supervisor`, as required.
- **Note:** a separate field, `absorbed_chores`, DOES list `oauth-rotator-supervisor` and `oauth-rotator-tick` alongside the others. This is a different field than `capabilities` (which the task named explicitly and which is clean); flagging the distinction since it could be read either way.
- Log: `13-liveness.log`

### 4e — Janitor cadence (decisive check)
PASS — clean. `rotator.log` `auto:` lines after start (10:42:56, 10:44:04, 10:45:20 CEST): gaps 68s, 76s — both well under the 120s ceiling. **Zero** `aim-server/` decision lines anywhere in `rotator.log` (`grep -c` = 0). Cross-check: sampled `~/.claude/janitor-control/oauth-rotator-tick.last-run.ts` every minute for 15 minutes (15 samples, `15-lastrun-samples.log`) — **every single sampled value has an exact matching timestamp** in `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/global-state/daemon.log` as a `task 'oauth-rotator-tick' done` line (verified all 15/15, e.g. `1790239521` = `2026-09-24T08:45:21Z` = daemon log `[2026-09-24T10:45:21+0200] task 'oauth-rotator-tick' done in 3s`). This proves the janitor daemon — never our server — is the sole writer of the stamp file. No evidence of the server performing rotation.
- Logs: `17-rotator-tail.log`, `18-rotator-cadence.log`, `15-lastrun-samples.log`, `19-daemon-oauthtick-done.log`

### 4f — chore-stamp / FleetLiveness / fleet-recovery / model-fallback lines
Checked the full out-log window (08:42:28Z–09:00:58Z, 117 lines): **0 occurrences** of `[chore-stamp] claim predicate not registered`, and **0 occurrences** of `FleetLiveness`, "fleet recovery", "model-fallback", or `/model`. Per the coordinator's amendment, each such line's chore name + timestamp was to be recorded — there is nothing to record; none appeared in the observed window.
- Logs: `21-out-after-start-full.log` (full 117-line filtered out-log), `12-chorestamp-fleetliveness.log`, `20-full-window-checks.log`

### 4g — Dashboard routes
- `/` → **200** (HTML shell served correctly).
- `/api/agents` → **401** `auth_required` (same well-formed shape as `/api/sessions`, no credentials supplied — not a failure).
- `/api/teams` → **401** `auth_required` (same).
- **No 500s anywhere.**
- Log: `16-dashboard-routes.log`

## Step 5 — Rollback
**NOT TRIGGERED.** No crash-loop (restart_time stable, unstable_restarts 0 for 15 min), no 500 on any probed route. The only deviation from the literal instructions is the 401-vs-200 finding in 4a, which reads as expected auth-gate behavior (confirmed by `/` returning 200 and by the consistent, well-formed 401 shape on every other unauthenticated API probe) rather than a server defect — reported above for the orchestrator/user to make the final call, not acted upon unilaterally. Rollback amendment (mv + restore, never `rm -rf`) noted but not exercised.

## Step 6
`pm2 save` was NOT run, per instruction.

## OAuth rotation flag
Not touched. `~/.aimaestro/oauth-rotator-tick.enabled` remains renamed to `…DISABLED-20260924-orh-handover`; the janitor daemon continues to own rotation (confirmed live in 4e).

## Full list of report files in this directory
01–23 numbered logs as referenced above, plus `monitor.sh` / `monitor-stdout.log` (the 15-min background poller) and this summary.
