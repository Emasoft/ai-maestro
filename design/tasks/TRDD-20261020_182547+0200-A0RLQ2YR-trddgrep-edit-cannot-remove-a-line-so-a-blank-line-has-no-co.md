---
trdd-id: A0RLQ2YR
title: trddgrep edit cannot remove a line so a blank line has no content to match and no verb can delete it
column: backburner
status: tasked
created: 2026-10-20T18:25:47+0200
updated: 2026-10-20T18:25:47+0200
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

`trddgrep edit` replaces TEXT WITHIN a line (`lines[line-1] = before.replace(expect, () => replace)` in `lib/pillar/edit.ts` PASS 2), so a line is removed only when its text is replaced by the empty string — which requires `--expect` to match that line's whole content.

**A BLANK line has no content, so it cannot be matched.** Three separate guards each refuse the attempt:

- `parseEditFlags` / `replaceAtLines` reject an EMPTY `--expect` outright: *"An empty X matches every string, so the staleness check could never block and the replacement would be blindly prepended to whatever that line now holds."* (the repo's own CAS-defeat guard, added after a PRRD golden rule was corrupted this way).
- `--expect " "` (a single space) is refused by PASS 1's staleness check — the line is `''`, which does not contain a space. The error surfaces as `STALE`, which is MISLEADING: the line did not change, the comparand simply cannot match a blank.
- `trddgrep fix` has no whitespace repair; MD012/no-multiple-blanks is markdownlint's rule, not a trddgrep lint finding, so no autofix path reaches it.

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
- A stale comparand on a blank line still refuses, if the check is meaningful for blanks.

## Estimated risk

MEDIUM. The edit path carries a CAS-defeat guard that was added after a real corruption. The fix must not weaken it, and the new comparand must be distinguishable from the empty one at the guard's level — not merely at the call site's.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/183

## Approval log

- 2026-10-20T18:25:47+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
