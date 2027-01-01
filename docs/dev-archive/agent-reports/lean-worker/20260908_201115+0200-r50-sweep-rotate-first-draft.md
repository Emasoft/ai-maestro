# R50 — gate the model-fallback sweep behind "the tick's own decision confirms no Fable-safe alternate" (proposal draft, no code changes)

Owner ruling: rotation to ANY account with Fable headroom must happen BEFORE any model switch (a
model switch loses every agent's prompt cache). This draft answers whether the currently-shipped
`stuck === 'all-maxed'` signature alone suffices as that gate, and proposes the minimal wiring.

## SCOPED-ONLY-ROTATION

**Does the tick rotate onto a `scopedOnly` candidate?** Yes, but only in one branch, and it is
NOT the branch this bug is about.

`lib/oauth-rotator/tick.ts:1282` —
`if (!scopedWall && candidates.length === 0 && scopedOnly.length > 0) candidates.push(...scopedOnly)`

`scopedWall` (`tick.ts:1138`, `= isScopedOnlyWall(fh, sd, sc)`) is true exactly when the LIVE
account's OWN wall is *solely* model-scoped (its 5h/7d are healthy; only a scoped/Fable window is
spent — `isScopedOnlyWall`, `tick.ts:623-634`). The promotion at `:1282` fires only when
`!scopedWall` — i.e. the live account's OWN 5h/7d is the thing that's near/exhausted (a genuine
account-wall), not a pure-Fable wall. In that branch the tick rotates onto a `scopedOnly` account
(one whose 5h/7d are safe but whose Fable window is ALSO spent) as a last resort, and returns
`nextAction: 'rotating'` with `stuck` left `undefined` — never `'all-maxed'`. This is the
DEGRADED-for-account-exhaustion path (`isAccountWindowSafe`, `tick.ts:555-557` and its doc
comment), not the case this card is about, and it never rotates onto a Fable-spent target when the
live account's own wall IS the Fable wall.

**When `scopedWall` is true** (the case this bug is actually about — live account walled solely on
Fable), the promotion at `:1282` is disabled by `!scopedWall`, so `scopedOnly` is NEVER pushed into
`candidates`. `best = selectDrainFirst(candidates)` (`tick.ts:1310`) can then only be non-null if
the FULL test (`isSafeAlternate`, which includes the scoped/Fable veto via `scopedVetoPct`) found a
genuinely Fable-safe alternate. So:

- If a Fable-safe alternate exists → `isSafeAlternate` admits it into `candidates` in the loop
  itself (`tick.ts:1242` `candidates.push(...)`), `best !== null`, the tick **rotates onto it this
  same tick**, `nextAction: 'rotating'`, `stuck` is left `undefined`. This is the ROTATE-BEFORE-
  SWITCH behaviour the owner wants, and it already works correctly today.
- If no such alternate exists → falls through to `scopedWall && best === null` at `tick.ts:1327`,
  which sets `out.stuck = 'all-maxed'` (`tick.ts:1333`) and returns `false`.

**So `stuck === 'all-maxed'`, when reached via the `scopedWall` branch, DOES correctly mean "no
alternate has Fable headroom"** — it is unreachable unless the full `isSafeAlternate` test (which
enforces the scoped veto) found zero candidates AND the account-wall promotion was inapplicable
(pure scoped wall ⇒ that promotion is off by construction). The other site that sets
`out.stuck = 'all-maxed'` (`tick.ts:1365`, the final "genuinely stuck" branch, reached when
`networkUp` and BOTH `candidates` and `degraded` are empty) is an even stronger case — nothing at
all is rotatable, so it implies no Fable-safe alternate a fortiori.

**The real gap is not in `stuck`'s meaning — it is that nothing reads `stuck` (or `nextAction`) at
all before deciding to run the sweep.** `stuckSuggestsModelFallback(nextAction, stuck)`
(`model-fallback.ts:302-304`) — the one function that would answer "did this tick's own decision
confirm no Fable-safe alternate exists" — exists, is exported, is documented, and is called
**nowhere in production** (confirmed: `grep -rn stuckSuggestsModelFallback` outside
`model-fallback.ts` itself and its test file returns zero hits). The watchdog instead gates
purely on `readTickWindows()` (`lib/fleet-liveness-watchdog.ts:346-347`), which is the LIVE
account's OWN windows **as read at the START of that tick, BEFORE any rotation decision** —
`tick.ts:1024-1032` computes and publishes `out.windows` from `liveData`/`fh`/`sd`/`scWorst`
immediately after the usage probe, unconditionally, regardless of what the rest of the function
concludes (rotate / stuck / ok). The stamp is written via `writeTickStatus(result)`
(`server-tick.ts:227`) on every tick, carrying whatever `windows` the tick computed for THAT
run's PRE-rotation live account, tagged with THAT run's `nextAction`.

