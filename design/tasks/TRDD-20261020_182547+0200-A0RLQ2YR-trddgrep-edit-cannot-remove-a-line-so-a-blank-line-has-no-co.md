---
trdd-id: A0RLQ2YR
title: trddgrep edit cannot remove a line so a blank line has no content to match and no verb can delete it
column: todo
status: tasked
created: 2026-10-20T18:25:47+0200
updated: 2026-10-20T18:59:50+0200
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
approval-datetime: 2026-10-20T18:25:47+0200
---

# trddgrep edit cannot remove a line so a blank line has no content to match and no verb can delete it

# TRDD-20261020_182306+0200-QWZQ3CSH — trddgrep edit cannot remove a line so a blank line has no content to match and no verb can delete it

## Problem

`trddgrep edit` replaces TEXT WITHIN a line, so a line is removed only when its text is replaced by the empty string — which requires `--expect` to match that line's whole content. MEASURED, 2026-10-20: the replace is `const after = before.replace(e.expect, () => e.replace)` at lib/pillar/edit.ts:269, assigned to `lines[e.line - 1]` — a function replacer, deliberately, because a STRING replacement treats `$&`, `` $` ``, `$'` and `$n` as substitution patterns and `--replace "use $& twice"` once wrote bytes the caller never asked for. The issue's quote of this line was close but not exact.

**A BLANK line has no content, so it cannot be matched.** THE ISSUE REPORTS THREE SEPARATE GUARDS, EACH REFUSING THE ATTEMPT; MEASURED, 2026-10-20, all three are REAL (the guard messages, the `StaleDocumentError` at lib/pillar/edit.ts:248, and the absence of any MD012/whitespace repair in lib/trdd-doctor.ts):

- `parseEditFlags` / `replaceAtLines` reject an EMPTY `--expect` outright: *"An empty X matches every string, so the staleness check could never block and the replacement would be blindly prepended to whatever that line now holds."* (the repo's own CAS-defeat guard, added after a PRRD golden rule was corrupted this way).
- `--expect " "` (a single space) is refused by PASS 1's staleness check — the line is `''`, which does not contain a space. The error surfaces as `STALE`, which is MISLEADING: the line did not change, the comparand simply cannot match a blank.
- `trddgrep fix` has no whitespace repair; MD012/no-multiple-blanks is markdownlint's rule, not a trddgrep lint finding, so no autofix path reaches it. MEASURED, 2026-10-20: lib/trdd-doctor.ts holds no MD012 rule and no whitespace repair — the grep for both returns nothing.

The net effect: a card that acquires two or more consecutive blank lines **cannot be repaired with any verb**. The only removal is `trddgrep edit --at-line N --expect "<whole line>" --replace "" --allow-empty-replace` on a NON-BLANK line — which empties it but does not delete it, so a run of blanks can be shortened only by filling blanks with content, never by removing them.

## Reproducer

A card with two consecutive blank lines between two sections:

```
P1

<blank>
<blank>
## H

BODY
```

Attempt 1 — empty `--expect`:
```
$ trddgrep edit <id> --at-line 2 --expect "" --replace "" --allow-empty-replace
trddgrep: could not run — replaceAtLines: the expected text at line 2 is empty. ...
```

Attempt 2 — a whitespace comparand:
```
$ trddgrep edit <id> --at-line 2 --expect " " --replace "" --allow-empty-replace
STALE trddgrep: could not run — The content of the TRDD/PRRD/SPEC file changed since your command was enqueued.
  line 2 expected to contain: " "
