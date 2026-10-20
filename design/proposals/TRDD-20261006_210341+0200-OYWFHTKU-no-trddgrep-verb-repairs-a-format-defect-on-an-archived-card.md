---
trdd-id: OYWFHTKU
title: no trddgrep verb repairs a format defect on an archived card — blocks a strict lint gate
column: proposal
status: proposed
created: 2026-10-06T21:03:41+0200
updated: 2026-10-20T15:36:13+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
approved: false
---

# no trddgrep verb repairs a format defect on an archived card — blocks a strict lint gate

Source: Emasoft/ai-maestro issue #170.

A card in design/archived/ carries a duplicate H1, which fails markdownlint MD025 under cpv --strict and blocks the janitor 3.7.0 publish; it is the only remaining finding.

No sanctioned tool can clear it: `AIM_PILLAR_ALLOW_WRITE=1 trddgrep edit` refuses any change to an archived card (TRDD-MQE5D28T D8 — archived cards are immutable, definitive history), and `trddgrep fix` does not treat a duplicate H1 as a finding, so there is no verb that reports or repairs it.

Two open cards (JSQSJ3PZ, K9AHY1ZB) had the same shape — the duplicate H1 comes from card creation, not hand editing.

What is missing (design decision needed on which): either a fix-verb finding class for format-only defects on archived cards (distinguishable from content edits, which stay frozen), or a narrowly-scoped format-repair verb that touches only the defect the linter names and records the repair in an append-only log. The immutability ruling (terminal columns frozen) is NOT up for change.

external-refs: Emasoft/ai-maestro issue #170 (https://github.com/Emasoft/ai-maestro/issues/170)

Supersedes TRDD-2KSHY3TO, which was minted with a self-issued mandate at the wrong approval floor (adversarial review of commit c7555c0bb).

## Approval log

## Correction

The archived original's Approval-log line says the mandate was withdrawn and the card became a proposal. Neither happened: trddgrep refused the mandate rewrite and the move back to proposal. This card is the correction.

## Acceptance

- [ ] OPTION for the owner: the linter treats approval invariants (MANDATE-FORGED etc.) on superseded cards in archived/ as history, not errors — a frozen card cannot be repaired, so a permanent ERROR there carries no actionable signal (see the four superseded cards of 2026-10-06)
- [ ] trddgrep cannot UNSET a frontmatter field (set writes an empty scalar): 9KPN1FOJ carries empty derived-kind: and parent-trdd: lines that YAML reads as null, a presence-testing consumer would treat it as derived-shaped
- [ ] 2026-10-06 record: superseding the four mis-mandated cards (3e75100d8) was a misjudgment — the minting commit was unpushed and same-session, so git revert was available and would have left no frozen card; the four superseded originals hold trddgrep validate at exit 1 and fail two unit tests (tests/unit/trdd-doctor.test.ts, one tests/unit/pillar-grep-cli.test.ts case) until the owner rules

## Measurement (2026-10-20) — the premise no longer holds

MEASURED, THIS CARDS CENTRAL PREMISE IS FALSE TODAY, AND THE MEASUREMENT CHANGES THE QUESTION. A duplicate H1 is a real and recurring defect, but NOT on an archived card and NOT in a published artifact: a census of both corpora finds SEVEN duplicate-H1 cards in the ai-maestro corpus and ONE in the janitor working tree, and EVERY ONE of them is in design/tasks/ — an OPEN card. ZERO archived cards in either corpus carries it (ai-maestro: tasks 207 cards / 7, proposals 73 / 0, archived 481 / 0; janitor local main: tasks 349 / 1, proposals 7 / 0, archived 511 / 0). THE METHOD, SO A READER CAN RE-DERIVE IT: count lines beginning with the exact string "# " in each card BODY, having stripped the YAML frontmatter (everything between the first two --- lines) and having removed every line inside a fenced code block (a line whose first non-space characters are three backticks toggles the fence). The fence exclusion is load-bearing and NOT optional: a NAIVE count that keeps fenced lines reports 11 / 2 / 14 for the ai-maestro zones instead of 7 / 0 / 0, so a naive count would have found 14 cards in archived/ that markdownlint does not flag — the naive number is what makes the archived class look populated when it is empty. The one historical instance (JHHD3S4Z, in the janitor) was hand-fixed on 2026-10-04 with the owner one-time permission, and the 3.7.0 publish this card names as its victim SHIPPED nine releases ago. PRECISE ABOUT WHICH JANITOR: the PUBLISHED TAG v3.8.11 (gitCommitSha cf284257) is markdownlint-clean under the janitor own .markdownlint.json — measured 0 issues in 792 files. But the janitor LOCAL main is 642 commits AHEAD of v3.8.11, not behind it, and it carries ONE live MD025 instance (TRDD-5G66S0HK, in design/tasks/, from local commit b8657574 — not on origin/main). So the janitor is not clean; its PUBLISHED ARTIFACT is, and the tree that would next publish from is NOT. The published line and the local tree are different trees, and the distinction is load-bearing: the remote tag is not the janitor. Both facts survive, and the weaker one is the one that bears on the ruling — the defect is live in the tree that would ship next. Two further measurements: a verb CAN change a heading level on an OPEN card today (trddgrep edit --at-line --expect --replace is a raw line replace; exit 0, diff confirms) so the gap is not a missing verb but the ABSENCE OF A LEGALITY CHECK on the result, and the archived-card refusal is real and reproduced (exit 2, file byte-identical). Creation DOES permit the defect — trddgrep new --body with a body carrying a leading H1 succeeded and minted a card with three H1s — but no measured card in either corpus was produced by that path: the live offenders were hand-authored git adds (3894832f, b8657574). So: the defect is real, the class on archived cards is HYPOTHETICAL, and the live half of it is on the creation and open-card side, where the immutability ruling is not in play at all. PROVENANCE: the census above was RE-RUN INDEPENDENTLY by the main agent (fence-aware, per zone, both corpora) and the janitor lint was re-run with the janitor own .markdownlint.json — it is NOT a number copied from a sub-agent brief; the brief is at reports_dev/3pillars-plugin/ (gitignored) and the METHOD is stated above so a reader can re-derive it without it.