**The consequence — this is the actual bug, not an inverse-gate risk:** a tick where the live
account is Fable-walled (`scopedWall`) and a Fable-safe alternate DOES exist rotates onto it
successfully (`nextAction: 'rotating'`), but the persisted `windows.scopedPct` snapshot still
reflects the OLD (pre-rotation, exhausted) live account, because it was computed before the
rotate decision and written unconditionally. Until the NEXT oauth-rotator tick overwrites the
stamp (~60 s later, `server-tick.ts:311` default interval), `readTickWindows()` alone (as the
watchdog currently uses it) reports `scopedPct: 100`-ish over a healthy account — indistinguishable
from the genuinely-stuck case — and `runModelFallbackSweep` (`lib/fleet-liveness-watchdog.ts:349`)
will fire a model switch on a fleet that a rotation ALREADY fixed moments earlier, discarding the
cache the ruling exists to protect. **This is exactly the scenario `stuckSuggestsModelFallback`
would correctly veto** (`nextAction: 'rotating'` ∉ `FALLBACK_SUGGESTING_ACTIONS = {'stuck',
'reauth-needed'}`, `model-fallback.ts:276`) — but nothing calls it.

**Verdict:** the `stuck === 'all-maxed'` signature, ONCE READ, is a sound and sufficient proxy for
"no alternate with Fable headroom exists" — it is not the inverse-gate risk the task worried about.
The missing piece is purely that the signature is never consulted: the fix is to WIRE
`stuckSuggestsModelFallback(nextAction, stuck)` into the watchdog's gate, not to invent a new
signal. The smallest new field needed is `stuck` itself, since only `nextAction` (via
`readTickStatus`) is currently exposed to callers outside `tick-status.ts` — no new module, one
new tiny reader function reusing the existing stamp/staleness machinery.

## OLD

**1. The watchdog's model-fallback gate block** — `lib/fleet-liveness-watchdog.ts:338-385`:

```
338	    // Model-fallback leg: when a MODEL-SCOPED window is exhausted but the account still has
339	    // headroom, switch the agents on that model instead of rotating the credential. This is the
340	    // only subsystem that can: the rotator tick has the window numbers and no agents, this
341	    // watchdog has the agents and no credential access, so the two meet at the persisted stamp.
342	    //
343	    // Own try, like every other leg — a fallback failure must never discard the liveness snapshot.
344	    if (opts.modelFallbackEnabled ?? DEFAULT_MODEL_FALLBACK) {
345	      try {
346	        const windows = readTickWindows()
347	        // No stamp, stale stamp, or no scoped window ⇒ nothing to decide on. Silent: this is the
348	        // overwhelmingly common case and a line per tick would drown the log a human reads.
349	        if (windows?.scopedModel != null && windows.scopedPct != null) {
350	          const agents: FallbackAgentRef[] = snap.agents.map((a) => ({ id: a.agentId, name: a.name }))
351	          const { candidates, unreadable } = await collectFallbackCandidates(agents)
352	          const out = await runModelFallbackSweep(
353	            {
354	              scopedModel: windows.scopedModel,
355	              scopedPct: windows.scopedPct,
356	              account5hPct: windows.fiveHourPct,
357	              account7dPct: windows.sevenDayPct,
358	              candidates,
359	              lastSweepAtMs: modelFallbackState.lastSweepAtMs,
360	              lastActuatedAtMs: (id) => recoveryStore.get(id)?.lastActuatedAtMs ?? null,
361	            },
362	            defaultModelFallbackDeps(true, (id) => agents.find((a) => a.id === id), now),
363	          )
364	          if (out.acted) {
365	            modelFallbackState.lastSweepAtMs = now()
366	            recoveryStore.set(out.agentId, {
367	              attempt: recoveryStore.get(out.agentId)?.attempt ?? 0,
368	              lastActuatedAtMs: now(),
369	            })
370	            const c = out.decision.fired ? out.decision.confirmed : null
371	            log(
372	              `[FleetLiveness] model-fallback SWITCHED ${out.agentId} off ${windows.scopedModel} ` +
373	                `(${Math.round(windows.scopedPct)}%) — confirmed=${c === null ? 'unknown' : c}`,
374	            )
375	          } else if (out.reason !== 'paced' && out.reason !== 'no-agents-on-that-model') {
376	            log(`[FleetLiveness] model-fallback held off: ${out.reason}${out.detail ? ` (${out.detail})` : ''}`)
377	          }
378	          if (unreadable.length > 0) {
379	            log(`[FleetLiveness] model-fallback could not read ${unreadable.length} pane(s): ${unreadable.join(', ')}`)
380	          }
381	        }
382	      } catch (err) {
383	        log(`[FleetLiveness] model-fallback leg failed (non-fatal): ${(err as Error)?.message || err}`)
384	      }
385	    }
```

