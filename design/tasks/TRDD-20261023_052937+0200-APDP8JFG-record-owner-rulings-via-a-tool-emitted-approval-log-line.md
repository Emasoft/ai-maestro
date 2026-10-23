---
trdd-id: APDP8JFG
title: Record owner rulings via a tool-emitted Approval-log line
column: backburner
status: tasked
created: 2026-10-23T05:29:37+0200
updated: 2026-10-23T05:34:44+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T05:29:37+0200
---

# Record owner rulings via a tool-emitted Approval-log line

## Problem

Commit 7c3a2131a (branch governance-rules) replaced the vacuous `blocker-probe:` on the three cards parked on the owner ruling about the manager-floor mandate, TRDD-2JGN9GC8, TRDD-JLA4OG1M and TRDD-41M8XTVK, with an anchored probe. It answers OWNER-RULING-RECORDED only when the `## Approval log` of the card itself holds a date-stamped ruling line. The marker regex, verbatim from the TRDD-2JGN9GC8 probe:

`^-[[:space:]]*[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:+-]+[[:space:]]+—[[:space:]]*OWNER RULING:[[:space:]]*[^[:space:]]`

No tool emits that line shape. Measured 2026-10-23 on governance-rules 4bfa36b57: the string OWNER RULING appears nowhere in lib/, scripts/, app/, services/ or tests/. The Approval-log lines the tools do write are `— MANDATE issued by` (lib/trdd-create.ts:375), `— APPROVED by` (lib/trdd-store.ts:1033), `— REFUSED by` (:1070), `— column → <column>` (:1294) and `— <STATE> by` on archive (:1813). `aimaestro-trdd.sh approve|refuse` reach only APPROVED and REFUSED, and promoteTrdd refuses any card outside design/proposals/ with 409 (lib/trdd-store.ts:999-1001), so neither applies to the three cards in design/tasks/. The one tool path that can put the marker in the log is `trddgrep append <id> "## Approval log" "<line>"`, which writes the caller text verbatim (scripts/trddgrep.mjs:1357, appendTrddSection in lib/trdd-store.ts). The marker therefore exists only as a hand-typed line, which has three costs:

1. The timestamp is typed, not read from the clock. This corpus records that defect: the STAMP ANNOTATION entry of TRDD-2JGN9GC8 calls it the known defect, fourth recurrence, and the one of TRDD-JLA4OG1M marks its stamp as an estimate, hand-typed, not a read clock.
2. Nothing ties the words OWNER RULING to the verified owner. Any agent with repo write can append the line and the probe will answer OWNER-RULING-RECORDED: the same forgeable-prose shape the APPROVAL-NO-TOKEN lint already reports on 90 cards.
3. The marker shape is defined only inside three copies of one shell one-liner. A writer that drifts by one character (an ASCII hyphen or an en dash instead of the U+2014 em dash, a missing time, an empty ruling text) reads as STILL-BLOCKED with no error. Measured after commit 6fb106350: none of the six hand-typed ruling lines already in other cards (7IJ08EUV, TYE9IBAG, HUSKG52P, TJRFVZRC, OCVO05B4, 32PK69ND) matches the regex; they lack the leading dash, write `OWNER RULING (verbatim):`, or carry a date without a time.

The probe is advisory and stays so. The leave-blocked guard in advanceColumn (lib/trdd-store.ts, the "Cannot leave blocked" refusal at :1176) keeps refusing a move out of blocked while a `decision:` blocker is unresolved, and `move --clear-blocker` remains the release. Neither route below changes that: recording a ruling does not by itself unblock the three cards.

## Proposed fix

The owner chooses one of two routes.

(a) Recommended: a tool-emitted, owner-gated ruling line. A new store function wraps appendApprovalLog (lib/trdd-store.ts:358) under withTrddLock, reads the clock with isoLocal() (:57) and formats the line in ONE place as a dash, the ISO timestamp, the U+2014 em dash, `OWNER RULING:` and the ruling text, refusing an empty text because the probe regex requires a non-space character after the colon. A new route POST /api/trdd/[id]/ruling admits only the verified system owner (enforceSystemOwner, lib/route-auth.ts:161), with its twin in services/headless-router.ts beside the existing /api/trdd routes (approve is at :4774). The CLI verb is `aimaestro-trdd.sh record-ruling <id> --text "<ruling>"`. Like promoteTrdd, which appends "Verifiable: approval-token ..." (lib/trdd-store.ts:1033), the line should carry a host-signed token so `aimaestro-trdd.sh verify <id>` can authenticate the ruling. The gate is USER-only per the Tier 3 row of rules/aimaestro/aimaestro-trdd-approval.md: the blocker names a decision the owner reserved, which MANAGER cannot authorize. A local `trddgrep ruling` verb was considered and rejected: the CLI --author and --authority are unauthenticated claims (recorded in the 2026-10-21T00:57:05 Approval-log entry of TRDD-41M8XTVK), so it would fix the date and the shape but not the forgery. The verb does not move the column, does not clear blocked-by, and does not touch mandate, mandated-by or min-approval-requirement.

