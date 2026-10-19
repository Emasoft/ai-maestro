---
trdd-id: QJYKURIL
title: The liveness predicate cannot distinguish an unavailable probe from a held block
column: planned
status: tasked
created: 2026-10-20T01:50:42+0200
updated: 2026-10-20T01:51:21+0200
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
approval-datetime: 2026-10-20T01:50:42+0200
---

# The liveness predicate cannot distinguish an unavailable probe from a held block

## Approval log

- 2026-10-20T01:50:42+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

A blocked TRDD's liveness check is a string predicate (`blocker-holds-if: not-match:^ALL-SHIPPED$`) evaluated by the doctor (lib/trdd-doctor.ts). The doctor's rule NEVER EXECUTES the probe — by design, because the probe lives in git-tracked, agent-writable frontmatter and a linter that spawned it would be arbitrary code execution for every caller of a PUBLIC repo. The doctor evaluates the predicate's TEXT against the probe's stdout.
THE GAP: a probe that CANNOT RUN and a probe that reports a genuine hold produce the SAME verdict. Measured on TRDD-0SRD09AX's probe (2026-10-20): from inside the repository it prints NOT-ALL-SHIPPED (the live blocker is genuinely open); from outside it prints PROBE-UNAVAILABLE and exits 1. Neither string matches ^ALL-SHIPPED$, so both read as "the block holds" to the predicate. A reader looking only at the verdict cannot tell a card whose blocker has SHIPPED from a card whose probe is broken.
THE EXPOSURE IS NOT HYPOTHETICAL: the probe derives its terminal set from lib/trdd-vocabulary.ts via `node --import tsx`, so it needs the repo's node_modules. It therefore fails in a fresh clone with no dependencies installed, in any CI step that validates the corpus before `yarn install`, and in any worktree without the toolchain — each producing a false "still blocked" for a card whose blocker may have shipped. The failure is FAIL-SAFE in the sense that the block is never wrongly released, but it is a false all-clear about liveness.

## Proposed fix

The doctor must be able to tell THREE states apart without executing the probe: (a) the blocker is not shipped, (b) the blocker IS shipped, (c) the probe could not run. Options, in the order I would try them — (1) make the predicate able to express (c) as its OWN outcome: the probe's stdout carries a distinct sentinel (e.g. PROBE-UNAVAILABLE) and the doctor's rule treats a sentinel as a DIFFERENT verdict (a distinct finding code, e.g. BLOCKER-PROBE-UNAVAILABLE, alongside BLOCKER-RELEASED and BLOCKER-UNRESOLVED) rather than folding it into "holds"; (2) make the probe's unavailability SELF-EVIDENT in the predicate text, so the doctor's existing text-match can separate them; (3) make the probe not NEED a toolchain, so it cannot be unavailable (deriving the terminal set without a TS import is the constraint that forces option 1 or 2 to be necessary). Whatever is chosen, the doctor must NOT start executing the probe — that safety property is the reason the gap exists and must survive the fix.
The probe-side half, in the same card: a probe that cannot run should say so in a way the doctor can SEE. Today it prints PROBE-UNAVAILABLE and exits 1, which is the right shape, but the exit code is discarded — the doctor reads stdout only.

## Verification

- The doctor's rule must produce a DIFFERENT finding for a probe that cannot run than for one that reports a held block, and a test must pin the difference: seed a card whose probe prints PROBE-UNAVAILABLE and assert the finding is the new code, NOT BLOCKER-RELEASED and NOT the held-block code.
- A NEUTER run: delete the new branch and the seeded test must go RED, and the red must be on the reason (the wrong finding code), not on an unrelated precondition — the project's lessons file warns that a red for an unnamed reason reads as the guard working.
- The safety property must be pinned too: a test that asserts the doctor NEVER spawns the probe (the RCE shape the rule exists to prevent) must still pass after the change.
