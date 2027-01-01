# Step 3c — STATUS-MISSING: D5 exemption + one predicate (TRDD-MQE5D28T)

Owning card: TRDD-MQE5D28T, decision D5 ("Finished cards not yet archived keep today's rule-12
protection (no ruling changes it)"). Repo: ~/ai-maestro (branch
fix/pillar-cli-issues-165-167). Do NOT run git. Do NOT touch any file under design/.

RULE 1: work only on what this spec assigns. Write only inside ~/ai-maestro
and /private/tmp. If something needs an outside write, stop and return `[DEFERRED] <reason>`.

## Why

1. The lint rule STATUS-MISSING exempts only `zone === 'archived'`. A FINISHED card still in
   tasks/ (column complete/completed/superseded/published/live/cancelled — already a
   ZONE-MISMATCH) is frozen by IND rule 12 / D5, and the autofix would invent a field on it.
   The shared predicate is `isDefinitiveCard(column, zone)` in lib/trdd-vocabulary.ts
   (`DEFINITIVE_COLUMNS.has(column) || zone === 'archived'`). Lint and fix must use the SAME
   predicate (repo lesson: a linter and its --fix must share one predicate).
2. The fixer's presence check `/^status:/m.test(text)` scans the WHOLE file, but the lint reads
   the frontmatter value. A body line starting `status:` makes the lint REPORT the finding while
   the fixer SKIPS it forever. Scope the fixer's check to the frontmatter block.
3. Four existing tests (tests/unit/trdd-doctor.test.ts; the QQQQQQQQ, TTTTTTTT, MECHSTAT,
   SEMAFGHT cases) replaced `expect(out).not.toMatch(/^status:/m)` with
   `expect(out).toMatch(/^status: tasked$/m)`. That new assertion still passes if the old v1
   line SURVIVES next to the new one. Add the missing half.

## Exact changes

### lib/trdd-doctor.ts
A. Add `isDefinitiveCard,` to the `import { … } from './trdd-vocabulary'` block (lines ~19-67).
B. Lint, the branch `} else if (!statusVal && c.zone !== 'archived') {` (~line 721):
   condition becomes `!statusVal && !isDefinitiveCard(c.column, c.zone)`. Extend its comment:
   finished columns still in tasks/ are exempt too (TRDD-MQE5D28T D5, IND rule 12), and the
   fixer uses the identical predicate.
C. Fixer, `if (c.zone !== 'archived' && !/^status:/m.test(text)) {` (~line 2068): becomes
   ```ts
   const fmEnd = text.indexOf('\n---', 3)
   const fmText = fmEnd === -1 ? text : text.slice(0, fmEnd)
   if (!isDefinitiveCard(c.column, c.zone) && !/^status:/m.test(fmText)) {
   ```
   with a WHY comment: the lint reads the frontmatter value, so a body line starting `status:`
   must not suppress the repair the lint reported; same predicate as the lint (D5).
   Check what `c.column` is typed as; if it can be undefined, pass `String(c.column ?? '')`.

### tests/unit/trdd-doctor.test.ts (add next to the other STATUS-MISSING tests, ~line 385-420)
D1. `STATUS-MISSING never fires on a FINISHED card still in tasks/ (D5)` — write to 'tasks' a
    `good(id, { column: 'complete' })` with the status line stripped
    (`.replace(/^status:.*\n/m, '')`); assert STATUS-MISSING absent for that id AND
    (positive control) ZONE-MISMATCH present for that id (proves the card was loaded and linted).
D2. `fixCorpus does not add status: to a FINISHED card still in tasks/ (D5)` — same fixture;
    after `fixCorpus(tmp, { now: … })` the file has no `^status:` line.
D3. `a body line starting status: does not suppress the STATUS-MISSING repair` — tasks/ card,
    frontmatter status stripped, body gains a line `status: see below` at column 0. Assert the
    lint reports STATUS-MISSING for it, and after fixCorpus the FRONTMATTER (text before the
    second `---`) contains `status: tasked`.
D4. In the four cases named under "Why" 3, add after the `toMatch(/^status: tasked$/m)` line:
    `expect(out).not.toMatch(/^status: (not-started|in-progress)$/m)` (use the value that case's
    fixture wrote).
Use real ids of 8 uppercase base36 chars not already used in the file (grep first).

## Verify (capture each to a file; read it whole)
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run tests/unit/trdd-doctor.test.ts tests/unit/trdd-doctor-design-fields.test.ts tests/unit/trdd-store.test.ts tests/unit/trdd-create.test.ts`
  → all pass; check the FILE count is 4.
- `bash …/with-node.sh npx tsc --noEmit` → 0 lines. `bash …/with-node.sh npx eslint lib/trdd-doctor.ts tests/unit/trdd-doctor.test.ts --quiet` → exit 0.
- Neuters. Before them: `cp lib/trdd-doctor.ts /private/tmp/claude-501/-Users-USER-ai-maestro/7ab3ebfc-522d-4186-84d7-e25d871b3815/scratchpad/trdd-doctor.3c.ts`.
  Each neuter: edit one thing, run only tests/unit/trdd-doctor.test.ts, record which tests
  reddened BY NAME, then `cp` the saved copy back and `cmp` it (must be identical).
  N1: lint condition back to `c.zone !== 'archived'` → D1 must redden.
  N2: fixer predicate back to `c.zone !== 'archived'` → D2 must redden.
  N3: fixer check back to `/^status:/m.test(text)` → D3 must redden.
  After all neuters: final `cmp` of lib/trdd-doctor.ts vs the saved copy = identical, and a
  final full run of the 4 files green.

REPORTING RULES:
- Write ALL detailed output to ~/ai-maestro/reports/pillar-cli-fixes/<`date +%Y%m%d_%H%M%S%z`>-lifecycle-step3c.md
- Return ONLY: "[DONE/FAILED] step3c - <one-line result>. Report: <filepath>"
- NEVER return code blocks, file contents, long lists. Max 2 lines back.
