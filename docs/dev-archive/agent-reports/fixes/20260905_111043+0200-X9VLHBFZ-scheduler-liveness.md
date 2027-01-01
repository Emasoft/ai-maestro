# TRDD-X9VLHBFZ — export a liveness check per unconditionally-started scheduler

## Files changed + line ranges

- `lib/github-config-audit.ts:519-548` — added module-level `githubConfigAuditTimerHandle`
  (set in `startGithubConfigAuditScheduler`, cleared by its returned stop fn) and exported
  `isGithubConfigAuditSchedulerRunning(): boolean`.
- `lib/cache-prune.ts:399-427` — same pattern: `cachePruneTimerHandle` +
  `isCachePruneSchedulerRunning()`.
- `lib/fleet-plugins-update.ts:301-323` — same pattern: `fleetPluginsUpdateTimerHandle` +
  `isFleetPluginsUpdateSchedulerRunning()`.
- `lib/server-liveness.ts:19-25` (imports), `70-118` (`currentCapabilities` + docstring) —
  imported the three new predicates, added `githubConfigAuditLive` / `cachePruneLive` /
  `fleetPluginsUpdateLive` to the injectable deps object (defaulting to the real predicates),
  pushed `github-config-audit` / `cache-prune` / `fleet-plugins-update` when each is true, and
  **removed the `family-a` push** (was `caps.push('family-a', 'oauth-rotator-tick', …)`, now
  `caps.push('oauth-rotator-tick', …)`). Docstring rewritten to state each new predicate and
  that `family-a` is retired now that every chore it stood in for has its own exact-name publish.
- `tests/unit/server-liveness.test.ts:41-104` — extended the `currentCapabilities` describe
  block: `noop` now carries all 5 boolean deps false; the oauth test drops the `family-a`
  expectation; 3 new tests, one per new chore (absent when false / present when true); the
  "NEVER advertises…" test now also asserts `family-a` is absent even when every other lane is
  live; the non-vacuity comment lists all 5 real default predicates.

All pattern choices copy `services/auto-update-service.ts:96,253-361`
(`absorbedTimerHandle` / `startAbsorbedDutyScheduler` / `isAbsorbedDutySchedulerRunning`)
verbatim in shape — a `NodeJS.Timeout | null` module var, set on start, `null`-ed by the
returned stop closure, `isXRunning()` = `handle !== null`.

## `docs/claimed-chores-contract.md` — NOT touched (per coordinator scope correction)

Checked its content (`grep -n "family-a\|singleton-chores"`): **zero hits**. The rev-8 contract
text never mentions `family-a` at all (it documents `SERVER_ABSORBED_TASKS`/`GLOBAL_CHORES`
per-chore names and cadences, not the coarse-token fallback), so this change needs no edit to
it — nothing to propose for rev 9 on this specific change. Confirmed I never staged or edited
this file.

## Sweep hit list (`family-a` / `singleton-chores`, repo-wide, excluding node_modules/.next/reports)

28 files hit. Only the two files inside my write-scope needed action (both handled — see
above, and both retain the string only as *historical/retirement* narration, not as a claim
that `family-a` is current):

- `lib/server-liveness.ts` — now says "RETIRED here (TRDD-X9VLHBFZ)"
- `tests/unit/server-liveness.test.ts` — now asserts `family-a` is NEVER advertised

Out-of-scope hits (not touched, per write-scope: `design/` is frozen, `CLAUDE.md` and
`.claude/project/memory/*` are not in my write-scope):

- `CLAUDE.md` (wikimem index line pointing at `family-a-continuity-absorption-plan.md`)
- `design/tasks/*.md` (5 files) and `design/archived/*.md` (16 files) — TRDD cards, several
  terminal/archived and frozen per the TRDD rules; none claim `family-a` is still pushed by
  `currentCapabilities` today, they document the historical absorption plan/decisions
