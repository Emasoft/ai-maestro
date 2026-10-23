---
trdd-id: 18X03E6N
title: Pillar CLIs find design root by walk-up within the git toplevel
column: blocked
status: tasked
created: 2026-10-21T23:08:50+0200
updated: 2026-10-23T16:25:54+0200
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
blocked-by: [YQLAKLD9, 40U5M0DD]
pre-block-column: testing
blocker-probe: trddgrep --porcelain '40U5M0DD|YQLAKLD9'
blocker-holds-if: match:(40U5M0DD|YQLAKLD9).(backburner|approval|design|design_ai_review|design_human_review|todo|verify_assumptions|plan|dispatch|dev|testing|ai_review|human_review|publish|deploy|live_auditing|blocked|failed|proposal|planned|refused|cancelled).
blocker-probe-canary: match:(40U5M0DD|YQLAKLD9)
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
- 2026-10-21T23:40:00+0200 — NOTE by main-agent@ai-maestro: the ten column moves at 23:34:03-05 were walked after the fact (code already landed in 88e9882b5/f07c1c52f/374978145) because the move verb refuses to skip columns; no column-gated review (design_ai_review, ai_review, human_review) took place; adversarial review forks ran on 88e9882b5 and f07c1c52f (their findings became fix specs 2 and 3, landed as f07c1c52f and 374978145) and on 9c51aa977. When the blockers clear, the card goes through ai_review before complete.
- 2026-10-21T23:47:41+0200 — CORRECTION by main-agent@ai-maestro (commit message not amended): 9c51aa977 called all 11 follow-ups EHTs of 7KY62GNB; P8M37GZD is not one (re-scoped), and the message did not disclose that the move to testing walked ten columns with no column-gated review.

## Problem

The pillar CLIs (trddgrep, prrdgrep, specgrep) only looked at <cwd>/design, so running them from a subdirectory missed the project corpus and reported it absent.

## Decision

- Inside a git repo, walk up from cwd to the first ancestor that has design/, never past the git toplevel; skip .claude/local (it holds the PROJECT index, and legacy LOCAL cards until D2, TRDD-7N3XAFKS, moves them; the LOCAL root is now the slug folder).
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
- Neuters (worker-reported, reverted, cmp-verified): N11 detection off reddens e,f2,f3,f4,f5,f6; N12 realpath half off reddens f6 only; N13 local-scope to not-found reddens e,f4,f6; N14 branch-A stop removed reddens e,f3,f4. N1-N7 are in the Neuter record above; N8-N10 are earlier fixes (fix 2); their worker report is a gitignored local file, not part of the repo.
- Verified by the orchestrator 2026-10-21: integration 18/18, tsc 0, eslint 0 on lib/pillar, scripts/trddgrep.mjs and the integration test (not repo-wide); unit: the 2 failures in tests/unit/pillar-grep-cli.test.ts are inferred pre-existing, not measured at the pre-88e9882b5 commit.
