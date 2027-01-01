# TRDD-BZW1QAZ5 shadowed routes - BLOCKED (no project file written)

Result: nothing under services/, lib/ or tests/ was changed. fastedit cannot express the edits.

## Why fastedit cannot do it (verbatim refusals, scratch copies in /tmp/bz only)
- Moving entries: `routes` (services/headless-router.ts L745) is not in fastedit's symbol map; `--replace routes` with a fragment: "snippet for 'routes' is not valid typescript and cannot be applied as a replacement"; with keep-markers: "contains a keep-marker but no anchor line matched the original body". Entries are anonymous array elements and fastedit has no line-range delete/move.
- Task B: top-level imports are not symbols: `fastedit edit lib/agent-auth.ts --replace "import { isManager, isChiefOfStaffAnywhere } from './governance'"` -> "Symbol ... not found ... Available: [AgentAuthResult, ..., buildAuthContext, ...]".
Per the rules I did not fall back to Edit/sed/heredoc.

## Task A analysis (read-only, current line numbers)
Re-verified at current lines: generic entries GET :id/session 1350, POST :id/session 1353, DELETE :id/session 1377, POST :id/chat 1501, GET :id ~2062, DELETE :id ~2081 precede the six entries at 3628, 3631, 3634, 3637, 3688, 3702. All six still shadowed.

| route | headless gate now (dead) | twin gate | action needed when moved |
|---|---|---|---|
| GET creation-helper/session | none | authenticateFromRequest (401) | add authenticateAgent + auth.error -> 401 |
| POST creation-helper/session | none | authenticateFromRequest | same |
| DELETE creation-helper/session | none | authenticateFromRequest | same (mutating, kills helper) |
| POST creation-helper/chat | authenticateAgent + buildAuthContext to service (service 401s without ctx, owner-gates) | same + 400 when message not a string | equal; only the 400 shape differs (service handles empty) |
| GET role-plugins | none | enforceAuth | add authenticateAgent + 401; twin also honours ?title=&client= (headless ignores; handler body not changed) -> OPEN parity gap |
| DELETE role-plugins | authenticateAgent + authorize(auth,'manage-skills') | enforceAuth + requireSudoToken | equal-or-stronger for agents; no sudo layer in headless (documented in handler) |

Prepared, ready-to-apply text of the moved block (with the 4 added authenticateAgent gates) is in /tmp/bz/ins.txt (scratch, may be cleared).

## Task B analysis
./governance is already statically imported in lib/agent-auth.ts (isManager, isChiefOfStaffAnywhere), so the lazy `require('./governance')` at buildAuthContext (L377) can become `isUserAuthorityModelEnabled` added to that same import: no new import edge, so no new cycle risk. Not applied (blocked above).

## OPEN
All edits, the test file and neuters are not done. Needs an agent allowed to use a line-level write tool (Edit) or a fastedit capability for array-element moves and import edits.
