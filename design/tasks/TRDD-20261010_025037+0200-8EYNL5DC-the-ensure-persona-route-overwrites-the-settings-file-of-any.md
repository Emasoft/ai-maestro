---
trdd-id: 8EYNL5DC
title: The ensure-persona route overwrites the settings file of any home it is given and one test redirect is all that contains it
column: backburner
status: tasked
created: 2026-10-10T02:50:37+0200
updated: 2026-10-10T02:50:37+0200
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
approval-datetime: 2026-10-10T02:50:37+0200
---

# The ensure-persona route overwrites the settings file of any home it is given and one test redirect is all that contains it

## Problem

Residue of TRDD-3AUQ2CL9, which is closed and frozen. That card named two writers into the developer's real Haephestos workdir. fb5dd4c50 fixed one (file-picker and raw-materials now resolve the workdir per call). The other is unchanged: app/api/agents/creation-helper/ensure-persona/route.ts always overwrites the workdir's local settings file and creates its uploads and toml folders, for whichever home process.env.HOME names. It resolves per call, so a redirected test is contained, but any test that reaches it WITHOUT a redirect writes the real folder.

Also unaudited: tests/integration/haephestos-pipeline.test.ts builds paths from the real home as module constants (lines 150-152 at fb5dd4c50). A full suite on fb5dd4c50 left the real workdir listing byte-identical, so it did not write there in that run; whether it can was not read. The raw-materials write path has no test.

## Acceptance

- [ ] every test file that imports a creation-helper route is listed with how it is contained (redirect, mock, or read-only), from reading each file
- [ ] haephestos-pipeline.test.ts is read whole and either shown contained or fixed
- [ ] the raw-materials write path has one test under a temp home

## Approval log

- 2026-10-10T02:50:37+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
