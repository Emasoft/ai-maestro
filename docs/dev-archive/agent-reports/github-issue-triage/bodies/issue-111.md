# #111 — Server suppresses the janitor daemon entirely but absorbs only 5 of its 11 global chores — 6 have had no owner for 10+ days

author: Emasoft · created: 2026-08-05T04:33:54Z · updated: 2026-08-05T05:57:35Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared gh CLI auth user name)._

## Summary

When an ai-maestro server is alive, the janitor does **not** hand over five chores — it is
**refused permission to start its daemon at all**. The server contract only claims five of the
daemon's **eleven** global chores. The other **six have had no owner at any time the server has
been up**, and on this host they have now been dark for **10–14 days**.

This is the mechanism behind "global maintenance silently stopped happening", and it is why the
fleet guardian (freeze / rate-limit recovery) has not run — which in turn means frozen sessions
are never revived, so *their* per-session detectors (including the GitHub issue/reply watchers)
never fire either. That is how an agent can stop receiving notifications without anything
appearing to be broken.

## Measured on this host, today

```
daemon_pid: None          daemon_is_alive(300): False     daemon heartbeat age: 356099 s (4.1 days)
server_is_alive: True     server_runs_chores: True        capabilities: {family-a, singleton-chores}

chore                       absorbed by server?   last-run age
marketplace-refresh         YES                   20768m  (14.4 d)
user-plugins-update         YES                   20759m  (14.4 d)
version-update              YES                   14850m  (10.3 d)
oauth-rotator-supervisor    YES                   14849m  (10.3 d)
oauth-rotator-tick          YES                   14848m  (10.3 d)
memory-guard                no                    14849m  (10.3 d)
cache-prune                 no                    14849m  (10.3 d)
rules-cleanup               no                    14849m  (10.3 d)
github-config-audit         no                    20755m  (14.4 d)
session-liveness            no                    14849m  (10.3 d)   <-- fleet guardian
fleet-stop                  no                    14848m  (10.3 d)
```

**Eleven of eleven global chores are stale.** Note the top five as well: they *are* contracted to
the server, and their stamps are just as old. Either the server is not running them, or it is
running them without recording it where the janitor reads — see "the stamp contract" below. Both
are actionable on the ai-maestro side; from the janitor's vantage point they are
indistinguishable, and both present as "global maintenance stopped".

## The mechanism (janitor code, quoted)

`scripts/lib/global_state.py::ensure_daemon_running`, the single spawn choke point:

```python
if _server_owns_host():
    # ONE DAEMON PER HOST (TRDD-5ZVS1DDP, ARCHITECTURE §7.2). A live ai-maestro
    # server owns this host, so no session may spawn the standalone daemon
    return False
```

and `scripts/lib/harness_backend.py`:

```python
SERVER_ABSORBED_TASKS = frozenset({
    "marketplace-refresh", "user-plugins-update", "version-update",
    "oauth-rotator-supervisor", "oauth-rotator-tick",
})
```

The suppression is total (one process, eleven chores); the absorption is partial (five). The gap
between those two numbers is the bug. Nothing in the janitor can close it from its side without
violating the one-daemon-per-host invariant this project asked for.

## Every global functionality ai-maestro must absorb

The full daemon registry, with default cadence and what happens while it is dark. All eleven are
machine-global (they act on `$HOME`, the plugin cache, the OS keychain, or the whole session
fleet) — none of them is per-project, which is exactly why a per-session heartbeat cannot own
them.

### Already contracted, but showing no activity

| chore | cadence | what it does | cost of it being dark |
|---|---|---|---|
| `oauth-rotator-tick` | 60 s | rotate/keepalive OAuth accounts | an account hits its 5 h wall unrotated; the session stalls overnight |
| `oauth-rotator-supervisor` | 10 min | rotator governance + refresh-token health alerts | expiring refresh tokens are never surfaced; silent rotation death |
| `marketplace-refresh` | 1 h | `claude plugin marketplace update` | published fixes never reach any session on the host |
| `user-plugins-update` | 1 h | update every user-scope plugin | the whole fleet runs stale plugins indefinitely |
| `version-update` | 6 h | self-update the janitor | the janitor cannot ship its own fixes |

### Never absorbed — no owner at all while the server is up

| chore | cadence | what it does | cost of it being dark |
|---|---|---|---|
| `session-liveness` | 2 min | **fleet guardian** — detect frozen / cron-dead / version-mismatched sessions and inject the recovery | **frozen sessions are never recovered.** Their heartbeats stay dead, so every per-session detector they own (GitHub issue watch, reply watch, drift, security) silently stops. This is the highest-severity item on the list. |
| `fleet-stop` | 60 s | actuate machine-wide disarm/pause across the fleet | `/janitor-global-disarm` does not reach other sessions — a machine-wide STOP that does not stop anything |
| `memory-guard` | 2 min | Tier-1 OOM guard | no protection against an OOM taking down the host |
| `cache-prune` | 6 h | prune stale plugin-cache version dirs | unbounded disk growth |
| `rules-cleanup` | 1 h | remove orphaned rule files after a plugin uninstall | uninstalled plugins keep injecting rules into every session |
| `github-config-audit` | 6 h | read-only fleet-wide GitHub config/branch-protection audit | config drift across every repo goes unnoticed |

## The stamp contract — how to make the handover observable

A chore's completion stamp is coordination data, not private daemon state. Whoever runs the chore
must write:

```
~/.claude/janitor-control/<task-name>.last-run.ts        # epoch seconds, plain text
```

`<task-name>` is exactly the string in the tables above. The janitor already reads these
(`global_state.read_last_run`) and treats a stale stamp as "this chore is not being done". Writing
them is what turns a silent handover into a verifiable one — and it is the difference between the
two indistinguishable failure modes noted at the top.

## What would resolve this

Either is acceptable to the janitor; ai-maestro owns the choice:

1. **Absorb all eleven** (the user's stated intent: if the server owns the host, it owns every
   global chore) — run each at or under the cadence above and write its `last-run.ts` stamp.
2. **Narrow the suppression to what is actually absorbed** — expose which chores the server
   claims, and let the janitor daemon start and run the remainder. This keeps one owner per
   chore, though not one process per host.

A third option is *not* acceptable and is what is happening today: suppress the whole daemon,
claim part of its work, and leave the rest unowned and unreported.

## What the janitor will do on its side

- Add a detector that alarms when the daemon is suppressed by a live server **and** any
  unabsorbed chore's stamp exceeds its cadence — so this condition can never again persist for
  ten days without anyone noticing. (The absence of an alarm here is its own bug; a status
  surface that stays quiet while eleven chores are dark is not a status surface.)
- Keep `SERVER_ABSORBED_TASKS` as the single source of truth for the boundary, and update it in
  lockstep with whatever ai-maestro decides above.

Happy to adjust cadences or the stamp path if either is inconvenient on the server side — the
names and the observability requirement are the parts that matter.

