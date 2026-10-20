---
trdd-id: NFJILSTT
title: Five live cards carry a self-mandate on a manager floor that no approver ever granted
column: todo
status: tasked
created: 2026-10-20T20:02:55+0200
updated: 2026-10-20T20:04:26+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: audit
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T20:02:55+0200
---

# Five live cards carry a self-mandate on a manager floor that no approver ever granted

## Approval log

- 2026-10-20T20:02:55+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T20:03:00+0200 — FILED by main-agent@ai-maestro from the ADVERSARIAL REVIEW of the #174/#176/#179/#171 dispositions, which found a MANDATE-FORGED finding parked inside another card's Review disposition where nothing tracked it. The finding was re-measured against the live corpus and is FIVE cards, not one. This card's own `min-approval-requirement` is 'none' (filing a finding is Tier 0), and its own self-mandate is therefore CONFORMANT under the D4 predicate (issuer rank 0 >= floor rank 0) — unlike the five it names, whose floor is 'manager' (rank 3). Filing a finding is not the act that needs a ruling, and the card asks for none on its own filing; every ACTION it proposes is Tier 2 and is listed as such, but every ACTION this card proposes — revoking a mandate, returning a card to design/proposals/, or editing a terminal card — is Tier 2 and needs a MANAGER ruling. No action has been taken.

## Resting state
This card is in `column: todo`, and it DELIBERATELY does not carry a `blocked-by:`. It waits on a RULING, and a ruling is not a card: a `blocked-by:` entry must name a card that exists, and a pseudo-id naming the missing ruling would be an UNKNOWN-BLOCKER finding — a wait expressed as a broken reference. It is in `todo` rather than `backburner` because it is not deferred by choice: `backburner` means work the board has chosen to skip, and this is work that is READY and waiting on an answer, which is what `todo` is for. The wait itself is named in the Problem and Proposed fix sections and, once the ruling is made, it is recorded in this card's Approval log. If a future ruling wants a machine-checkable wait, the conforming shape is a card of its own carrying `decision:` (the legal non-mangling decision blocker) and this card's `blocked-by:` naming that card.

## Problem

FIVE live cards carry `mandate: true` issued by 'none' (rank 0) on a card whose `min-approval-requirement` is 'manager' (rank 3) — the D4 watchdog's MANDATE-FORGED error. A mandate is only an approval when the issuer outranks the floor, so these five were never approved by anyone. MEASURED 2026-10-20 with `trddgrep validate --rule MANDATE-FORGED`: 2JGN9GC8 (design/tasks), JLA4OG1M (design/tasks), 41M8XTVK (design/tasks), and 0F5OXA7Y + KU4SI6MQ (design/archived). The two in design/archived/ are the hard half: a terminal card's body is frozen by IND base rule 12, and its approval fields are exactly what a correction would have to change. The other three are in design/tasks/ and are editable. WHY THIS IS A CARD AND NOT A NOTE: correcting a mandate is a GOVERNANCE act, not a lint fix — revoking a self-issued mandate and returning the card to design/proposals/ (or promoting it after a real approval) is a Tier-2 action on a card whose floor is 'manager', and 41M8XTVK is additionally `task-type: security`. The D4 watchdog is the mechanism that detects this, but a watchdog that silently edits a card's approval fields is making the same approval decision it was built to check. It must be reported, and the ruling must be made by whoever holds the authority.

## Proposed fix

Three tiers, in order of blast radius. (1) For the three cards in design/tasks/ (2JGN9GC8, JLA4OG1M, 41M8XTVK): the conformant end state is either a REAL approval recorded by whoever holds the manager title, or the mandate revoked and the card returned to design/proposals/ with `column: proposal` and `approved: false`. Which of the two depends on whether the work the card describes was actually reviewed and accepted by a manager — a question only the owner or a MANAGER can answer, and the card body is the evidence they read. (2) For the two cards in design/archived/ (0F5OXA7Y, KU4SI6MQ): rule 12 freezes a terminal card's body, and the review-disposition exception added for a machine-verifiably contradicting body line does NOT extend to frontmatter approval fields. These two need an explicit ruling on whether a FORGED mandate on a terminal card is correctable the way a contradicting body line is, or whether it must be corrected by a NEW card that records the correction. Do not edit them until that ruling exists. (3) The TOOL: the D4 watchdog's MANDATE-FORGED check currently only DETECTS. Decide deliberately whether it should also AUTO-CORRECT (revoke the mandate, move the card) or only report — and record the decision. Auto-correcting a forged mandate is a Tier-2 governance act performed by a linter, and the ai-maestro approval overlay requires MANAGER permission for anything of that shape. Whichever way it goes, the decision must be WRITTEN DOWN, not implied by the tool's silence.

## Verification

TWO SEPARATE ACCEPTANCE CRITERIA, because the single criterion previously written here passes whichever way the ruling goes and therefore verified nothing about the ruling. (1) THE RULING IS RECORDED: this card's Approval log carries an explicit written decision on the three questions the Problem raises — the conformant end state for each of the three open cards, whether a forged mandate on a TERMINAL card is correctable in place or must be corrected by a NEW card, and whether the D4 watchdog AUTO-CORRECTS or only REPORTS. A ruling that is not written down is not a ruling, whatever the tool's silence implies. (2) THE FIVE CARDS ARE CONFORMANT: `trddgrep validate --rule MANDATE-FORGED` over the live corpus returns ZERO findings, and for each of the five cards the fix is verifiable by reading its frontmatter: `mandate:` is false OR the mandate was issued by a title that outranks the card's `min-approval-requirement` (the D4 predicate authority(mandated-by) >= authority(min-approval-requirement)). The two archived cards additionally need criterion (1) recorded before any edit. NOTE: criterion (2) alone would also be satisfied by a watchdog that auto-corrects, which is exactly why it is stated second and paired with (1).

## Estimated risk

MEDIUM for the three open cards (a mandate revocation moves a card out of the authorized-work set, so anything depending on it becomes blocked — that is the correct outcome, but it is visible). HIGH for the two archived cards (editing a terminal card's approval fields touches the immutability rule; the wrong move is worse than leaving the finding open). The tool-level decision is MEDIUM: making the watchdog auto-correct changes behaviour for every future corpus, so it needs the ruling recorded before it is implemented.
