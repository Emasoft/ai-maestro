---
trdd-id: 93T8AS7F
title: trddgrep - a card archived with approved false can never be corrected and the archive is what froze it
column: backburner
status: tasked
created: 2026-10-20T18:24:46+0200
updated: 2026-10-20T18:24:46+0200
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
approval-datetime: 2026-10-20T18:24:46+0200
---

# trddgrep - a card archived with approved false can never be corrected and the archive is what froze it

# TRDD-20261020_182306+0200-VAOGFLIF — trddgrep: a card archived with 'approved: false' can never be corrected, and the archive is what froze it

## Problem

`trddgrep validate` reports a card in `design/archived/` with `column: complete` and `approved: false` as `APPROVAL-UNAPPROVED-IN-WORK-ZONE`. Every write verb refuses the card, and each refusal is correct by its own rules: `set` refuses because archived cards are immutable (TRDD-MQE5D28T D8), `move` refuses because moving BACK to `proposal` is a governance decision rather than a transition, and `fix` does not treat `approved:` as repairable.

**The defect was created BEFORE the archive, and the archive made it permanent. That ordering is the actual bug.**

The reproducing sequence, all with sanctioned verbs:

1. `trddgrep new ... --column proposal --min-approval user --authority none` — the card is created in `design/proposals/` with `approved: false` and `min-approval-requirement: user`. Correct.
2. The user rules out of band, and the agent records the ruling with `trddgrep append <ID> "## Approval log" "<the ruling>"`.
3. `trddgrep move <ID> complete --approver user --reason "..."` — the card moves to `design/archived/`. **The `move` verb writes `column: complete` but never sets `approved: true`.** The `approved:` field stays `false`.

So a card whose approver DID rule still says `approved: false`, and once archived, only `set` could fix it — and `set` refuses.

## Why it matters

An archived card with `column: complete` and `approved: false` asserts two contradictory things: that the work is finished, and that nobody approved it. A future session running `trddgrep validate` sees the warning and cannot tell a real missing approval from a mechanical artifact of the move verb.

## Proposed fix

**The move verb is where the defect is created, so that is where it is fixed.** When `move` is given `--approver <title>`, it must set `approved: true` (and the matching `approval-judge` / `approval-datetime`) on the card it moves — the approver has ruled, and the field exists to record that. A move WITHOUT `--approver` leaves `approved:` alone, which is the current behaviour and is correct for a self-mandate.

Two questions to settle by measurement before the fix is written:

- Does `move` today set `approved: true` in ANY path? If it does for some columns and not others, the fix is narrower than "always set it".
- What is the correct `approved:` value for a move to a NON-terminal column, and does the `move` verb ever move a card OUT of `proposal` without an approver?

The secondary question — what to do with a card ALREADY archived in this contradictory state — is separate and is NOT settled by fixing the verb. It is a data-repair question for the existing corpus, and it needs an explicit ruling (the `move` verb's refusal of a backward transition is correct and should not be loosened to make a repair convenient).

## Verification

- A test that mints a card with `--min-approval user`, moves it to `complete` with `--approver user`, and asserts `approved: true`, `approval-judge` and `approval-datetime` are all present.
- A test that moves a card to a terminal column WITHOUT `--approver` and asserts `approved:` is unchanged.
- `trddgrep validate` on a corpus containing such a card reports no `APPROVAL-UNAPPROVED-IN-WORK-ZONE`.
- The pre-existing contradictory card is handled by a recorded decision, not by a silent one.

## Estimated risk

LOW to MEDIUM. The change is confined to the `move` verb's field writes. The risk is a move that DID NOT have an approver now claiming one — so the "without `--approver`" test above is load-bearing, and the guard must be the presence of the flag, not the column being moved to.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/181

## Approval log

- 2026-10-20T18:24:46+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
