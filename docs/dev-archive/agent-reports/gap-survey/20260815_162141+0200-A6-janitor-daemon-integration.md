# A6 — janitor↔server daemon-integration gap survey (READ-ONLY)

Janitor version surveyed: **3.3.1** (newest cached: 3.2.0, 3.3.0, 3.3.1 present; `.claude-plugin/plugin.json:3`).
Server surveyed: `~/ai-maestro` working tree (`server.mjs`, `services/auto-update-service.ts`,
`lib/janitor-chore-stamp.ts`, `lib/github-config-audit.ts`, `lib/oauth-rotator/server-tick.ts`,
`lib/oauth-rotator/server-supervisor.ts`).

## ROSTER-DIFF TABLE

Janitor daemon roster: `harness_backend.py:83` `GLOBAL_CHORES` — **13 chores**, not 11 (the server's
own comment in `lib/janitor-chore-stamp.ts:44` says "the daemon has eleven global chores" — **stale by
2**: `fleet-plugins-update` and `cold-cache-clear` are janitor 3.x additions absent from that count).

Janitor's own absorption boundary: `harness_backend.py:59` `SERVER_ABSORBED_TASKS` = **5** chores
(`marketplace-refresh`, `user-plugins-update`, `version-update`, `oauth-rotator-supervisor`,
`oauth-rotator-tick`). Pinned by `tests/test_chore_coordination.py:171` (`test_absorbed_set_matches_the_contract`).

Server's own absorbed list: `lib/janitor-chore-stamp.ts:56` `ABSORBED_CHORES` = **6** chores — the
same 5 **plus `github-config-audit`** (absorbed 2026-08-05 per that file's comment, `server.mjs:263-278`
starts `startGithubConfigAuditScheduler()` unconditionally).

| Chore (janitor GLOBAL_CHORES) | Janitor cadence (default) | Server absorbed?<br>(janitor's own `SERVER_ABSORBED_TASKS`) | Server stamps it?<br>(`janitor-chore-stamp.ts` `ABSORBED_CHORES`) | Stamp-name match |
|---|---|---|---|---|
| `marketplace-refresh` | 3600s (1h) | yes | yes | match |
| `user-plugins-update` | 3600s (1h) | yes | yes | match |
| `version-update` | 21600s (6h) | yes | yes | match |
| `oauth-rotator-supervisor` | 600s (10m) | yes | yes | match |
| `oauth-rotator-tick` | 60s | yes | yes | match |
| `github-config-audit` | 21600s (6h) | **NO** (`harness_backend.py:59-65` list of 5) | **yes** (`janitor-chore-stamp.ts:62`) | **GAP-1: server stamps a chore the janitor's own `SERVER_ABSORBED_TASKS` does NOT contain** |
| `fleet-plugins-update` | 21600s (6h) | no | no | unabsorbed — janitor CHANGELOG 3.0.0 calls it "the SEVENTH unabsorbed chore" (`CHANGELOG.md:507`) |
| `memory-guard` | 120s | no | no | unabsorbed by design (`janitor-chore-stamp.ts:51` — host-process population) |
| `cache-prune` | 21600s (6h) | no | no | unabsorbed by design (same comment) |
| `rules-cleanup` | 3600s (1h) | no | no | unabsorbed by design (same comment) |
| `session-liveness` | 120s | no | no | unabsorbed by design — "two populations under one name" (same comment) |
| `fleet-stop` | 60s | no | no | unabsorbed by design (same comment) |
| `cold-cache-clear` | 300s (5m) | no | no | **GAP-2: not mentioned anywhere in `janitor-chore-stamp.ts`'s "five not listed here" enumeration** — a 3.3.1-era janitor chore (`CHANGELOG.md:10`, `:114`, `:314` — active feature work through 3.3.1) the server's own doc-comment doesn't even acknowledge exists |

**GAP-1 detail (`github-config-audit`).** The server stamps and runs this chore
(`server.mjs:263-278`, `lib/github-config-audit.ts`), and its own comment (`janitor-chore-stamp.ts:48`)
narrates the 2026-08-05 absorption. But the janitor's `SERVER_ABSORBED_TASKS` frozenset — the single
constant `unabsorbed_chores()` (`harness_backend.py:97`) and the daemon's yield logic key off — was
**never updated to include it**, and `tests/test_chore_coordination.py:171`'s pinned assert still
enumerates exactly 5. Consequence: from the janitor daemon's own point of view,
`github-config-audit` is STILL an orphan it must run (`unabsorbed_chores()` returns it), while the
server is *also* running it — a chore two independent processes may both be executing on cadence,
neither aware of the other, with no lock/coordination beyond `stampChoreRun`'s epoch stamp (which
only the SERVER writes to `janitor-control/github-config-audit.last-run.ts`; the daemon, believing
itself the sole owner, may write there too if it runs — same path, `janitor_control_dir()` vs
`choreStampPath()`, unverified whether they resolve to the identical file in this survey).

