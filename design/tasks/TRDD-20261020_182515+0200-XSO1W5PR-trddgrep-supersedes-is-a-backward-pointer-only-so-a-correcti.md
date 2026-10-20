---
trdd-id: XSO1W5PR
title: trddgrep - supersedes is a backward pointer only so a correction filed against an archived card never reaches a reader of that card
column: backburner
status: tasked
created: 2026-10-20T18:25:15+0200
updated: 2026-10-20T18:25:15+0200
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

**Give `supersedes` a forward half.** The `move` verb already has a `--superseded-by ID` flag — the forward direction exists as a mechanism. When a card is archived as superseded by a newer card, the archived card should carry `superseded-by: <id>`, so a reader who opens it is pointed at the correction.

This needs a narrow, explicitly-flagged exception to the archive-immutability rule (D8), because it writes to a card that is otherwise frozen. Two questions to settle by measurement first:

- Does the IND base's rule 12 already carve out `superseded-by:` on a terminal card? The rule text says only `updated:` and, when superseding, `superseded-by:` may change — so the carve-out may already EXIST and simply be unwired. Measure the base rule before designing an exception to it.
- What is the exact state of the forward pointer today? `lib/trdd-graph.ts` already reads `superseded-by:` into `TrddNode.supersededBy` — so the data may already be flowing, and the gap may be only in the SURFACES (`show`, the search index, the board).

That second point is the one to measure first: if the pointer already exists in the graph, this is a surfacing fix, not a write-path fix, and the fix is much smaller.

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