```

Attempt 3 — the autofix route:
```
$ trddgrep fix <id>
nothing for `fix` to repair on <id> — run `trddgrep validate`
```

## Downstream impact

`design/tasks/TRDD-20261020_143209+0200-07W10I9D-...md` in Emasoft/mods-expert-developer-plugin carries five consecutive blank lines and three consecutive blank lines, introduced by a `trddgrep edit --replace "" --allow-empty-replace` that removed duplicated paragraphs and left the surrounding blank lines behind. That repo's CI runs Mega-Linter with `MARKDOWN_MARKDOWNLINT` enabled, and MD012/no-multiple-blanks reports each one, so the strict CPV scan reports `NIT=6` and the release is blocked.

PRRD G12.1 (GOLDEN) forbids hand-editing a TRDD and requires that an agent which cannot perform an operation through the tool file the missing verb as a TRDD — so the card cannot be repaired outside the tool, and the tool has no verb that repairs it.

## Proposed fix

**A blank line needs a comparand that can match one.** The cleanest shape is a dedicated flag that names the intent — a line that IS blank — rather than a text comparand, so the staleness check can still be satisfied by a comparand that a blank line actually contains. The obvious candidate is to let `--expect` accept a whitespace-only comparand and match it against a whitespace-only (or empty) target line, but the empty-`--expect` guard exists for a real reason and must not be weakened; the fix must keep the guard and give a blank line a DIFFERENT, distinguishable comparand.

Two questions to settle by measurement first:

- Does the staleness check need to distinguish "the line is blank" from "the line changed"? A blank line cannot change content, so a stale-blank check is degenerate — but it is not vacuous if the line was non-blank and BECAME blank. Measure what the check actually compares before designing around it.
- Is there an existing verb that removes a line — a `remove`/`delete-line` verb, or a `fix` rule for MD012? Measure the verb surface before adding one, because the issue's own claim is that none exists.

## Verification

- A card with two consecutive blank lines is repaired by the new verb, and the repair is verified by reading the card back.
- A card with a NON-blank line is NOT matched by the blank comparand — the new path cannot be used to replace arbitrary content.
- The empty-`--expect` guard still refuses exactly as before (a neuter run on the guard must redden the test that pins it).
- A stale comparand on a blank line still refuses. The criterion is written UNCONDITIONALLY on purpose: whether the staleness check is degenerate for a blank line (a blank line cannot change content) or not (a line that was non-blank and became blank is a real change) is exactly what the implementer must MEASURE first — and whichever way it goes, the blank comparand must not be accepted where the stale check would be vacuous. The bullet names the REQUIRED OUTCOME, not a precondition on it.

## Estimated risk

MEDIUM. The edit path carries a CAS-defeat guard that was added after a real corruption. The fix must not weaken it, and the new comparand must be distinguishable from the empty one at the guard's level — not merely at the call site's.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/183

## Approval log

- 2026-10-20T18:25:47+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T18:27:24+0200 — column → todo by main-agent@ai-maestro. issue triaged and card authored
- 2026-10-20T18:58:00+0200 — ADVERSARIAL REVIEW of the four cards added in 3f683eb5 and 5b7c1f1b. The review's load-bearing finding is the VOICE: three of the four cards quoted the ISSUE's claims about the code in the corpus's own present tense, and then asked in their own 'measure first' section whether the claim was true — a card cannot both assert it and ask it. The #180 card had ALREADY been shown wrong by this same commit range (it asserted the script lived outside this repo, and needed a follow-up commit to correct it), so the method was demonstrably wrong, not hypothetically. Every finding below was MEASURED here before anything was applied. APPLIED — (1) VOICE: the #181 card's 'The `move` verb writes `column: complete` but never sets `approved: true`' is now attributed to the issue AND answered by measurement (it HOLDS: `approved: true` is written by exactly one path, `promoteTrdd` at lib/trdd-store.ts:901, and neither `advanceColumn` nor `archiveTrdd` — the two verbs a `move` to a terminal column reaches — writes it), and the card's measure-first section no longer asks a question the Problem section has already answered. The #182 card's Proposed fix now attributes the forward-half design to the issue and states the card's own position, which the measurement CHANGED: the write already exists (`trddgrep archive --superseded-by` at scripts/trddgrep.mjs:1538, `archiveTrdd` writing the field, `lib/trdd-graph.ts:351` reading it into `TrddNode.supersededBy`) and the IND base's rule 12 already permits it (trdd-design-tasks.md:104), so this is a READ-SURFACING card, not a write-path card. (2) CLASSIFICATION: a new `## Approval classification` section on all four cards states the floor's REASONING and a CONDITIONAL RE-CLASSIFICATION TRIGGER, because the review held #182 and #183 under-classified at Tier-0 — a write to a frozen terminal record, and a guard that exists because a GOLDEN rule was corrupted. The #182 trigger is now moot on the measurement (it is a read), but it is stated; the #183 trigger is live: if the fix cannot give a blank line a comparand WITHOUT touching the CAS-defeat guard, the card must be re-classified to `manager` before that path is implemented. (3) SCOPE: the #182 card's data-repair question for cards ALREADY in the state it describes is no longer carried by it — rule 13, one atomic task per card. (4) ACCEPTANCE CRITERIA: the #180 card's 'does not grow monotonically' is replaced by a BOUND over a named window, because a leak that grows and then plateaus satisfies the old wording; the #183 card's 'if the check is meaningful for blanks' is rewritten to name the REQUIRED OUTCOME instead of a precondition on it. (5) THE PID-REUSE HAZARD: the #180 card's lease mechanism (the issue's suggestion) now carries the constraint that a PID alone must not identify the process, because the OS recycles PIDs and a stale lease would then point at an unrelated one. REJECTED — the review's Finding G (the four cards carry no `mandate: true` and would read as FORGED mandates to the D4 watchdog) is VOID: MEASURED, all four carry `mandate: true`, `mandated-by: none`, `approved: true`, `approval-judge: main-agent@ai-maestro` and `approval-datetime`, written by `trddgrep new` — the tool is the only permitted writer, and it did. The review's Finding H (the commit message's ids do not match the files) is also void: the id8 values agree and `TRDD-` is the citation form. The review's Finding E bullet 'The pre-existing contradictory card is handled by a recorded decision, not by a silent one' is REJECTED as a criterion to keep: it has no observable shape, and the data-repair question it refers to is not this card's task — which is why the card's scope section now names it explicitly as out of scope. NOTHING ABOUT THE FOUR ISSUES CHANGED: all four still need the fixes their issues describe, and all four cards remain open.

