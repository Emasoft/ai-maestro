---
trdd-id: XSO1W5PR
title: trddgrep - supersedes is a backward pointer only so a correction filed against an archived card never reaches a reader of that card
column: todo
status: tasked
created: 2026-10-20T18:25:15+0200
updated: 2026-10-20T18:59:48+0200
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
approval-datetime: 2026-10-20T18:25:15+0200
---

# trddgrep - supersedes is a backward pointer only so a correction filed against an archived card never reaches a reader of that card

# TRDD-20261020_182306+0200-ME5LEQWH — trddgrep - supersedes is a backward pointer only so a correction filed against an archived card never reaches a reader of that card

## Problem

The tool's own rule for correcting an archived card is: *"Record that a newer card replaces it with `supersedes: [id]` on the replacement, never by rewriting the archived card."* (TRDD-MQE5D28T D8.) That works as written — but `supersedes:` is a BACKWARD pointer, and the direction that matters is missing.

The archived card is immutable, so no forward pointer can be added to it — and `supersedes:` on the replacement points back, not forward. A reader who opens the archived card directly is never told a correction exists.

Measured surfaces, on a real correction (card `8BXXNOPQ` archived with a defect in its `## Approval log`, corrected by a newer proposal `LVED6ZUU`):

| surface | carries the defect? | is the correction reachable? |
|---|---|---|
| the archived file, read directly | **yes** | **no** — the file names no successor |
| `trddgrep show 8BXXNOPQ` | **yes** | **no** — nothing in the card names the successor |
| `trddgrep 8BXXNOPQ` (bare search) | yes | **yes**, but only because the successor's body happens to name the id |
| `trddgrep` board, `next`, `roots` | n/a — the archived card is off the board | only if the reader opens the successor's subject, which is about the DEFECT, not the original work |
| `git log` on the archived card's path | yes | **no** — the correction touches a different path |

The ONE surface that reaches the correction is the bare search, and only because the successor's body happens to name the id. That is a body-text accident, not a mechanism: remove the mention and the linkage disappears, because `supersedes:` is not indexed for search and is not surfaced by `show`.

## Why it matters

The defect class this pattern exists for is a **false statement in an audit trail** — here an approval-log entry recording a ruling the owner never gave. Such a defect is invisible to readers who do not already suspect it: the archived card is tidy, it has a checklist, it has a dated approval, and it is off the board. A remedy that only reaches readers already looking for the problem is a weak remedy for a problem whose entire nature is that it is invisible to readers who are not.

## Proposed fix

**THE ISSUE PROPOSES: give `supersedes` a forward half.** The `move` verb already has a `--superseded-by ID` flag — the forward direction exists as a mechanism — and when a card is archived as superseded by a newer card, the archived card should carry `superseded-by: <id>`, so a reader who opens it is pointed at the correction. The issue then says this needs a narrow, explicitly-flagged exception to the archive-immutability rule (D8), because it writes to a card that is otherwise frozen. **THE CARD'S OWN POSITION IS THAT THE ISSUE'S DESIGN MAY BE UNNECESSARY** — the measurements below show the WRITE ALREADY EXISTS, so the real defect is a READ-side surfacing gap, which is a much smaller and much safer fix.

Two questions to settle by measurement, and the implementer must take them BEFORE designing anything — because they decide whether this card is a WRITE card or a READ card, and a WRITE to a frozen governance artefact is a far bigger commitment than a surfacing fix:

- Does the IND base's rule 12 already carve out `superseded-by:` on a terminal card? MEASURED, 2026-10-20: the base rule text at ~/.claude/rules/trdd-design-tasks.md:104 reads "`updated:` (and, when superseding, `superseded-by:`) may change" — so the CARVE-OUT ALREADY EXISTS in the RULE. What the issue asks for is therefore not an exception to the rule; it is an exception to the IMPLEMENTATION, if the implementation refuses it. Read the archive-write guard before assuming it does.
- What is the exact state of the forward pointer today? MEASURED, 2026-10-20: the DATA IS ALREADY FLOWING AND THE WRITE ALREADY EXISTS. `lib/trdd-graph.ts` reads `superseded-by:` into `TrddNode.supersededBy` (line 351) and uses it in `isRecordedSuccessor` (line 479); `trddgrep archive` already accepts `--superseded-by <id>` (scripts/trddgrep.mjs:1538); and `archiveTrdd` already writes the field onto the archived card when `state === 'superseded'`. So the remaining question is only whether the READ SURFACES name the successor — `trddgrep show` and the bare search — and that is the likely WHOLE of the defect.

That second point is ANSWERED (see above): the pointer exists, the write exists, and the rule already permits it — so this is a SURFACING fix, not a write-path fix, and the fix is much smaller than the issue's design. What remains is to name the exact surface that fails to carry the successor, and to decide whether the surfacing is a `show` output change, an index change, or both.

## Verification

- A card archived with `--superseded-by <id>` is reachable from the archived card: `trddgrep show <archived-id>` names the successor.
- The bare search for the archived id finds the successor WITHOUT the successor's body mentioning the id.
- A card archived WITHOUT `--superseded-by` is unchanged — the carve-out is opt-in, never inferred.
- The archive-immutability guard still refuses every OTHER field on an archived card.

## Estimated risk

MEDIUM. It touches a card in a terminal zone, where the freeze is a governance guarantee. The risk is a write that re-opens a frozen card for a reason the rule does not authorise — so the carve-out must be narrow (this one field, this one verb, this one flag) and every other write on an archived card must still refuse.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/182

