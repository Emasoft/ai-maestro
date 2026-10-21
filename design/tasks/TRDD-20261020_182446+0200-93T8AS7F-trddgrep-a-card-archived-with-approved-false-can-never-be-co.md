---
trdd-id: 93T8AS7F
title: trddgrep - a card archived with approved false can never be corrected and the archive is what froze it
column: todo
status: tasked
created: 2026-10-20T18:24:46+0200
updated: 2026-10-21T05:27:51+0200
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
implementation-commits: [19439e144953f3f888644be334704cc321d59432]
---

# trddgrep - a card archived with approved false can never be corrected and the archive is what froze it

# TRDD-20261020_182306+0200-VAOGFLIF — trddgrep: a card archived with 'approved: false' can never be corrected, and the archive is what froze it

## Problem

`trddgrep validate` reports a card in `design/archived/` with `column: complete` and `approved: false` as `APPROVAL-UNAPPROVED-IN-WORK-ZONE`. Every write verb refuses the card, and each refusal is correct by its own rules: `set` refuses because archived cards are immutable (TRDD-MQE5D28T D8), `move` refuses because moving BACK to `proposal` is a governance decision rather than a transition, and `fix` does not treat `approved:` as repairable.

**The defect was created BEFORE the archive, and the archive made it permanent. That ordering is the actual bug.**

The reproducing sequence, all with sanctioned verbs:

1. `trddgrep new ... --column proposal --min-approval user --authority none` — the card is created in `design/proposals/` with `approved: false` and `min-approval-requirement: user`. Correct.
2. The user rules out of band, and the agent records the ruling with `trddgrep append <ID> "## Approval log" "<the ruling>"`.
3. `trddgrep move <ID> complete --approver user --reason "..."` — the card moves to `design/archived/`. **THE ISSUE REPORTS THAT THE `move` VERB WRITES `column: complete` BUT NEVER SETS `approved: true`, so the `approved:` field stays `false`.** MEASURED IN THIS TREE, 2026-10-20, and the report HOLDS: `approved: true` is written by exactly one path — `promoteTrdd` (lib/trdd-store.ts:901, the proposals/ → tasks/ approval event) — and NEITHER `advanceColumn` nor `archiveTrdd`, the two verbs a `move` to a terminal column actually reaches, writes it. The card's own `## Proposed fix` asks whether this is so; it is, and the fix is therefore in the two verbs, not in the flag.

So a card whose approver DID rule still says `approved: false`, and once archived, only `set` could fix it — and `set` refuses.

## Why it matters

An archived card with `column: complete` and `approved: false` asserts two contradictory things: that the work is finished, and that nobody approved it. A future session running `trddgrep validate` sees the warning and cannot tell a real missing approval from a mechanical artifact of the move verb.

## Proposed fix

**The move verb is where the defect is created, so that is where it is fixed** — MEASURED, 2026-10-20: `approved: true` is written by exactly one path, `promoteTrdd` (lib/trdd-store.ts:901, the proposals/ → tasks/ approval event), and a `move` to a terminal column does not go through it. When `move` is given `--approver <title>`, it must set `approved: true` (and the matching `approval-judge` / `approval-datetime`) on the card it moves — the approver has ruled, and the field exists to record that. A move WITHOUT `--approver` leaves `approved:` alone, which is the current behaviour and is correct for a self-mandate.

The question the issue left open — "does `move` set `approved: true` in ANY path?" — is ANSWERED, and the answer is in the Problem section above. The two the implementer must still measure:

