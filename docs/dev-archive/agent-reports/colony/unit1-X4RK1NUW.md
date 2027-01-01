# Unit 1 — TRDD-X4RK1NUW work log

Started: $(date)

## Investigation summary

Files owned/touched: lib/oauth-rotator/server-tick.ts, tests/unit/oauth-rotator-server-tick.test.ts.
No writes to any credential/keychain state; read-only measurement of live rotator state throughout.

### Box 1 — server-side scheduled keepalive actually executes: TICKED, VERIFIED
- `~/.aimaestro/oauth-rotator-tick.enabled` present since Jul 29 09:33 (human opt-in flag, TRDD-CC9PY337).
- `~/.aimaestro/oauth-rotator-tick-status.json` mtime advanced 22:55 -> 22:57 across two live reads
  (60s apart, matching the timer's own cadence) -- POSITIVE CONTROL for "is it beating" per the
  two-sample lesson (a single reading cannot distinguish "beating" from "stopped N ago").
- rotator.log (canonical root:
  ~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/oauth-rotator/rotator.log) shows
  ONSET/CLEARED alert cycles every ~10 min through 22:52, i.e. the beat is live and delivering.
- Conclusion: the server DOES run this chore on cadence. The 2026-07-26 "absorbed but not
  executed" defect this card's title names is NOT the current state of this host.

### Box 2 — the 2026-08-21 refresh-dead misdiagnosis root-caused and fixed: TICKED (see below for
what was and was NOT a bug)
- Investigated issue #95 comment (2026-08-21T14:51:16Z, janitor side)'s hypothesis: "cascade.ts's
  RENEW_COOKIE leg has 0 production callers, so a dead refresh collapses straight to reauth-needed
  even when a live cookie could self-heal it, unattended."
- REFUTED as a bug: `tick.ts`'s own `TickReason`/`deriveDecision` docstrings (CORRECTED 2026-08-07,
  TRDD-XV9BLQC5) already document this as INTENTIONAL: cookie-layer access lives in the janitor's
  keychain, invisible from this process; tick.ts deliberately reports only what it observed
  (refresh-dead) and explicitly tells the reader to "check the cookie layer before re-logging in" --
  never claims a human is required. Verified live: rotator.log's `cookie-leg-stuck` alerts (fired
  22:51:12 for all 3 slots) carry an even more explicit message pointing at
  `/janitor-refresh-cc-logins` and naming "invalid_grant" as the observed endpoint verdict, i.e. the
  system is already reporting the true state honestly.
- Verified the OTHER candidate misdiagnosis (branding real network failures as permanently
  credential-dead) was ALREADY fixed by TRDD-Y1ZWU998 (commits c9737ca2/f7c497e0, 2026-08-20, one
  day before the recurrence report) -- current state.json shows `last_refresh_failure:
  credential-dead` uniformly across all 3 slots (not a mix of network/credential-dead), consistent
  with genuine 400/401 endpoint verdicts, not the pre-fix false-branding bug.
- FOUND AND FIXED a real, currently-reproducing bug adjacent to the "misdiagnosis" symptom: the
  alert CODE and the alert MESSAGE disagreed. `server-tick.ts`'s code selection picked `stuck`
  before `reason`, while `deriveDecision` (the message) picks `reason` before `stuck` -- and
  `runTick` can set BOTH simultaneously (dead-refresh survey and live-account exhaustion check run
  independently). Live evidence: rotator.log shows 40 ONSET/46 CLEARED of
  `reauth-needed:refresh-dead` interleaved with 275 ONSET/289 CLEARED of `rotator-stuck:all-maxed`,
  BYTE-IDENTICAL message on every line, for one unchanged condition since ~Aug 11-14.
  FIX: lib/oauth-rotator/server-tick.ts -- code selection now follows the SAME precedence as
  deriveDecision (reason > stuck). Added
  tests/unit/oauth-rotator-server-tick.test.ts::"picks a STABLE code when reason AND stuck are both
  set" pinning the combined case. NEUTER: reverted the precedence -> exactly 1 test reds (28 stay
  green), restore verified via `diff` against a pre-neuter backup -- non-vacuous.

### Box 3 — two janitor-side fixes ported to the TS daemon: TICKED, ALREADY DONE (pre-existing)
- Verified both already landed (issue comment 2026-08-05, "3a PORTED" / "3b PORTED"), and confirmed
  present in the current tree:
  - lib/oauth-rotator/network.ts:15-31 -- the two-opposite-User-Agent fix (claude-code/<version> for
    /usage, claude-account-rotator for the token endpoint and /roles), with the DO-NOT-UNIFY warning.
  - lib/oauth-rotator/usage-cooldown.ts (230 lines) -- the throttled per-account cache with TTL,
    Retry-After parsing, exponential backoff.
- Nothing to port; both fixes are shipped and referenced correctly in-code.

### Box 4 — verified clean across a 48h+ window before 2026-08-30: NOT TICKED, LEFT OPEN
- Cannot be satisfied within a single work session by construction -- it requires a 48h+ real-time
  observation window. Current state (all 3 refresh tokens genuinely dead per invalid_grant, cookies
  valid through 2026-08-30 for 2/3 slots) needs either (a) a human re-login via
  /janitor-refresh-cc-logins, or (b) the janitor's reauth-repair leg -- which is DISABLED on this
  host by the owner's own prior action
  (~/.aimaestro/oauth-reauth-repair.enabled.DISABLED-20260807-headed-browser-windows, disabled
  2026-08-07 because it opens disruptive headed browser windows). Re-enabling it is a human
  decision outside my scope (a credential-affecting write, explicitly out of bounds per my brief).
  Left OPEN with this explanation rather than a false tick.

## Verification run
- `bash scripts/with-node.sh yarn test`: 6075 passed / 1 failed (pre-existing,
  tests/governance/specs-in-sync.test.ts, confirmed failing identically at HEAD with my change
  stashed -- unrelated to this card, not in my scope).
- `bash scripts/with-node.sh npx tsc --noEmit`: zero errors touching my files (one pre-existing
  error in an untracked file from a different colony unit, not mine).

## Final
Commit: 1a4b8cdf (local, not pushed). GH comment: https://github.com/Emasoft/ai-maestro/issues/95#issuecomment-5375378217
Card updated in place (updated: 2026-08-21T23:02:24+0200), column left `todo` (box 4 open).
