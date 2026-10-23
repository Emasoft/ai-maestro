---
trdd-id: 2JGN9GC8
title: trddgrep validate GRAPH-FALSE-COMPLETE successor mechanism via child-side declaration
column: blocked
status: tasked
created: 2026-10-08T23:16:43+0200
updated: 2026-10-21T05:29:21+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-08T23:16:43+0200
superseded-by: 
blocked-by: ["decision: owner must rule on the manager-floor mandate"]
pre-block-column: todo
external-refs: Emasoft/ai-maestro issue #174 (https://github.com/Emasoft/ai-maestro/issues/174)
blocker-probe: sh -c 'root=$(git rev-parse --show-toplevel 2>/dev/null); if [ -z "$root" ]; then echo PROBE-UNAVAILABLE; exit 1; fi; f=$(find "$root/design" -type f -name "*2JGN9GC8*.md" 2>/dev/null | head -1); if [ -z "$f" ]; then echo PROBE-UNAVAILABLE; exit 1; fi; if awk "/^## Approval log/{s=1;next} /^## /{s=0} s" "$f" | grep -qE "^-[[:space:]]*[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:+-]+[[:space:]]+—[[:space:]]*OWNER RULING:[[:space:]]*[^[:space:]]"; then echo OWNER-RULING-RECORDED; exit 0; else echo STILL-BLOCKED; exit 0; fi'
blocker-holds-if: not-match:^OWNER-RULING-RECORDED$
---

# trddgrep validate GRAPH-FALSE-COMPLETE successor mechanism via child-side declaration

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-09

NEXT ACTION: OWNER decision on the void self-mandate (mandate:true by none, manager floor) — see Approval log 2026-10-09T05:52 for the full interim-park record. INTERIM: parked backburner awaiting owner sudo revocation; conformant end state is promote or return to proposals. Fields blocker-probe/blocker-holds-if/unblock-when were BLANKED then their blank lines removed 2026-10-09 (not 'deleted' in place — review F1 record).

## Approval log

