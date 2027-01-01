# Adversarial Verification — build-blocker eslint fix

- **Fix:** Remove stale `eslint-disable` for the now-unloaded `@typescript-eslint/no-var-requires` rule that broke `next build`.
- **Commit(s):** `2de768a5` — `fix(build): remove stale eslint-disable that broke yarn build (TRDD-2ed177f4)`
- **TRDD:** `design/tasks/TRDD-20260621_020412+0200-2ed177f4-fix-eslint-build-blocker.md`
- **Files:** `lib/portfolio-check.ts`, `lib/portfolio-issue-guard.ts`
- **Reviewer mode:** Adversarial, read-only.

## Verdict: CONFIRMED

## Worst severity: NONE

---

## What the fix actually changes

The diff is **comment-only**. In each file, the single line
`// eslint-disable-next-line @typescript-eslint/no-var-requires` was replaced
with a 4-line explanatory comment. The `require('@/lib/agent-registry')` /
`require('@/lib/team-registry')` calls, the `loadAgents()`/`loadTeams()` casts,
the `.find(...)` lookups, the title/membership comparisons, and the fail-closed
`catch` blocks are **byte-identical** to before. A `git show --word-diff`
confirms the only `+`/`-` lines that are not the removed disable comment are the
new comment text itself — zero executable lines changed.

## Verification by dimension

1. **CORRECTNESS (logic vs TRDD claim).** The TRDD/commit claims the
   `@typescript-eslint/` prefix is unregistered under the active
   `next/core-web-vitals` config, so (a) an `eslint-disable` naming any rule
   under it is itself a build *error*, and (b) with the rule inactive the bare
   `require()` is no longer flagged. Both verified empirically: `npx next lint
   --no-cache` exits **0** with **zero** `Error:` lines and **zero** "rule not
   found" / `no-var-requires` / `no-require-imports` occurrences. The two
   portfolio files produce **no lint output at all** (no error, no warning) —
   the `require()` is genuinely not flagged. Claim holds.

2. **COMPLETENESS (fully fixed vs partial).** Complete for the build blocker.
   Both blocking errors (`portfolio-check.ts:63`, `portfolio-issue-guard.ts:109`)
   are resolved. I checked the whole repo for other `@typescript-eslint/*`
   disables: 13 remain, **all in `tests/`**. They do NOT break the build because
   `next build`/`next lint` only scopes the default app dirs — the captured lint
   run touched only `./app` and `./components` (and `lib`, which is in scope and
   is exactly why these two files broke while the test files never did). `tests/`
   is out of `next lint` scope (0 `tests/` lines in the lint output), so those 13
   are harmless to the build. Nothing further was required.

3. **EDGE CASES.** No code paths changed, so no new edge-case surface. The
   pre-existing fail-closed `try/catch` (`return false` / deny on any require or
   read error) in both functions is preserved verbatim — defence-in-depth
   posture intact.

4. **SECURITY.** No security impact. The functions are security-sensitive
   (`issuerStillValid` re-checks a demoted issuer's title; `isAgentInTeam` gates
   token minting) but the fix touches neither their logic nor their data flow.
   No bypass introduced, no assumption weakened, no false confidence. The
   `require()` targets resolve to real exports (`loadAgents` @
   `lib/agent-registry.ts:188`, `loadTeams` @ `lib/team-registry.ts:232`).

5. **CONSISTENCY.** Both files received the same comment treatment; the
   explanatory comment matches the codebase's existing style for the lazy-require
   circular-import pattern. The autopsy in the TRDD correctly identifies the root
   cause (inline disable coupled to the active plugin set; dependency drift) and
   records the right guardrail (run `yarn build`, not just `tsc`, after dep
   updates / in CI — it is the only gate that exercises `next lint`).

6. **REGRESSIONS.** None possible from a comment-only change. tsc and the unit
   suite are unaffected by definition; the prompt confirms 1866/0 unit + a green
   `yarn build`, and I independently re-confirmed `next lint` is clean.

7. **TESTS.** No test needed or expected — this is a lint-comment fix on a build
   gate, not a behavioral change. The authoritative test IS `yarn build`/`next
   lint`, which the TRDD specifies (`test-requirements: [lint, typecheck]`) and
   which I re-ran and confirmed clean. No mock-the-thing-under-test concern
   applies.

## Summary

I read the TRDD and the full `2de768a5` diff, then word-diffed both files to
confirm the change is purely comment text (no executable line altered). I
inspected the eslint config (`.eslintrc.json` → `next/core-web-vitals`) and the
`next.config`, confirmed `@typescript-eslint/eslint-plugin` is present in
node_modules yet its rule prefix does not resolve in this config, and ran `npx
next lint --no-cache` myself: it exits 0 with only warnings, zero errors, zero
"rule not found" occurrences, and zero output against the two portfolio files —
proving both that the stale disable no longer errors and that the bare
`require()` is not flagged. I checked completeness by grepping for every other
`@typescript-eslint/*` disable (13, all in `tests/`, which `next lint` does not
scope, so they cannot break the build) and verified the `require()` targets
(`loadAgents`, `loadTeams`) are genuine exports so runtime behavior is unchanged.
The fix is correct, complete for the build blocker, security-neutral, and
regression-free. Clean fix.
