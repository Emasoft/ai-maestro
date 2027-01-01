# createTrdd project-id cross-check (ai-maestro#168 parity with the CLI)

Worktree: `wt-create-xc` (checkout of HEAD `00a75acbf`). No writes outside the worktree; no git writes.

## Task

`scripts/trddgrep.mjs new` (via `resolveCliIdentity` / `mainAgentProjectMismatch` in
`lib/trdd-identity.ts`) refuses an explicit `main-agent@X` author/assignee whose `X`
differs from the corpus PRRD's `project-id:`. `lib/trdd-create.ts`'s `createTrdd` — the
other mint path (used directly by the CLI after identity resolution, and by any other
caller such as an API route) — did not run this check. Commit `4004e8216` had added it
there too and then reverted it because 5 tests went red. Task: re-add it correctly.

## Scope check requested by the orchestrator's mid-task refinement

**Does the CLI apply the project-id check to `--assignee`, or only `--author`?**
Read `scripts/trddgrep.mjs` lines ~1148-1165 directly (not from memory/report text):

```js
const who = resolveCliIdentity({ explicit: author, flag: '--author', projectId })
...
// --assignee is not resolved (it names someone else), so it gets the same project check
// here; createTrdd checks only its grammar. The check lives at the CLI rather than in
// createTrdd because the API's author is always <name>#<uuid> or user, never main-agent.
const assigneeMismatch = assignee ? mainAgentProjectMismatch(assignee, projectId) : null
if (assigneeMismatch) { console.error(...); process.exit(2) }
```

**Finding: the CLI already enforces the check on BOTH `--author` and `--assignee`.**
So applying the check to both in `createTrdd` keeps the library and the CLI identical —
this is not a scope expansion beyond what the CLI does. (The CLI's own in-code comment,
"createTrdd checks only its grammar," is now stale as a description of `createTrdd`
post-fix, but it is *inside `scripts/trddgrep.mjs`*, which is out of this task's file
scope — noted here, not edited. The CLI now duplicates the check `createTrdd` does, which
is redundant but not incorrect: both sides compute `projectId` from the same PRRD read and
will always agree.)

## Why the 5 tests went red in `4004e8216` (root-cause classification, before any rewrite)

Ran the CLI-side commit's design against `tests/unit/trdd-create.test.ts` as it stood in
this worktree. Failures, verified from the actual `AssertionError` text (not inferred):

```
Error: author `main-agent@probe` names project "probe", but this corpus's PRRD
project-id is "ai-maestro" — use `main-agent@ai-maestro`
```
(and analogously for `crlf-repo`, `bom-repo`, `bom2-repo`).

All 5 failing tests are members of one `describe('TRDD-8D9ZYZX9 project-id at mint', ...)`
block and all call the shared `mint(dir, title)` helper defined once at module scope:

```js
const mint = (dir, title) =>
  createTrdd(dir, { title, taskType: 'bugfix', authorAuthority: 'none', author: 'main-agent@probe' })
```

`grep -n probe tests/unit/trdd-create.test.ts` confirms `'main-agent@probe'` appears in
exactly this one place (plus an unrelated title string `'identity probe'`) — it was never
meaningful to any assertion; it is a placeholder author value used purely so `createTrdd`
has a valid identity to mint with, while each individual test in that `describe` writes
its OWN fixture PRRD with its own `project-id:` (`ai-maestro`, `crlf-repo`, `bom-repo`,
`bom2-repo`) to exercise CRLF/BOM/comment-stripping/etc. in `readProjectId`. None of these
5 tests asserts anything about the value `'probe'` or about author identity at all — their
assertions are all about the `project-id:` line written into the minted card's frontmatter.

**Classification: all 5 are STALE FIXTURES, not legitimate cases.** The shared `mint`
helper's author was an arbitrary placeholder that happened to collide with the new check
purely by accident of the fixtures it was reused against. No test in that block exercises
or depends on `main-agent@probe` specifically, and no test's purpose is about author
identity. Evidence for this conclusion: (a) `probe` has zero other references in the file,
(b) every failing test's own assertions are entirely about `project-id:`/`scope:` fields,
untouched by the fix, (c) after the fixture fix below, all 5 pass unchanged in every other
respect. No legitimate case was found; nothing required a STOP.

