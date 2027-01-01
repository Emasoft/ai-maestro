# Step 3d — STATUS-MISSING fixer: same-pass column, fail-closed, frontmatter-only insert (TRDD-MQE5D28T)

Repo ~/ai-maestro. Do NOT run git. Edit only lib/trdd-doctor.ts and
tests/unit/trdd-doctor.test.ts. Never sed -i / perl / python edits — Edit tool or fastedit.
RULE 1: only this task; outside writes → `[DEFERRED] <reason>`.

## Defects (all verified by the orchestrator)

1. SAME-PASS STALE COLUMN (reproduced): a tasks/ card with `status: complete` and no `column:`.
   In ONE `fixCorpus` pass the v1 branch rewrites it to `column: complete`, then the
   STATUS-MISSING block tests `isDefinitiveCard(c.column, c.zone)` with the column AS LOADED
   (empty), so it adds `status: tasked` to a card that now says `column: complete` — violating
   D5 (finished cards keep rule-12 protection). Observed output: frontmatter with both
   `status: tasked` and `column: complete`.
   FIX (revised after review — do NOT re-parse the text with a regex; a quoted `column: "x"`
   would drift from what gray-matter gives the lint): track the column the pass writes. Declare
   `let col = c.column` at the start of this card's repair block, set `col = mapped` where the v1
   branch writes `column: ${mapped}` (~l.1954) and `col = fallbackColumn` where the missing-column
   fallback writes `column: ${fallbackColumn}` (~l.1984), and use `isDefinitiveCard(col, c.zone)`
   in the STATUS-MISSING block. Verified order of repairs in one pass (rg over the fixer):
   frontmatter-add → dates → v1 status migration → missing-column fallback → STATUS-MISSING →
   id uppercase → title → body claim → derived; no file move anywhere in the fixer. So nothing
   after STATUS-MISSING changes the column. Out of scope (step 5, do not touch): the date block
   still uses the loaded `c.column` and runs BEFORE the v1 migration.
2. `fmEnd === -1` currently falls back to the whole text ("matching the lint's own leniency" —
   an unmeasured claim). FIX: fail closed — no closing `---` means skip the repair. Remove the
   leniency sentence.
3. The insert `text.replace(/^(trdd-id:.*)$/m, …)` is whole-text: with no `trdd-id:` in the
   frontmatter it no-ops (lint reports forever) or lands in the BODY if the body has one.
   FIX: do the replace on the frontmatter slice only and rebuild `text`; if the frontmatter has
   no `trdd-id:` line, insert `status:` directly after the opening `---` line.
4. Comment accuracy in the LINT branch: "already a ZONE-MISMATCH" is false for `complete` with
   `release-via: publish|deploy` (expectedZone returns null — it legitimately stays in tasks/;
   rule 12 still freezes it). Reword to say so. Also "`isDefinitiveCard` is the ONE predicate"
   → "the predicate shared with the fixer below" (dateFieldRepairable still uses TERMINAL_DONE;
   unifying it is step 5, do NOT change it here).
5. The four `expect(out).not.toMatch(/^status: (not-started|in-progress)$/m)` lines added in 3c
   (QQQQQQQQ, TTTTTTTT, MECHSTAT, SEMAFGHT cases) cannot be the first failure (if the v1 line
   survived in frontmatter, the presence check skips the add and the existing
   `toMatch(/^status: tasked$/m)` fails first). Remove them — a decorative assertion pins nothing.

## Existing test broken by step 3 (found by the full-suite run)
tests/unit/pillar-grep-cli.test.ts, `bare \`fix\` names the missing target; … nothing written`
(~l.435): `seedCard()` (~l.425-433) writes a tasks/ card with no `status:`, and the test runs a
REAL `fix FIXGUARD` before asserting the file is unchanged — so step 3's correct STATUS-MISSING
repair now reddens it. Fix: add `'status: tasked'` to `seedCard`'s frontmatter lines (the card is
in tasks/), AND move the `expect(fs.readFileSync(card…)).toBe(before)` check to directly after the
`bare` call (its comment says it is about the REFUSED bare call; after the `named` real run the
file may legitimately change). Run that file alone: only the pre-existing census failure
("EXACTLY the five WARN rows") may remain red. This file is yours to edit for this change only.

## Tests to add (next to the 3c STATUS-MISSING tests)
T1. same-pass: tasks/ card, frontmatter `status: complete`, no `column:` → after fixCorpus:
    `^column: complete$` present AND no `^status:` line. (Neuter N1: use `c.column` again → T1 red.)
T2. tasks/ card whose frontmatter has NO `trdd-id:` line but whose BODY contains a line
    `trdd-id: EXAMPLE1` → after fixCorpus, the frontmatter (before the second `---`) contains
    `status: tasked` and the body is unchanged. (Neuter N2: restore whole-text replace → T2 red.)
    First check that a card with no frontmatter trdd-id still loads (it may be keyed by filename)
    and that no EARLIER same-pass step writes a frontmatter `trdd-id:` (which would make the old
    whole-text replace hit the frontmatter first). VACUITY RULE: if neuter N2 does not redden T2,
    T2 is vacuous — delete it, and say in the report AND in a code comment at the insert which
    path makes the no-`trdd-id` branch unreachable. Do not ship a test that cannot fail.
T3. Keep the 3c tests D1-D3 green.
For fail-closed (defect 2): add a test only if a no-closing-`---` file can reach the fixer; if it
cannot, state that in a comment at the branch and in the report.

## Verify
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run tests/unit/trdd-doctor.test.ts tests/unit/trdd-doctor-design-fields.test.ts tests/unit/trdd-store.test.ts tests/unit/trdd-create.test.ts` (4 files, all pass).
- tsc --noEmit 0 lines; eslint on the two files exit 0.
- Save a copy of lib/trdd-doctor.ts to the scratchpad before neuters; after each neuter `cp` back
  and `cmp`. Record which tests redden BY NAME.
- Re-run the reproduction: /private/tmp/claude-501/-Users-USER-ai-maestro/7ab3ebfc-522d-4186-84d7-e25d871b3815/scratchpad/stalecol
  (reset the card to its original content first — it holds `status: complete`, no column) →
  after fixCorpus it must have `column: complete` and NO `status:`.

REPORTING RULES:
- Write ALL detailed output to ~/ai-maestro/reports/pillar-cli-fixes/<`date +%Y%m%d_%H%M%S%z`>-lifecycle-step3d.md
- Return ONLY: "[DONE/FAILED] step3d - <one-line result>. Report: <filepath>"
- Max 2 lines back.