Import line: `lib/fleet-liveness-watchdog.ts:38` — `import { readTickWindows } from
'@/lib/oauth-rotator/tick-status'`. No import of `readTickStatus` or `stuckSuggestsModelFallback`
anywhere in this file (confirmed by `grep -n "readTickStatus\|stuckSuggestsModelFallback"
lib/fleet-liveness-watchdog.ts` → 0 hits).

**2. `WindowSnapshot` + `readTickWindows`** — `lib/oauth-rotator/tick.ts:321-331`:

```
321	export interface WindowSnapshot {
322	  fiveHourPct: number | null
323	  sevenDayPct: number | null
324	  /** Display name of the worst model-scoped window, e.g. `Fable 5`. */
325	  scopedModel: string | null
326	  scopedPct: number | null
327	  /** The live account's 5h reset instant, epoch SECONDS — the agentlens account-attribution
328	   *  cohort key (TRDD-SLSSUIQ8). OPTIONAL and written only when known, so stamps from before
329	   *  this field round-trip byte-identical (the tick-status tests pin them with toEqual). */
330	  fiveHourResetsAtSec?: number | null
331	}
```

`lib/oauth-rotator/tick-status.ts:187-205` (`readTickWindows`):

```
187	export function readTickWindows(opts?: { now?: () => number }): WindowSnapshot | null {
188	  let data: unknown
189	  try {
190	    data = JSON.parse(fs.readFileSync(tickStatusPath(), 'utf8'))
191	  } catch {
192	    return null
193	  }
194	  if (!data || typeof data !== 'object') return null
195	  const d = data as { at?: unknown; windows?: unknown }
196	  if (typeof d.at !== 'string') return null
197	  const ts = Date.parse(d.at)
198	  if (Number.isNaN(ts)) return null
199	  const nowMs = opts?.now ? opts.now() * 1000 : Date.now()
200	  if ((nowMs - ts) / 1000 > MAX_AGE_S) return null
201	  // Re-validate on READ as well as on write. The file is on disk and can be edited, truncated, or
202	  // written by an older build whose rules differed; a reader that trusts its own writer is only
203	  // correct while exactly one version has ever run.
204	  return windowsFor(d.windows)
205	}
```

`readTickStatus` (returns `NextAction | null` only, same staleness gate) —
`lib/oauth-rotator/tick-status.ts:157-171`:

```
157	export function readTickStatus(opts?: { now?: () => number }): NextAction | null {
158	  let data: unknown
159	  try {
160	    data = JSON.parse(fs.readFileSync(tickStatusPath(), 'utf8'))
161	  } catch {
162	    return null // absent or garbage → interim heuristic
163	  }
164	  if (!data || typeof data !== 'object') return null
165	  const d = data as { nextAction?: unknown; at?: unknown }
166	  if (typeof d.nextAction !== 'string' || !VALID.has(d.nextAction)) return null
167	  if (typeof d.at !== 'string') return null
168	  const ts = Date.parse(d.at)
169	  if (Number.isNaN(ts)) return null
170	  const nowMs = opts?.now ? opts.now() * 1000 : Date.now()
171	  if ((nowMs - ts) / 1000 > MAX_AGE_S) return null // stale → do not override the live heuristic
172	  return d.nextAction as NextAction
173	}
```

