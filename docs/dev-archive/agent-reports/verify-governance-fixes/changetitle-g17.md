# Verification — Fix #5: ChangeTitle Gate-17 R9.13 enforcement

- **Fix:** ChangeTitle Gate 17 must enforce R9.13 (no titled-but-role-less agent)
- **Commit:** `98cdd3bd` — `fix(governance): ChangeTitle G17 enforces R9.13 on role-less agents (TRDD-51ed3b0b)`
- **TRDD:** `design/tasks/TRDD-20260621_012353+0200-51ed3b0b-changetitle-g17-r913-roleless.md`
- **Files:** `services/element-management-service.ts` (G17 `enforceRoleOrHibernate` closure + two branches), `tests/services/element-management-assistant-title.test.ts` (new case + mock fix), `docs/API-CHANGES.md` §10
- **Reviewer mode:** adversarial, read-only

## Verdict: **ISSUE**
## Worst severity: **MAJOR**

The fix is correct, non-recursive, and well-tested **for the two exit paths it
touches** — but it leaves the *identical* silent-role-loss bug live in two
sibling branches of the very same gate. The fix is INCOMPLETE.

---

## Findings

### MAJOR — `services/element-management-service.ts:2834-2839` and `:2843-2846` — two sibling zero-active paths in G17 still silently leave an agent role-less (the exact bug being fixed)

The fix added `enforceRoleOrHibernate()` to two of G17's four "could-end-at-0-active"
exits:
- `targetPluginName && activeRolePlugins.length === 0` (line 2850-2852) — fixed.
- `existsSync(localSettings) === false && targetPluginName` (line 2856-2858) — fixed.

It did **not** add it to the other two, both of which uninstall the existing
plugins and then reinstall `targetPluginName` with a swallowed error:

```ts
// line 2834 — >1 active role-plugins
if (activeRolePlugins.length > 1) {
  ops.push(`G17: WARN — ${activeRolePlugins.length} role-plugins active ...`)
  await uninstallAllRolePlugins(g17Dir)
  if (targetPluginName) {
    await installPluginLocally(targetPluginName, g17Dir, targetMarketplace).catch(() => {})  // <-- swallow
  }
  // chain ENDS — no re-scan, no enforceRoleOrHibernate, no ops.push
} else if (targetPluginName && activeRolePlugins.length === 1) {
  if (activeName !== targetPluginName) {            // line 2843 — MISMATCH
    await uninstallAllRolePlugins(g17Dir)
    await installPluginLocally(targetPluginName, g17Dir, targetMarketplace).catch(() => {})  // <-- swallow
    // chain ENDS — no re-scan, no recovery
  } ...
}
```

