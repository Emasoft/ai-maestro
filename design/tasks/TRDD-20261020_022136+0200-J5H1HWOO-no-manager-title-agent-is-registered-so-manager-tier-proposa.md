---
trdd-id: J5H1HWOO
title: No MANAGER-title agent is registered, so manager-tier proposals have no approver
column: planned
status: tasked
created: 2026-10-20T02:21:36+0200
updated: 2026-10-20T02:32:40+0200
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
approval-datetime: 2026-10-20T02:21:36+0200
priority: 1
---

# No MANAGER-title agent is registered, so manager-tier proposals have no approver

## Approval log

- 2026-10-20T02:21:36+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

MEASURED 2026-10-20: the ai-maestro agent registry (12 agents) contains NO agent with the `manager` governance title. The only agent carrying any title is 'frank' (autonomous). The server is also STOPPED (pm2 reports ai-maestro status 'stopped'), so the AMP messaging path has no transport even where a recipient existed. CONSEQUENCE: every card minted at `min-approval-requirement: manager` is UN-APPROVABLE — there is no titled agent whose authority can satisfy the floor, so the card sits in design/proposals/ forever, and the board's drain-by-default rule is unsatisfiable for it. TRDD-XGVZUNU4 is the first card in this project to reach that state: it proposes changing lib/trdd-doctor.ts, a governance linter every cloner of a public repo depends on, and the objective floor puts that at manager tier precisely so it cannot be self-approved — so it is correct that it waits, and it is also true that it can never be approved as the fleet currently stands.
WHY THIS IS A CARD AND NOT A NOTE: the prerequisite was previously recorded only in a card's Approval log and in a conversation with the owner, which means it was in no QUEUE — a parked card behind a prerequisite that exists in nothing is a board defect by the governance rules' own reading, and the prerequisite would have been re-discovered rather than resolved. This card puts it on the board where the drain-by-default rule can reach it.
TIER, DISCLOSED (round 15 noted the commit body did not state it): this card is self-mandated at tier `none`, because DESCRIBING a governance question is not itself a governance change — it asks the question, it does not answer it. What it asks IS a change to the approval ladder, and the ANSWER is what lands at the tier the answer requires: if the owner is ruled to satisfy the manager tier directly, that is a change to how approval works and belongs at the tier the owner's ruling carries; if a fleet MANAGER agent is registered instead, that is fleet configuration, and the rule itself does not move. THIS IS THE CHAIN'S FIRST CARD THAT PUTS A GOVERNANCE QUESTION TO THE OWNER — and the owner's answer here unblocks every manager-tier card in the project, not just this one.
THE SERVER PRECONDITION IS NOW SATISFIED, AND THE TITLE ONE IS NOT (re-measured 2026-10-20, after this card was minted): the ai-maestro server was RESTARTED (pm2 restart ai-maestro) and now answers 401 on GET /api/sessions — which is SERVING, since that route is behind auth. So the first of the two preconditions holds. The second does not: the agent registry re-read from ~/.aimaestro/agents/registry.json holds 12 non-deleted agents, of which ELEVEN carry NO governance title and ONE carries 'autonomous' — there is still NO manager-title agent. CONSEQUENCE, NOW PRECISELY STATED: a manager-tier card has no APPROVER, and it does not matter that the transport is up — an approval request needs a RECIPIENT whose authority satisfies the floor, and no registered agent's does. The owner's ruling is therefore the binding constraint, and it is the same ruling this card already asks for: whether the OWNER satisfies the manager tier directly, the way prrd-edit.py's --user escape hatch allows for golden rules. If that is granted, this card's two preconditions collapse into one and every manager-tier card in the project becomes approvable by the human at the keyboard.

## Proposed fix

Two things must be true, and they are separable: (1) THE SERVER MUST RUN — pm2 restart ai-maestro, which is routine operations and needs no approval; (2) A MANAGER-TITLE AGENT MUST EXIST — registering one is FLEET work (an agent created with the manager governance title), and whether that is the user's call, the fleet's, or an existing agent's promotion is a governance question this card does not decide. Note that this project's OWN owner is the human at the keyboard, and a HUMAN can act as the approver of a manager-tier card the way the prrd-edit.py --user escape hatch allows for golden rules — so the question for the owner is whether the manager tier should be satisfiable by the OWNER directly, which would unblock every manager-tier card without registering a fleet agent at all. That is a governance ruling, not an implementation task, and it is the shape of the decision this card exists to put in front of someone.

## Verification

- The registry census is repeatable and asserted: a check that no agent with the manager title exists must report the CURRENT census (total agents, and the titles present), so the finding is falsifiable and its disappearance is visible. A blanket 'no manager exists' assertion that does not name the census could be satisfied by a registry that grew without gaining a title.
- The CONSEQUENCE is pinned, not asserted: with no manager title present, a manager-tier card must remain a proposal and must NOT be approvable by a self-mandate — i.e. the tool's refusal (the MANDATE-FORGED finding) must still fire. A neuter that lets a self-mandated card satisfy a manager floor must be RED.
- The remedy is demonstrated EITHER WAY, and the card states which: if a manager agent is registered, the card's approval path is exercised against it; if the owner is ruled to satisfy the manager tier directly, that path is exercised against the human. What must be pinned is that a manager-tier card can reach approval by SOME sanctioned route — the point of the card is that today it reaches none.
- TRDD-XGVZUNU4 specifically is used as the worked example: once the remedy lands, that card's approval_request can actually be delivered and answered, and the record must show the approver's TITLE and the outcome — a proposal that is answered by nobody is the failure this card exists to prevent.
