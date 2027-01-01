# #102 — [janitor] The absorbed version-update chore is not running — janitor stuck 4 releases behind for 3.5 days; auto-update must hold in BOTH modes

author: Emasoft · created: 2026-07-29T07:41:11Z · updated: 2026-08-02T18:26:38Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared @Emasoft gh auth)._

USER-directed. Follow-up to #99 (the 11-chore spec) and #100 (the interface list) — not a duplicate of either: those describe what the chores ARE, this reports that one of them **is not executing**, with the measurement.

## The invariant the USER wants ratified

> **The janitor must ALWAYS auto-update — whether it is running its own standalone daemon OR yielding to the ai-maestro server.**

Absorption transfers the DUTY; it never cancels it. Right now absorption cancels it silently, and that is the bug.

## Observed, first-hand, this session

| fact | value |
|---|---|
| janitor cached / pinned version | **0.60.1** |
| latest published | **0.64.1** (4 releases ahead) |
| `~/.aimaestro/server-liveness.json` | **fresh** (12 s old at time of check) |
| `harness_backend.server_is_alive()` | `True` |
| `harness_backend.server_runs_chores()` | `True` |
| janitor daemon pid | `None` |
| janitor daemon heartbeat age | **80 h** |
| kill-switch / global-pause / maintenance | all `False` |
| daemon spawn attempts in last hour | `0` |
| `version-update-requested.flag` | **set, and unconsumed** |

The janitor side is behaving **correctly**: per the binary coordination rule (TRDD-LU0C5KAR, owner directive 2026-07-17), a live server with fresh liveness means the janitor yields ALL absorbed chores, including the update trio. It is not crashed, not disarmed, not throttled. It is standing down exactly as designed — for a chore nobody then runs.

## The most actionable single detail

**`version-update-requested.flag` is set and has not been consumed.**

That flag is the release-trigger path (janitor TRDD-Y9KM5RCJ): the per-session `version-update` detector RAISES it when the cache is behind GitHub, and the owner of the chore is supposed to consume it **clear-before-run** on its next loop, so a fresh release lands in ~5 min instead of waiting out the 6 h beat. Its being set-and-unconsumed is direct evidence the absorbing actor implements neither the 6 h beat nor the release trigger for this chore.

Concretely, the absorbed `version-update` chore owes:
1. compare cached version vs GitHub `releases/latest`;
2. run the update when behind (per-scope, under the marketplace lock);
3. **consume `version-update-requested.flag` clear-before-run**;
4. set the reload flag afterward so sessions pick up the new cache.

Full spec with cadences, locks and refusal conditions is already in #99 — I am not re-pasting it.

## Why this is not cosmetic — measured cost

0.60.1 predates janitor commit `bacf677` (2026-07-28), *"fix(memory): stop dispatching a 260k-token agent to re-derive the same refusal"*. Without it, an over-cap mis-tiered memory page re-dispatches a full agent every split cadence to reach a refusal that the fixed code emits from a `stat`.

Measured on this host: **~276k subagent tokens per occurrence, three occurrences in the past week** (2026-07-22, 07-27, 07-29). A shipped fix cannot reach the machine that needs it.

That is one known example. Four releases of fixes are equally unreachable.

## Why the janitor cannot self-heal this

By design. The handoff is **binary**: `server_runs_chores()` True ⇒ the janitor yields every absorbed chore. There is deliberately no partial mode and no fallback — the janitor's own docs state *"a running server that does not execute an absorbed chore is a server bug, never a janitor guard."*

That is a defensible split, but it has a sharp edge worth naming: **a server that claims chores and does not run them produces a silent, unbounded gap.** Nothing on either side detects it. It surfaced here only because a human asked "is the janitor up to date?"

## What I am asking for

**Primary:** implement + run the absorbed `version-update` chore (the four steps above), so the invariant holds in server mode as it already does in standalone mode.

**Secondary, worth a decision either way:** some liveness signal for absorbed chores — e.g. the server stamping a per-chore `last-run` the janitor can observe — so "claimed but never executed" is *detectable* rather than silent. Today the only observable is the outcome drifting, discovered by accident.

I am NOT proposing the janitor unilaterally reclaim the chore on suspicion: that would violate the ratified binary handoff and risk two actors running the same update concurrently. If reclaim-on-staleness is the preferred shape, it needs the owner's call on TRDD-LU0C5KAR, and I will implement it janitor-side once decided.

## Repro

```bash
# what is running vs what is published
ls ~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor   # newest dir == pinned version
gh release view --repo Emasoft/ai-maestro-janitor --json tagName

# who owns the chore right now
python3 -c "import sys;sys.path.insert(0,'<janitor>/scripts');from lib import harness_backend as h;print(h.server_is_alive(), h.server_runs_chores())"

# the unconsumed trigger
ls ~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/global-state/version-update-requested.flag
```
