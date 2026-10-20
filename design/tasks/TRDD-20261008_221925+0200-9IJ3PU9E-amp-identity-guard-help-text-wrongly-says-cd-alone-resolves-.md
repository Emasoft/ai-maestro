---
trdd-id: 9IJ3PU9E
title: amp identity-guard help text wrongly says cd alone resolves identity
column: backburner
status: tasked
created: 2026-10-08T22:19:25+0200
updated: 2026-10-20T09:20:37+0200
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
approval-datetime: 2026-10-08T22:19:25+0200
external-refs: Emasoft/ai-maestro issue #172 (https://github.com/Emasoft/ai-maestro/issues/172)
---

# amp identity-guard help text wrongly says cd alone resolves identity

## Problem
The unbound-session refusal printed by scripts/amp-helper.sh (option 1, "Run from the agent's own working directory: cd ~/agents/<name>") offers a manual cd as if it resolves identity on its own; amp-kanban-list.sh sources amp-helper.sh, so one string covers both. A cd alone cannot bind identity — only a server-injected AIM_AGENT_ID/AIM_AGENT_NAME session is bound. Moved from Emasoft/ai-maestro-janitor#318; refusal text verified in-tree 2026-10-08 (scripts/amp-helper.sh:333).
REVIEW ADDENDUM 2026-10-08 (second fork, finding 4 — partially accepted): a third in-repo copy (plugins/amp-messaging/scripts/amp-helper.sh) was CHECKED and does NOT carry the refusal text — it is a different script (amp-init flow, no option-1 cd offer), so one in-repo file stands. ACCEPTED half: the user-visible refusal comes from the INSTALLED copy (plugin cache / install prefix), so the repo fix alone changes nothing the user sees — this card's fix must ride the plugin publish path (ai-maestro-plugin or claude-plugin repo ships these scripts), and verification must check the installed file, not the repo. Risk raised LOW -> stays LOW for the repo edit but the card is INCOMPLETE until its fix names the shipping repo.

## Proposed fix
Reword option 1 to state it only works for an AI Maestro-spawned session (or drop the option).

## Verification
grep scripts/amp-helper.sh for the reworded text; the refusal flow still lists valid options.

## Estimated risk
LOW - one help-string change in two installed scripts.

## Approval log

- 2026-10-08T22:19:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
