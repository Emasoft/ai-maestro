# Test Report — Extended Task Model encode/decode round-trip (TRDD-95d23f3b)

**Date:** 2026-06-21 19:32 +0200
**Test file:** `tests/unit/github-project-task-model.test.ts`
**Source under test:** `lib/github-project.ts`
**Result:** 14/14 passing. tsc clean (no type errors in the test file).

## Function analysis

| Function | Kind | Lines | External deps | Notes |
|---|---|---|---|---|
| `trddMetadataLabels(data)` | pure | ~18 | none | encodes TRDD-v2 fields → prefixed labels; arrays = one label/element; `impl-commit:` short-SHA'd to 12 chars |
| `consumeTrddMetadataLabel(label, acc)` | pure | ~36 | none | decodes ONE label, mutates `ParsedTrddMetadata` acc, returns boolean (true iff TRDD label) |
| `splitBodyAttachments(body)` | pure | ~14 | none | regex-parses `## Attachments` section → `{prose, attachments}` |
| `buildBodyWithAttachments(prose, atts)` | pure | ~7 | none | inverse of split |

All four are PURE — no `gh`/`spawnSync`, no network, no filesystem. Per the project rule against mocked behaviours, the suite uses ZERO mocks and only real assertions.

## Tests written (14, exactly as specified)

1. `trddMetadataLabels` emits `severity:`/`effort:`/`release-via:`.
2. one `npt:`/`eht:`/`supersedes:`/`rule:`/`superseded-by:` label PER array element (with per-prefix counts; verifies `superseded-by:` does not collide with `supersedes:`).
3. emits `review:`/`last-test:`/`published-version:`/`live-since:`/`due:`.
4. `impl-commit:` short-SHA'd to ≤12 chars — 40-char sha in, label == `impl-commit:` + first 12 chars, whole label ≤50.
5. omits labels for unset fields (empty input → `[]`; no bare-prefix garbage).
6. `consumeTrddMetadataLabel` returns false for `type:bug`, acc untouched.
7. FULL round-trip — every field set → labels → decode into fresh acc → equal (impl-commit compared at 12-char prefix).
8. accumulates multiple `npt:`/`eht:` into arrays.
9. `splitBodyAttachments` parses `- [name](url)` → `{url,name}`.
10. parses bare `- https://…` → `{url}`, name undefined.
11. returns prose with `## Attachments` stripped.
12. `buildBodyWithAttachments` + `splitBodyAttachments` round-trip.
13. `buildBodyWithAttachments` with no attachments returns prose unchanged (both `undefined` and `[]`).
14. `splitBodyAttachments` on a body with NO `## Attachments` → `attachments: []` and `prose === body`.

## Implementation notes / honest caveats

- **`relevantRules` uses the `rule:` prefix** (not `relevant-rule:`) — confirmed against source line 71 / decode line 157. Test 2 asserts the actual `rule:` prefix.
- **`parentTask` is single-valued** (prefix `parent:`); the per-element-array assertions in test 2 cover only the genuinely-array fields (npt/eht/supersedes/rule/superseded-by). `parentTask` round-trips in test 7.
- **`impl-commit` is intentionally lossy** (`sha.slice(0,12)`). Round-trip equality is therefore asserted at the 12-char prefix, matching the source contract (keeps `impl-commit:<sha>` under GitHub's 50-char label cap).
- **Name-less attachment round-trip:** `buildBodyWithAttachments` renders a name-less attachment as `- [url](url)`, so after a round-trip its `name === url`. Test 12 asserts this real behaviour rather than expecting `name` to stay undefined — documenting the (lossy-for-name-less) round-trip honestly.

## Effective coverage

All code paths of the four pure functions are exercised with realistic data: every label-emission branch, the unset-field omission branch, the non-TRDD (`return false`) branch, array accumulation, the named-link / bare-URL / no-section attachment branches, and prose stripping. Round-trip tests (7, 12) catch any encode/decode drift end-to-end.

## Run command

```
PATH="/opt/homebrew/opt/node@22/bin:$PATH" yarn test tests/unit/github-project-task-model.test.ts
```

Output: `Test Files 1 passed (1) / Tests 14 passed (14)`.