- Does the fix belong in `advanceColumn`, in `archiveTrdd`, or in both? A `move` to a terminal column goes through `archiveTrdd`; an in-place advance goes through `advanceColumn`. Which one a given `move` reaches follows from `expectedZone(targetColumn)`, so the fix's SCOPE follows from that, and the implementer must state which verbs it covers.
- What is the correct `approved:` value for a move to a NON-terminal column, and does the `move` verb ever move a card OUT of `proposal` without an approver? (MEASURED, 2026-10-20: `move` refuses a card already OUT of `proposal` — "moving a card BACK to column 'proposal' is not a supported transition" — so that case is currently unreachable.)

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
- 2026-10-20T18:27:16+0200 — column → todo by main-agent@ai-maestro. issue triaged and card authored
- 2026-10-20T18:58:00+0200 — ADVERSARIAL REVIEW of the four cards added in 3f683eb5 and 5b7c1f1b. The review's load-bearing finding is the VOICE: three of the four cards quoted the ISSUE's claims about the code in the corpus's own present tense, and then asked in their own 'measure first' section whether the claim was true — a card cannot both assert it and ask it. The #180 card had ALREADY been shown wrong by this same commit range (it asserted the script lived outside this repo, and needed a follow-up commit to correct it), so the method was demonstrably wrong, not hypothetically. Every finding below was MEASURED here before anything was applied. APPLIED — (1) VOICE: the #181 card's 'The `move` verb writes `column: complete` but never sets `approved: true`' is now attributed to the issue AND answered by measurement (it HOLDS: `approved: true` is written by exactly one path, `promoteTrdd` at lib/trdd-store.ts:901, and neither `advanceColumn` nor `archiveTrdd` — the two verbs a `move` to a terminal column reaches — writes it), and the card's measure-first section no longer asks a question the Problem section has already answered. The #182 card's Proposed fix now attributes the forward-half design to the issue and states the card's own position, which the measurement CHANGED: the write already exists (`trddgrep archive --superseded-by` at scripts/trddgrep.mjs:1538, `archiveTrdd` writing the field, `lib/trdd-graph.ts:351` reading it into `TrddNode.supersededBy`) and the IND base's rule 12 already permits it (trdd-design-tasks.md:104), so this is a READ-SURFACING card, not a write-path card. (2) CLASSIFICATION: a new `## Approval classification` section on all four cards states the floor's REASONING and a CONDITIONAL RE-CLASSIFICATION TRIGGER, because the review held #182 and #183 under-classified at Tier-0 — a write to a frozen terminal record, and a guard that exists because a GOLDEN rule was corrupted. The #182 trigger is now moot on the measurement (it is a read), but it is stated; the #183 trigger is live: if the fix cannot give a blank line a comparand WITHOUT touching the CAS-defeat guard, the card must be re-classified to `manager` before that path is implemented. (3) SCOPE: the #182 card's data-repair question for cards ALREADY in the state it describes is no longer carried by it — rule 13, one atomic task per card. (4) ACCEPTANCE CRITERIA: the #180 card's 'does not grow monotonically' is replaced by a BOUND over a named window, because a leak that grows and then plateaus satisfies the old wording; the #183 card's 'if the check is meaningful for blanks' is rewritten to name the REQUIRED OUTCOME instead of a precondition on it. (5) THE PID-REUSE HAZARD: the #180 card's lease mechanism (the issue's suggestion) now carries the constraint that a PID alone must not identify the process, because the OS recycles PIDs and a stale lease would then point at an unrelated one. REJECTED — the review's Finding G (the four cards carry no `mandate: true` and would read as FORGED mandates to the D4 watchdog) is VOID: MEASURED, all four carry `mandate: true`, `mandated-by: none`, `approved: true`, `approval-judge: main-agent@ai-maestro` and `approval-datetime`, written by `trddgrep new` — the tool is the only permitted writer, and it did. The review's Finding H (the commit message's ids do not match the files) is also void: the id8 values agree and `TRDD-` is the citation form. The review's Finding E bullet 'The pre-existing contradictory card is handled by a recorded decision, not by a silent one' is REJECTED as a criterion to keep: it has no observable shape, and the data-repair question it refers to is not this card's task — which is why the card's scope section now names it explicitly as out of scope. NOTHING ABOUT THE FOUR ISSUES CHANGED: all four still need the fixes their issues describe, and all four cards remain open.
- 2026-10-20T22:45:00+0200 — IMPLEMENTED (ai-maestro#181). The `move` verb now writes the FULL approval record — `approved: true`, `approval-judge`, `approval-datetime` — on the card it moves, whenever a judge was NAMED. THE TRIGGER IS THE PRESENCE OF THE `--approver` FLAG, never the destination column, exactly as the card's own risk note requires. THREE MEASUREMENTS ANSWER THE CARD'S OPEN QUESTIONS. (1) WHICH VERB: BOTH. `expectedZone(targetColumn)` decides — a `move` to a terminal column reaches `archiveTrdd`, an in-place advance reaches `advanceColumn`, and the record is written on both paths. (2) THE CORRECT VALUE FOR A NON-TERMINAL MOVE: the record is written there too — `approved: false` in a working column is ITSELF a lint finding (APPROVAL-UNAPPROVED-IN-WORK-ZONE), so leaving it would manufacture the same contradiction in the working zone. (3) `move` NEVER MOVES A CARD OUT OF `proposal` WITHOUT AN APPROVER: the CLI refuses a backward transition to `proposal` outright, and a proposal leaves proposals/ only through `promoteTrdd` (which already wrote the record). WHERE THE FIX LIVES. `lib/trdd-store.ts` gains `approvalRecordEdits()` — one helper, three guards: NO APPROVER ⇒ no record; a PENDING COLUMN (`proposal`/`superseded`, the store's own copy of the doctor's `PENDING_COLUMNS`) ⇒ no record, because `approved: false` is CORRECT there; an EXISTING APPROVAL STANDS, so a card approved in January keeps ITS judge and date when advanced in March. The new `approval?: { judge: string }` option is passed by `scripts/trddgrep.mjs` only when `--approver` was actually given. It is deliberately NOT derived from `opts.approver`: that field is the identity of whoever ACTED (the "by" in the Approval-log line) and it DEFAULTS to `main-agent@<project-id>` on a registry-free machine, so it cannot answer "was a judge named?" — deriving the record from it would stamp an approval nobody gave on every plain `move <id> complete`. THE ORDER IS INHERENT, NOT ARRANGED. The three fields go into the SAME `edits` array that `editAfterMove` writes, in the SAME atomic write that moves the card into `design/archived/` — so the card is never observed archived-but-still-`approved: false`, and the archive's freeze never has a contradiction to freeze. A two-write implementation would put the card in archived/ FIRST and the second write would be REFUSED by the archived-card immutability guard, reproducing the defect one step later. THE ARCHIVE-IMMUTABILITY GUARD IS NOT WEAKENED: it refuses writes to a card ALREADY archived, and this is the archiving transition's own closing write, which the guard's own contract exempts. THE CONDITIONAL RE-CLASSIFICATION TRIGGER DOES NOT FIRE: the guard does NOT refuse the archiving transition's own closing write, so this remains a Tier-0 tool-code change and the card is NOT re-classified to `manager`. The dedicated `archive` verb and the HTTP routes keep their current behaviour BY CONSTRUCTION — they pass no judge, so they write no record. VERIFIED. `tests/unit/trddgrep-move-sets-approved.test.ts` (new, 12 tests, all passing) drives the REAL CLI: a card minted with `--min-approval user` moved to `complete` with `--approver user` lands in archived/ carrying `approved: true`, `approval-judge: user` and an ISO datetime; the same move WITHOUT `--approver` leaves `approved: false` and writes no judge and no datetime; an existing approval keeps ITS judge and date; and the archived-card immutability guard still refuses check-box, append, set and raw edit on an archived card, byte-identical, each paired with a tasks/ positive control. NEUTER CHECK: with the record write disabled, EXACTLY the two "writes the record" tests go RED and the ten negative/guard tests stay green; the file was then restored and is BYTE-IDENTICAL (sha256 `d2a61fb708573b6078f37a10edd73e15b6b1eb664a80faf3fd467f57fa04ddc4` for lib/trdd-store.ts, `07ce463ea402c2fd53d20ef89dc1cebc76bff2bf72c00e9c3838e5809e1ef94c` for scripts/trddgrep.mjs). `npx tsc --noEmit` exit 0 and `npx eslint` on the three files exit 0. SIBLING SUITES UNCHANGED: `trddgrep-archived-immutability.test.ts` 18/18 and `trddgrep-new-and-move.test.ts` 53/53 still pass. NOT COMMITTED — the main agent stages by file name. The separate data-repair question (cards ALREADY archived in the contradictory state) remains OUT OF SCOPE, exactly as the card's scope section says: the `move` verb's refusal of a backward transition was NOT loosened to make a repair convenient. 

## Approval classification

**Tier-0 (`min-approval-requirement: none`), and here is the reasoning rather than the label.** The change touches TOOL CODE — `advanceColumn` and `archiveTrdd` in lib/trdd-store.ts, and their tests. Under the D3 objective floor, the `manager` band is ".github/ workflows or rulesets · baseline-ruleset deviation · another project's source (cross-repo) · SILVER PRRD / persona / governance file · release-via publish|deploy"; a tool that writes its own `approved:` field to the cards it manages is none of those. It does not touch a PRRD, a persona, a ruleset, or another repository. **THE CONDITIONAL RE-CLASSIFICATION TRIGGER, SO THE FLOOR IS NOT A GUESS.** The card writes an approval field onto a card that the SAME verb is archiving. If the measurement shows that writing `approved:` on the archived card is refused by the archive-immutability guard, then this stops being a tool-code change and becomes a change to what a TERMINAL governance record may contain — and the card must be re-classified to `manager` and re-approved before that part is implemented. The implementer states which case holds. **The separate data-repair question is explicitly OUT OF SCOPE here** (rule 13, one atomic task per card): what to do with a card ALREADY archived in the contradictory state is a different task with a different owner and a different ruling. It is not this card, and the `move` verb's refusal of a backward transition must not be loosened to make a repair convenient.
