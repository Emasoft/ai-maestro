# claude-multi-usage vs `lib/oauth-rotator` — the VERIFIED diff

Companion to `20260801_115122+0200-usage-api-extraction.md` (a sub-agent's extraction of the Swift
source). That report is a HYPOTHESIS set. This one records what I checked **first-hand** — against
our own code, and against the **live** `/api/oauth/usage` response.

Source read: all 25 files / 2306 lines of
`downloads_dev/claude-multi-usage-extract/claude-multi-usage-main/` (gitignored, untrusted, never
built or executed). The 4 non-English `.strings` files were confirmed to be pure translations
(identical key sets, `diff` of the key lists = 0 lines), so they carry no additional facts.

---

## 1. What we already had — nothing to learn

Every protocol constant is **byte-identical** to ours in `lib/oauth-rotator/network.ts`:

| Constant | Theirs | Ours | |
|---|---|---|---|
| usage endpoint | `https://api.anthropic.com/api/oauth/usage` | same | ✓ |
| token endpoint | `https://platform.claude.com/v1/oauth/token` | same | ✓ |
| redirect URI | `https://platform.claude.com/oauth/code/callback` | same | ✓ |
| `anthropic-beta` | `oauth-2025-04-20` | same | ✓ |
| OAuth client id | `9d1c250a-…-5944d1962f5e` | same | ✓ |

We additionally have `ROLES_URL` (`/api/oauth/claude_cli/roles`); they additionally have
`/api/oauth/profile`, from which they read only `account.email` / `account.full_name`.

**Two places where WE are ahead of them:**

- **The User-Agent.** `UsageClient.swift:14-16` sets Authorization and `anthropic-beta` and **no
  User-Agent at all** — and the app then carries a whole 300 s backoff mechanism for the 429s it
  gets (`AppModel.swift:103,416-418,446-447`). Our `network.ts` documents the opposite discipline:
  the token endpoint needs UA `claude-account-rotator` (Cloudflare 1010 without it) while `/usage`
  needs `claude-code/<version>`, because a non-`claude-code` UA earns *persistent* 429s there — and
  a 429 at that call site reads as "account maxed", which is the rotation deadlock
  (janitor#117 / TRDD-WBYFTU2L). Their code is independent evidence for our rule, from the losing
  side. **Do not copy their header set.**
- **Refresh-token fallback.** Their gotcha #5 (a refresh response need not re-issue a
  `refresh_token`; keep the old one) is **already handled** at `network.ts:251`
  (`tok.refresh_token ?? tok.refreshToken ?? rtok`). The other site (`:319-331`, `refreshToken:
  hasRefreshToken ? refresh : null`) is the **initial code grant**, where no prior token exists —
  `null` is correct there, not a bug.

**One thing to explicitly NOT copy:** `AccountStore.load()` (`AccountStore.swift:86-92`) is a
textbook **lenient reader** — `try?` on both read and decode, returning `[]`. A corrupt
`accounts.json` therefore decodes to "no accounts", and the next `save()` writes `[]` over it,
destroying every stored credential. That is precisely the defect class TRDD-RYFP030K is closing in
our own settings writers.

## 2. The live response — probed first-hand, and richer than either codebase reads

Probed read-only through our own `usageRequest()` (correct UA, zero inference quota — the same call
the daemon makes every tick). Structure and values, no secrets:

```
TOP-LEVEL KEYS: five_hour, seven_day, seven_day_oauth_apps, seven_day_opus, seven_day_sonnet,
                seven_day_cowork, seven_day_omelette, tangelo, iguana_necktie,
                omelette_promotional, nimbus_quill, cinder_cove, amber_ladder,
                extra_usage, limits, spend, member_dashboard_available

five_hour  = {utilization=60, resets_at=2026-08-01T13:10:00.517414+00:00,
              limit_dollars=null, used_dollars=null, remaining_dollars=null}
seven_day  = {utilization=62, resets_at=2026-08-05T16:00:00.517432+00:00,  …dollars all null}
seven_day_opus / _sonnet / _cowork / _omelette / _oauth_apps = NULL

limits[] (3):
  kind=session       group=session  model=null     percent=60  severity=normal  is_active=false
  kind=weekly_all    group=weekly   model=null     percent=62  severity=normal  is_active=true
  kind=weekly_scoped group=weekly   model="Fable"  percent=5   severity=normal  is_active=false

extra_usage = {is_enabled:false, monthly_limit:null, …}        // credit top-up, off on this plan
spend       = {used:{amount_minor:0,…}, percent:0, severity:"normal", enabled:false, …}
member_dashboard_available = false
tangelo / iguana_necktie / omelette_promotional / nimbus_quill / cinder_cove / amber_ladder = null
```