No exported reader currently returns the persisted `stuck` field to a caller outside this file.

**3. `stuckSuggestsModelFallback` + `FALLBACK_SUGGESTING_ACTIONS`** —
`lib/oauth-rotator/model-fallback.ts:276, 302-304`:

```
276	const FALLBACK_SUGGESTING_ACTIONS: ReadonlySet<NextAction> = new Set<NextAction>(['stuck', 'reauth-needed'])
...
302	export function stuckSuggestsModelFallback(nextAction: NextAction, stuck?: StuckReason): boolean {
303	  return FALLBACK_SUGGESTING_ACTIONS.has(nextAction) && stuck === 'all-maxed'
304	}
```

The doc comment directly above it (`model-fallback.ts:278-301`) says it is *"CURRENTLY UNWIRED,
AND IT MUST NOT BE ADDED AS A GATE ON THE WATCHDOG'S FALLBACK LEG"* — its own stated reasoning is
that `planModelFallback` already independently enforces `ACCOUNT_HEADROOM_PCT` from the SAME
`windows` numbers, so gating on the stuck signature "adds no reach — only a way to lose it." That
reasoning is about NARROWING the fallback's own account-safety decision (which is correct and
unaffected by this proposal); it does not address the case this draft fixes — a **stale-but-not-
yet-overwritten `windows` snapshot surviving a same-tick successful rotation**. The comment's own
carve-out at `model-fallback.ts:292-296` explicitly names the legitimate use this proposal makes
of the signature: *"an off-cadence TRIGGER … `nextAction` reads 'rotating' … the sweep's own
pacing already bounds what it can buy."* (Read literally that sentence is about the opposite
polarity — using `stuck` to fire EARLY — but the same read of `nextAction` is exactly what this
proposal uses to hold the sweep back when a rotation just fired.)

**4. `VALID_STUCK`** — `lib/oauth-rotator/tick-status.ts:26-29`:

```
26	const VALID_STUCK: ReadonlySet<string> = new Set<StuckReason>([
27	  'all-maxed', 'cannot-rotate-offline', 'drain-guard-hold', 'keychain-latched',
28	])
```

`'all-maxed'` **IS** in `VALID_STUCK` (confirmed above). `StuckReason` itself
(`tick.ts:204`) is `'all-maxed' | 'cannot-rotate-offline' | 'drain-guard-hold' |
'keychain-latched' | 'keychain-read-failed'` — **5 values**, while `VALID_STUCK` lists only **4**,
omitting `'keychain-read-failed'`. That is a pre-existing drift (a `stuck: 'keychain-read-failed'`
tick result is silently dropped by `writeTickStatus`'s `VALID_STUCK.has(sk)` check,
`tick-status.ts:136`) — out of scope for this fix (it doesn't touch `'all-maxed'`), flagged here
because it is adjacent to the exact set this proposal reads, and per RISKS below it does not
threaten the fix's correctness.

**5. Is `'stuck'` ∈ `FALLBACK_SUGGESTING_ACTIONS`?** Yes — `model-fallback.ts:276` includes both
`'stuck'` and `'reauth-needed'`.

**6. The tick's `stuck = 'all-maxed'` sites** — `tick.ts:1327-1334` (the `scopedWall` branch this
proposal cares about) and `tick.ts:1338-1366` (the final genuinely-stuck branch):

```
1327	  if (scopedWall && best === null) {
1328	    const wallDesc = scWorst !== null ? `${scWorst.model}=${Math.round(scWorst.percent)}%` : 'a model window'
1329	    decide(
1330	      deps,
1331	      `auto: live ${liveEmail ?? '(live)'} ${liveDesc} — model-scoped wall only (${wallDesc}) and no alternate has headroom on that model; staying put. Rotation cannot recover a model window that is spent everywhere — the model-fallback lane (/model switch) is the remedy.`,
1332	    )
1333	    if (out) out.stuck = 'all-maxed'
1334	    return false
1335	  }
```

## NEW

Three hunks, one new reader (reused, not a new module), one new import each in the caller module.

**Hunk 1 — `lib/oauth-rotator/tick-status.ts`, add a `stuck` reader beside `readTickStatus` /
`readTickWindows` (insert after `readTickWindows`, i.e. after current line 205):**

