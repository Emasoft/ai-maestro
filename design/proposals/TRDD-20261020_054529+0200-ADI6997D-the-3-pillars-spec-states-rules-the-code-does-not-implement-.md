---
trdd-id: ADI6997D
title: The 3-pillars spec states rules the code does not implement, and the code implements rules the spec does not state
column: proposal
status: proposed
created: 2026-10-20T05:45:29+0200
updated: 2026-10-20T05:45:29+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: docs
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
approved: false
---

# The 3-pillars spec states rules the code does not implement, and the code implements rules the spec does not state

The spec clause edits are named in the body; the file they target is `design/specs/3-pillars-spec.md` (spec-version 4.0.0).

## Problem

`design/specs/3-pillars-spec.md` (spec-version 4.0.0) contradicts the shipped code and the owner's 2026-09-24 rulings in two places. Both are measured, not suspected. Neither can be fixed by an agent: the spec is a manager-tier path (`lib/trdd-watchdog.ts:225` pathFloor puts `design/specs/` at manager tier), so a self-minted card cannot authorize it. This card is the proposal.

**Contradiction 1 — the `refused/` folder does not exist (issue #175).**

- `3P-ZON-01` (spec line 451) mandates exactly FOUR lifecycle folders per scope root: `proposals/`, `tasks/`, `archived/`, and `refused/`.
- `3P-ZON-02` (spec line 457) maps `refused/` to `column: refused`.
- `3P-ZON-04` (spec lines 473-475) requires a refused proposal to MOVE to `refused/`.
- The owner ruled 2026-09-24 that there is NO `design/refused/` folder: `refused` is a COLUMN and the card STAYS in `design/proposals/`, open and editable. Recorded in `Emasoft/ai-maestro-janitor#309`; the janitor's shipped rules follow it (janitor commit 237cf471, not yet released).
- The code follows the ruling, not the spec: `scripts/trddgrep.mjs`'s `move` refuses a card back to `column: proposal` only from `proposals/`, and the `refused` branch is a COLUMN edit that leaves the file in `proposals/`.
- The corpus still carries the spec's shape, and the consequence is WORSE than a lint warning: `design/refused/` EXISTS on disk with 3 cards in it (`Q47OTJ14`, `V630G4CY`, `VCEWKBQX`), and the doctor flags it (`LEGACY-REFUSED-FOLDER`, one WARN in `trddgrep lint`). But those 3 cards are ORPHANED, not merely misplaced: the code deliberately does not treat `refused` as a zone at all (`lib/pillar/kinds.ts:119-123` and `lib/trdd-vocabulary.ts:205-207` — `column: refused` resolves to `proposals/`), so no tool reads that folder. MEASURED: `trddgrep show Q47OTJ14` answers "no TRDD with id 'Q47OTJ14' in either root", and the board (`trddgrep board --porcelain`) never lists any of the three. So the stale spec did not merely produce three misplaced cards — it produced three cards that are INVISIBLE to every board query, to `trddgrep show`, and to the kanban, while still sitting in the repository. The spec is not merely stale prose; the stale spec is what produced three orphaned cards

**Contradiction 2 — `3P-ZON-07` sanctions a write the code refuses.**

- `3P-ZON-07` (spec lines 508-512) says a card in `archived/` is frozen, and that "only `updated:` and `superseded-by:` may change afterwards".
- The code refuses BOTH. `lib/trdd-edit-guard.ts` and the archive guard refuse any write to an archived card, and the guard's own comment states it: "archived cards are immutable, definitive history (TRDD-MQE5D28T D8); nothing may change one, not even `updated:` or the Approval log".
- The spec clause was last modified 2026-09-25, ONE DAY AFTER the 2026-09-24 ruling it contradicts — so the spec is newer than the ruling and still wrong, which means it was not written from the ruling.

The consequence is measured, not theoretical. The supersession relation is recorded as two fields on two cards: `superseded-by:` on the predecessor and `supersedes:` on the successor. The canonical direction changed when D8 froze the archive, and the only sanctioned way to record a supersession (writing `superseded-by:` on an archived predecessor) is now ILLEGAL. 5 of the 14 recorded supersessions in the corpus therefore lack a reader-visible pointer on one side, and 3 of those 5 gap-cards are archived, so their prose can never be completed (D8). The full census is in TRDD-0L48DC4I.

## Root cause

The spec and the code are two independent records of the same rules, and only one of them is updated when a ruling changes. The two contradictions are the same defect at two clauses: **the spec states a rule that the code does not implement, and the code implements a rule the spec does not state.** Nothing in the pipeline detects the divergence — `trddgrep validate` checks each card against the rules, never the spec against the implementation. The doctor's `LEGACY-REFUSED-FOLDER` warn is the closest thing to a detector that exists, and it fires on the CORPUS (3 misplaced cards) without ever naming the spec clause that put them there.

## Proposed fix

ONE card, ONE file: `design/specs/3-pillars-spec.md`. Two clause edits, no code change, and a bump of `spec-version` per 3P-VER-01.

**Edit A — align the `refused` mapping with the 2026-09-24 ruling.** Affects `3P-ZON-01` (the four-folders list), the folder-lifecycle line at 453, the zone-column mapping at 457-458, and `3P-ZON-04` (473-475). The change: `refused/` is NOT a lifecycle folder; `refused` is a COLUMN that lives in `proposals/`. `3P-ZON-01` becomes three lifecycle folders, and `3P-ZON-04` becomes "a refused proposal keeps `column: refused` in `proposals/`, carries `approved: rejected`, `approval-judge:`, `approval-datetime:`, and `MUST NOT` be archived" — the semantic distinction the clause exists to protect ("never approved" vs "once approved and now finished") survives intact, because it was never about the FOLDER. The three cards currently in `design/refused/` are a separate migration and are NOT in this card's scope; they are named here so the clause edit and the migration can be sequenced deliberately rather than the clause landing on a corpus that still violates it.

**Edit B — make `3P-ZON-07` state the code's actual freeze.** The clause currently grants two post-archive mutations (`updated:` and `superseded-by:`). The code grants NONE. The clause must either (a) be rewritten to say a card in `archived/` is frozen in full — body, frontmatter, `updated:`, and the Approval log — with the D8 citation and the one narrow exception the rules already carry (a machine-verifiably false body line MAY be removed), or (b) be kept and the code changed to honour it, which is a much larger change and would re-open the archive's central property. (a) is what the code implements and what the owner ruled; the spec should say so. If the owner prefers (b), the spec must first gain the code change, and that is a separate, larger card.

**Edit C — the direction of the supersession record, stated once.** The supersession relation needs a canonical direction and a sanctioned way to record it, and it must survive the archive freeze. Either the successor's `supersedes:` is the canonical field (the predecessor is then immutable, which the code already guarantees), or a post-archive `superseded-by:` write is sanctioned (which the code currently forbids, and Edit B would have to keep forbidding). The first is what the code permits today. TRDD-0L48DC4I records the measurement; the ruling that chooses between them belongs here, in the spec, and to the manager.

**Edit D — require a reader-visible pointer at supersession time.** If a supersession must be readable, the spec should say where the pointer lives. Body prose is the only surface that survives the archive freeze, so the clause to add is: a card that supersedes another names its predecessor in its BODY, because the predecessor may be archived and immutable. This is a small MUST, and it is the one that would have prevented the 5 gaps.

**NOT IN THIS CARD.** The archive-transition validation of the fields the archive freezes (issue #179's ask 4) is CODE work in `lib/trdd-store.ts`/`lib/trdd-doctor.ts` and is upstream of the doctor rule TRDD-0L48DC4I contemplates: it makes the illegal field impossible to reach the archive with, while the doctor rule only REPORTS it after the fact. It belongs in its own card, and it should land before that doctor rule, not after. The one-way door out of `design/archived/` (issue #179's asks 1-2) is also code work and a separate card.

## Verification

- [ ] `trddgrep validate` reports no new finding, and the 3 ORPHANED cards in `design/refused/` (`Q47OTJ14`, `V630G4CY`, `VCEWKBQX`) are VISIBLE: `trddgrep show <id>` resolves each one and `trddgrep board --porcelain` lists it. Visibility is the bar, not a folder shape — a card that no tool can reach is a card the board does not count, so moving it to `proposals/` with `column: refused` satisfies both the ruling and the board. The doctor must not be left warning about a shape the spec still mandates.
- [ ] Every clause in the spec that mentions a `refused/` FOLDER is gone; every mention of `refused` as a COLUMN survives. `grep -n "refused/" design/specs/3-pillars-spec.md` returns only the historical/quote lines, if any.
- [ ] `3P-ZON-07` states the freeze the code implements, and a reader can tell from the clause alone whether a post-archive write is legal.
- [ ] The supersession direction is stated ONCE, and every clause that touches supersession (the direction, the pointer's surface, and the archive freeze) agrees with it.
- [ ] A NEUTER run: revert each of the four edits one at a time and confirm the corresponding spec-to-code disagreement is detectable. If a reverted edit leaves no observable disagreement, that edit is prose the code does not depend on and should not be in the card.
- [ ] `specgrep validate` (or the spec lint) is clean, and `spec-version` was bumped per 3P-VER-01.

## Estimated risk

LOW for the spec text itself: no code reads these clauses, and no runtime behaviour changes. MEDIUM for the corpus consequence — the spec edit makes the 3 cards in `design/refused/` a visible violation rather than a sanctioned state, so the migration must be sequenced with the clause edit or the doctor warn wall grows. The clause edit touches the same file as Edit C's ruling, so a single manager decision covers all four edits and they should be made together.

## Approval log
