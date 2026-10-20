---
trdd-id: 0L48DC4I
title: A supersession pointer reaches a reader only through body prose, and five of the fourteen recorded supersessions lack it on one side
column: backburner
status: tasked
created: 2026-10-20T05:41:00+0200
updated: 2026-10-20T05:41:08+0200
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
approval-datetime: 2026-10-20T05:41:00+0200
supersedes: [EDUFXH8J]
---

# A supersession pointer reaches a reader only through body prose, and five of the fourteen recorded supersessions lack it on one side

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-20

THE ORIGINAL CLAIM WAS FALSIFIED BY MEASUREMENT, TWICE OVER. The card was minted asserting that a supersession pointer is "written and validated but never shown to a reader". That is FALSE. The pointer is written, validated and indexed, and it reaches a reader through BODY PROSE — in 12 of the 13 cases that carry a `superseded-by:`. The title was corrected on 2026-10-20 (a `trddgrep set` on the title only; the filename slug was left alone on purpose, because the filename is the id carrier and a rename is a `git mv` plus a re-verification of every reference to this card).

THE COUNTS, IN ONE PLACE, SO NOBODY HAS TO RE-DERIVE THEM. 756 cards. 13 backward edges (`superseded-by:`) and 3 forward edges (`supersedes:`), which are 14 DISTINCT RELATIONS (two of them are recorded in BOTH directions). Of those 14 relations, FIVE have a gap — one side's body does not name the other — and only TWO of the five are fixable by writing. THE DENOMINATOR IS 14 RELATIONS, NOT 13: the card previously said "four of the thirteen", which was wrong on the count AND ambiguous on the denominator. A 13-edge count excludes `XD8Y62WY` -> `D552QXOU`, which is a relation with a forward edge only and a real reader gap.

THE FIVE GAPS, AND WHY ONLY TWO ARE FIXABLE. A gap is fixable only when the card that lacks the prose is still WRITABLE; three of the five gap-cards are ARCHIVED and therefore immutable under D8.

- `2UPK4XZG` -> `9KPN1FOJ` — gap at `2UPK4XZG` (design/tasks, column planned) — FIXABLE.
- `P9H0Q7SZ` -> `WPZP48VV` — gap at `P9H0Q7SZ` (design/tasks, column approval) — FIXABLE.
- `A1019073` -> `D77A7D6E` — gap at `D77A7D6E` (design/archived, column superseded) — NOT fixable. The successor `A1019073` DOES name it, in lowercase, 3 times in its body; the archived predecessor names nothing, and cannot be made to.
- `7HRDAD0U` -> `9DYUI97S` — gap at `7HRDAD0U` (design/archived) — NOT fixable.
- `D552QXOU` -> `XD8Y62WY` — gap at `D552QXOU` (design/archived) — NOT fixable.

TWO CORRECTIONS TO MY OWN EARLIER MEASUREMENT, because both were errors and a card that carries them teaches them. (1) A first census searched the WHOLE FILE, so it counted the `superseded-by:` FRONTMATTER line as the body naming the successor — that is why the first count was 13/13 instead of 12/13. The oracle is the text AFTER the frontmatter fence. (2) A second census was CASE-SENSITIVE, and so reported `A1019073` as not naming `D77A7D6E` when it names it three times in lowercase. The oracle is case-insensitive. Both scripts disagreed with each other, which is what exposed them.

THE READER PATH, ENUMERATED. The corpus has THREE surfaces that can carry the pointer: the card's own body prose, the `trddgrep` output, and the GitHub-Project mirror label. `trddgrep show` NEVER prints the `superseded-by:` FIELD for any card (verified on 3 cards), so the tool reaches a reader only through the body prose it prints. THE MIRROR IS NOT A READER PATH HERE: as of 2026-10-20, the only team with a `githubProject` configured is "Test Kanban Team" (owner IpaziaSoftware, number 1) — a test fixture, not this corpus — so the mirror has never carried these cards. An earlier version of this card said the pointer was "mirrored"; that was WRONG and is corrected here.

