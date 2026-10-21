---
trdd-id: SZZTVPJF
title: trddgrep set title keeps the old slug in the card file name
column: dev
status: tasked
created: 2026-10-06T17:01:45+0200
updated: 2026-10-21T05:25:38+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-06T17:01:45+0200
implementation-commits: [ce0b192db34334acd8d30da5cb97cf42aa32e850, 96c5b95a79736d569d9332a2d7ac20a043d2269e, d9079b5e24204ae3ea66213a77e7964e3f98c8af]
---

# trddgrep set title keeps the old slug in the card file name

Source: Emasoft/ai-maestro issue #171.

Symptom: `trddgrep set <id> title <new title>` rewrites the title field but leaves the old slug in the card file name, so file name and card disagree after a retitle. Lookup by id still works.

Reproducer: on a scratch corpus, 2026-10-06 (full repro in the issue body).

Expected: rename the file to the new slug (git mv when tracked, sharing the path the `move` verb already uses), or state plainly that the slug is kept and offer a flag.

Suggested location: the `set` verb handler for the title field.

Filed by the ai-maestro-janitor project Claude; one real-use record in janitor (local id NDV15X5G, 2026-10-05). Nothing blocked.

external-refs: Emasoft/ai-maestro issue #171 (https://github.com/Emasoft/ai-maestro/issues/171)

## Approval log

- 2026-10-06T17:01:45+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T16:45:00+0200 — FIXED (ai-maestro#171): `trddgrep set <id> title …` now renames the card's file to the new title's slug, keeping the stamp and id segment VERBATIM. The three statements of a title are one unit: the filename's slug, the frontmatter's `title:`, and the body's H1 (synced only when the H1 is exactly `# <old title>`, the shape the create path mints — an author's prose heading is left alone). The rename reuses the `move` verb's `git mv` mechanism (history-preserving) and falls back to a plain rename, but PRESERVES git's refusal to overwrite a destination that exists, which `move` never had to face (its target is a zone DIRECTORY). A colliding target path is REFUSED and nothing changes. The rename + the content write + the index re-stage are ONE compensated unit: any failure undoes all three. A card in design/archived/ still refuses `set` outright — the rename is not a way around the immutability gate. Tests: tests/unit/trddgrep-set-title-rename.test.ts (10 cases, each neuter-verified). NOTE: the invariant is enforced on the `set` path only — `trddgrep edit` can rewrite a body H1 and does not rename; that gap is recorded in the code and left unfixed (out of scope).

## Review disposition

ADVERSARIAL REVIEW findings on this card's implementation, resolved by MEASUREMENT against the live corpus on 2026-10-20. THREE DEFECTS CONFIRMED and ONE MAINTAINABILITY OBSERVATION. POINT-IN-TIME RECORD: the defects were confirmed on 2026-10-20 and were unfixed at that moment; a fix worker was dispatched for all four, and the follow-up that lands is the current truth. THE MEASUREMENT, reproducible — THE COMMAND THAT PRODUCES IT: a node script that walks design/{tasks,proposals,archived}, reads each card's frontmatter title and its FIRST NON-BLANK body line, and counts the four shapes; run it from the repo root. The resulting partition of the corpus is: over all 765 cards in design/{tasks,proposals,archived}, classifying each card by its FIRST NON-BLANK body line, the four shapes PARTITION the corpus exactly: 366 are exactly '# <title>'; 259 start with '# ' but are NOT that shape (of these 40 prefix a uuid-style id — the '40' claim in the code's own paragraph is CORRECT); 137 start with '## '; and 3 are neither a heading nor blank. 366+259+137+3 = 765, and the complement of 366 is 399 = 259+137+3. DEFECT 1 (STALE FIGURES, a COMMENT defect — the code's logic is not in question): lib/trdd-store.ts syncBodyH1's docstring says 'The live corpus carries 362 cards whose H1 is exactly # <title> and 259 whose H1 is something else' and 'A card with NO H1 at all (140 of the live corpus open with a ## section)'. MEASURED: 362 is now 366, and the 259 is STILL 259 but the sentence presents the two as a partition of the corpus, which they never were (362+259=621 against 765; the true complement of 366 is 399). The '140' is 137 today, AND its LABEL is wrong: the docstring calls the '## ' shape 'NO H1 at all', but a '## ' line is a heading of a different level, and the corpus contains ZERO cards with no non-blank first body line. So the defect is the LABEL and the 140->137 drift, not a number the docstring never stated. DEFECT 2 (COMPENSATION THAT CAN NEVER FIRE): lib/trdd-store.ts stageMovedFile wraps its `git add` in a try/catch that SWALLOWS the error, so the `git add` failure its own docstring names ('a lock, a concurrent worker') never propagates to the enclosing try at the rename site — and that try's catch is the ONLY caller of undoRenameTrddFile. The comment at the call site says the call is 'INSIDE the compensated region, deliberately. A git add that fails ... would otherwise leave the card renamed and carrying the new content while the index held the OLD blob at the NEW path', but a swallowed error means the compensation is unreachable for exactly the failure it was written for. WHAT IS AND IS NOT ESTABLISHED: the two comments CONTRADICT each other about whether the failure can happen, and that contradiction IS the finding; whether `git add` is reachable-as-failing in this path is NOT established by reading alone, and the fix must settle it rather than assume. DEFECT 3 (STALE COUNT): lib/pillar/kinds.ts's TRDD_V1_FILENAME_RE comment says 'Ten of these exist and three carry live frontmatter'. MEASURED: SEVEN v1-style filenames exist under design/ and ALL SEVEN carry frontmatter. OBSERVATION 4 (NOT a defect — the two grammars agree today, but nothing keeps them agreeing): lib/pillar/kinds.ts holds the v2/v1 filename grammar in TWO places with two different regular expressions (TRDD_V2_FILENAME_RE at line 100 and an inline v2 pattern inside splitTrddFilename at line 158, plus a third inline v1 pattern at line 163 and a 'v2-SHAPED but not v2-matching' guard at line 162); a divergence would make trddIdFromFilename and splitTrddFilename disagree about the same filename, so the fix derives every pattern from one source.
