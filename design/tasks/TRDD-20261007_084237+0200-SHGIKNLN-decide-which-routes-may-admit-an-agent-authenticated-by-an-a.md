---
trdd-id: SHGIKNLN
title: Decide which routes may admit an agent authenticated by an AMP key alone
column: dev
status: tasked
created: 2026-10-07T08:42:37+0200
updated: 2026-10-08T14:27:42+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-07T08:42:37+0200
---

# Decide which routes may admit an agent authenticated by an AMP key alone

From the credential spec (CRED-GAP-07, CRED-UNV-07): lib/aid-token.ts describes AMP keys as the message-routing credential and aim_tk_ as the governance one, but authenticateAgent accepts an AMP key on every route that uses it and yields an agentId with no governance title. Which actions then admit an untitled agent was not traced. Task: list every route reachable with an AMP key alone, check what lib/authorization.ts authorize returns for an untitled agent on each, and restrict governance-mutating routes to aim_tk_ where the AMP key was never meant to reach them; test the refusals.

## Approval log

- 2026-10-07T08:42:37+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-07T10:17:57+0200 — column → dev by main-agent@ai-maestro.

## Notes

- 2026-10-07T10:17:56+0200 — a read-only scan of every mutating route was done. First fix landed: 363292910 + 9ec296854, headless /api/help/agent forwards to the authenticated route instead of running unauthenticated copies that deleted with a hard-coded owner context. Full suite on 9ec296854: 618 files, 8177 passed, 2 skipped; eslint 0. 363292910 alone fails the headless auth-ledger test; 9ec296854 completes it. Unpinned: the real delete pipeline's answer to a non-owner caller; GET and POST through the forwarder. A design question for the owner is raised separately.
- 2026-10-07T10:25:05+0200 — second fix landed: 8ec90ca14, POST and DELETE /api/sessions/restore are system-owner only in both server modes. Full suite 619 files / 8182 passed / 2 skipped, eslint 0, on that commit. GET on the same route stays authentication-only (it reads). The Next route also applies the write-block check; the headless handler does not. Neuters: old route, old headless router, and the headless DELETE check alone each redden their own case.
2026-10-08T13:40:00+0200 — the two unpinned items verified by reading the code paths at HEAD (no request run). (1) DELETE via the forwarder reaches the real DeleteAgent: G00 gate0Auth decides by title (MANAGER any target, COS own team), the soft-only guard passes (route sends no hard/deleteFolder), and G01b then REFUSES every caller — the _aim-assistant record carries governanceTitle 'assistant' and no caller of this route sets cascadeFromUser, so the delete fails closed for agents AND for a direct system owner (per the R39.6 comment, only the user-delete cascade may delete it). The route maps every DeleteAgent failure to 500, so the refusal surfaces as 500, not 403 — a status-mapping wrinkle, fail-closed either way. (2) GET and POST through delegateNextRoute: forwardAuthHeaders carries authorization/cookie/x-agent-id/x-sudo-token, the delegated handler authenticates the real caller and answers 401 itself when creds are absent; neither call passes withBody and neither handler reads a body (createAssistantAgent takes no args), so no body-forwarding gap. Residual, by reading not request: an AMP-key agent that authenticates can POST and (re)create the singleton system assistant — that is the design question already raised for the owner on this card.
2026-10-08T13:50:00+0200 — CORRECTION (adversarial review of the note above; counterexample verified by me at HEAD): the 'fails closed' claim is FALSE for the POST path. createAssistantAgent's stale-cleanup branch (services/help-service.ts:124, 'if (agent && !sessionExists)') calls the LOWERCASE deleteAgent imported from lib/agent-registry (:18) — lib/agent-registry.ts:1029 is a raw registry soft-delete (default hard=false) with NO authContext, NO gate0Auth, NO R39.6 check. So any authenticated caller, AMP-key agent included, that POSTs /api/help/agent while the assistant record exists without a live tmux session force-soft-deletes the _aim-assistant record ungated — a side door around the DELETE route's G00+G01b story, and squarely this card's subject (a route admitting an AMP-key agent to a delete effect). Also scoped by the review: G01b is the deciding refusal only for MANAGER/COS callers — lesser titles are refused earlier by G00; and the DELETE idempotent path (record already gone) answers success to any authenticated caller. The design question the earlier note points at, now named: may an AMP-key agent create/recreate the singleton system assistant at all, and may the stale-cleanup branch keep an ungated delete? NOT yet fixed — the POST side door is new open work on this card (fix shape: route the stale-cleanup through DeleteAgent with the system-owner context the old unauthenticated copy used to hard-code, or drop the branch).