**GAP-2 detail (`cold-cache-clear`).** Newest janitor chore in the roster (5-min cadence, receiving
active fixes through 3.3.1: `CHANGELOG.md:10` "a disabled refusal must leave a trace",
`:114` "bound the cold-cache SessionStart hook", `:314` "compaction that survives outages, capped
fleet-wide, blocking"). It is absent from `SERVER_ABSORBED_TASKS`, absent from the server's
`ABSORBED_CHORES` stamp list, and **not even named** in `janitor-chore-stamp.ts:51`'s explicit
enumeration of the "five [chores that] stay with the janitor" — that comment names only
`fleet-stop`, `memory-guard`, `cache-prune`, `rules-cleanup`, `session-liveness` (5), leaving
`fleet-plugins-update` and `cold-cache-clear` (the 6th and 7th unabsorbed chores) wholly
undocumented on the server side. Nothing in the server suggests this was evaluated — it is simply
missing from the enumeration, i.e. the server's absorbability review is stale as of whenever
`cold-cache-clear` shipped.

## CADENCE-MARGINS

Janitor's staleness bound for a **claimed** chore is `claimed_chore_watch.stale_threshold()`
(`scripts/lib/claimed_chore_watch.py:63`): `max(factor × cadence_s, cadence_s + min_grace_s)` with
`factor=3`, `min_grace_s=600`, optionally widened by `observed_s` (self-calibration from the
executor's own observed period).

**IMPORTANT FINDING — the self-calibration fix is UNWIRED.** `stale_threshold()` and
`observed_period()` (same file) have **zero callers anywhere in the janitor tree** —
`grep -rn "stale_threshold\|observed_period" scripts/**/*.py` outside `claimed_chore_watch.py`
itself returns nothing. The module's own header calls itself "the PURE decision layer
(TRDD-6CRC9SQQ item 1)" and says the full contract (item 2 — "the chore⇄token⇄stamp⇄BOUND table")
has not landed yet. So **no live detector currently applies this bound to a server-absorbed
chore's stamp** — the roster-only threshold below is a computed value, not a verified live-firing
one; whether anything in 3.3.1 actually alarms on a stale server-absorbed stamp is unconfirmed by
this survey (the module's own header, `claimed_chore_watch.py:9-15`, cites janitor#221 — a 3.7-day
wedge on the server-absorbed OAuth tick that raised nothing on the janitor side — as the exact gap
this module was meant to close, and per the caller census it still isn't closed).

Roster-only threshold (`max(3×cadence, cadence+600)`), evaluated against each server chore's
**actual firing cadence**:

| Chore | Janitor roster cadence | Janitor threshold (roster-only) | Server's actual cadence | Margin (threshold − server cadence) |
|---|---|---|---|---|
| `marketplace-refresh` | 3600s | 10800s (3h) | **14400s (4h)** — `services/auto-update-service.ts:116` `ABSORBED_DUTY_INTERVAL_MS`, comment "USER directive 2026-08-07: 3h → 4h" | **−3600s — a healthy server reads STALE for the last hour of every 4h cycle, exactly the janitor#225 incident this same repo's own code comment (`stale_threshold` docstring, line ~78) describes as already having happened once** |
| `user-plugins-update` | 3600s | 10800s (3h) | 14400s (4h) — same scheduler tick as above | same −3600s deficit |
| `version-update` | 21600s (6h) | 64800s (18h) | 14400s (4h) — same scheduler tick | +50400s margin — comfortably inside bound |
| `github-config-audit` | 21600s (6h) | 64800s (18h) — **N/A, chore isn't in `SERVER_ABSORBED_TASKS` so this threshold is never applied to it (GAP-1)** | 14400s (4h) — `lib/github-config-audit.ts:466` `4 * 60 * 60 * 1000` | if it WERE absorbed: +50400s margin — but the real risk is GAP-1's dual-execution, not staleness |
| `oauth-rotator-supervisor` | 600s | 1800s (30m) | 600_000ms = 600s — `lib/oauth-rotator/server-supervisor.ts:29` `SUPERVISOR_INTERVAL_MS` | +1200s margin, exact cadence match |
| `oauth-rotator-tick` | 60s | 660s (11m) | 60_000ms = 60s — `lib/oauth-rotator/server-tick.ts:259` default | +600s margin, exact cadence match |

**Named cadence-risk chore: `marketplace-refresh` + `user-plugins-update`.** Both ride the single
`ABSORBED_DUTY_INTERVAL_MS = 4h` tick (`services/auto-update-service.ts:29-64` fires all three —
marketplace-refresh, version-update, user-plugins-update — from one `setInterval`, stamped
individually at lines 609/651/674). Their janitor-roster-derived threshold (3h) is SHORTER than the
server's real 4h cadence — i.e. this is presently the same shape as the janitor#225 incident the
janitor's own `stale_threshold()` docstring records as a past, already-fixed false-alarm bug (fixed
there by the `observed_s` override — which, per GAP above, is not wired to fire in practice). If any
consumer someday evaluates the roster-only bound (`max(3×cadence, cadence+600)`) against these two
chores' stamps without the observed-period override, it will alarm falsely for 1h of every 4h,
forever — the exact prior incident, recurring on a different pair of chore names.

## UNABSORBED-3X-ITEMS

`CHANGELOG.md` entries between 3.0.0 (`:508`) and 3.3.1 (`:5`) mentioning `server`/`daemon`/`absorb`:

- `3.3.1` `CHANGELOG.md:10` — `cold-cache-clear: A disabled refusal must leave a trace
  (TRDD-PXP08ZQC incident 2026-08-15)` — active chore work, unabsorbed, undocumented server-side
  (GAP-2 above).
- `3.3.1` `CHANGELOG.md:30` — `github-config-audit: Treat unresolved ruleset detail as indeterminate
  (janitor#244)` — a behavioural fix landed in the **janitor's own** `github_config_audit.py`
  (`scripts/lib/github_config_audit.py`) for a chore the **server** now executes via its own
  independent TS implementation (`lib/github-config-audit.ts`). Whether the server's copy carries
  the equivalent fix is OUT OF SCOPE for this survey (would require diffing the two
  implementations' ruleset-resolution logic) — flagged as an open question, not a confirmed gap.
- `3.0.0` `CHANGELOG.md:507` — `chores: Fleet-plugins-update is the SEVENTH unabsorbed chore — and
  that is a finding (5631950)` — this commit message is itself the janitor's own record that the
  roster grew to 7-unabsorbed as of 3.0.0; the server's `janitor-chore-stamp.ts` comment (last
  touched for the `github-config-audit` absorption on 2026-08-05, i.e. AFTER 3.0.0 shipped) still
  says "the daemon has eleven global chores; the five not listed here" — internally inconsistent
  with the janitor's own 3.0.0-era finding of 7 unabsorbed (11−6 absorbed listed by that TS
  comment's own math ≠ 13−6=7 actual). The TS side never reconciled after `fleet-plugins-update`
  was named.
- No `3.1.x`/`3.2.0` entries mention `server`/`daemon`/`absorb` directly in the surveyed window
  (searched `CHANGELOG.md` lines 363-507; none matched the three terms).

`claimed_chore_watch.py` itself (module header, not a CHANGELOG line, but the freshest
server-integration work in the tree — file has no git-blame date captured here, but sits alongside
3.3.x work and cites TRDD-6CRC9SQQ / janitor#221/#225) is the single largest unabsorbed-by-the-server
surface found: a whole detection layer written specifically to watch server-CLAIMED chores for
staleness, present in the plugin, and per the caller census (CADENCE-MARGINS above) **not invoked by
anything** — so even the chores the server DOES claim (the 5-6) have no live janitor-side staleness
watchdog currently exercising this code path, despite the module existing to solve exactly that.

## STAMP-CONTRACT

Server writer: `lib/janitor-chore-stamp.ts::stampChoreRun()` (`:78-90`) — writes
`~/.claude/janitor-control/<chore>.last-run.ts` (via `janitorControlDir()`, imported from
`./janitor-control`, not read in this survey) as **epoch SECONDS**, plain text, best-effort
(swallows all errors — non-fatal by design per its own comment).

Janitor reader: contract stated as `global_state.read_last_run` per `janitor-chore-stamp.ts:17-19`
comment — **not independently verified against the janitor's actual `global_state.py` in this
survey** (file exists at `scripts/lib/global_state.py`, function name not grepped this pass — time
budget). The TS-side comment asserts the path+format contract explicitly
(`~/.claude/janitor-control/<task-name>.last-run.ts`, epoch seconds) and that `<task-name>` must be
"the exact registry string" from the janitor's own roster — which the 6 names in
`ABSORBED_CHORES` (`janitor-chore-stamp.ts:56-63`) do match verbatim against `GLOBAL_CHORES` keys
in `harness_backend.py:83-96` (`marketplace-refresh`, `user-plugins-update`, `version-update`,
`oauth-rotator-supervisor`, `oauth-rotator-tick`, `github-config-audit` — all 6 present, spelled
identically). Name-match is clean; the open question is purely GAP-1 (whether the JANITOR's
`SERVER_ABSORBED_TASKS` frozenset — a DIFFERENT constant than the stamp reader's expectations —
also excludes `github-config-audit` from whatever decides "should the daemon still run this",
which per `harness_backend.py:59-65` it does).

## SEARCHES-RUN

- `find ~/.claude/plugins/cache -iname "*janitor*" -type d` → confirmed 3.2.0/3.3.0/3.3.1 cached,
  survey used 3.3.1.
- `grep -n "stampChoreRun\|startAutoUpdate\|setInterval\|absorbed" server.mjs` → located
  absorbed-duty scheduler block (`server.mjs:1841-2100` region, actually 1819-2122 in this checkout).
- `sed -n '1800,2120p' server.mjs` → full startup-block read (schedulers: auto-update,
  absorbed-duty, settings-watcher, agent-invariants, oauth-tick, oauth-supervisor, server-liveness,
  fleet-liveness-watchdog, janitor-response-publisher, github-config-audit, TRDD-watchdog,
  status-archiver, pillar-index verifier).
- `grep -n "SERVER_ABSORBED_TASKS\|stampChoreRun\|CHORE" harness_backend.py auto-update-service.ts` →
  located both rosters.
- `cat lib/janitor-chore-stamp.ts` (full) → server's own absorbed-chore doc + stamp writer.
- `sed -n '55,115p' harness_backend.py` → janitor's `SERVER_ABSORBED_TASKS` + `GLOBAL_CHORES` +
  `unabsorbed_chores()`.
- `grep -n "def.*stale\|max(3\|cadence + 600" scripts/lib/*.py` → located
  `claimed_chore_watch.py::stale_threshold`.
- `grep -rn "stale_threshold\|observed_period\|claimed_chore_watch" scripts/*.py scripts/lib/*.py |
  grep -v "claimed_chore_watch.py:"` → **zero external callers**, the unwired-detector finding.
- `grep -n "INTERVAL_MS\|DEFAULT.*INTERVAL\|4 \* 60 \* 60\|21600" github-config-audit.ts
  auto-update-service.ts server-tick.ts server-supervisor.ts` → server-side actual cadences.
- `grep -n "^## \[3\." CHANGELOG.md` + `awk` range extracts for 3.0.0→3.3.1, grep for
  server/daemon/absorb/chore names → UNABSORBED-3X-ITEMS section.

## Notable NON-findings (checked, no gap)

- `oauth-rotator-tick` and `oauth-rotator-supervisor` cadences match the janitor roster EXACTLY
  (60s / 600s on both sides) — no margin risk.
- Stamp chore-name spelling is consistent across both codebases for all 6 chores the server claims
  to absorb.
