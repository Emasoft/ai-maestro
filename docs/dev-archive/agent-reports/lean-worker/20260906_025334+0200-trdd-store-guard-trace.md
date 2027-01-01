VERDICT: PARTIAL

## Scope
Question: does `trddgrep` (the CLI) run the frontmatter edit guard `validateTrddFieldEdits` (lib/trdd-edit-guard.ts:111) on its write verbs?

## Call chain: `trddgrep set` → `setTrddField`

- `scripts/trddgrep.mjs:128-129` — `case 'set'` imports and calls `setTrddField` from `lib/trdd-store.ts`.
- `lib/trdd-store.ts:927` — `export function setTrddField(...)`.
- `setTrddField` does **NOT** call `validateTrddFieldEdits`. It calls a *different* predicate:
  `lib/trdd-store.ts:972`:
  ```
  const violations = introducedViolations(
    candidateFrontmatter(before.split('\n')),
    candidateFrontmatter(content.split('\n')),
    trdd.zone,
  )
  if (violations.length) {
    return { ok: false, status: 409, error: `refusing the set — it would introduce: ${violations.join('; ')}` }
  }
  ```
- `introducedViolations` and `candidateFrontmatter` are imported at `lib/trdd-store.ts:30`:
  `import { candidateFrontmatter, introducedViolations } from './pillar/trdd-candidate'`.
- `introducedViolations` (lib/pillar/trdd-candidate.ts:132) is built on `validateTrddCandidate`
  (lib/pillar/trdd-candidate.ts:58), a DIFFERENT function, in a DIFFERENT file, than
  `validateTrddFieldEdits` (lib/trdd-edit-guard.ts:111). The two predicates are not calls into
  one another — there is no import of `validateTrddCandidate`/`trdd-candidate.ts` inside
  `lib/trdd-edit-guard.ts`, and no import of `validateTrddFieldEdits`/`trdd-edit-guard.ts` inside
  `lib/pillar/trdd-candidate.ts` (checked via grep on both files — zero cross-references).
- `setTrddField`'s own comment (lib/trdd-store.ts:930-940, paraphrased) claims:
  "THE SAME GATE, on the same bytes, inside the same lock. A setter that skipped it would be a
  second write path with a second (absent) predicate." This comment is **misleading**: the gate
  it runs is not literally the same function as `editTrdd`'s (`validateTrddFieldEdits`); it is a
  parallel implementation (`introducedViolations`/`validateTrddCandidate`) that happens to police
  an overlapping but not identical set of fields (the comment itself later lists exactly what it
  covers: column, a pipeline value in `status:`, trdd-id shape, colon-in-title, the three ISO date
  fields, and `min-approval-requirement` — a narrower, explicitly-enumerated set).

So `set` IS gated — just not by `validateTrddFieldEdits`, by a sibling predicate that covers a
documented subset of the same concerns.

## Call chain: `trddgrep append` → `appendTrddSection`

- `scripts/trddgrep.mjs:160-161` — `case 'append'` imports and calls `appendTrddSection` from
  `lib/trdd-store.ts`.
- `lib/trdd-store.ts:998` — `export function appendTrddSection(...)`.
- Its own doc comment (lib/trdd-store.ts:995-997, quoted verbatim):
  "Body-only by construction: it never touches frontmatter, so the candidate gate has nothing to
  judge and is not run — a gate that 'passed' every body edit would be decoration, and claiming
  one would be worse than having none."
- Confirmed by grep: neither `validateTrddFieldEdits` nor `introducedViolations`/
  `validateTrddCandidate` appears anywhere in the `appendTrddSection` body
  (lib/trdd-store.ts:998-1039, per `grep -n` against that byte range — zero hits for either name).
  `appendTrddSection` runs its own narrower checks (heading shape, one-line-only text) but no
  frontmatter validation at all — by explicit design, since it never edits frontmatter.

## Every call site of `validateTrddFieldEdits` in the repo

`grep -rn "validateTrddFieldEdits" lib scripts app` returns exactly:
- `lib/trdd-store.ts:28` — the import
- `lib/trdd-store.ts:409` — the ONE call site, inside `editTrdd`
- `lib/trdd-edit-guard.ts:111` — the definition

`editTrdd` itself has exactly one caller in the whole repo:
- `app/api/trdd/[id]/route.ts:6` (import) and `:88` (call) — the Next.js API route.

`grep -n "editTrdd" scripts/trddgrep.mjs` returns **no hits**. The CLI never calls `editTrdd`,
and therefore never calls `validateTrddFieldEdits`, through any verb.

## Accuracy of the two comments (trdd-doctor.ts:51, trdd-vocabulary.ts:6)

Both comments state (near-verbatim): "the new write-time gate (`lib/trdd-edit-guard.ts`) is called
FROM `trdd-store.ts::editTrdd`". This statement is **narrowly accurate** — it names exactly one
call site and does not claim the gate runs anywhere else. Verified: `validateTrddFieldEdits` has
no other callers (see grep above), so the comment does not overstate its reach.

However, the comment's accuracy does **NOT** extend to imply CLI coverage. Read literally, the
comment says nothing about `trddgrep`/the CLI at all — it is about breaking an import cycle
(store → guard → graph/doctor → store), not about which write paths are gated. A reader who
infers "the CLI runs this guard because trdd-store.ts::editTrdd does, and the CLI calls into
trdd-store.ts" would be WRONG: the CLI calls `setTrddField`/`appendTrddSection`/`createTrdd`
(via `validateTrddCandidate`, per `scripts/trddgrep.mjs:991` and `:1065` for the `new` verb),
never `editTrdd`. The two write-time predicates (`validateTrddFieldEdits` for the API route;
`validateTrddCandidate`/`introducedViolations` for the CLI's `new`/`set`) are separate
implementations that must each be kept in sync by hand — the exact "two validators over one
document" risk `lib/pillar/trdd-candidate.ts:1-12`'s own header comment warns against, ironically
describing itself as the fix for that risk while `validateTrddFieldEdits` remains a second,
un-unified implementation used only by the API route.

## Summary table

| CLI verb | Store function | Guard actually run | Is it `validateTrddFieldEdits`? |
|---|---|---|---|
| `trddgrep set` | `setTrddField` (lib/trdd-store.ts:927) | `introducedViolations`/`validateTrddCandidate` (lib/pillar/trdd-candidate.ts) | No |
| `trddgrep append` | `appendTrddSection` (lib/trdd-store.ts:998) | none (frontmatter untouched, by design) | No |
| `trddgrep new` | (via `lib/pillar/trdd-candidate.ts`, scripts/trddgrep.mjs:991,1065) | `validateTrddCandidate` | No |
| API route `PATCH /api/trdd/[id]` | `editTrdd` (lib/trdd-store.ts:395) | `validateTrddFieldEdits` (lib/trdd-edit-guard.ts:111) | Yes |

VERDICT explanation: not a clean GUARDED (the CLI never runs the specific function named
`validateTrddFieldEdits`) and not a clean UNGUARDED (`set`/`new` do run a parallel, narrower
frontmatter predicate; `append` is deliberately ungated because it never touches frontmatter).
Recorded as PARTIAL to reflect that the CLI is gated by a *different, sibling* guard than the one
the two comments reference — not by the guard itself.