**Fix applied to the fixture** (not the code): changed the shared `mint` helper's author
from `'main-agent@probe'` to `'user'` — `'user'` carries no project and is never subject
to the #168 cross-check, matching every one of the block's differing project-ids without
having to hardcode a per-test author. One-line change, documented in place with a comment
explaining why `'user'` and not a per-project `main-agent@X`.

## Code change — `lib/trdd-create.ts`

- Imported `mainAgentProjectMismatch` from `@/lib/trdd-identity` (already exported, pure —
  reused, not reimplemented, keeping the one-rule-one-place design).
- Right after `projectId` is computed (project scope only; `null` for local/user scope or
  a PRRD-read failure), derived `projectIdForCheck = projectId && 'id' in projectId ?
  projectId.id : null` — `null` whenever the corpus has no readable/parseable PRRD
  `project-id:`, exactly matching the CLI's `'id' in pid ? pid.id : null`.
- `author` check runs unconditionally right after `projectIdForCheck` is computed (author
  is always required and already grammar-validated by that point) — throws
  `author <mismatch text>` naming both project ids, nothing is written (the throw happens
  before any `mkdirSync`/file write).
- `assignee` check runs inside the existing `if (assignee)` grammar-validation block,
  right after the grammar check — throws `assignee <mismatch text>`, same non-writing
  guarantee.
- `mainAgentProjectMismatch` is a no-op (`null`) for any identity that is not
  `main-agent@X`, and a no-op when `projectIdForCheck` is `null` — so the check binds
  exactly the one case the CLI already refuses, never anything broader.

## New tests added to `tests/unit/trdd-create.test.ts`

New `describe('createTrdd cross-checks a main-agent@X author/assignee against the PRRD
project-id', ...)` block, 4 tests:

1. `refuses an author naming the WRONG project, and names both ids` — PRRD
   `project-id: real-project`, author `main-agent@other-project` → throws matching both
   `"other-project"` and `"real-project"`; asserts `tasks/`/`proposals/` stay empty.
2. `refuses an assignee naming the WRONG project, and names both ids` — same PRRD, valid
   `user` author, assignee `main-agent@other-project` → same assertions.
3. `accepts a main-agent@<project-id> author that matches the corpus PRRD` — positive
   control that the matching case still mints and writes `created-by:` correctly.
4. `with NO PRRD, any well-formed main-agent@X author/assignee is accepted` — positive
   control that the check is inert with no PRRD (both author and assignee set to
   different, arbitrary `main-agent@X` values; both succeed and are written verbatim).

## Test run results

- `tests/unit/trdd-create.test.ts` + `tests/unit/trdd-create-zone-column.test.ts`:
  **39/39 passed** (35 pre-existing + 4 new), 0 failed. (Full run log:
  `/tmp/xc-step3.txt` in the worktree's sandbox — not copied into this report per Rule 14;
  summarized here.)
- `tests/unit/trdd-identity.test.ts` + `tests/unit/trddgrep-new-and-move.test.ts` (the
  CLI path, unchanged by this fix): **73/73 passed**, 0 failed — confirms the CLI's own
  project-id enforcement is untouched and still green.
- `npx tsc --noEmit -p "$W"`: **0 errors**, exit 0.

## Mutation proof

Removed both new blocks (the `authorMismatch`/`assigneeMismatch` computation and throws)
from `lib/trdd-create.ts` via a scoped Python string-replace (verified by `grep` showing
zero remaining references to `authorMismatch`/`assigneeMismatch`), then reran
`trdd-create.test.ts` + `trdd-create-zone-column.test.ts`:

```
Test Files  1 failed | 1 passed (2)
Tests       2 failed | 37 passed (39)
FAIL  refuses an author naming the WRONG project, and names both ids
FAIL  refuses an assignee naming the WRONG project, and names both ids
```

**Exactly the 2 refusal tests turned red; the 2 acceptance/positive-control tests and all
35 pre-existing tests stayed green**, as expected — the acceptance tests exercise cases
the neutered code path never gated in the first place, so their being green under the
neuter is correct, not a gap. This is the desired mutation signature: the guard is load-
bearing for precisely the 2 tests whose entire purpose is asserting the refusal.