- `.claude/project/memory/{ai-maestro-overview,family-a-continuity-absorption-plan,server-oauth-token-continuity-design,janitor-chore-absorbability}.md` —
  PROJECT-scope wikimem pages; `family-a-continuity-absorption-plan.md` in particular may now
  want a note that the coarse token is retired, but wikimem pages are outside this task's
  write-scope (`lib/*`, `tests/unit/*`, `docs/claimed-chores-contract.md`, this report)

None of these describe `currentCapabilities()` as still pushing `family-a`, so none are load-bearing
false-current-state claims — flagging for whichever agent owns those trees, not fixing myself.

## Neuter (verbatim)

Forced `cachePruneLive` default to `() => true` in `lib/server-liveness.ts` (temporary, reverted
immediately after):

```
-  const cachePruneLive = deps.cachePruneLive ?? isCachePruneSchedulerRunning
+  const cachePruneLive = deps.cachePruneLive ?? (() => true)
```

- `vitest run tests/unit/server-liveness.test.ts -t "is empty when nothing is live"` → **1 passed**
  (does NOT redden — that test's `noop` fixture explicitly injects `cachePruneLive: () => false`,
  so it never exercises the default wiring).
- `vitest run tests/unit/server-liveness.test.ts -t "non-vacuity"` → **2 failed, 0 passed** (of the
  2 non-vacuity tests run): `defaults every dep to the real checks (non-vacuity) — reads honestly
  empty in a plain unit-test process` and `defaults liveConditionalChores to activeAbsorbedChores()
  filtered to CONDITIONAL_CHORES (non-vacuity)` both reddened, confirming the default parameter
  wiring is genuinely exercised and not vacuous.
- Reverted the neuter (`Edit` tool, exact line restored). Re-ran the full file:
  `tests/unit/server-liveness.test.ts (23 tests)` → **23 passed, 0 failed**.

## tsc before/after

- Before (git-stashed working tree, clean HEAD): `npx tsc --noEmit` → exit 0, 0 lines.
- After (with all edits applied): `npx tsc --noEmit` → exit 0, 0 lines.
- **0 new errors.**

## vitest tails

`tests/unit/server-liveness.test.ts tests/unit/github-config-audit.test.ts tests/unit/cache-prune.test.ts tests/unit/fleet-plugins-update.test.ts` (all run `</dev/null`):

```
✓ tests/unit/github-config-audit.test.ts (25 tests) 76ms
✓ tests/unit/cache-prune.test.ts (18 tests) 112ms
✓ tests/unit/server-liveness.test.ts (23 tests) 239ms
❯ tests/unit/fleet-plugins-update.test.ts (12 tests | 2 failed) 60043ms
   ✕ spawns `claude plugin update <id> --scope <scope>` with cwd=<projectPath>  (30010ms — real subprocess spawn, no mock)
   ✕ a failing CLI yields ok=false with the last output line, never a throw

Test Files  1 failed | 3 passed (4)
     Tests  2 failed | 76 passed (78)
```

The 2 `fleet-plugins-update.test.ts` failures are **pre-existing and unrelated**: those two tests
spawn the real `claude` CLI subprocess with no mock (verified: no `vi.mock`/`vi.spyOn` in the
file) and time out at 30s in this sandbox — my diff to that file only touches lines 299-323
(the scheduler start/stop block, confirmed via `git diff -- lib/fleet-plugins-update.ts`), never
the `updateTarget`/spawn code path those tests exercise. Re-ran `tests/unit/server-liveness.test.ts`
alone after the neuter-revert: **23/23 passed, exit 0**.

## Acceptance box status (per the TRDD)

- [x] cache-prune has an exported liveness check and is published when live
- [x] fleet-plugins-update likewise
- [x] github-config-audit likewise
- [ ] live `server-liveness.json` shows all three after a restart with each scheduler running —
  **not verified in this pass** (would require restarting the live pm2 server, outside this
  worker's write-scope/blast-radius; the unit-level wiring is proven, but the live-restart check
  is left for the TRDD owner or a follow-up)
- [ ] ai-maestro#126 updated to say the three are now published — **not done** (GitHub write,
  outside this worker's write-scope; the TRDD owner/coordinator should post this once the
  `family-a` drop is also ratified per the coordinator's rev-9 note above)
