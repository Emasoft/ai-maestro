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

MEASURED, THIS CARDS CENTRAL PREMISE IS FALSE TODAY, AND THE MEASUREMENT CHANGES THE QUESTION. A duplicate H1 is a real and recurring defect, but NOT on an archived card and NOT in a published artifact: a census of both corpora (counting ^# in card BODIES only, frontmatter excluded, fenced code blocks excluded — a naive count over-reports 4x) finds SEVEN duplicate-H1 cards in the ai-maestro corpus and ONE in the janitor working tree, and EVERY ONE of them is in design/tasks/ — an OPEN card. ZERO archived cards in either corpus carries it. The one historical instance (JHHD3S4Z, in the janitor) was hand-fixed on 2026-10-04 with the owner one-time permission, and the janitor is at 3.8.11 with origin/main markdownlint-clean, so the 3.7.0 publish this card names as its victim SHIPPED nine releases ago. Two further measurements: a verb CAN change a heading level on an OPEN card today (trddgrep edit --at-line --expect --replace is a raw line replace; exit 0, diff confirms) so the gap is not a missing verb but the ABSENCE OF A LEGALITY CHECK on the result, and the archived-card refusal is real and reproduced (exit 2, file byte-identical). Creation DOES permit the defect — trddgrep new --body with a body carrying a leading H1 succeeded and minted a card with three H1s — but no measured card in either corpus was produced by that path: the live offenders were hand-authored git adds (3894832f, b8657574). So: the defect is real, the class on archived cards is HYPOTHETICAL, and the live half of it is on the creation and open-card side, where the immutability ruling is not in play at all. Full brief: reports_dev/3pillars-plugin/ (gitignored).

## The third option this card did not consider (Option C)

THE MEASUREMENT POINTS AT A THIRD OPTION, AND IT IS THE ONE THE OWNER SHOULD RULE ON. OPTION C changes NEITHER the immutability ruling NOR the archived-write path: C1 — refuse to ARCHIVE a card that carries format findings, a write-time gate on the archive transition in exactly the shape of the acceptance-checklist gate that already exists (lib/trdd-store.ts::archiveTrdd already refuses an incomplete checklist with a 409 naming the fix), so a frozen card is lint-clean BY CONSTRUCTION and no write to design/archived/ ever exists; C2 — refuse a duplicate H1 at CREATION (createTrdd writes the generated title H1 and appends the caller body verbatim) and report the class at LINT so the open cards that already carry it get repaired while they are still repairable; C3 (optional, small) — trddgrep fix demotes extra H1s on OPEN cards, which adds nothing to the archived path because fix already skips archived cards at its loop head. Option C is the only one of the three that fixes the EIGHT MEASURED LIVE INSTANCES (A and B fix zero), that makes the archived case UNREACHABLE rather than merely repairable (preserving "a frozen card is definitive history" IN FULL, with no carve-out), and that adds no verb and no exception to archivedWriteRefusal — so it does NOT collide with the issue-#179 worker that owns lib/pillar/trdd-candidate.ts. Option A additionally requires the linter and the fixer to share a NEW format-only predicate at two choke points that were deliberately centralised, and Option B leaves the detection lag the issue names intact (an external linter finds the defect AFTER the card is frozen) and collides with #179. The janitor own issue text proposes C1 and this card did not carry it forward.

## The bar for acceptance, and the invitation to re-propose

THE BAR FOR ACCEPTANCE: the owner reads THIS CARD and rules on it, and the question actually live is NOT "which repair path for an archived card" (that card does not exist) but "should the tool refuse to freeze a card that carries a format defect, and refuse to mint a card that carries one" — Option C. Two consequences of ruling C1 + C2 + C3 are that this card resolves, and that the two other acceptance boxes below (the four superseded cards of 2026-10-06 still holding trddgrep validate at exit 1 and failing two unit tests, and 9KPN1FOJ carrying empty derived-kind: and parent-trdd: lines that YAML reads as null because trddgrep cannot UNSET a frontmatter field) become separately actionable and measurable. THE INVITATION: this card stays in design/proposals/, open and re-proposable — a different shape of the fix is welcome and a narrower one is welcome, and the refusal names no defect that forecloses the need: the need (a frozen card is always lint-clean, and the tool that freezes it is the right place to enforce that) STANDS regardless of which option is chosen. WORK CONTINUES AS DIAGNOSIS, AND THE TRUTHFUL FORM OF THAT IS: the measurement work runs in parallel and its CODE IS PRODUCED IN THE WORKING TREE — an earlier version of this card said "nothing is COMMITTED under this card until the owner rules", which was a claim about a gate the tree does not have, and a reader conclusion would have disagreed with git status. What is true is narrower: no COMMIT under this card is authored until the owner rules, and the main agent is the only committer. If the owner rules NO, the produced code is abandoned, not shipped.
