---
trdd-id: U5IPD588
title: An archived TRDD cannot be annotated, so a superseded claim stays in the archive
column: planned
status: tasked
created: 2026-10-20T02:20:51+0200
updated: 2026-10-20T02:25:42+0200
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
approval-datetime: 2026-10-20T02:20:51+0200
priority: 2
---

# An archived TRDD cannot be annotated, so a superseded claim stays in the archive

## Approval log

- 2026-10-20T02:20:51+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Proposed fix

The fix is a SANCTIONED, NARROW annotation channel for archived cards — not a general edit. The property to preserve is that a terminal card's ASSERTIONS are frozen (its prose must not be revised after the fact, because a reader who saw the card at close time must find the same words later). What is missing is a way for the ARCHIVE to say "this card's body was superseded on <date> by <id>, read that for the current claim" — a fact about the card's HISTORY, not a revision of its content. Options, in the order I would try them: (1) a dedicated frontmatter field on an archived card, e.g. `superseded-claim:` / `body-superseded-by:`, writable ONLY on an archived card and ONLY when it names a card that exists; the tool would allow this one field and nothing else, and the field's presence would be visible to `trddgrep show` so a reader of the archive sees it without opening a successor; (2) an archive-level index the tool maintains (a per-zone manifest mapping each archived card to its successors), so the correction is reachable from the archive without a pointer on the card itself; (3) at MINIMUM, a lint finding that reports any archived card whose body contains a claim that a live card supersedes — the linter reads both, the archive stays immutable, and the FINDING is what makes the gap visible. Option 3 changes the doctor's behaviour, so it lands at the manager tier the objective floor requires (the same tier TRDD-XGVZUNU4 sits at); options 1 and 2 are narrower and may be tier none. Whichever is chosen, it must NOT permit editing an archived card's PROSE — that is the invariant the immutability rule protects, and a fix that trades it away would be worse than the gap.
THE OPTIONS ARE NOT EQUALLY VIABLE, AND ONE OF THEM MAY NOT BE (round 15 asked whether 'a live card supersedes an archived card's body' is MECHANICALLY DETECTABLE, and it is not): option 3 (a lint finding) rests on deciding that one card's body SUPERSEDES another's. That is a SEMANTIC judgement, and the project has two standing lessons against it: a LINT MUST NEVER EXECUTE THE CORPUS IT LINTS (a lint that judges supersession semantically is an LLM in a linter, running over a PUBLIC repo's agent-writable cards), and A MACHINE-PARSED TABLE IS NOT A PLACE FOR PROSE (no two card bodies are byte-identical, so an exact-string comparison would fire on nothing). So option 3 is not merely weaker — it may be INFEASIBLE in the form stated, and it is retained ONLY in a weakened form: a lint that reports an archived card whose `superseded-by:` NAMES a card that exists while the archived body still contains a string the successor's body has replaced (a STRING-level signal, mechanical and narrow), which catches the concrete instance and not the general case. OPTIONS 1 AND 2 ARE THE PREFERRED SHAPE, and they are the only ones that satisfy the first acceptance box: a signal visible FROM THE ARCHIVED CARD (option 1) or from the archive's own index (option 2). A lint finding lives in the lint's OUTPUT, so it is visible to a reader who RUNS the lint — not to one who opens the archive — and that difference is exactly what the first box is written to require.

## Verification

- The remedy is proven to work from the ARCHIVE side: a reader who opens the archived card (and does NOT open the successor) must be able to see, from the archived card alone, that its body carries a superseded claim and which card supersedes it. A test that renders the archive view and asserts the signal is present is the honest shape — NOT a test that the successor mentions the archive, which is the cross-reference the gap already has.
- The immutability invariant is still pinned: a write to an archived card's PROSE must still be refused after the remedy lands, with the same refusal. A remedy that made the archive writable would be a regression dressed as a fix, and this box is what distinguishes the two.
- The remedy is a CHANNEL, not a loophole: whatever field or index is added, it must be possible to write ONLY the supersession fact and not any other change — the tool must refuse a prose edit in the same breath it accepts the annotation. A neuter run (allow a prose edit) must be RED.
- The concrete instance is repaired by the remedy: TRDD-QJYKURIL's archived body must become visibly superseded to a reader who never opens TRDD-XGVZUNU4. Since the archive is immutable, the repair is the remedy's doing, not a hand edit — and that is the point of the card.
- SCOPE NOTE ON THE FIRST BOX: it is SCOPED TO OPTIONS 1 AND 2, and the card says so — a lint finding (option 3) cannot deliver a signal visible from the archived card, because a lint's output is in the lint's output, not on the card. The first box therefore SELECTS between the options, and option 3 stands as a fallback for a different reason (its mechanical, string-level form), not as a co-equal candidate.

## Problem

A TRDD that reaches a terminal column and is archived becomes IMMUTABLE: the tool refuses any write to it — an append, a revision, an `updated:` bump, even an Approval-log line. MEASURED 2026-10-20: an append to the archived TRDD-QJYKURIL was ATTEMPTED and REFUSED with "the card is in design/archived/ — archived cards are immutable, definitive history (TRDD-MQE5D28T D8); nothing may change one, not even `updated:` or the Approval log". The refusal is CORRECT for a terminal card's own prose — a card in `complete` must not have its facts revised. But it leaves a gap with no sanctioned remedy: when a card is archived and its body is later found to hold a claim SUPERSEDED BY A LATER CARD, the archive cannot be corrected, and the only mitigation is a CROSS-REFERENCE — the archived card's `superseded-by:` field names the successor, the successor carries the corrected claim, and any card that points at the archived one repeats the correction. A reader who reaches the archive WITHOUT following the pointer reads a stale claim, and NOTHING in the archive tells them so. The concrete instance: TRDD-QJYKURIL's body holds the two-tree form of the absence claim, which the successor TRDD-XGVZUNU4 supersedes with a widened, bounded, machine-scoped form; the archive still holds the old one, permanently.
THIS GAP WAS FOUND BY A REVIEW CHAIN, NOT BY A DEFECT REPORT — which is itself the argument for fixing it. Fourteen review rounds on TRDD-0SRD09AX each surfaced one more layer where a claim and its evidence had drifted, and the last found that the mitigation for a stale archived claim is a cross-reference nobody is obliged to follow. A future card author who reads the archive, believes the stale claim, and never opens the successor inherits a false statement about a security property, and no mechanism would have told them. The same shape of gap appears anywhere the governance model makes an artefact permanent WITHOUT giving it a way to point at what supersedes it.
THE CONCRETE INSTANCE: TRDD-QJYKURIL's body holds the two-tree form of the absence claim, which the successor TRDD-XGVZUNU4 supersedes with a widened, bounded, machine-scoped form; the archive still holds the old one, permanently. (This card is itself the successor-side remedy for that instance's cross-reference — but it is a REMEDY FOR THE GAP, not a repair of the archived card, which the tool forbids.)
TIER, DISCLOSED (round 15 noted the commit body did not state it): this card is self-mandated at tier `none`. The reasoning, stated here rather than assumed: DESCRIBING a governance question is not itself a governance change — this card proposes REMEDIES and asks which is right; it does not change a rule, a persona, a baseline or a runtime linter. Note that its option 3 WOULD change lib/trdd-doctor.ts, and that change is what lands at the manager tier (the same tier TRDD-XGVZUNU4 sits at) — the tier follows the CHANGE, not the card. This card TRACKS the archive gap; it does not FIX it. The gap is live in the archive right now, and the concrete instance (TRDD-QJYKURIL's stale claim) is still there — that is what this card exists to make trackable.
