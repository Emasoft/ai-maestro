---
trdd-id: NE0D4HN1
title: A one-way door must validate what it is about to freeze, at the door
column: backburner
status: tasked
created: 2026-10-20T05:47:59+0200
updated: 2026-10-20T05:47:59+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T05:47:59+0200
---

# A one-way door must validate what it is about to freeze, at the door

## Problem

The `trddgrep move` verb validates what it OWNS before it archives a card, but it does not validate what a HAND EDIT already put in the file. The result: a card can reach `design/archived/` carrying a value no verb would have written, and the archive then freezes it permanently, because under D8 an archived card cannot be amended by any verb (issue #179, asks 1-2).

THE CONCRETE PATH (measured, issue #179):

1. On a card still in `design/tasks/`, `trddgrep set <ID> status done` is REFUSED — the verb validates the value it owns (`status` must be `proposed | tasked | archived`).
2. `trddgrep set <ID> status archived` is REFUSED on a card in `design/tasks/` — the value belongs to the `design/archived/` zone and the file is not there.
3. `trddgrep move <ID> complete` is REFUSED on a card whose acceptance section has no countable `- [x]` boxes.
4. A HAND EDIT writes `column: complete` and `status: done` directly into the frontmatter. No verb ran, so no guard ran.
5. `trddgrep move <ID> complete` then archives the card. The archive freezes the hand-written value.
6. The corpus validator reports it afterwards — an illegal `status:` value, a terminal card left in `design/tasks/`, and an uncountable checklist — by which time every write verb is closed on the card.

THE ORDER IS THE DEFECT. The value was written by hand BEFORE the archive; the archive made it unfixable; the check that noticed it ran LAST. Nothing in the rules forbade the correction: they carry a narrow exception ("a FALSELY, MACHINE-VERIFIABLY contradicting body line MAY be removed"), but no verb expresses it.

Issue #179's ask 4 asks for the check to happen AT the archive transition. That is what this card is. It is UPSTREAM of the doctor rule TRDD-0L48DC4I contemplates: a doctor rule reports an illegal field AFTER it reached the archive, and the archive makes it permanent; a transition-time check makes it impossible to reach the archive with. The doctor rule is downstream of this one and should land after it.

WHY THE EXISTING GUARDS DO NOT COVER IT. The `move` verb DOES validate the acceptance checklist before archiving — that is why the tool refused step 3 above. What it does NOT do is re-validate the OTHER frontmatter fields a hand edit may have corrupted, because the verb has no reason to doubt a file it did not write. The gap is not that the guards are weak; it is that they run on the verb's own writes, and a hand edit is not a verb's write.

## Root cause

The corpus has TWO writers with different discipline — the sanctioned verbs and the human/agent hand — and every validation runs on the first kind. A hand edit is indistinguishable from a verb's write at the moment the next verb reads the file: the file is just bytes. So the only place a violation can be caught is a point where the tool ASSUMES the file is clean — and the archive transition is exactly that point, because it is the last moment the file is still editable.

The general form: **a one-way door must validate everything it is about to freeze, at the door.** The archive is the one-way door in this corpus.

## Proposed fix

Add a transition-time validation to the archive path in `lib/trdd-store.ts` (`archiveTrdd`), running the SAME predicates the corpus validator uses, before the card is written into `design/archived/`. Specifically, at the transition:

1. The card's `status:` field is a legal life-stage value (`proposed | tasked | archived`), and after the move it reads `archived` — the verb ASSERTS the field it owns, so a hand-written `status: done` is OVERWRITTEN rather than inherited. This is issue #179's ask 5, and it is the cheapest and strongest of the five: a transition that asserts the field it owns makes the hand-written value impossible to reach the archive with.
2. The card's `column:` is the terminal column being moved to, not a hand-written value — same treatment.
3. The card's acceptance checklist is COUNTABLE (at least one `- [x]`, under the same counting rule the doctor uses: after the frontmatter fence, fenced code excluded). The verb already refuses a card with NO countable checklist; this adds the check that the checklist is not merely present but CONSISTENT with the terminal column.

The check must refuse with a message naming the offending FIELD and the offending VALUE, and it must leave the card in `design/tasks/` — a refusal that moved the card anyway would be worse than no check.

NOT IN THIS CARD:
- The one-way door OUT of `design/archived/` (issue #179's asks 1-2). That is a governance change to D8's central property, and the sanctioned remedy today is the git-level revert described in issue #179 — a working route, if an awkward one. A separate card, at the manager tier, because it changes what the archive MEANS.
- Distinguishing the two refusal guards in the error text (issue #179's ask 3). Separate and small; it is a message change, not a gate change.
- The doctor rule that reports a one-sided supersession (TRDD-0L48DC4I). Downstream of this card.
- The `superseded-by:` / `supersedes:` direction ruling (TRDD-ADI6997D, a manager-tier spec proposal). Independent of the code here.

## Verification

- [ ] A card carrying a HAND-WRITTEN illegal `status:` (e.g. `status: done`) is REFUSED by `trddgrep move <ID> complete`, with a message naming the field and the value, and the card REMAINS in `design/tasks/` (verify with `trddgrep show <ID>` and the file's location).
- [ ] A card carrying an illegal `status:` and moved through the verb ends in `design/archived/` with `status: archived` — the verb's value, not the hand-written one.
- [ ] A card whose acceptance checklist is uncountable is refused at the transition, with the same refusal the verb already produces — and the two paths are distinguishable in the error text.
- [ ] A NEUTER run: remove the transition-time check and the first acceptance box must go RED, and the red must be on the REFUSAL (not on an unrelated precondition). A neuter that only proves "the card moved" is not a proof.
- [ ] The corpus validator's finding count on the healthy corpus is UNCHANGED by this card — the check refuses AT the transition, so nothing new should appear in `trddgrep validate` output. Compare the RAW finding lines including card ids, not a collapsed count.
- [ ] The three cards in `design/refused/` (the spec's other contradiction, TRDD-ADI6997D) are unaffected — this card must not widen or narrow the `refused` zone rules.

## Estimated risk

LOW. The change is a refusal added at a transition, on a path that already refuses cards in some cases. The blast radius is the archive transition: a card that today archives cleanly but carries a hand-written `status:` will now be refused, which is the intended behaviour but will surface on any card a hand edit touched. The corpus must be swept for such cards BEFORE the check lands, or the first archive attempt after it fails on a card nobody knew was corrupt.

## Approval log

- 2026-10-20T05:47:59+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
