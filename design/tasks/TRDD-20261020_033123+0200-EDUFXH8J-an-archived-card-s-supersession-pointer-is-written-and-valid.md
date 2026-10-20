---
trdd-id: EDUFXH8J
title: A supersession pointer reaches a reader only through body prose, and one archived card's pointer reaches no reader at all
column: planned
status: tasked
created: 2026-10-20T03:31:23+0200
updated: 2026-10-20T05:00:21+0200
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
approval-datetime: 2026-10-20T03:31:23+0200
---

# A supersession pointer reaches a reader only through body prose, and one archived card's pointer reaches no reader at all

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-20

THE ORIGINAL CLAIM WAS FALSIFIED BY MEASUREMENT. The card was minted asserting that a supersession pointer is "written and validated but never shown to a reader". That is FALSE. It is written, validated, indexed, mirrored, and shown — in body prose — in 12 of the 13 cases that have a pointer. The title was corrected on 2026-10-20 (a `trddgrep set` on the title only; the filename slug was left alone on purpose, because the filename is the id carrier and a rename is a `git mv` plus a re-verification of every reference to this card).

THE REAL SUBJECT, IN THREE PARTS.

PART 1 — ONE READER-INVISIBLE CASE. `D77A7D6E` -> `A1019073`. The predecessor's `superseded-by:` names the successor in FRONTMATTER ONLY; its body never names it (grep over the body alone: 0 hits). `trddgrep show D77A7D6E` prints the successor id ZERO times. Its Approval log says only "SUPERSEDED by a bulk archival sweep (no approver was recorded)" — a sweep wrote the pointer, so there was no card to name. This is the only case where the prose channel also fails, so it has no fallback. It is the ONE case in the corpus where the original card's claim is true, and it is 1 card, not a class.

PART 2 — THE MACHINE-VISIBLE ASYMMETRY. Across all 756 cards: 13 backward edges (`superseded-by:`), 3 forward edges (`supersedes:`), and only 2 pairs carry BOTH directions. 11 backward-only, 1 forward-only, 0 dangling. BUT the 11 backward-only cases are NOT 11 defects: the predecessor-naming-successor form was the canonical direction before the 2026-09-24 D8 ruling made the archived card immutable, and the code then moved the relation to the replacement (`lib/trdd-doctor.ts:1556-1557`). So most of the 11 are LEGACY-DIRECTION records, not failures — and a naive "one-sided = bad" doctor rule would report 11 permanent warnings on a healthy corpus, which is how a linter gets routed around. Split: 7 of the 11 have a LIVE successor (writable today), 4 have an ARCHIVED successor (unreachable under D8).

PART 3 — THE OPEN QUESTION, WHICH IS NOT MINE TO ANSWER. Which direction is canonical, and from when? The spec says the predecessor form (`3P-ZON-07` at design/specs/3-pillars-spec.md:507 sanctions a post-archive `superseded-by:` write — and that clause was last modified 2026-09-25, ONE DAY AFTER the 2026-09-24 ruling the code implements). The code says the replacement form. `design/specs/` is a manager-tier path (`lib/trdd-watchdog.ts:225` pathFloor), so settling this is a manager decision, and the registry currently has NO manager-title agent.

WHAT IS ALREADY MEASURED, AND IS NOT IN DISPUTE. The `set` verb writes `supersedes:` today with no code change (it polices seven fields, and `supersedes` is not one of them; `lib/trdd-store.ts:1061` setTrddField). All 7 live back-fills were applied to a scratch copy of the WHOLE corpus and all 7 exited 0. The doctor's output after the back-fill is identical to before on the RAW finding lines — 17 findings, the same 17 card ids, the same codes — and `why` / `unblocks` are identical on all 7 successors, because `lib/trdd-graph.ts:218` deliberately excludes both supersession fields. The forward half is read by three places: the doctor's DANGLING-REF rule (`lib/trdd-doctor.ts:1559`), the edit guard's REF_FIELDS (`lib/trdd-edit-guard.ts:42`), and the neighbourhood fixer's CARD_REFERENCE_FIELDS (`lib/trdd-doctor.ts:1800`). It is NOT stored by the pillar index (`lib/pillar/index-build.ts:23` lists only `superseded-by`), so making the board read it is a SCHEMA MIGRATION, not a widened SELECT (`lib/pillar/index-open.ts:21-22` says exactly this).