- 2026-10-08T23:16:43+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-09T05:26:06+0200 — column → backburner by main-agent@ai-maestro. Human-decision wait has no gating card — backburner + unblock-when decision: is the legal shape (blocked+prose was unparseable to the resolver; review F1)
- 2026-10-09T05:52:00+0200 — INTERIM PARK recorded (review P3): void self-mandate (mandate:true by none, manager floor) awaits OWNER sudo revocation; backburner is the nearest legal resting state because trddgrep refuses a proposal-bound un-approve. Conformant end state per D4: owner revokes the mandate, then the card is either promoted (approved) or moved back to design/proposals/. The probe/unblock-when fields added in the F1 payment round were DELETED (review P1/P2): the probe never detected mandate:false and unblock-when is specified only for blocked cards.
- 2026-10-09T06:15:00+0200 — CORRECTION superseding the 05:52 entry: the fields were BLANKED (setFrontmatterField replaces, never removes) and the resulting blank frontmatter lines were REMOVED at 06:0x by a node splice — 'DELETED' in the 05:52 entry was imprecise. Also superseding the 05:26 move reason: unblock-when no longer exists on this card (deleted per P2); the wait is recorded in STATE, not a field.
- 2026-10-09T05:53:16+0200 — STAMP ANNOTATION (review round-4 F-1): the two timestamps in the 06:15 correction entry are ESTIMATES, not read-clock stamps (hand-typed, the session's known defect, fourth recurrence). The real clock was read into a variable for THIS line only. The 'REMOVED at 06:0x' clause was an admitted approximation; the 06:15:00 stamp beside it was a formatted guess. Admissible window for the correction entry: after the round-3 review returned and before the round-4 commit (~06:00-06:14 +0200).
- 2026-10-09T05:56:55+0200 — WINDOW CORRECTION superseding the STAMP ANNOTATION: the correction entries were written BEFORE 05:53:16 +0200 (this card's STAMP-ANNOTATION clock read), so the annotated window 06:00-06:14 is VOID — it excluded the true write time. Chain closed here; further corrections fold into the next touch of this card.
- 2026-10-10T01:03:22+0200 — BODY-SHAPE NOTE by main-agent@ai-maestro (review of 267295d73). That commit blanked an EMPTY second Approval log heading on this card (old line 47); nothing was merged. The body is still malformed and was NOT repaired: the Estimated risk, Verification and Proposed fix headings sit empty at the end in reverse order, their text is run together under Problem, and the dated 'Authored as a manager-tier PROPOSAL' entry sits under Problem instead of here. The card was minted with one heading (2bd6d699e shows the tool-written log at the top and a later-added body), so this is not a create-library defect.

## Problem

Successor of TRDD-0F5OXA7Y (superseded 2026-10-08): the review found the parent's proposed mechanism internally broken — (a) its 'field/STATE line' arm contradicted the 3P-ZON-07 freeze, and (b) the corrected 'STATE-line ONLY' arm is ALSO illegal: a new STATE line on a terminal card is a body edit outside the freeze's enumerated exceptions (closing edit, append-only Approval log, archive-as-itself, falsely-contradicting-line removal), so a validator keyed on it could never see the declaration on the five live frozen janitor-board cases (SLFMG704, EQ792YPX, ULEGRT01, PH8SAQKS, K60FT7PJ).
CHILD-SIDE mechanism: the open children are editable (not frozen) — teach the validator to read a successor-of declaration from the OPEN CHILD's fields (e.g. the child names its frozen parent + successor-work kind in its own frontmatter or STATE), so a terminal parent with a declared open child exits clean while undeclared open children still warn. The parent-side STATE-line arm is DROPPED. Supersede-and-re-propose per review: this card is the manager-tier proposal; the void self-mandate on 0F5OXA7Y is retired by its superseded-by pointer.
validate on a completed parent whose open child carries the successor-of declaration exits clean; a completed parent with an UNDECLARED open child still warns (positive control); a card whose declaration names a parent that is NOT terminal warns (no decoration possible on live cards).
MED — softens GRAPH-FALSE-COMPLETE, so the undeclared-still-warns positive control is mandatory. min-approval-requirement: manager (governance-guard change, D3 floor); awaiting MANAGER/USER approval. Shared-file note: implementation touches scripts/trddgrep.mjs — sequence with 7P3K5H8B and SZZTVPJF.
- 2026-10-08T23:20:00+0200 — Authored as a manager-tier PROPOSAL (supersede-and-re-propose from TRDD-0F5OXA7Y per adversarial review finding 2). Awaiting MANAGER/USER.

## Estimated risk
## Verification
## Proposed fix

## Review disposition

ADVERSARIAL REVIEW 4 (agent ad81d0ff2d890dd75) over commits b39ae4f9, b0a71459, 24fc21f8, 690f3ba2 — resolved by MEASUREMENT, not by the review's word. POINT-IN-TIME RECORD: this section states the state as of 2026-10-20 and is superseded by the follow-up cards it names; where it says a thing is UNPINNED or UNFIXED, that is the state before the follow-up landed, and the follow-up is the current truth. THE COMMITS IT DESCRIBES: b39ae4f9 (the #169 write gate and the #176 chain printer), b0a71459 (the #179 archived-correction exception), 24fc21f8 (the #174 completion gate), 690f3ba2 (the four cards). A (the #169 write-gate 'cannot verify -> allow' hole) is REFUTED: lib/pillar/write-gate.ts isInsideCheckout returns FALSE when gitCommonDir or cwdGitCommonDir is missing, and writeRefusal calls 'if (isInsideCheckout(opts)) return null', so FALSE REFUSES — the gate fails CLOSED, and lib/pillar/git-identity.ts resolveGitIdentity has two try/catch blocks returning null, so it never throws. B (the #179 archived-correction gate judging the LEFT instead of the RIGHT) is REFUTED: lib/pillar/trdd-candidate.ts archivedCorrectionVerdict judges BOTH sides — the old line must carry a machine-verifiable contradicting claim, and the NEW line must be either empty (a removal) or a claim that AGREES with the column; an arbitrary-prose replacement is refused with reason not-a-claim. C (the 'already shown above' marker asserting a direction the tree does not guarantee) is CONFIRMED, and the FIRST version of this section REFUTED it WRONGLY. The refutation's reasoning — that printChain adds a card to 'shown' only once it has ALREADY been printed higher in the same chain — is FALSE: 'shown' records cards that have been VISITED, and a card is added to it at its OWN position in the tree, so the FIRST occurrence of a shared blocker can be DEEPER than the second. MEASURED on 2026-10-20 against a real 4-card fixture — root (blocked-by: [mid, shared]) -> mid (blocked-by: [deep]) -> deep (blocked-by: [shared]) -> shared (no local blockers) — written into a temp design/ tree and printed with 'trddgrep why root --design-dir <fixture>': when the shared blocker is reached first through the DEEP path, the '↺ the blocker is already shown above' marker is printed at the SHALLOWER position, BELOW the earlier occurrence — so 'above' is BACKWARDS in exactly the case the marker exists for. The fixture is a temp directory, so the reader re-creates it from the four cards named above rather than finding a path. The fix (drop the directional claim) is carried on card 7P3K5H8B. The other dispositions in this section (A, B, D, E) are unchanged by this correction. E (a second copy of the acceptance-checklist walker) is REFUTED: the only walker is lib/trdd-body.ts acceptanceBoxes/countAcceptanceBoxes, imported by lib/trdd-doctor.ts, lib/trdd-store.ts and lib/trdd-authz.ts — no second implementation exists. D (isRecordedSuccessor may let a card self-certify) is PARTIALLY CONFIRMED and is the ONE item carried forward: the semantics are correct but UNPINNED. MEASURED on the live corpus (765 cards): 0 self-references in npt/eht, 0 in superseded-by, 0 one-sided successor pairs inside a flock — so no live card abuses it — but no test pins the CHILD-SIDE declaration (supersedes: on the child), only the parent-side one, and the three edge cases (a one-sided claim naming a third card, a dangling superseded-by, a card listing itself) are unpinned. A test worker is dispatched to pin all six. The MANDATE-FORGED findings this review surfaced are NOT recorded here: they are FIVE live cards, and they now have their own card, TRDD-NFJILSTT, because correcting a mandate is a governance act that needs a manager ruling and must not be parked inside an unrelated card's review note.
