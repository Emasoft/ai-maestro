# Verification: kanban TRDD-v2 field forwarding (Next.js POST tasks route)

- **Fix name:** kanban-trddv2-fields
- **Commit:** `5512e9cb` — `fix(kanban): forward TRDD-v2 task fields in the Next.js POST tasks route (TRDD-67f8b9bd)`
- **TRDD:** `design/tasks/TRDD-20260621_003352+0200-67f8b9bd-kanban-trddv2-fields-next-route.md`
- **Files in scope:** `app/api/teams/[id]/tasks/route.ts` (fix), `services/headless-router.ts` (mirror, reference), `services/teams-service.ts` (`CreateTaskParams` + `createTeamTask`, downstream), `lib/github-project.ts` (`createTask` + `trddMetadataLabels`, persistence)

## Verdict: CONFIRMED

## Worst severity: NONE

## Findings

None. The fix is correct, complete relative to its scope, edge-safe, and the regression test genuinely asserts the corrected behavior.

### Verified facts (each independently confirmed by reading source, not by trusting the diff)

1. **CORRECTNESS — the route now spreads the 8 fields.** `route.ts:127-134` adds exactly `severity, effort, parentTask, npt, eht, supersedes, relevantRules, releaseVia`, each guarded `body.X !== undefined`. These match the claim verbatim.

2. **COMPLETENESS — downstream chain carries all 8 end-to-end.**
   - `CreateTaskParams` (`teams-service.ts:114`) declares exactly those 8 (and NOT the 6 follow-ups).
   - `createTeamTask` (`teams-service.ts:1054-1072`) explicitly forwards all 8 into `ghProject.createTask(...)`.
   - `ghProject.createTask` (`github-project.ts:700-723`) accepts all 8, pushes them via `trddMetadataLabels(data)` at line 740, and includes them in the returned Task (825-832).
   - `trddMetadataLabels` (`github-project.ts:53-61`) emits a label for every one of the 8 (incl. the array fields npt/eht/supersedes/relevantRules), and `mapProjectItemToTask` (530-537) parses them back. Genuine round-trip — nothing re-dropped at the GitHub layer.

3. **FULL == headless parity (the core claim).** Field-set diff of the Next route's `safeParams` vs the headless mirror's `safeParams` is **IDENTICAL** (same 13 base + 8 TRDD-v2 fields). The only intentional difference is the Zod-typed `body.*` (no `String()` cast) vs headless's untyped JSON (cast) — correct, since the Next route's input is already enum/array-typed by `CreateTaskSchema`.

4. **EDGE CASES.**
   - All spreads use `!== undefined`, so `priority: 0`, `blockedBy: []`, and `assigneeAgentId: null` all forward correctly (the route already relied on this pattern). `null` for `assigneeAgentId` is type-legal (`CreateTaskParams.assigneeAgentId?: string | null`).
   - Absent fields are omitted, not injected as `undefined` — verified by the negative test and by the conditional-spread idiom.
   - Malformed payloads are rejected by `CreateTaskSchema.safeParse` → 400 before any spread; the `.strict()` schema also rejects unknown keys, so no arbitrary data reaches `createTeamTask`.
   - JSON parse failure → 400 (`route.ts:91-93`). Service errors propagate via `result.status`/`result.error` (147-150).

5. **SECURITY.** No new bypass. The `safeParams: CreateTaskParams` whitelist is unchanged in spirit (explicit allowlist, not a blind spread of `body`), and `.strict()` rejects extras. Auth/`authContext` forwarding (`buildAuthContext(auth)`) is untouched. No `String()`/cast loss of safety because Zod already validated/narrowed every forwarded field.

6. **CONSISTENCY.** The fix exactly mirrors the headless implementation pattern and the surrounding base-field spreads. The stale comment was replaced with an accurate one. `docs/API-CHANGES.md` §9 documents the behavior change. Commit touched ONLY `route.ts` + new test + TRDD + doc — no edit to teams-service/github-project (they were already wired).

7. **REGRESSIONS / TESTS.**
   - `tsc --noEmit`: clean for all relevant files (full run filtered — no errors in route/teams-service/github-project/test).
   - `tests/unit/api-team-tasks-trddv2-fields.test.ts`: 2/2 pass. It mocks `createTeamTask` to **capture** the params the route hands it — this is the correct unit boundary (it tests the route's forwarding, NOT the route itself; the route under test is the real imported `POST`). It is a genuine RED→GREEN test: against the unfixed route, `params` lacked `severity`/`npt`/etc., so `toMatchObject({severity:'HIGH', npt:[REF], ...})` would have failed. The negative test guards against `undefined` injection.
   - No conflicting test: `tests/services/teams-service.test.ts` has zero TRDD-v2 field assertions, so the fix cannot break a sibling expectation.
   - The 6 schema-validated-but-not-carried fields (`reviewResult, supersededBy, implementationCommits, lastTestResult, publishedVersion, liveSince`) are dropped in **both** FULL and headless (grep-confirmed: headless forwards none of them either) and are absent from `CreateTaskParams` — so forwarding them in the route WOULD break tsc. This is an accurately-documented uniform follow-up, NOT a re-introduced drift. Correctly out of scope.

## Summary

I traced the full create-task path in both modes and the downstream service+GitHub chain. The commit's claim is exact: the Next.js `POST /api/teams/[id]/tasks` route previously validated 14 TRDD-v2 fields via its Zod schema but spread none into the `CreateTaskParams` passed to `createTeamTask`, silently dropping classification/relationship/delivery metadata in FULL mode while headless kept it. The fix spreads the 8 fields that the entire downstream chain (`CreateTaskParams` → `createTeamTask` → `ghProject.createTask` → `trddMetadataLabels` round-trip) actually supports, making FULL and headless field-for-field identical (verified by set-diff). The remaining 6 schema-accepted fields are correctly left for a uniform follow-up because they are not yet in `CreateTaskParams` in either mode (forwarding them would break tsc). Edge cases (falsy/null/empty values, malformed bodies, unknown-key rejection via `.strict()`) are all handled by the unchanged conditional-spread + Zod pattern. tsc is clean and the RED-verified regression test (2/2) genuinely asserts the corrected forwarding without mocking the unit under test. No flaw found.
