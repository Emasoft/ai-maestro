# #112 — Feature: add a live JANITOR REPORT section to the settings page (fleet status table, realtime)

author: Emasoft · created: 2026-08-05T04:38:01Z · updated: 2026-08-05T05:14:46Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared gh CLI auth user name)._

## Request

Add a new section to the ai-maestro settings page called **`JANITOR REPORT`** that renders the
janitor's global fleet-status table as its content, **always up to date — refreshing live while
the user is watching it**, not on manual reload.

The table already exists and is already generated. Today it is produced by
`scripts/fleet_status.py` in the ai-maestro-janitor plugin, which writes a one-shot HTML file to
a temp path and opens it in the browser. That is the wrong delivery for something a user wants to
*watch*: it is a dead snapshot the moment it opens, it lives in `/var/folders/...`, and it takes a
manual command to produce. The content is right; the surface is wrong. The settings page is the
right surface.

## Why this belongs in ai-maestro rather than staying in the janitor

Since ai-maestro#111, a live ai-maestro server suppresses the janitor's machine-global daemon
entirely. Fleet-wide status is a **global** function — it observes every running session on the
host, not one project — so on the owner's stated principle ("any global chore or functionality
requires the daemon, so when the server is up it is the server's responsibility") this view is the
server's to own and to keep live. The janitor is a per-session plugin; it has no always-running
process while a server is up, and therefore nothing that can push updates to a page.

It is also the natural fix for the *reporting* half of #111: the exact conditions #111 is about —
daemon down, chores stale, sessions frozen — are what this table shows. A live view makes a
ten-day blackout visible on day one.

## The content — the existing table, column for column

One row per running claude instance on the host. Columns, in the order the janitor renders them:

| column | meaning |
|---|---|
| `⚑ status` | at-a-glance attention flags; first icon is the janitor diagnosis |
| `kanban` | link to that project's TRDD board (count = total TRDDs) |
| `pid` | OS pid of the claude process |
| `project` | project basename |
| `model` | model that session is running |
| `branch` | current git branch |
| `github repo` | `owner/repo` of its origin |
| `armed` | is the janitor heartbeat armed |
| `active` | is it mid-turn right now |
| `cron` | heartbeat state: alive / DEAD (frozen) / DEAD / stale / off |
| `waiting for` | what it is blocked on (rate limit, reload, nothing) |
| `dispatch` | age of the last heartbeat dispatch |
| `started` / `uptime` | process start time and elapsed |
| `uncommit` | uncommitted-file count |
| `CI` | latest GitHub Actions conclusion |
| `gh sec` | open code-scanning alerts |
| `loc sec scan` | last local security scan |
| `PRRD` | PRRD presence/version |
| `wiki·proj` / `wiki·local` | memory note counts per scope |
| `last job` | last dispatch log line |
| `last error` | last stop-failure log line |

Diagnoses and their icons (these are the load-bearing part of the view):

```
🟢  healthy          transcript advancing; never touched
🧟❄️ frozen           rate-limited + transcript silent → recovery ladder
🔁💀 cron_dead        heartbeat not firing, no work → re-arm
🔄  version_mismatch running an older janitor than cached → reload
🔇  unarmed          disarmed.flag present (user opted out) → never touched
⚰️  dead             process/pane is gone
```

Plus the summary line the janitor already composes: instance count, count with a broken janitor,
janitor version and whether it is up to date, daemon alive/down, OS keepalive, self-integrity
verdict, marketplace last-refresh, global wikimem size, recovery-history rollup.

**Please add one thing the current table lacks** (it is what #111 is about): a global-chore panel
listing all eleven daemon chores with each one's last-run age and whether the server has absorbed
it — sourced from `~/.claude/janitor-control/<task>.last-run.ts`. That is the panel that would
have made #111 visible on day one instead of day fourteen.

## Suggested implementation

The janitor already does the hard part and can keep doing it — this does not need a reimplementation
of the scan:

1. `fleet_status.py` gains a `--json` mode emitting the same rows + summary as structured data
   (I will add this on the janitor side; say the word and I will match whatever shape you want).
2. The server polls it, or runs the same scan itself, on a short interval — **2 s** matches the
   fastest thing on the table (`fleet-stop`, 60 s cadence, but `active`/`dispatch` change
   continuously), and 5 s would be perfectly acceptable.
3. The settings page subscribes and re-renders. Live means live: no refresh button as the primary
   path.

Two behaviours worth specifying up front, both learned the hard way on the janitor side:

- **Never render an empty table as "0 instances".** When the per-pid cwd probe fails, the scan
  returns an empty list and the current dashboard cheerfully prints "0 running instances" — a
  failed measurement that reads as an all-clear. If the scan yields nothing, say *"scan failed / no
  data"*, distinctly from *"no sessions running"*.
- **Show the data's age.** A live view that silently freezes is worse than a static one, because the
  user trusts it more. Put the last-successful-update timestamp in the header, and mark the panel
  stale when polling stops.

Happy to do all the janitor-side work (the `--json` surface, the chore panel data, a stable schema)
and to adapt to whatever shape suits the settings page. The request here is the section, the live
refresh, and it living in ai-maestro rather than a temp file nobody knows to open.

