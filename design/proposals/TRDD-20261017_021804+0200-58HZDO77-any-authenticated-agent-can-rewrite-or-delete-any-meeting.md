---
trdd-id: 58HZDO77
title: Any authenticated agent can rewrite or delete any meeting
column: proposal
status: proposed
created: 2026-10-17T02:18:04+0200
updated: 2026-10-17T02:19:36+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
approved: false
priority: 1
severity: high
labels: [security, agent-auth, meetings]
external-refs: [TRDD-HMV9YD6B, TRDD-91TLL7DW]
---

# Any authenticated agent can rewrite or delete any meeting

## Problem
Measured 2026-10-17 by reading the code. app/api/meetings/[id]/route.ts PATCH (line 45) and DELETE (line 76) call authenticateFromRequest and then never use the result: they call updateExistingMeeting(id, body) and deleteExistingMeeting(id) in services/messages-service.ts (lines 653, 691), which take no caller at all. The headless twins (services/headless-router.ts lines 2613 and 2617) do not read the caller either; only the router-wide credential gate runs. So any authenticated agent can change any meeting's agentIds, teamId, status or name, or delete it. The Meeting type (types/team.ts:113) records no creator.
Read in full 2026-10-17 (app/api/meetings/[id]/route.ts lines 35-90): PATCH and DELETE check only that authenticateFromRequest returned no error, then call the service; nothing between binds the caller.
Reads are open too: GET /api/meetings/[id] and the meetings list are readable by any authenticated caller (the headless list calls listMeetings(query.status) without reading the caller). This card stays write-only; the reads are left to TRDD-HMV9YD6B item 4.
## Why the coverage ledger missed it
tests/unit/agent-id-binding-ledger.test.ts covers handlers addressed by an agent id or reading one from the request; a meeting route is addressed by a MEETING id, so it is outside that class. Found by the 2026-10-07 TRDD-91TLL7DW audit as its NEEDS-OWNER item 4.
## Proposed fix
Bind PATCH and DELETE in the SERVICE (both modes call it): pass the verified AuthContext and allow the system owner, a MANAGER, or an agent listed in the meeting's agentIds; refuse everyone else with 403. This default is a proposal — the exact policy is the owner's ruling on TRDD-HMV9YD6B item 4; the minimum ("not every authenticated agent") does not depend on it.
## Acceptance
- [ ] updateExistingMeeting and deleteExistingMeeting require an AuthContext and refuse a non-permitted caller with 403, with no change written.
- [ ] Both server modes pass the verified caller.
- [ ] Tests: a non-participant agent is refused for PATCH and DELETE (status and reason asserted, meeting unchanged); a participant / MANAGER / owner succeeds; each test reds with the check removed.
## Approval log
(empty)