```ts
/**
 * The last tick's `stuck` reason, or null when absent, unstuck, or STALE. Same staleness
 * discipline as `readTickWindows` — a stuck signature from a stale stamp could be describing a
 * fleet state that already moved on (most concretely: a since-succeeded rotation), so it must
 * not outlive the window the tick's own decision covers.
 */
export function readTickStuck(opts?: { now?: () => number }): StuckReason | null {
  let data: unknown
  try {
    data = JSON.parse(fs.readFileSync(tickStatusPath(), 'utf8'))
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const d = data as { at?: unknown; stuck?: unknown }
  if (typeof d.at !== 'string') return null
  const ts = Date.parse(d.at)
  if (Number.isNaN(ts)) return null
  const nowMs = opts?.now ? opts.now() * 1000 : Date.now()
  if ((nowMs - ts) / 1000 > MAX_AGE_S) return null
  return typeof d.stuck === 'string' && VALID_STUCK.has(d.stuck) ? (d.stuck as StuckReason) : null
}
```

WHY: mirrors `readTickWindows`'s exact read+staleness pattern (already duplicated once between
`readTickStatus`/`readTickWindows` in this file, so a third copy follows the file's own
convention rather than introducing a new abstraction for two call sites). Reusing `VALID_STUCK`
means a value that would be dropped on WRITE is also refused on READ — same discipline
`readTickWindows`'s `windowsFor` already applies via `pct()`.

**Hunk 2 — `lib/fleet-liveness-watchdog.ts`, imports (line 38):**

```diff
-import { readTickWindows } from '@/lib/oauth-rotator/tick-status'
+import { readTickWindows, readTickStatus, readTickStuck } from '@/lib/oauth-rotator/tick-status'
```

and add, near the other `model-fallback*` imports (after the existing block at lines 40-44):

```diff
+import { stuckSuggestsModelFallback } from '@/lib/oauth-rotator/model-fallback'
```

WHY: both are existing exports; no new module, no new dependency edge beyond one already-adjacent
file (`model-fallback.ts` is already imported for `runModelFallbackSweep`'s sibling module
`model-fallback-sweep.ts` and for `defaultModelFallbackDeps`/`collectFallbackCandidates` from
`model-fallback-deps.ts`).

**Hunk 3 — `lib/fleet-liveness-watchdog.ts:348`, gate condition:**

```diff
-        if (windows?.scopedModel != null && windows.scopedPct != null) {
+        const tickConfirmsNoFableSafeAlternate = stuckSuggestsModelFallback(
+          readTickStatus() ?? 'ok',
+          readTickStuck() ?? undefined,
+        )
+        if (windows?.scopedModel != null && windows.scopedPct != null && tickConfirmsNoFableSafeAlternate) {
```

WHY: `windows` alone answers "is the LIVE account's own scoped window spent" but says nothing
about whether the tick that produced that snapshot already rotated onto a Fable-safe alternate
(the snapshot is taken BEFORE that decision and persisted unconditionally, `tick.ts:1024-1032`,
`server-tick.ts:227`). `stuckSuggestsModelFallback` reads the SAME stamp's `nextAction`/`stuck`,
which the tick sets AFTER the rotation decision — so it is the one available signal that reflects
"did this tick conclude no alternate had Fable headroom" rather than merely "was the live account
spent when this tick started." `?? 'ok'` / `?? undefined` are the SAFE defaults: absent/stale
readings fail toward NOT running the sweep, matching `readTickWindows`'s own fail-toward-silence
behaviour on the same staleness boundary (and the two reads share the underlying stamp's `at`, so
in practice they go stale together — `windows` cannot be fresh while `readTickStatus` reads null
for a reason other than a malformed/dropped `nextAction`, which `writeTickStatus` never produces
without ALSO omitting `windows`).

## TEST

Existing coverage `tests/unit/fleet-model-fallback-leg.test.ts` writes its fixture stamp via
`putWindows()` (line 34-38), which currently hardcodes `nextAction: 'stuck'` and omits `stuck`
entirely — every positive ("switches an agent…") test in that file would break under Hunk 3 as-is,
because `stuckSuggestsModelFallback('stuck', undefined)` is `false` (stuck ≠ `'all-maxed'`). The
minimal, zero-other-call-site-touching fix is to give `putWindows` a second, defaulted parameter:

```diff
-function putWindows(windows: unknown) {
+function putWindows(windows: unknown, stuck: string = 'all-maxed') {
   const f = statePath('oauth-rotator-tick-status.json')
   fs.mkdirSync(path.dirname(f), { recursive: true })
-  fs.writeFileSync(f, JSON.stringify({ nextAction: 'stuck', at: new Date().toISOString(), windows }))
+  fs.writeFileSync(f, JSON.stringify({ nextAction: 'stuck', at: new Date().toISOString(), stuck, windows }))
 }
```

Every existing call site (`putWindows(EXHAUSTED)`, `putWindows({ ...EXHAUSTED, sevenDayPct: 99 })`,
`putWindows(undefined)`) keeps passing `stuck: 'all-maxed'` automatically, so those tests need no
other edit. The hand-built STALE-stamp test (lines 92-101) already omits `stuck` and still passes
unchanged: staleness makes `readTickStatus()`/`readTickStuck()` both return null regardless, and
`stuckSuggestsModelFallback('ok', undefined)` is `false`, matching that test's existing
`sendKeys not toHaveBeenCalled()` expectation.

**New test** (reddens if Hunk 3 is removed — i.e. if the gate falls back to `windows`-only):

```ts
it('does NOT switch when the tick already rotated onto a Fable-safe alternate this same tick', async () => {
  // windows here is the PRE-rotation snapshot the tick published before deciding — exactly what
  // `tick.ts:1024-1032` writes even on a tick that goes on to rotate successfully. nextAction
  // 'rotating' (not 'stuck'/'reauth-needed') is the one fact that distinguishes this from a
  // genuine wall, and only the new gate reads it.
  const f = statePath('oauth-rotator-tick-status.json')
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify({
    nextAction: 'rotating',
    at: new Date().toISOString(),
    windows: EXHAUSTED,
  }))
  await tick({ modelFallbackEnabled: true })
  expect(sendKeys).not.toHaveBeenCalled()
})
```