THE DECISION ORDER IS FIXED, NOT CHOSEN. The 7 back-fills must NOT be applied before the direction is settled: migrating 7 live cards under a disputed rule is how all 7 end up wrong, and it would also introduce a second field spelling — the corpus writes bare ids (`[A1019073]`) and the archive path writes `[${opts.supersededBy}]` (unbracketed), so a back-fill written as `[TRDD-…]` would add a third form. The direction ruling lives in a manager-tier spec card that cannot be approved in this session (no manager-title agent; the AMP transport is down because the ai-maestro server is stopped — TRDD-J5H1HWOO records the registry census).

## Problem

A supersession is a relation between two cards, but it is recorded as a field on ONE card, and the direction that field lives in has changed once. A reader of the corpus therefore has three different ways to learn that card B replaces card A, and they are inconsistent: the predecessor's `superseded-by:` field, the predecessor's body prose, and the successor's `supersedes:` field. The field is the only machine-readable one, and it is the one the board does not read.

The concrete damage is small and was measured, not estimated:

- ONE archived card (`D77A7D6E`) names no successor in its body, so `trddgrep show` gives a reader nothing. This is the only reader-visible defect in the corpus.
- 11 of the 13 recorded supersessions lack the matching half, so a linter that wanted to police the relation could not — and one of those 11 (`XD8Y62WY` -> `D552QXOU`) has the forward half ONLY, written BY HAND on a card that was later archived, which is the same hand-edit-then-archive hazard issue #179 describes.
- The pillar index stores the backward edge and not the forward one, so even the half that exists is invisible to the board's own graph.

The card's original claim — "never shown to a reader" — was mine, and it was wrong. It is corrected here rather than defended, because the measurement was unambiguous and because a card on the board whose title asserts a false claim is worse than no card.

## Root cause

A relation with two halves, each written by a different actor, with a canonical direction that changed under a ruling the spec did not catch up with, and no rule anywhere that requires both halves to be present. The doctor's DANGLING-REF rule checks only that the CITED card exists — it fires when a reference names a card that is not there, and says nothing when a relation has one half and not the other. So a half-recorded supersession is invisible to every gate in the codebase, and the two halves can drift apart silently.

## Proposed fix

NOT DECIDED HERE, and the two candidate directions are genuinely different projects. This card records the measurement and the constraint; the decision itself belongs to the manager-tier spec card (see `## Where the decision lives` below).

1. THE READER GAP (tier none, doable now, and the only part of the original claim that survived measurement). Make the successor of `D77A7D6E` name the predecessor in its own body, so a reader who reaches either card can find the other. `A1019073` is live and writable. This does not require the direction ruling, because a cross-reference in prose is legal in either direction — it is prose, not a field.

2. THE BACK-FILL OF THE 7 LIVE SUCCESSORS (tier none to APPLY, but BLOCKED on the direction). The one-command route is measured and works. It is deliberately NOT applied yet, for the reasons in `## Why the 7 back-fills wait`.

3. THE DOCTOR RULE (a separate card). If one is wanted, it must be DIRECTIONAL and DATED — fire when a relation is one-sided in the direction the ruling mandates, and only for successors that are LIVE. The 4 frozen-successor cases cannot be fixed by writing and must not be reported as if they could. The rule also needs the pillar index to carry `supersedes:` (a schema migration), or the walk-vs-index differential (`tests/unit/pillar-graph-cli.test.ts`, which asserts byte-identical output between the two paths) will redden.

4. THE SPEC CONTRADICTION (manager tier, `design/specs/`, NOT THIS CARD). `3P-ZON-07` sanctions a post-archive `superseded-by:` write that the code refuses, and it was last modified one day AFTER the ruling it contradicts. It is the SAME FILE and the SAME CLASS of contradiction as GitHub issue #175, so the two must be ONE manager-tier proposal against `design/specs/3-pillars-spec.md` — two cards on one file with two approvers is a conflict generator.

