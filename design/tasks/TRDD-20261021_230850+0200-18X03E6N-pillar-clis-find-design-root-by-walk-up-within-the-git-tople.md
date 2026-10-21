---
trdd-id: 18X03E6N
title: Pillar CLIs find design root by walk-up within the git toplevel
column: backburner
status: tasked
created: 2026-10-21T23:08:50+0200
updated: 2026-10-21T23:09:32+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-21T23:08:50+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: npt
---

# Pillar CLIs find design root by walk-up within the git toplevel

## Approval log

- 2026-10-21T23:08:50+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

The pillar CLIs (trddgrep, prrdgrep, specgrep) only looked at <cwd>/design, so running them from a subdirectory missed the project corpus and reported it absent.

## Decision

- Inside a git repo, walk up from cwd to the first ancestor that has design/, never past the git toplevel; skip .claude/local (the LOCAL-scope corpus).
- Outside git nothing is walked: <cwd>/design as before. --design-dir always wins.
- WRITE verbs follow the walk-up too, and stderr announces a walk-up, per USER ruling 1 that the tools find the project root they are launched in.
- Authored by the orchestrating Claude session (not a registered agent name); recorded as main-agent@ai-maestro because trddgrep refuses other author names.

## Acceptance

- [ ] walk-up resolves from a deep subdirectory
- [ ] nested repo boundary is respected
- [ ] no walk outside git
- [ ] .claude/local is skipped
- [ ] env prints corpus_rule
- [ ] write verbs land in the found corpus
- [ ] follow-up cards filed for pillars-lint, trdd-doctor, the watchdog, the bash launcher, and the two meanings of corpus=

## Neuter record

- N1 no walk: a, b, b2, e, f, g, g2, h, h2 redden
- N2 no boundary (both stop checks removed): b, i redden
- N3 no .claude/local skip: f reddens
- N4 walk outside git: c reddens
- N5 equality-only containment (no relative check): i reddens (in-process)
- N6 findDesignRoot always returns the cwd default: a, b, b2, e, f, g, g2, h, h2, i, j redden (11 of 13)
- N7 containment reverted to rel.startsWith(..): j (directory named ..foo) reddens, 1 of 13