## Approval classification

**Tier-0 (`min-approval-requirement: none`), with the conditional stated rather than assumed.** The adversarial review of this card held that a card touching the empty-`--expect` CAS-defeat guard is under-classified, because that guard exists after a real PRRD GOLDEN rule was corrupted by exactly the operation this card would make possible. The review's premise is right about the guard's history and its severity. **The resolution is that the card does not propose weakening the guard.** It proposes a comparand that is DISTINGUISHABLE from the empty one at the guard's own level, so the guard's refusal of an empty `--expect` stands exactly as it is, and the acceptance criteria include a neuter run proving that refusal still fires. The D3 floor's `manager` band covers ".github/ workflows or rulesets · baseline-ruleset deviation · another project's source (cross-repo) · SILVER PRRD / persona / governance file · release-via publish|deploy" — a change to `lib/pillar/edit.ts` that ADDS a distinguishable path and leaves the existing guard intact touches none of those, and it does not change the GOLDEN rule (G12.1) itself, which is what the guard enforces. **THE CONDITIONAL RE-CLASSIFICATION TRIGGER.** If the implementer's measurement shows the fix CANNOT be made without relaxing the existing guard — i.e. the only way to give a blank line a comparand is to let an empty or whitespace-only `--expect` through the CAS check — then this card becomes a change to a corruption guard that protects a GOLDEN rule, and it MUST be re-classified to `manager` and re-approved before that path is implemented. The implementer states which case holds. A blank-line comparand that works WITHOUT touching the guard is the shape this card expects.