## Why the 7 back-fills wait

Applying them before the direction is settled would mutate 7 live cards under a rule still in dispute, and would write a field spelling (`[TRDD-…]`) that differs from the corpus's own (`[A1019073]`) and from the form the archive path itself writes. The measurement says the write works; it does not say the write is right. The dependency is not "wait a little": the ruling needs a manager-title agent, and the registry has none (TRDD-J5H1HWOO).

## Where the decision lives

- The canonical direction, and the 4 frozen-successor cases: a manager-tier proposal against `design/specs/3-pillars-spec.md`, merged with issue #175, in `design/proposals/`. It CANNOT be self-approved here — `design/specs/` is a manager-tier path, and no manager-title agent is registered.
- The doctor rule: a separate card here, tier none, re-tiered directional + dated + live-successors-only.
- The archive-validation gap (issue #179's ask #4 — validate the fields the archive freezes, AT the archive transition) is UPSTREAM of the doctor rule: it makes an illegal field impossible to reach the archive, where the doctor rule only reports it afterwards. It is a reference here, not scope.

## Verification

- [ ] The reader gap is closed: `trddgrep show D77A7D6E` names `A1019073` at least once, and the successor `A1019073` names `D77A7D6E` at least once. MEASURED BEFORE: 0 hits each way. The test must assert the hit, not merely that the two cards are related.
- [ ] A NEUTER run: remove the cross-reference and the assertion above must go RED, and the red must be on the MISSING REFERENCE, not on an unrelated precondition.
- [ ] The 7 back-fills, when the direction is settled, are applied with the field spelling the corpus already uses (bare id, unbracketed) and the doctor's raw output (finding lines INCLUDING card ids, not collapsed codes) stays identical, and `why` / `unblocks` stay byte-identical on all 7 successors. The collapsed-codes comparison is NOT sufficient — it cannot detect one finding replacing another.
- [ ] No new permanent warn wall: any doctor rule proposed must fire ZERO times on the healthy corpus after the 7 back-fills, and must not fire on the 4 frozen-successor cases.

## Approval log

- 2026-10-20T03:31:23+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T05:00:21+0200 — TITLE CORRECTED. The minted title asserted "never shown to a reader", which measurement falsified (12 of 13 pointer-bearing cards name their successor in body prose; `trddgrep show` never prints the `superseded-by:` FIELD at all, so the channel is prose only). A card whose title is known-false is worse than no card, because the board shows titles. Title-only change: the filename slug was deliberately NOT changed, because the filename is the id carrier (`lib/trdd-store.ts:185` idFromFilename) and `trddgrep` resolves cards by filename, so a slug change is a `git mv` plus a re-verification of every reference to this card.
- 2026-10-20T05:00:21+0200 — BODY WRITTEN, recording the measurements and the open decision, and NOT pre-deciding the direction. Two adversarial REVIEW forks and one MEASURE fork ran before this; the MEASURE fork found the falsification of the 13/13 claim (it is 12/13) and the REVIEW fork found that the "doctor output is byte-identical" evidence had collapsed the multiplicity and could not detect one finding replacing another — re-run on the raw lines WITH card ids, the claim holds (17 findings, same 17 cards, same codes). The REVIEW fork's "strongest reason NOT" is accepted and is why the 7 back-fills wait.
- 2026-10-20T05:00:21+0200 — UNREVIEWED COMMIT, DISCLOSED. The commit `930db72b7` earlier in this session (a `metadata:` block on one wikimem page + the CLAUDE.md wikimem-index digest rewrite, both produced by the janitor's own repair pass) was VERIFIED BY MEASUREMENT ONLY (76 of 78 PROJECT pages carry the block; memgrep validate and lint report 0 findings) and was NEVER adversarially reviewed. It is not part of this card's subject and it is not claimed as reviewed.