(b) Keep the marker hand-written, and say so. rules/aimaestro/aimaestro-trdd-approval.md documents the exact line shape, the clock-read recipe (`date +%Y-%m-%dT%H:%M:%S%z`, never a typed time) and `trddgrep append` as the sanctioned writer, and states that the marker is advisory evidence any repo writer can produce. This card then closes as a docs task; costs 2 and 3 above remain.

Approval floor of this card: it was minted at min-approval-requirement none, the trddgrep new default, as backburner intake. If route (a) is chosen, its owner-gated route is first-of-kind and may warrant a higher floor. Change the floor only by re-proposal, never by a bare `trddgrep set <id> min-approval-requirement`: raising the floor above a mandate issued at none is the STALE pattern that made TRDD-41M8XTVK one of the five MANDATE-FORGED errors (its Approval-log entry 2026-10-21T00:57:05).
Weighing the routes: the probe is advisory and unblocks nothing, so route (a) builds a first-of-kind owner-only route, a headless twin, a CLI verb and a token type to strengthen evidence, not a gate. It closes cost 2 only if the three probes then verify the ruling token instead of grepping text; a refusal in `trddgrep append` alone would not, because a direct file edit can still write the line. Route (b) costs one rule edit and leaves costs 2 and 3 open. None of the six cards with existing hand-typed ruling lines carries a `blocker-probe:` (measured 2026-10-23 on governance-rules), and the three 7c3a2131a probes read only their own cards, so neither the six cards nor those three probes read the lines. They could not match as they stand either: five sit outside `## Approval log` (four under `## Notes`, one under `## Owner ruling`), and the one in 7IJ08EUV lacks the leading dash. The Approval-log line in 7IJ08EUV cannot be rewritten, and moving the other five cards does not put their lines in an Approval log; if a ruling ever needs to be machine-read, its card can take a new appended Approval-log line, except 32PK69ND, which is archived and takes no append (`appendTrddSection`, lib/trdd-store.ts:1555, refuses any append to a card in design/archived/, `## Approval log` included; read 2026-10-23 on governance-rules). Gate: this card must not leave backburner before acceptance box 1 is satisfied; until then its mandate records intake, not a judged approval.

## Acceptance checklist

- [ ] The owner chose route (a) or route (b), and the choice is recorded in this Approval log.
- [ ] Route (a): one formatter writes the line; a test feeds its output to the marker regex above (match), and an ASCII-hyphen variant and an empty-text variant (no match).
- [ ] Route (a): a caller that is not the verified system owner is refused by the route and by its headless twin, and the refusal writes nothing.
- [ ] Route (a): after the verb runs, column, blocked-by, mandate, mandated-by and min-approval-requirement are unchanged, and `aimaestro-trdd.sh verify <id>` authenticates the ruling.
- [ ] Route (a): the `blocker-probe:` of TRDD-2JGN9GC8, as updated under the token-verification box below, run against a fixture card the verb wrote to, answers OWNER-RULING-RECORDED.
- [ ] Route (b): the rule file states the line shape, the clock-read recipe, the sanctioned writer, and that the marker is advisory.
- [ ] `trddgrep validate` shows no finding attributable to this change.
- [ ] Route (a): the three probes verify the ruling token; a test shows that a marker line without a valid token, whether added by `trddgrep append` or by a direct file edit, no longer reads as OWNER-RULING-RECORDED.
- [ ] The owner decision on the six existing hand-typed ruling lines (7IJ08EUV, TYE9IBAG, HUSKG52P, TJRFVZRC, OCVO05B4, 32PK69ND) is recorded in this Approval log, per card, one of two outcomes: leave the line as it is, outside the marker (none of the six matches the probe regex), or append a new marker line to the Approval log of that card (not possible for 32PK69ND, which is archived).

## Approval log

- 2026-10-23T05:29:37+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