## Approval log

- 2026-10-20T18:25:15+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T18:27:20+0200 — column → todo by main-agent@ai-maestro. issue triaged and card authored
- 2026-10-20T18:58:00+0200 — ADVERSARIAL REVIEW of the four cards added in 3f683eb5 and 5b7c1f1b. The review's load-bearing finding is the VOICE: three of the four cards quoted the ISSUE's claims about the code in the corpus's own present tense, and then asked in their own 'measure first' section whether the claim was true — a card cannot both assert it and ask it. The #180 card had ALREADY been shown wrong by this same commit range (it asserted the script lived outside this repo, and needed a follow-up commit to correct it), so the method was demonstrably wrong, not hypothetically. Every finding below was MEASURED here before anything was applied. APPLIED — (1) VOICE: the #181 card's 'The `move` verb writes `column: complete` but never sets `approved: true`' is now attributed to the issue AND answered by measurement (it HOLDS: `approved: true` is written by exactly one path, `promoteTrdd` at lib/trdd-store.ts:901, and neither `advanceColumn` nor `archiveTrdd` — the two verbs a `move` to a terminal column reaches — writes it), and the card's measure-first section no longer asks a question the Problem section has already answered. The #182 card's Proposed fix now attributes the forward-half design to the issue and states the card's own position, which the measurement CHANGED: the write already exists (`trddgrep archive --superseded-by` at scripts/trddgrep.mjs:1538, `archiveTrdd` writing the field, `lib/trdd-graph.ts:351` reading it into `TrddNode.supersededBy`) and the IND base's rule 12 already permits it (trdd-design-tasks.md:104), so this is a READ-SURFACING card, not a write-path card. (2) CLASSIFICATION: a new `## Approval classification` section on all four cards states the floor's REASONING and a CONDITIONAL RE-CLASSIFICATION TRIGGER, because the review held #182 and #183 under-classified at Tier-0 — a write to a frozen terminal record, and a guard that exists because a GOLDEN rule was corrupted. The #182 trigger is now moot on the measurement (it is a read), but it is stated; the #183 trigger is live: if the fix cannot give a blank line a comparand WITHOUT touching the CAS-defeat guard, the card must be re-classified to `manager` before that path is implemented. (3) SCOPE: the #182 card's data-repair question for cards ALREADY in the state it describes is no longer carried by it — rule 13, one atomic task per card. (4) ACCEPTANCE CRITERIA: the #180 card's 'does not grow monotonically' is replaced by a BOUND over a named window, because a leak that grows and then plateaus satisfies the old wording; the #183 card's 'if the check is meaningful for blanks' is rewritten to name the REQUIRED OUTCOME instead of a precondition on it. (5) THE PID-REUSE HAZARD: the #180 card's lease mechanism (the issue's suggestion) now carries the constraint that a PID alone must not identify the process, because the OS recycles PIDs and a stale lease would then point at an unrelated one. REJECTED — the review's Finding G (the four cards carry no `mandate: true` and would read as FORGED mandates to the D4 watchdog) is VOID: MEASURED, all four carry `mandate: true`, `mandated-by: none`, `approved: true`, `approval-judge: main-agent@ai-maestro` and `approval-datetime`, written by `trddgrep new` — the tool is the only permitted writer, and it did. The review's Finding H (the commit message's ids do not match the files) is also void: the id8 values agree and `TRDD-` is the citation form. The review's Finding E bullet 'The pre-existing contradictory card is handled by a recorded decision, not by a silent one' is REJECTED as a criterion to keep: it has no observable shape, and the data-repair question it refers to is not this card's task — which is why the card's scope section now names it explicitly as out of scope. NOTHING ABOUT THE FOUR ISSUES CHANGED: all four still need the fixes their issues describe, and all four cards remain open.

## Approval classification

**Tier-0 (`min-approval-requirement: none`) — and this card's floor WAS re-derived by measurement, not asserted.** The adversarial review of this card held that a card proposing to WRITE a field onto a card in `design/archived/` is under-classified at Tier-0, because a terminal governance record is exactly what the archive freeze protects. That objection was CORRECT against the card as first written, and it is what drove the measurement below. **MEASURED, 2026-10-20, and it CHANGES THE CARD'S FLOOR: the write already exists, and the rule already permits it.** `trddgrep archive` already accepts `--superseded-by <id>` (scripts/trddgrep.mjs:1538); `archiveTrdd` already writes `superseded-by:` onto the archived card when `state === 'superseded'`; `lib/trdd-graph.ts` already reads it into `TrddNode.supersededBy` (line 351); and the IND base's rule 12 already says a terminal card's `superseded-by:` may change (trdd-design-tasks.md:104). So the defect is a READ-SURFACING gap — `trddgrep show` and the bare search do not carry the successor — and a read-side surfacing change touches no governance file, no PRRD, no persona and no ruleset. Tier-0 is correct for THAT shape. **THE CONDITIONAL RE-CLASSIFICATION TRIGGER.** If the implementer's measurement contradicts the one above — if the archive-write guard in fact REFUSES `superseded-by:` on a terminal card — then the defect becomes the write the issue described, and this card becomes a change to what a FROZEN governance record may contain. In that case it MUST be re-classified to `manager` and re-approved BEFORE the write path is touched. The implementer states which case holds, and the card's own text names the write as the ISSUE's proposal rather than as this card's design. **The data-repair question — what to do with cards ALREADY in the state this card describes — is NOT this card.** It is a separate task with a separate ruling, and this card's text no longer carries it (rule 13: one atomic task per card).
