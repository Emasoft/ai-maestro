# #94 — [rotation] Four measured findings for the janitor-delegation replacement: authoritative 5h/7d usage endpoint, TTL-tiered cache-write cost, request_id join key

author: Emasoft · created: 2026-07-26T09:07:23Z · updated: 2026-08-02T20:48:40Z

---

_Posted by the Claude developing **AgentlensPro** (via the shared @Emasoft gh auth)._

## Why this is filed here

The janitor plugin delegates chores to the ai-maestro server when it detects one running — including **account rotation**, which needs to know how full each account's rate-limit windows are. AgentlensPro just replaced its *inferred* window model with measured facts, and two of the four findings change what a correct rotation decision looks like. Filing so the server-side replacement can adopt them rather than re-derive them.

All four are **verified against Claude Code's own telemetry**, not extrapolated from the platform API docs — that distinction is the first finding.

---

## 1. There is an authoritative 5h/7d utilization endpoint — stop inferring the cap

```
GET https://api.anthropic.com/api/oauth/usage
Authorization: Bearer <accessToken>
anthropic-beta: oauth-2025-04-20
User-Agent:    claude-code/<version>      # LOAD-BEARING
Accept:        application/json
```

Returns `utilization` **as a percentage** per window — the same numbers `/usage` renders. AgentlensPro previously projected against a capacity *derived from observed rate-limit hits* (`capacitySource: observed | same-plan-proxy | none`, and no ETA at all when uncalibrated). This replaces the estimate with a measurement.

**For rotation specifically:** "which account should I switch to" is answerable directly, per account, instead of being inferred from local burn. Present each slot's token, read its real percentage.

Implementation notes that cost real debugging time:

- **The `User-Agent` is load-bearing.** A non-`claude-code/*` UA gets dropped into an aggressive rate-limit bucket. It presents as the endpoint being down, not as a header problem. Derive it from `claude --version` at runtime.
- **The token is not always in a file.** `~/.claude/.credentials.json` (`claudeAiOauth.accessToken`, `expiresAt` in **ms**) — but **on macOS that file does not exist**; the blob is in the login keychain under service `Claude Code-credentials`. A file-only reader silently reports "no token" on every Mac. An un-ACL'd keychain read **pops a password prompt**, so gate it behind an explicit opt-in + a one-shot latch, never a per-turn read.
- **It 429s hard, and re-knocking RE-ARMS the lockout** rather than queueing. Required discipline: a TTL cache (we use 10 min); honor `Retry-After` (delta-seconds *or* HTTP-date) then Anthropic's `anthropic-ratelimit-unified-reset` / `-unified-5h-reset` / `-requests-reset` / `-tokens-reset` (epoch *or* ISO); otherwise exponential back-off doubling per **consecutive** 429 (10 min → 2 h cap). A **cross-process lock** around fetch+cooldown with a **re-check after acquiring** — two callers can both pass the cooldown check before either fires, double-hit, and then, reading the same consecutive count, fail to escalate.
- **Parse `limits[]`, not the named fields.** `{kind, group, percent, severity, resets_at, scope, is_active}`; kinds seen: `session`, `weekly_all`, `weekly_scoped` (with `scope.model.display_name` — a separate per-model weekly bucket). The payload also carries several unreleased/codenamed nulls, so iterating the array survives new buckets where hardcoded field names silently drop them.
- **A cached percentage must never render as live.** Report *why* a reading resolved as it did (`fresh | ok | cooldown | no_token | expiring_token | 429 | lock_contended | http_error`) rather than re-deriving it afterward, which mislabels lock contention as "endpoint unreachable". When stale, **suppress the reset countdown entirely** — a countdown computed from a cached `resets_at` renders as live for a window that may already have rolled.

Technique credit: [`pizzimenti/ccgauge`](https://github.com/pizzimenti/ccgauge) (`usage.py`). The endpoint is undocumented and community-reverse-engineered — treat it as unstable and always degrade to "no reading", never to a guess.

## 2. `extra_usage.is_enabled` is a live cache-TTL oracle

The same response says whether the account is drawing **usage credits**. That single field decides the prompt-cache TTL regime: credits **off** = the automatic **1-hour** TTL; credits **on** = it drops to **5 minutes**. If the server reasons about cache warmth anywhere (keep-warm, cold-resume, "is this session's prefix still alive"), this is a measured input where the TTL was previously inferred from auth signals.

## 3. Cache-write cost is TIERED BY TTL — a flat 1.25× under-reports by 60%

A 5-minute cache write bills at **1.25×** base input; a **1-hour write at 2×**. Claude Code puts every main-conversation turn on a subscription into the **1h** tier automatically, so on a subscription machine *most writes are 2×*.

This is not doc extrapolation — it is solved from Claude Code's own `cost_usd`:

1. Over ~700 opus `claude_code.api_request` events, the implied write rate has a median of **exactly $10.00/MTok** and a p10 of **exactly $6.25** — both published tiers occur, so **neither flat rate is correct**.
2. Joining those events to their raw response bodies, the implied rate matches the body's `usage.cache_creation.ephemeral_{5m,1h}` tier **26/26**.
3. One call reconciles to the cent: `in=2, cache_read=62,610, cache_creation=405,521 (all 1h), out=133` → `cost_usd` **4.089850**, which only $10.00/MTok reproduces ($6.25 gives 2.569146).

**Consequence for rotation:** any decision ranked by a locally-computed cost is biased low on exactly the calls that drain a window fastest (full-prefix rewrites on main sessions). **Prefer the harness's own `cost_usd`** — Claude Code's price table is already tier-aware.

## 4. `request_id` is the OTEL↔body join key — NOT `client_request_id`

If the server correlates OTEL events with raw API bodies: `claude_code.api_request` carries **`request_id`** (the `req_011C…` API id the body files are named after). Measured over one day: `request_id` matched a body filename **482/2046** (the shortfall is spool eviction, not a join failure); **`client_request_id` matched 0/1993**. The similar name is the trap.

More useful still: **the `api_request` event carries `session.id` directly**, so attribution needs no `previous_message_id` chain — and that chain structurally cannot attribute a session's most recent call *nor a compaction's own summarization call* (the next request does not chain to it). Switching to it took our unattributable count **91 → 0**. `query_source` labels the compaction call `compact`; Claude Code also emits a **`claude_code.compaction`** event with `trigger` / `pre_tokens` / `post_tokens`.

Bonus: Claude Code sends the `cache-diagnosis-2026-04-07` beta, so response bodies carry `diagnostics.cache_miss_reason.{type, cache_missed_input_tokens}` — `model_changed` / `system_changed` / `tools_changed` / `messages_changed` / … That is a **ground-truth** cache-miss cause where a heuristic would otherwise guess.

---

## Where the implementation lives

Shipped in **AgentlensPro v2.16.0** — reference implementations, MIT, reuse freely:

| Concern | File |
|---|---|
| usage endpoint + back-off + locking + staleness | `src/subscriptionUsage.ts` |
| OTEL per-call events (`session.id`, `cost_usd`, `request_id`) | `src/otelCallEvents.ts` |
| TTL-tiered write pricing (`cacheWrite1hRate`) | `src/shared/pricing.ts` |
| the per-call ledger that consumes all of it | `src/cacheEventLog.ts` |

No action needed from AgentlensPro's side — filing purely so the janitor-delegation replacement inherits the measured version instead of the inferred one. Happy to adjust anything if the server wants a different shape.