Reverted `lib/trdd-create.ts` from a pre-neuter backup (`/tmp/trdd-create.ts.bak`) and
confirmed via `diff` — **byte-identical to the pre-neuter file** (`diff` printed nothing,
`echo IDENTICAL` ran). Reran the same two test files: **39/39 passed** again.

## Final diff scope

`git diff --stat` in the worktree lists only the two intended files:

```
 lib/trdd-create.ts             | 14 ++++++++++++++
 tests/unit/trdd-create.test.ts | 42 +++++++++++++++++++++++++++++++++++++++++-
 2 files changed, 55 insertions(+), 1 deletion(-)
```

## Deliverables

- `20260924_231604+0200-trdd-create.ts.proposed` — full proposed `lib/trdd-create.ts`
- `20260924_231604+0200-trdd-create.ts.diff` — diff against the main-tree file
- `20260924_231604+0200-trdd-create.test.ts.proposed` — full proposed test file
- `20260924_231604+0200-trdd-create.test.ts.diff` — diff against the main-tree file

## Adversarial review disclosure

A fork review (ROLE: REVIEW) was run against this change before finalizing. Findings and
disposition, all disclosed per the review protocol:

1. **Open, unresolved question (not a confirmed defect):** whether any currently-supported
   workflow legitimately authors/assigns a card as `main-agent@<other-project>` on purpose
   (e.g. a delegate minting on behalf of another project's main session, or a multi-repo
   single-project card written from a different repo's session under the same
   `project-id`). Nothing in `lib/trdd-identity.ts`'s own docstring, the aimaestro overlay
   text, or this codebase's existing tests describes such a flow — every reference frames
   a `main-agent@X` mismatch as exactly the ai-maestro#168 leak. The CLI already enforces
   this identical rule (unmodified by this task) with no reported breakage, which is the
   strongest evidence this is fine — but it is evidence, not a proof of absence. Stated
   here rather than silently dropped, since the review could not rule it out from the
   material available and I did not independently search the whole overlay text for a
   counter-example (out of this task's bounded scope).
2. **Design asymmetry, intentional, now stated explicitly:** a missing/unparseable
   project-id is fail-open (a soft `warning` on the result, mint still succeeds — matches
   `lib/trdd-identity.ts`'s documented "absent file... means no harness here" shape), while
   a *present but contradicted* project-id is fail-closed (a hard throw, nothing written).
   This mirrors the CLI's own behavior exactly and is consistent with the rest of
   `createTrdd` (every other grammar violation in the function also throws synchronously
   before any write) — not a bug, but worth naming rather than leaving implicit.
3. **The stale `scripts/trddgrep.mjs` comment** ("createTrdd checks only its grammar",
   ~line 1159) is confirmed worth a fast-follow one-line fix, not merely a footnote, since
   it documents a security-relevant check and is now actively misleading. Left unedited
   here — out of this task's stated file scope (`lib/trdd-create.ts` + its test file) — and
   is recorded below as a fast-follow rather than silently dropped.
4. **Assignee placement / empty-string guard:** confirmed correct as written.
   `mainAgentProjectMismatch('', X)` is a no-op (`parseTrddIdentity('')` never parses as
   `main-agent`), so the `if (assignee)` guard is belt-and-suspenders, matching the existing
   truthy-`assignee` pattern already in the function (`if (assignee) lines.push(...)`). No
   change needed.

No code change resulted from the review — it confirmed the mutation-proof shape rules out
the "guard that doesn't gate anything" failure mode and found no counter-example that
demonstrates the change is wrong, only an unverified theoretical risk (item 1) that the
task's own evidence (the CLI's prior, already-shipped identical rule) argues against.

## Open/ancillary notes (not acted on, out of file scope)

- `scripts/trddgrep.mjs`'s in-code comment "createTrdd checks only its grammar" (near the
  `--assignee` project check, ~line 1159) is now a stale description of `createTrdd`'s
  behavior post-fix. Left unedited — out of this task's file scope (`lib/trdd-create.ts` +
  its test file only) and the CLI's own tests (`trddgrep-new-and-move.test.ts`) are still
  green, so nothing is functionally wrong; only the comment's premise changed.
- Per the orchestrator's note, PILLAR-CLI-E2E test 29 ("writes NOTHING under the real
  `~/.aimaestro`") was **not encountered** in this run (that test file was not part of
  this task's required test set and was not run) — nothing to report on it here.
