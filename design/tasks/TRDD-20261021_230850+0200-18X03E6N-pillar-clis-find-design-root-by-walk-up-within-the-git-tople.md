---
trdd-id: 18X03E6N
title: Pillar CLIs find design root by walk-up within the git toplevel
column: testing
status: tasked
created: 2026-10-21T23:08:50+0200
updated: 2026-10-21T23:35:42+0200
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
implementation-commits: [88e9882b5, f07c1c52f, 374978145]
eht: []
---

# Pillar CLIs find design root by walk-up within the git toplevel

## Approval log

- 2026-10-21T23:08:50+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-21T23:34:03+0200 — column → approval by main-agent@ai-maestro.
- 2026-10-21T23:34:03+0200 — column → design by main-agent@ai-maestro.
- 2026-10-21T23:34:03+0200 — column → design_ai_review by main-agent@ai-maestro.
- 2026-10-21T23:34:03+0200 — column → design_human_review by main-agent@ai-maestro.
- 2026-10-21T23:34:04+0200 — column → todo by main-agent@ai-maestro.
- 2026-10-21T23:34:04+0200 — column → verify_assumptions by main-agent@ai-maestro.
- 2026-10-21T23:34:04+0200 — column → plan by main-agent@ai-maestro.
- 2026-10-21T23:34:04+0200 — column → dispatch by main-agent@ai-maestro.
- 2026-10-21T23:34:05+0200 — column → dev by main-agent@ai-maestro.
- 2026-10-21T23:34:05+0200 — column → testing by main-agent@ai-maestro.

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

## Implementation log

- 88e9882b5: walk-up search for design/, bounded at the git toplevel.
- f07c1c52f: start guard under .claude/local. CORRECTION (commit not amended): its message says the removed per-ancestor skip was the only route to the leak. That is false: a start under .claude/local with no LOCAL design/ (test f4) would reach the project design/ through the walk itself if there were no guard.
- 374978145: bounded walk stopping at .claude/local (rules local-walk-up, local-scope); a start detected only by realpath never walks; write verbs refuse there. Its message phrase 'a write never lands at <symlink>/design' is stronger than the evidence: that refusal is untested and unreachable from a spawned CLI.
- Neuters (worker-reported, reverted, cmp-verified): N11 detection off reddens e,f2,f3,f4,f5,f6; N12 realpath half off reddens f6 only; N13 local-scope to not-found reddens e,f4,f6; N14 branch-A stop removed reddens e,f3,f4. N1-N7 are in the Neuter record above; N8-N10 are earlier fixes, see docs_dev/20261021_231302+0200-3p-step1-fix2-report.md.
- Verified by the orchestrator 2026-10-21: integration 18/18, tsc 0, eslint 0; unit failures = the 2 pre-existing in tests/unit/pillar-grep-cli.test.ts.
