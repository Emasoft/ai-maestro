# TRDD-DQ6XN2VP — loud registry read (R51.7 invariant prerequisite)

**Date:** 2026-09-25 · **Branch:** fix/pillar-cli-issues-165-167 · **No commits made** (per dispatch).

## What was asked

Card `design/tasks/TRDD-20260726_001712+0200-DQ6XN2VP-transactional-all-in-one.md`, open box at
line 1717 ("Each pipeline declares its R51.7 INVARIANTS"). The card's own analysis names the real
prerequisite: R51.7 needs a THREE-VALUED answer (valid / contradicted / unknown) and both available
readers are two-valued — `loadAgents` (lenient catch → `[]`) and `PluginAdapter.detectState`
(`{installed: boolean}`). Two workarounds were already tried and failed; deliverable is the
prerequisite itself, not the promotion.

## What was built

1. **`lib/json-io.ts`** — new `JsonArrayRead` type + `readJsonArray()` strict array reader,
   DERIVED from `readJson` (same one-parse contract; TRDD-CS25TA6W's one-implementation guarantee
   preserved — `one-json-io-implementation.test.ts` re-run green, 7/7).
2. **`lib/agent-registry.ts`** — new `loadAgentsLoud()` async export: `{ok:true, agents}` |
   `{ok:false, reason:'missing'|'unreadable', error?}`. Reads through `readJsonArray`; no cache
   touch, no migration, no behavior change to `loadAgents`. Import of `readJsonArray` added.
3. **`lib/client-plugin-adapters/types.ts`** — `PluginInstallState.unreadable?: string` optional
   field + why-comment. Type-level prerequisite only; no adapter changed.
4. **`tests/governance/registry-loud-read.test.ts`** (new) — 5 tests: valid / corrupt JSON /
   non-array object / missing file / differential neuter (lenient `[]` vs loud `ok:false` on the
   SAME corrupt fixture — the test that fails if the new reader is decorative).

## Deviations from dispatch, both load-bearing — flagged for the orchestrator

- **Test file location.** Dispatch said "in tests/governance/r51-7-invariants.test.ts". That file
  `vi.mock('@/lib/agent-registry')` wholesale (it pins the pipelines' invariants hooks against the
  SERVICE), so a unit test of the real reader there would assert the MOCK — the exact
  "mocking a guard to prove the guard" pattern the repo's lessons file calls out. New file
  `registry-loud-read.test.ts` instead, using the repo's established fake-home pattern
  (`r1-r2-team-registry.test.ts`): `os.homedir()` + `@/lib/ecosystem-constants` both mocked to
  mkdtemp'd dirs (the registry resolves `$HOME` through BOTH routes). It still lives in
  `tests/governance/` and is referenced from the r51-7 family by TRDD id.
- **`readJson` vs array shape.** Dispatch said "implemented via the existing `readJson` path".
  Literal reuse was WRONG: the registry file is a JSON ARRAY and `readJson` deliberately refuses
  arrays (its `data` type is `Record<string, unknown>`; returning one would be the type LIE the
  function's own comment rules out) — every VALID registry would have read as `unreadable`.
  `readJsonArray` is the array-shaped sibling inside json-io itself, so the strict-parse logic
  exists exactly once. This is the smallest change that gives a correct three-valued answer.

## Verification (all measured this session)

| Check | Command | Result |
|---|---|---|
| Typecheck | `bash scripts/with-node.sh npx tsc --noEmit` | exit 0, 0 lines |
| New test | `npx vitest run tests/governance/registry-loud-read.test.ts` | 5/5 passed |
| r51-7 suite unchanged | `npx vitest run tests/governance/r51-7-invariants.test.ts` | 4/4 passed |
| One-json-io guard | `npx vitest run tests/governance/one-json-io-implementation.test.ts` | 7/7 passed |

One fastedit merge defect caught by tsc and fixed in the same session: the tool's merge stripped
single quotes from string literals in the inserted `readJsonArray` (`'missing'` → `missing` etc.),
6 tsc errors; `loadAgentsLoud`'s separate insertion was byte-clean.

## Not done (per dispatch, deliberately)

- No pipeline invariant promoted — the promotion itself wants a USER ruling per the card. The
  ratchet stays at `MIN_WITH_INVARIANTS = 2`.
- No commits, no pushes, no branch changes. Working tree carries the 4 file changes.

## Review round (fork, 2026-09-25) — findings and dispositions

Substantive finding #2 ACCEPTED and addressed in place: the ok-path's `as Agent[]` cast means
`ok:true` is "parsed as an array", not "elements are agents" — an array of garbage would read
valid. NOT tightened in code (that is the USER ruling's call); instead the claim is scoped and
pinned: a SCOPE-PIN test asserts `["not-an-agent"]` reads ok:true verbatim, and the
`loadAgentsLoud` doc comment now states the scope and that a consuming invariant must treat
not-found-id as a CONTRADICTION, not unknown.

Commentary finding (no-cache claim unpinned) ACCEPTED: added a NO-CACHE-INTERACTION test — loud
read, then file rewrite, then `loadAgents()` must see the new content (a loud path that populated
`_cachedAgents` would fail it).

Rejected-as-is (reasoned): the suggestion that adapters must change before `unreadable?: string`
has value — the dispatch explicitly made this a type-level prerequisite; the field documents the
gap the promotion ruling must close, and no adapter change was authorized. TOCTOU mislabel
(ENOENT-after-exists reads 'unreadable' not 'missing') noted, pre-existing in `readJson` too,
three-valuedness survives — not fixed, no regression introduced.

## Final verification (all measured this session, after review fixes)

| Check | Command | Result |
|---|---|---|
| Typecheck | `bash scripts/with-node.sh npx tsc --noEmit` | exit 0, 0 lines |
| New test (7 tests now) | `npx vitest run tests/governance/registry-loud-read.test.ts` | 7/7 passed |
| r51-7 suite unchanged | `npx vitest run tests/governance/r51-7-invariants.test.ts` | 4/4 passed (11 total with new file) |
| One-json-io guard | `npx vitest run tests/governance/one-json-io-implementation.test.ts` | 7/7 passed (before review fixes; guard surface untouched by them) |

## Files touched (all under ~/ai-maestro)

- `lib/json-io.ts` (type + reader added)
- `lib/agent-registry.ts` (import + `loadAgentsLoud`)
- `lib/client-plugin-adapters/types.ts` (optional `unreadable?: string`)
- `tests/governance/registry-loud-read.test.ts` (new)