WHAT IS MEASURED, AND IS NOT IN DISPUTE. The `set` verb writes `supersedes:` today with no code change (it polices seven fields, and `supersedes` is not one of them; `lib/trdd-store.ts:1061` setTrddField). All 7 live back-fills were applied to a scratch copy of the WHOLE corpus and all 7 exited 0. WITH AND WITHOUT THE FORWARD HALF, THE TWO OBSERVABLES MEASURED ARE UNCHANGED: the doctor's finding output on the RAW lines including card ids (17 findings, the same 17 card ids, the same codes) and `why` / `unblocks` on all 7 successors (byte-identical), because `lib/trdd-graph.ts:218` deliberately excludes both supersession fields. THE MEASUREMENT DOES NOT COVER three observables that WOULD change: the pillar index's record hash (the index stores the backward edge only — `lib/pillar/index-build.ts:23` — but the card's frontmatter itself changes), the GitHub-Project mirror's label set (`lib/github-project.ts:79` pushes `supersedes:` into labels, so an enabled mirror would gain one), and the doctor's neighbourhood fixer, whose INPUT set changes because `CARD_REFERENCE_FIELDS` (`lib/trdd-doctor.ts:1800`) includes both fields even though its output did not. So the back-fill is a CORPUS-HYGIENE migration, not a functional fix — and a future agent must not read it as one.

THE DECISION ORDER IS FIXED, NOT CHOSEN. The 7 back-fills must NOT be applied before the direction is settled: migrating 7 live cards under a disputed rule is how all 7 end up wrong, and it would also introduce a second field spelling — the corpus writes bare ids (`[A1019073]`) and the archive path writes `[${opts.supersededBy}]` (unbracketed), so a back-fill written as `[TRDD-…]` would add a third form. The direction ruling lives in a manager-tier spec card that cannot be approved in this session (no manager-title agent; the AMP transport is down because the ai-maestro server is stopped — TRDD-J5H1HWOO records the registry census).

DISCLOSURE — A COMMIT IN THIS BRANCH WAS NEVER ADVERSARIALLY REVIEWED. Commit `930db72b7` (a `metadata:` block on one wikimem page + the CLAUDE.md wikimem-index digest rewrite, both produced by the janitor's own repair pass) was VERIFIED BY MEASUREMENT ONLY — 76 of 78 PROJECT pages carry the block, and memgrep validate and lint report 0 findings — and no review fork ran after it, because the review gate's window is per-turn. It is unrelated to this card's subject and is NOT claimed as reviewed. A reader of `930db72b7` itself will never see this note; the honest place for that note is that commit's own message, which is already made and cannot carry it.

## Problem

A supersession is a relation between two cards, but it is recorded as a field on ONE card, and the direction that field lives in has changed once. A reader of the corpus therefore has several ways to learn that card B replaces card A, and they do not agree: the predecessor's `superseded-by:` field, the predecessor's body prose, the successor's `supersedes:` field, and the successor's body prose. The field is the only machine-readable one, and it is the one the board does not read.

The concrete damage was measured, not estimated:

- FIVE of the 14 recorded relations have a reader gap on one side (the five listed in the STATE block), and only TWO are fixable by writing.
- 11 of the 13 records carrying a `superseded-by:` are recorded in ONE direction only (the other 2, `APN5WB2L`<->`5H5PBNEB` and `NT7D8GJN`<->`C455WHV3`, carry BOTH fields and are the only two-sided records in the corpus), so a linter that wanted to police the relation could not — and one of the 11 (`XD8Y62WY` -> `D552QXOU`) has the forward field ONLY, written BY HAND on a card that was later archived, which is the same hand-edit-then-archive hazard issue #179 describes.
- The pillar index stores the backward edge and not the forward one, so even the half that exists is invisible to the board's own graph.

The card's original claim — "never shown to a reader" — was mine, and it was wrong. It is corrected here rather than defended, because the measurement was unambiguous and because a card on the board whose title asserts a false claim is worse than no card.

## Root cause

A relation whose two halves live on two different cards, each written by a different actor, with a canonical direction that changed under a ruling the spec did not catch up with, and no rule anywhere that requires both halves to be present. The doctor's DANGLING-REF rule checks only that the CITED card exists — it fires when a reference names a card that is not there, and says nothing when a relation has one half and not the other. So a half-recorded supersession is invisible to every gate in the codebase, and the two halves can drift apart silently.

THE ROOT CAUSE IS STATED AS THE TWO-HALF MODEL, AND THAT MODEL IS WHAT THE EVIDENCE DOES NOT YET SUPPORT: 11 of 13 records are predecessor-names-successor, which may be the CONVENTION rather than a defect. If it is the convention, then "recorded in one direction only" is not damage, the DANGLING-REF rule is silent FOR THE RIGHT REASON, and the 7 back-fills are 7 mutations that make the corpus LESS uniform by adding a field the convention does not use. This card asserts the two-half model and measures evidence for the one-field model. It cannot be closed until that is settled, and the settling is a manager decision this session cannot make.

## Proposed fix

DECIDED HERE: the five reader gaps are real, and the TWO of them on writable cards are tier none and startable now. NOT DECIDED HERE: the canonical direction, the 7 back-fills, the doctor rule, and the spec contradiction.

1. THE TWO FIXABLE READER GAPS (tier none, startable NOW, and the only part of the original claim that survived measurement). The successors of `2UPK4XZG` -> `9KPN1FOJ` and `WPZP48VV` -> `P9H0Q7SZ` must name their predecessors in their own bodies, so a reader arriving at either card finds the relation. This is a PROSE cross-reference, which is legal in either direction, so it does not wait for the direction ruling. It is a SEPARATE CARD, because this card is about the direction and the census; that card owns the two edits.

2. THE THREE UNFIXABLE GAPS (not a task — a residue). The gap-cards `D77A7D6E`, `7HRDAD0U` and `D552QXOU` are archived and immutable under D8, so their prose can never be completed. A reader arriving ONLY at the other side of those three relations finds nothing. Whether that matters is a question for the direction ruling, because if the predecessor-naming form is the convention, those three are exactly the corpus working as designed.

3. THE BACK-FILL OF THE 7 LIVE SUCCESSORS (tier none to APPLY, but BLOCKED on the direction). The one-command route is measured and works. It is deliberately NOT applied yet, for the reasons in `## Why the 7 back-fills wait`.

4. THE DOCTOR RULE (a separate card, not this one). If one is wanted, it must be DIRECTIONAL and DATED — fire when a relation is one-sided in the direction the ruling mandates, and only for successors that are LIVE. The three unfixable gaps must not be reported as if they could be. The rule also needs the pillar index to carry `supersedes:` (a schema migration), or the walk-vs-index differential (`tests/unit/pillar-graph-cli.test.ts`, which asserts byte-identical output between the two paths) will redden.

5. THE SPEC CONTRADICTION (manager tier, `design/specs/`, NOT THIS CARD). `3P-ZON-07` sanctions a post-archive `superseded-by:` write that the code refuses, and it was last modified one day AFTER the ruling it contradicts. It is the SAME FILE and the SAME CLASS of contradiction as GitHub issue #175, so the two must be ONE manager-tier proposal against `design/specs/3-pillars-spec.md` — two cards on one file with two approvers is a conflict generator.

## Why the 7 back-fills wait

Applying them before the direction is settled would mutate 7 live cards under a rule still in dispute, and would write a field spelling (`[TRDD-…]`) that differs from the corpus's own (`[A1019073]`) and from the form the archive path itself writes. The measurement says the write works; it does not say the write is right. The dependency is not "wait a little": the ruling needs a manager-title agent, and the registry has none (TRDD-J5H1HWOO).

## Where the decision lives

- The canonical direction, and the three unfixable gaps: a manager-tier proposal against `design/specs/3-pillars-spec.md`, merged with issue #175, in `design/proposals/`. It CANNOT be self-approved here — `design/specs/` is a manager-tier path, and no manager-title agent is registered.
- The doctor rule: a separate card, tier none, re-tiered directional + dated + live-successors-only.
- The archive-validation gap (issue #179's ask #4 — validate the fields the archive freezes, AT the archive transition) is UPSTREAM of the doctor rule: it makes an illegal field impossible to reach the archive, where the doctor rule only reports it afterwards. It is a reference here, not scope.

## Verification

- [ ] THE TWO FIXABLE GAPS ARE CLOSED. For `2UPK4XZG` -> `9KPN1FOJ` and `WPZP48VV` -> `P9H0Q7SZ`, the successor's body names its predecessor at least once. MEASURED BEFORE: 0 body hits in the lacking direction for both. The test must assert the HIT, not merely that the two cards are related. TEST SEAM (so the neuter below is performable): a new test file `tests/unit/trdd-supersession-reader.test.ts` asserting, for each of the 2 pairs, that the successor's body text contains the predecessor's 8-char id, case-insensitively, after the frontmatter fence.
- [ ] A NEUTER run: delete the cross-reference from ONE successor and the assertion for that pair must go RED, and the red must be on the MISSING REFERENCE, not on an unrelated precondition.
- [ ] The 7 back-fills, when the direction is settled, are applied with the field spelling the corpus already uses (bare id, unbracketed) and the doctor's raw output (finding lines INCLUDING card ids, not collapsed codes) stays identical, and `why` / `unblocks` stay byte-identical on all 7 successors. The collapsed-codes comparison is NOT sufficient — it cannot detect one finding replacing another.
- [ ] No new permanent warn wall: any doctor rule proposed must fire ZERO times on the healthy corpus after the 7 back-fills, and must not fire on the three unfixable gaps.

## Approval log

- 2026-10-20T05:41:00+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
