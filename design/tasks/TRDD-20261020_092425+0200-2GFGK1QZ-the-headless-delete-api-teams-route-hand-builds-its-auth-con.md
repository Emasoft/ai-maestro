---
trdd-id: 2GFGK1QZ
title: The headless DELETE /api/teams route hand-builds its auth context and grants system-owner to any signed-in user
column: planned
status: tasked
created: 2026-10-20T09:24:25+0200
updated: 2026-10-20T09:24:38+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: manager
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T09:24:25+0200
external-refs: Found during the 2026-10-20 open-issue triage of Emasoft/ai-maestro; independently measured by the tenth adversarial review of TRDD-1XK1DGKH.
relevant-rules: [36, 37]
---

# The headless DELETE /api/teams route hand-builds its auth context and grants system-owner to any signed-in user

Found while triaging the open GitHub issues (2026-10-20), and independently confirmed by the tenth adversarial review of TRDD-1XK1DGKH, which measured the same defect class in a second service. THIS IS A DIFFERENT DEFECT FROM TRDD-1XK1DGKH, NOT A SIBLING OF IT: 1XK1DGKH is a DROPPED FIELD (the identity literal omits userId/userTitle, so the model-ON branch of authorize() cannot fire); this card is a HAND-BUILT isSystemOwner (the route asserts the flag itself, so no field can recover it). Both end in the same place, and fixing one does not fix the other. MEASURED, 2026-10-20, in this tree: services/headless-router.ts:3669 (the DELETE /api/teams/:id handler) builds its AuthContext by hand - authContext: { agentId: auth.agentId, isSystemOwner: !auth.agentId, governanceTitle: auth.governanceTitle, teamId: auth.teamId } - with NO userId and NO userTitle. lib/agent-auth.ts:401 buildAuthContext() is the ONE place the isSystemOwner flip lives (R36/R37 decision D3): model-OFF gives isSystemOwner = !agentId; model-ON gives it only when userTitle is maestro or maestro-delegate. This route bypasses that function and hard-codes the model-OFF meaning, so under the model-ON flag a signed-in ORDINARY user (a session with no agentId) is handed isSystemOwner: TRUE. services/element-management-service.ts:120 gate0Auth() short-circuits on the isSystemOwner check (ops.push of G00: System-owner - authorized, then return null) - BEFORE any userTitle check - so the grant is made at Gate 0 and authorize() is never reached. DeleteTeam own governance-password gate (G00b) still applies, so this is not unauthenticated; it is an ordinary user reaching the system-owner authorization path, which is what the model exists to prevent. The FULL-MODE twin is already correct: app/api/teams/[id]/route.ts:265 uses authContext: buildAuthContext(auth), with a comment naming this exact hazard (the hard-coded form set isSystemOwner=true for ANY no-agent caller, including a model-ON non-maestro USER). The headless route is the FORKED twin, and the divergence between them is the defect: headless must not be a weaker gate than full mode. THE FIX: use buildAuthContext(auth) at the headless site, exactly as the full-mode route does. Do NOT hand-add userId/userTitle to the literal - that fixes the authorize() path but leaves isSystemOwner: !auth.agentId asserting TRUE, and gate0Auth short-circuits before authorize() anyway, so the grant would survive. The isSystemOwner value itself must come from the one function that computes it. ACCEPTANCE: (1) a test that fails before the fix and passes after it, driving the headless DELETE /api/teams/:id route under the model-ON authority semantics with a signed-in non-owner user (userId set, userTitle user, no agentId) and asserting the request is NOT granted the system-owner path - i.e. it must not reach DeleteTeam as a system owner; (2) the POSITIVE CONTROL - the model-ON ACTIVE MAESTRO (userTitle maestro) is still allowed, so the fix does not over-refuse; (3) the NEGATIVE CONTROL - flag-OFF behaviour is byte-identical to today (the flag-OFF web session resolves to an empty object and is still the system owner), because the model-ON change must not regress the legacy path; (4) a PARITY assertion against the full-mode twin, so the two cannot drift again - the same shape as the headless/full-mode parity file this repo already keeps. WHY manager tier: a change to the authorization path of a destructive route is a governance-surface change (D3 floor). Note the flag is currently OFF in this installation (governance.json has no userAuthorityModelEnabled key, and isUserAuthorityModelEnabled() treats a missing field as false), so the hole is DORMANT - but it is one config flip away, and the model whole purpose is to restrict non-maestro users.

## Approval log

- 2026-10-20T09:24:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: manager). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Acceptance

- [ ] a test that fails before the fix and passes after it: the headless DELETE /api/teams/:id route, driven under the model-ON authority semantics with a signed-in non-owner user (userId set, userTitle 'user', no agentId), must NOT reach DeleteTeam as a system owner.
- [ ] POSITIVE CONTROL: the model-ON ACTIVE MAESTRO (userTitle 'maestro') is still allowed — the fix must not over-refuse.
- [ ] NEGATIVE CONTROL: flag-OFF behaviour is byte-identical to today (the flag-OFF web session resolves to {} and is still the system owner).
- [ ] a PARITY assertion against the full-mode twin, so the two cannot drift again (the same shape as the headless/full-mode parity file this repo already keeps).
