# #168 identity path — new tests (TRDD-MQE5D28T-adjacent, branch fix/pillar-cli-issues-165-167)

## Files read first
- lib/trdd-identity.ts (resolveCliIdentity, mainAgentProjectMismatch, readRegistry)
- lib/trdd-create.ts (readProjectId — PRRD frontmatter parse; createTrdd — `created-by:` field)
- scripts/trddgrep.mjs `new` case (lines ~1098-1215): reads PRRD project-id, calls resolveCliIdentity,
  writes `created-by:` via createTrdd

## A. tests/integration/pillar-cli-e2e.test.ts

New `describe.skipIf(!HAVE_TRDDGREP)('trddgrep new — ai-maestro#168 identity resolution …')`
block inserted before the CHARACTERIZATION describe. Added a local helper
`mkPrrdCorpusWithProjectId(projectId)` (reuses `mkDesignCorpus`, adds `requirements/PRRD.md`
with `---\nproject-id: <id>\n---` frontmatter — matches `readProjectId`'s fence parser).

1. **20 · no PRRD, no --author → exits 2 with the no-project-id refusal**
   `mkDesignCorpus()` (no PRRD) + `new` with no `--author`. Asserts `r.code === 2` and stderr
   contains both `'no --author given'` and `'no project-id'` (the exact text from
   `resolveCliIdentity`'s `!opts.projectId` branch, lib/trdd-identity.ts:110-115).

2. **21 · PRRD with project-id, no --author → defaults to main-agent@<project-id>**
   `mkPrrdCorpusWithProjectId('e2e-probe')` + `new` with no `--author`. Asserts exit 0 and the
   created card's `created-by:` line is exactly `created-by: main-agent@e2e-probe` (field name
   confirmed at lib/trdd-create.ts:292).

3. **22 · PRRD with project-id, --author main-agent@other → exits 2 with mismatch refusal**
   Same corpus, `--author main-agent@other`. Asserts exit 2 and stderr contains
   `'names project "other"'` and `'e2e-probe'` (from `mainAgentProjectMismatch`,
   lib/trdd-identity.ts:63-67).

## B. tests/unit/trdd-identity.test.ts

Added one test inside `describe('resolveCliIdentity …')`:

**"a token that matches no registry secret never leaks any 8-char window of itself into the
refusal"** — seeds a registry with one row (a different real secret hash), sets `AID_AUTH` to a
distinctive fake `mst_`-shaped 70-char token that hashes to nothing seeded, and asserts every
8-char sliding window of the fake token is absent from the refusal message (not just the whole
token, per the assignment).

## Neuter proofs (all run one at a time; backup at /tmp/identity-neuter-backup/trdd-identity.ts.orig; restored byte-identical after each — verified via `diff`)

### Neuter 1 — no-PRRD branch defaults instead of refusing
lib/trdd-identity.ts:110-115, replaced the refusal with
`return { ok: true, identity: 'main-agent@unknown', source: 'default' }`.
Run: `tests/integration/pillar-cli-e2e.test.ts tests/unit/trdd-identity.test.ts`
Reddened exactly 2 tests:
- e2e **20 · no PRRD, no --author → exits 2 …** (expected 2, got 0)
- unit **"no registry and no project-id → refused (no identity can be derived)"** (pre-existing pin)
Everything else stayed green (34-1=33 e2e green incl. 21/22 unaffected; 20-1=19 unit green).

### Neuter 2 — mismatch check skipped
lib/trdd-identity.ts:89-91, removed the `mainAgentProjectMismatch` call/branch entirely
(explicit-flag path now returns `ok:true` unconditionally after grammar parse).
Run: same two files.
Reddened exactly 2 tests:
- e2e **22 · PRRD with project-id, --author main-agent@other → exits 2 …** (expected 2, got 0)
- unit **"an explicit main-agent@X must name the PRRD project-id …"** (pre-existing pin)

### Neuter 3 — append `secret.slice(0,16)` to the refusal message
lib/trdd-identity.ts:125, changed the "stale or invalid token" message to interpolate
`${secret.slice(0, 16)}` into the string (only lib/trdd-identity.ts touched during this window;
ran unit test only, since this branch is unit-tested — e2e doesn't drive AID_AUTH).
Run: `tests/unit/trdd-identity.test.ts`
Reddened exactly 2 tests:
- **the new leak test** ("a token that matches no registry secret never leaks any 8-char window …")
  — failed on the very first sliding window it checked (`mst_a1c9`), confirming it is non-vacuous.
- **pre-existing** "…never print the token" test (asserts `.not.toContain(secret.slice(4,12))`).
18 other unit tests stayed green.

### Neuter 4 — added after adversarial review flagged test 21 as unproven
The review fork (spawned per the turn's review-gate obligation) correctly found that neuters
1-3 never exercised test 21 ("PRRD with project-id, no --author → defaults to
main-agent@<project-id>") — the one test pinning #168's headline safe-default behaviour.
lib/trdd-identity.ts:116, changed `return { ok: true, identity: \`main-agent@${opts.projectId}\`,
source: 'default' }` to `identity: 'main-agent@wrong'`.
Run: `tests/integration/pillar-cli-e2e.test.ts tests/unit/trdd-identity.test.ts`
Reddened exactly 3 tests:
- e2e **21 · PRRD with project-id, no --author → defaults to main-agent@<project-id>**
  (expected `created-by: main-agent@e2e-probe`, got a different value — non-vacuous)
- unit **"no registry on the machine → main-agent@<project-id>, never the OS login"** (pre-existing pin)
- unit **"a readable EMPTY registry means no harness here → the default applies"** (pre-existing pin)
Everything else stayed green. Restored via `cp` from the /tmp backup, confirmed byte-identical
with `diff`.

Each neuter restored via `cp` from the /tmp backup and confirmed with `diff` (byte-identical)
before the next neuter began — never two neuters live at once.

## Final runs (each file alone, clean tree, after all 4 neuters restored)

```
tests/integration/pillar-cli-e2e.test.ts : Test Files 1 passed (1) · Tests 34 passed (34)
tests/unit/trdd-identity.test.ts         : Test Files 1 passed (1) · Tests 20 passed (20)
```

## Final `git diff --stat`

```
 tests/integration/pillar-cli-e2e.test.ts | 42 ++++++++++++++++++++++++++++++++
 tests/unit/trdd-identity.test.ts         | 16 ++++++++++++
 2 files changed, 58 insertions(+)
```

(An earlier snapshot also showed a concurrent worker's edit to
`.claude/project/memory/governance-password-invalidation.md`, out of this task's write scope —
that worker's edit is no longer in the diff by the time of this final check, and was never
touched by this task.)

## Adversarial review

Spawned per the mandatory review gate. Findings: the change itself was sound (additive,
correctly scoped diff), but test 21 had not been neuter-proven — closed by neuter 4 above,
which confirmed it non-vacuous. Two residual notes from the review, both accepted as correctly
out of scope rather than defects: (1) the leak test's 8-char window is the assignment's own
granularity, not self-imposed — a leak shorter than 8 contiguous characters would not be caught,
which is inherited from the task spec, not a gap introduced here; (2) no neuter was run against
the "unreadable registry" or "AID resolves to agent" branches, but those are pinned by
pre-existing tests, not by the 4 new tests, so out of scope for this task's neuter obligation.

## Findings
None — every prescribed case matched real CLI/library behaviour; no product bug found.