If the reinstall throws (the precise scenario the fix exists for — "G16 only
WARNs on a failed install, so a failure silently slips past here"), the agent
now has **0** active role-plugins, the if/else chain falls through with no
further check, and ChangeTitle returns `success:true`. Worse than the fixed
path: G17 has just *uninstalled* the previously-present plugin(s), so a transient
CLI hiccup turns a role-bearing agent into a role-less one and reports success.

I confirmed nothing downstream catches it: G18 (broadcast), G19 (restart),
G20-22 follow G17 and none re-verify role-plugin presence (G22 verifies the
*title* in registry, not the plugin). So R9.13 is violated silently on these two
paths — the same class of violation the commit's own header describes.

These two branches predate this commit, but the commit's stated goal is "Gate 17
now enforces R9.13" and its in-code comment specifically reasons about the
swallowed-install hole; leaving the identical swallow uncovered two lines above
makes the enforcement claim true for only 2 of the 4 zero-active exits.

**Recommendation:** replace the per-branch recovery with a single post-block
re-scan, covering all four exits with zero duplication:

```ts
// after the whole if (existsSync(...)) { ... } else if ... else block:
if (targetPluginName) {
  const finalSettings = await loadJsonSafe(localSettings) as Record<string, Record<string, unknown>>
  const finalEp = (finalSettings.enabledPlugins || {}) as Record<string, boolean>
  const finalActive = Object.keys(finalEp).filter(k => Object.values(TITLE_PLUGIN_MAP).includes(k.split('@')[0]))
  if (finalActive.length === 0) await enforceRoleOrHibernate()
}
```

This also subsumes the two branches the fix already covers and is the natural
home for the shared-helper consolidation the TRDD defers.

### NIT — `tests/services/element-management-assistant-title.test.ts:184-209, 310-340` — only the no-settings branch is exercised; "both branches" is half-tested

The commit/TRDD claim both branches are covered. The test mocks `fs.existsSync`
to **always** return `false` (line 196), so `existsSync(localSettings)` is never
true and only the `else if (targetPluginName)` (no-settings) branch is driven.
The `existsSync && activeRolePlugins.length === 0` branch is covered only by
"they call the identical closure" reasoning, not by an actual test. Behaviorally
equivalent, so not a correctness bug — but a stronger test would seed a
settings.local.json with zero role-plugin keys to hit the second entry point
directly. (And, with the MAJOR remediation above, add cases for the >1 and
MISMATCH reinstall-fail exits.)

---

## What I checked (and what passed)

I traced the full ChangeTitle gate sequence (`services/element-management-service.ts`
~1944-2867) and the PG04 recovery it mirrors (~1103-1201), read `installPluginLocally`
(1343), `loadJsonSafe` (233), `tryEmitLedgerOp` (60), the `targetPluginName`
derivation (2617-2670), and the G1 `effectiveTitle` normalization (1962). I ran
the targeted test file (`npx vitest run`) — 10/10 pass.

- **Correctness (fixed paths):** CONFIRMED. The recovery retries `installPluginLocally`
  once, re-scans via `loadJsonSafe`, and on still-0-active sets `roleMissing=true`,
  hibernates (system-owner ctx), and emits the `hibernate_role_missing` ledger op,
  while the title change still reports `success:true`. Exactly the TRDD claim.
- **Recursion safety:** CONFIRMED. The recovery calls the *module-local*
  `installPluginLocally` (line 1343 — there is no import of that name from
  role-plugin-service), never `ChangeTitle`. `hibernateAgent`
  (`agents-core-service.ts`) and `tryEmitLedgerOp` contain no `ChangeTitle`/
  `ChangePlugin` call, so PG04→ChangeTitle→G17→(installPluginLocally) cannot loop.
  The retry is a bounded single attempt.
- **none-title not falsely flagged:** CONFIRMED. `effectiveTitle` is never falsy
  for a real title (`null→'autonomous'` at G1, empty string rejected by
  VALID_TITLES). Every valid title resolves `targetPluginName` or HARD REJECTs at
  G3 (2050) / G15 (2666) **before** G17. The recovery's `if (!targetPluginName)
  return` is correct dead-defense and never fires for a persisted agent.
- **Edge / error paths:** CONFIRMED robust. The retry install is `.catch(()=>{})`;
  the whole closure is in try/catch (WARN, never throws). Crucially `updateAgent({
  roleMissing:true})` runs *before* `hibernateAgent`, so roleMissing persists even
  when hibernate fails — verified empirically: in the test run `hibernateAgent`
  threw (`Cannot read properties of undefined (reading 'cancel')` — a test-mock
  artifact, `caps.cli` unmodeled), the error was caught, and the `roleMissing`
  assertion still held.
- **Tests are real:** CONFIRMED. The new case drives ChangeTitle WITHOUT
  `skipPluginSync` (so G16/G17 actually run), asserts `success`, asserts
  `updateAgent('…', {roleMissing:true})`, asserts a G17 R9.13 op exists and the
  false "consistent (0 role-plugin)" op does not. It does not mock the unit under
  test (the `role-plugin-service.installPluginLocally` mock is inert here — the
  real module-local one is called). The mock fix `rolePlugins:true` is accurate and
  required to reach the plugin gates.

## Summary

The fix correctly, robustly, and non-recursively closes the titled-but-role-less
R9.13 hole on the two G17 exit paths it targets (0-active-with-settings and
no-settings-with-targetPlugin), with an honest test and correct write-ordering
that survives a hibernate failure. However, it is **incomplete**: the identical
silent-role-loss bug — uninstall-then-reinstall with a swallowed `.catch(()=>{})`
and no follow-up re-scan — remains live in G17's `activeRolePlugins.length > 1`
(line 2834-2839) and `length === 1` MISMATCH (line 2843-2846) branches, where a
transient reinstall failure leaves the agent with 0 role-plugins while the
pipeline reports `success:true`, and no downstream gate catches it. A single
post-block re-scan calling `enforceRoleOrHibernate()` would cover all four exits.
Verdict: ISSUE / MAJOR.