Findings from the probe, each VERIFIED:

1. **The Swift comment is correct**: the flat `seven_day_opus` / `_sonnet` / … fields exist as keys
   but are **NULL**. Model-scoped limits live **only** in `limits[]`. A client reading the flat
   fields silently sees nothing.
2. **`session` and `weekly_all` DUPLICATE the top-level buckets** (60/60 and 62/62 here) — so
   reading `limits[]` adds nothing for those two. Confirms their `Models.swift:54-55` comment.
3. **`weekly_scoped` is the one genuinely new signal.** A per-model weekly limit ("Fable", 5% here)
   that appears in **no** top-level field.
4. **`severity`** is a *server-provided* classification (`"normal"`). We currently hardcode our own
   thresholds; the API is willing to say when it considers a window hot.
5. **`is_active`** marks which limit is currently the binding one.
6. **The dollar fields are NULL on this plan** — `limit_dollars`/`used_dollars`/`remaining_dollars`
   are a metered/credit concept, not a subscription one. They looked like a superior rotation
   signal until probed; they are not usable here. (Checked rather than assumed.)
7. The six codenamed fields are all `null` — unreleased features, nothing to read.

## 3. The one real gap in OUR rotator

**`isNearLimit()` and `isSafeAlternate()` (`lib/oauth-rotator/tick.ts:146,151-153`) read only
`five_hour` and `seven_day`.** Neither reads `limits[]`; `grep` for `resets_at|limits\[|display_name`
across `lib/oauth-rotator/**` returns **nothing**.

Consequence, in the two directions the rotator can be wrong:

- an account whose **`weekly_scoped` limit is exhausted** while 5h/7d sit low is **not** "near a
  limit" → we do not rotate away from it;
- the same account passes `isSafeAlternate` → we may rotate **onto** it.

Then every call on that model fails. Not biting today (Fable at 5%), and it is a real blind spot.

**Second, smaller gap:** we never read `resets_at`, so `tick.ts:516` logs *"all paid accounts maxed;
waiting for a window to reset"* without knowing **when** — it can only keep polling blindly. The
reset instant is in the response we already fetch.

**A correction to my own earlier handoff note:** it said the rotator "currently rotates on a 429".
That is **false** — `tick.ts:144-153` rotates *proactively* on threshold crossings, and probes each
candidate's usage before switching (`:456-484`). The note has been fixed.

**And "pick the account with the most headroom" would be WRONG for us.** `selectDrainFirst`
(`tick.ts:155-157`) deliberately picks the candidate *closest* to its own limit, so partially-spent
accounts drain before fresh ones. That is a considered strategy, not an oversight.

## 4. Two techniques worth borrowing (design, not code)

1. **Dedup a per-window alert by its reset epoch.** Their notification/threshold keys are
   `thresh:<acct>:<window>:<pct>:<resetEpoch>` and `reset:<acct>:<window>:<resetEpoch>`
   (`AppModel.swift:485`, `Notifications.swift:59`). Because the reset time *is* the window
   instance's identity, the key changes when the window rolls, so the alert re-arms itself with no
   bookkeeping; keys whose epoch has passed are pruned (`AppModel.swift:460-465`). Rescheduling on
   every poll is therefore idempotent.
2. **"Stale but shown".** On a transient failure they keep the last-known numbers and flag them
   rather than blanking the row (`degraded()`, `AppModel.swift:405-410`). We do something similar
   with the `degraded` candidate list; theirs is the cleaner statement of it.

## 5. Verdict

The app is **not** useful as a source of endpoint/auth knowledge — we already had all of it, and on
the User-Agent we know more than it does. It **is** useful for having pointed at `limits[]`, which
led to a live probe that found a genuine blind spot in our rotator plus three unread fields
(`resets_at`, `severity`, `is_active`).

Decision recorded as **TRDD-JI7F1236**. No code changed by this investigation.
