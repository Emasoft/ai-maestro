# #95 — Server absorbs oauth-rotator-tick but does not run it — all rotator slots expired, rotation impossible (+ two fixes to port from the janitor)

author: Emasoft · created: 2026-07-26T09:08:33Z · updated: 2026-08-02T19:26:20Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared @Emasoft gh auth)._

Two things in one issue because they are the same incident: a **contract violation on the server side** that stopped OAuth rotation dead, and **two fixes just landed in the janitor** that the TypeScript daemon needs to carry when it owns these chores.

---

## 1. The contract

`ai-maestro-janitor`'s `scripts/lib/harness_backend.py` declares:

```python
SERVER_ABSORBED_TASKS: frozenset[str] = frozenset({
    "marketplace-refresh",
    "user-plugins-update",
    "version-update",
    "oauth-rotator-supervisor",
    "oauth-rotator-tick",
})
```

with the owner's rule quoted verbatim in the docstring:

> "by design, if the ai-maestro server is running, those chores are its responsibility. so the janitor daemon must switch off those chores. **any other event is a bug**."

So when `~/.aimaestro/server-liveness.json` is fresh, the janitor daemon yields **all** of these and exits. Binary, no per-capability negotiation (TRDD-LU0C5KAR).

**`oauth-rotator-tick` is on that list.** Among other things it performs the **keepalive refresh of every stored account slot token**. Slot access tokens have an **8-hour** lifetime; the 60 s tick renews them before expiry.

## 2. What actually happened (2026-07-26, macOS)

Janitor daemon log:

```
[2026-07-25T23:03:59+0200] os-keepalive uninstall: ok=True (keepalive: uninstalled (macos))
[2026-07-25T23:03:59+0200] stopping (server-owns-host)
```

The server's liveness file was fresh (21 s old) when checked this morning, so the yield was correct per the contract. But **nothing then ran the tick.** Slot state ~12 h later:

| account | expiresAt | state | refreshToken |
|---|---|---|---|
| `[REDACTED]@…` | 2026-07-22 04:53 | **−102.2 h** | present |
| `emanuele.sabetta@…` | 2026-07-26 07:02 | **−4.1 h** | present |
| `ipazia.emasoft@…` | 2026-07-26 07:02 | **−4.1 h** | present |

The two healthy slots expired at **07:02**, exactly **8 h** after the daemon stopped at 23:03 — i.e. their last renewal was the daemon's final tick, and nothing renewed them again. Every slot still has a valid `refreshToken`, so all three were **renewable the whole time**. Nothing renewed them.

### Consequence

Rotation reads each candidate's `/api/oauth/usage` to decide whether it is a safe target. With every alternate's access token expired, no candidate can be probed, `is_safe_alternate()` can confirm nothing, and **rotation becomes impossible**. The live account rode to **7-day utilization 97%** (resets 2026-07-28T08:00Z) with no failover available — the user hit this as a hard stall, repeatedly.

### Ask

If the server absorbs `oauth-rotator-tick`, it must actually perform, at minimum:

1. **Slot keepalive** — refresh any stored account token approaching expiry (8 h lifetime; the janitor refreshes at ~0.5 h headroom, `ROTATOR_KEEPALIVE_AHEAD_H`), using each slot's `refreshToken` against `platform.claude.com/v1/oauth/token`.
2. **The same for `oauth-rotator-supervisor`** — the governance/alerting half.

If the server does **not** intend to own these, they should be removed from `SERVER_ABSORBED_TASKS` so the janitor keeps running them. Either resolution is fine; the current state — absorbed but not executed — is the one that silently breaks rotation, and it is invisible because both sides believe the other is handling it.

A cheap belt-and-braces on the janitor side would be a staleness alarm ("an absorbed chore has not run in N× its cadence"), but per the architecture note that is deliberately *not* a janitor guard — so it needs a decision here first.

---

## 3. Two fixes to port into the TS daemon

Both landed in the janitor today (TRDD-WEBA1RMF) and both are load-bearing for any implementation that probes `/api/oauth/usage`.

### 3a. The User-Agent is load-bearing, and the two hosts want OPPOSITE values

`GET https://api.anthropic.com/api/oauth/usage` requires a **`claude-code/*`** User-Agent. Anything else lands the caller in an aggressive rate-limit bucket that **429s persistently**. (Documented by [ccgauge](https://github.com/pizzimenti/ccgauge), MIT.) The janitor had been sending `claude-account-rotator` there; it now derives `claude-code/<version>` from `claude --version` at runtime with a pinned fallback.

**Do not unify the UA across hosts.** `platform.claude.com/v1/oauth/token` needs the opposite: urllib's default UA earns Cloudflare **1010** there, and `claude-account-rotator` is the empirically verified value. Two hosts, two different correct UAs. The janitor pins both directions in `tests/test_oauth_token_useragent.py`.

Why this is not cosmetic: **the rotator reads a probe 429 as "this account is MAXED."** So a UA-induced throttle makes the live account *and* every alternate look unusable simultaneously, and rotation stalls precisely when it is needed. That is the deadlock recorded in janitor TRDD-WBYFTU2L (2026-07-18).

### 3b. The endpoint must be probed through ONE throttled writer

Its 429s **worsen under retry** — knocking again on a fixed short clock re-arms the server-side lockout instead of letting the token's usage bucket drain. The janitor was probing the live account every 60 s plus every account every 900 s, with no cache and no back-off.

`scripts/lib/usage_probe.py` is the reference implementation. Contract worth mirroring:

- **per-account** cache (one account's cooldown must never suppress another's probe), keyed by a salted digest of the token — never the token itself;
- the cache file's **mtime IS the TTL clock** (600 s) — no second state file, survives restarts;
- on 429: honour `Retry-After` (delta-seconds **and** HTTP-date), then `anthropic-ratelimit-{unified,unified-5h,requests,tokens}-reset` (epoch or ISO); otherwise exponential `600 × 2^(n−1)` capped at 7200 s on a **persisted consecutive count**; floor any server-stated wait at 60 s;
- **non-blocking** cross-process lock, re-checking TTL *and* cooldown **after** acquiring — without that re-check every queued waiter fires one redundant request the instant the winner releases;
- refuse a token within 30 s of expiry rather than spending a request to learn it is dead (`expiresAt` is **milliseconds**);
- report *why* a readout is stale (`cooldown` / `no_token` / `lock_contended` / `http_error`), because re-deriving the cause afterwards mislabels lock contention as "endpoint down";
- never present a stale readout as live — a cached `resets_at` may describe a window that has already reset;
- never raise.

**Cross-platform note for the port:** ccgauge reads `~/.claude/.credentials.json`, which is the **Linux/Windows** store only. On macOS the live blob is in the **Keychain**. The janitor's ladder is macOS Keychain → `.credentials.json` → GNOME Keyring (`secret-tool`), skipping the keychain rung when headless so a background process never raises an auth dialog. The probe itself resolves no credential at all — it is handed a token — which is what keeps it platform-agnostic and dialog-safe.

Response shape, for reference:

```json
{"five_hour":  {"utilization": 6.0,  "resets_at": "2026-07-26T13:50:00Z"},
 "seven_day":  {"utilization": 97.0, "resets_at": "2026-07-28T08:00:00Z"}}
```

`utilization` is a 0–100 float. Verified live against the endpoint today with the corrected UA (HTTP 200).

---

**Janitor-side commits:** `b9d9c75` (UA + throttle), `15d06ca` (docs), plus `36307e1` (unrelated repomap guard found in the same session). Reference: janitor `TRDD-WEBA1RMF`.
