# server-liveness `currentCapabilities` — publish exact chore names (rev-8 contract)

## Chore → predicate table shipped

| token | predicate | source |
|---|---|---|
| `oauth-rotator-tick`, `oauth-rotator-supervisor`, `family-a` (legacy, kept 1 release) | `oauthTickEnabled()` | `lib/oauth-rotator/server-tick.ts` |
| `marketplace-refresh`, `version-update` | `isAbsorbedDutySchedulerRunning()` | `services/auto-update-service.ts` |
| `memory-guard`, `rules-cleanup`, `fleet-stop`, `cold-cache-clear` | `activeAbsorbedChores()` filtered to `CONDITIONAL_CHORES` (armed via `markChoreLive`/`unmarkChoreLive`) | `lib/janitor-chore-stamp.ts` |

## Left unpublished (no live predicate exists — not invented, per instructions)

- `cache-prune`, `fleet-plugins-update`, `github-config-audit` — each scheduler starts unconditionally
  at boot (`server.mjs`) with no exported "is it actually running" check. Add each once such a check
  lands.
- `singleton-chores` — retired: janitor `claimed_chores()` only recognizes exact `GLOBAL_CHORES` names
  or `family-a`; this coarse token claimed nothing.
- `fleet-recovery` — chore not built yet.

## Neuter

Swapped `oauthEnabled = deps.oauthEnabled ?? oauthTickEnabled` → `?? (() => true)`.
Result: `defaults every dep to the real checks (non-vacuity)` reds — `[]` expected,
got `['family-a','oauth-rotator-tick','oauth-rotator-supervisor']`. Restored; suite green again.

## tsc

Before: 0 errors. After: 0 errors (0 new).

## Tests

`tests/unit/server-liveness.test.ts`: 21/21 passed.