**Named neuter:** revert Hunk 3's condition to `if (windows?.scopedModel != null && windows.scopedPct
!= null) {` (drop the `&& tickConfirmsNoFableSafeAlternate` clause, or equivalently delete Hunk 3
and its two `stuckSuggestsModelFallback`/`readTickStuck`/`readTickStatus` lines). Predicted: this
one new test REDS (3 keystrokes fired: `['Escape', '/model opus', 'Enter']`, same as the
"switches an agent when explicitly enabled" test) while every other test in the file (including
that "switches an agent" test) stays GREEN — because it is the only one whose fixture carries
`nextAction: 'rotating'` rather than the `putWindows` default of `'stuck'`/`stuck: 'all-maxed'`.
That green/red split is what proves the new clause, not the fixture change, is load-bearing.

## POLICY-QUESTIONS

From `design/tasks/TRDD-20260806_150340+0200-DPPYVLVH-arm-the-model-fallback-and-rule-on-rotation-policy.md`:

**Question 1** (line 89 area, `### 1. `isSafeAlternate` disqualifies an account maxed on a
model-scoped window`), verbatim:

> `lib/oauth-rotator/tick.ts:349` — `bfh < SAFE_5H && bsd < SAFE_7D && (scoped === null || scoped <
> SAFE_SCOPED)`. So an account at 5h 42% / 7d 60% with Fable 98% is refused as a rotation TARGET
> for the ~123 h until Fable resets, though it serves every non-Fable request perfectly.
>
> **This is the original defect behind the manual rotation of 2026-08-06.** The fallback makes the
> symptom survivable; it leaves the cause in place.
>
> It is a USER decision because it is a behavioural change to credential rotation AND the
> janitor's `rotator.py` implements the same policy — a fix must land coherently in both, or the
> two subsystems disagree about which account is usable, which is worse than either policy alone.

Followed by an appended `⚠ SUPERSEDED — IMPLEMENTED 2026-08-06` block: the `scopedOnly` mechanism
this draft's SCOPED-ONLY-ROTATION section analyzes above (commits `17e129d6`/`9f86dca8`/`dea7c2ce`)
IS the ruling on Question 1 — already shipped and, per the analysis above, correct.

**Question 2** (`### 2. A dead-refresh LIVE account can never produce reauth-needed`), verbatim:

> `nextAction` derives it solely from `surveyAlternates()`, which **skips the live account** —
> `tick.ts:142` documents this ("a LIVE credential that is expiring is invisible to it"). So a
> live account with `refresh_failures: 3` falls through to `stuck: all-maxed`, which tells a
> reader to *wait for a window* when the actual remedy is *re-login*. Two opposite instructions.

Marked "RATIONALE NOW READ" but still explicitly left **"the USER's to rule on"** in the card body
(no `## Approval log` line rules on Question 2 specifically — the two log entries at line 263+ and
271+ approve ARMING the flag, not Question 2's behavioural change).

**`## Approval log`** (line 263+), verbatim:

> - 2026-08-06T15:03:40+0200 — Authored as a proposal at `min-approval-requirement: user`. Not
>   self-mandated: an agent cannot approve its own arming of a fleet actuator, and the two policy
>   questions change credential-rotation behaviour shared with another repo.
> - 2026-08-15T21:39:56+0200 — APPROVED by USER (min-approval-requirement: user) — the ARMING
>   half. First-hand in-session AskUserQuestion answer: **"Arm it now (Recommended)"** …

Question 1 is resolved (superseded block, shipped). Question 2 has NO approval entry — it remains
open, unrelated to this gate change.

**Live observation** (line 283+, `## Live observation 2026-08-16T00:50`), verbatim key facts:

> **The wall is real, right now.** `~/.aimaestro/oauth-rotator-tick-status.json` reads
> `stuck: "all-maxed"`, `scopedModel: "Fable"`, `scopedPct: 100`, with `fiveHourPct: 83` and
> `sevenDayPct: 85` — a textbook scoped-only wall, i.e. precisely the case
> `stuckSuggestsModelFallback` keys on. … **And the lane is blind, exactly as this card
> predicted.** The watchdog beats every 5 min and logs `[FleetLiveness] model-fallback could not
> read 10 pane(s)` … **Still NOT verified, and must not be recorded otherwise.** No switch was
> attempted, so there is no `confirmed=true` and no pane flip.

**Does this gate answer either question?** It answers NEITHER directly — it does not touch
`isSafeAlternate`/`scopedOnly` (Question 1, already resolved) nor `surveyAlternates`' live-account
skip (Question 2, still open). It DOES close the specific gap this draft's title targets (rotation
losing priority to a model switch), which the live observation above independently corroborates
was never exercised (the observed wall never reached a same-tick successful rotation to compare
against, since none existed that night — "no alternate is healthy" per the rotator log quoted in
the observation).

## RISKS

**Strongest reason NOT to make this change:** the two reads (`readTickWindows()` at line 346 and
the new `readTickStatus()`/`readTickStuck()` calls) are three SEPARATE `fs.readFileSync` calls
against the same file, not one atomic read. Between them the oauth-rotator tick (running on its
own ~60 s timer, `server-tick.ts:311`) could rewrite the stamp — e.g. `windows` read from an OLD
stamp (stale-but-exhausted) while `readTickStatus`/`readTickStuck` are read a few milliseconds
later from a BRAND-NEW stamp already reflecting a fresh, unrelated `'ok'`/`'rotating'` tick. Worst
case this only makes the gate MORE conservative (mismatched reads bias toward `'ok'`/undefined,
which is the fail-toward-no-sweep direction, per the `?? 'ok'` / `?? undefined` defaults chosen
above) — but it is a real, if narrow, TOCTOU window that a single combined reader (returning
`{nextAction, stuck, windows}` from one `readFileSync`) would close. Not fixed here to keep the
diff to reused exports only, per the task's constraint; flagged as the honest cost of that choice.

**Most likely way this is wrong:** the assumption that `windows`-present implies `nextAction`
fresh-and-present (used to justify `?? 'ok'` as a safe rather than a lossy default) rests on
`writeTickStatus` never persisting `windows` without `nextAction` — true by construction today
(`tick-status.ts:128-147`: the function returns early if `na` is invalid, before `windows` is even
computed) — but that invariant is NOT itself tested or enforced by a type, so a future edit to
`writeTickStatus` could silently break the assumption this draft's default relies on. A defensive
belt-and-suspenders would be to log (not fire) when `windows` is present but `nextAction`/`stuck`
reads null, so a violation of that invariant is visible rather than merely swallowed into "no
sweep this tick."