## The third option this card did not consider (Option C)

THE MEASUREMENT POINTS AT A THIRD OPTION, AND IT IS THE ONE THE OWNER SHOULD RULE ON. OPTION C changes NEITHER the immutability ruling NOR the archived-write path: C1 — refuse to ARCHIVE a card that carries format findings, a write-time gate on the archive transition in exactly the shape of the acceptance-checklist gate that already exists (lib/trdd-store.ts::archiveTrdd already refuses an incomplete checklist with a 409 naming the fix), so a frozen card is lint-clean BY CONSTRUCTION and no write to design/archived/ ever exists; C2 — refuse a duplicate H1 at CREATION (createTrdd writes the generated title H1 and appends the caller body verbatim) and report the class at LINT so the open cards that already carry it get repaired while they are still repairable; C3 (optional, small) — trddgrep fix demotes extra H1s on OPEN cards, which adds nothing to the archived path because fix already skips archived cards at its loop head. Option C is the only one of the three that makes the archived case UNREACHABLE rather than merely repairable (preserving "a frozen card is definitive history" IN FULL, with no carve-out), and that adds no verb and no exception to archivedWriteRefusal — so it does NOT collide with the issue-#179 worker that owns lib/pillar/trdd-candidate.ts. ON THE EIGHT LIVE INSTANCES, PRECISELY: Option A fixes them only if its format-only predicate is CLASS-scoped rather than ZONE-scoped — a class-scoped predicate would demote extra H1s on open cards too, and would then be a superset of C3 while ALSO giving the archived safety net. A zone-scoped predicate (the narrowest reading, archived-only) fixes none. So the honest comparison is: A fixes 8 IF class-scoped and 0 IF zone-scoped, and the card must not be read as saying A fixes 0 — the option is a DESIGN DECISION whose repairability follows from a scoping choice the owner has not made. B fixes 0 either way. C fixes 8 under every reading. What makes C the recommendation is NOT the count alone: it is that C reaches the eight by a path that needs no carve-out, while A reaches them only by a carve-out, and only IF scoped class-wide — and a class-scoped A is a superset of C3 with a new rule class, a new shared predicate, and a frozen-corpus precedent attached. Option A additionally requires the linter and the fixer to share a NEW format-only predicate at two choke points that were deliberately centralised, and Option B leaves the detection lag the issue names intact (an external linter finds the defect AFTER the card is frozen) and collides with #179. The janitor own issue text proposes C1 and this card did not carry it forward.

## The bar for acceptance, and the invitation to re-propose

THE BAR FOR ACCEPTANCE: the owner reads THIS CARD and rules on it, and the question actually live is NOT "which repair path for an archived card" (that card does not exist) but "should the tool refuse to freeze a card that carries a format defect, and refuse to mint a card that carries one" — Option C. Two consequences of ruling C1 + C2 + C3 are that this card resolves, and that the two other acceptance boxes below (the four superseded cards of 2026-10-06 still holding trddgrep validate at exit 1 and failing two unit tests, and 9KPN1FOJ carrying empty derived-kind: and parent-trdd: lines that YAML reads as null because trddgrep cannot UNSET a frontmatter field) become separately actionable and measurable. THE INVITATION: this card stays in design/proposals/, open and re-proposable — a different shape of the fix is welcome and a narrower one is welcome, and the refusal names no defect that forecloses the need: the need (a frozen card is always lint-clean, and the tool that freezes it is the right place to enforce that) STANDS regardless of which option is chosen. WORK CONTINUES AS DIAGNOSIS, AND THE TRUTHFUL FORM OF THAT IS: the measurement work runs in parallel and its CODE IS PRODUCED IN THE WORKING TREE, UNCOMMITTED, with the diff visible to any reader of git status. There is NO MECHANISM in this repo that prevents a commit under this card — the statement is a COMMITMENT by the main agent, not an enforced gate, and it is recorded as such so no reader mistakes it for a control. If the owner rules NO, the produced code is abandoned, not shipped. (This card never carried the sentence this entry corrects: the false gate claim was on the two sibling proposals 8I77XISF and NPAEP3QJ, and the text of this entry never quoted it here.)
