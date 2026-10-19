---
trdd-id: QJYKURIL
title: The probe's sentinel is indistinguishable from a verdict to the human who must run it
column: planned
status: tasked
created: 2026-10-20T01:50:42+0200
updated: 2026-10-20T01:56:07+0200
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

CORRECTED 2026-10-20 after reading the enforcement site — THE ORIGINAL FRAMING WAS WRONG. This card was authored claiming a MACHINE-level gap: that the liveness predicate cannot distinguish an unavailable probe from a held block, and that the doctor consumes the predicate's verdict. IT DOES NOT. The machine resolves a blocked card DECLARATIVELY and never asks the probe anything. Two independent components, both verified by reading their enforcement sites:
THE GAP: a probe that CANNOT RUN and a probe that reports a genuine hold produce the SAME verdict. Measured on TRDD-0SRD09AX's probe (2026-10-20): from inside the repository it prints NOT-ALL-SHIPPED (the live blocker is genuinely open); from outside it prints PROBE-UNAVAILABLE and exits 1. Neither string matches ^ALL-SHIPPED$, so both read as "the block holds" to the predicate. A reader looking only at the verdict cannot tell a card whose blocker has SHIPPED from a card whose probe is broken.
THE EXPOSURE IS NOT HYPOTHETICAL: the probe derives its terminal set from lib/trdd-vocabulary.ts via `node --import tsx`, so it needs the repo's node_modules. It therefore fails in a fresh clone with no dependencies installed, in any CI step that validates the corpus before `yarn install`, and in any worktree without the toolchain — each producing a false "still blocked" for a card whose blocker may have shipped. The failure is FAIL-SAFE in the sense that the block is never wrongly released, but it is a false all-clear about liveness.
1. THE DOCTOR (lib/trdd-doctor.ts, the BLOCKER-RELEASED rule): it resolves each id in `blocked-by:` through the cross-zone `byId` map and fires BLOCKER-RELEASED when EVERY blocker resolves to a SHIPPED column; an id that resolves to no card in any zone is reported BLOCKER-UNRESOLVED and the card stays blocked. It never reads the probe's stdout, never evaluates the predicate against anything, and never spawns the probe. What it DOES do with `blocker-holds-if` is validate the predicate's GRAMMAR (exit-0 | exit-nonzero | match:&lt;re&gt; | not-match:&lt;re&gt;) and require a `blocker-probe:` to be present at all — a shape check, not a verdict.
2. THE JANITOR'S DRIFT DETECTOR (the ai-maestro-janitor plugin's scripts/detectors/trdd-drift.py): it holds a `column: blocked` card until every id in `blocked-by:` has actually SHIPPED (is_done_column — failed/refused/cancelled/superseded are terminal but NOT done, and an unresolvable id holds too), and it reads `unblock-when:` only to decide whether to auto-restore. It also never executes the probe.
MEASURED 2026-10-20: a grep for `blocker-probe` across lib/, services/, scripts/ and app/ in this repo returns ZERO hits outside lib/trdd-doctor.ts, and a grep for it across the janitor plugin's scripts/ returns ZERO. NOTHING in the codebase executes a blocker probe.
SO THE REAL GAP IS NARROWER, AND IT IS A HUMAN-READING GAP, NOT A MACHINE ONE. The probe is an AGENT-RUNNABLE RECIPE: the doctor's own message says an agent or human must RUN it to reassess the block. The problem is that the recipe's own output makes "it could not run" and "the block genuinely holds" look alike to the person running it: PROBE-UNAVAILABLE (exit 1) and NOT-ALL-SHIPPED (exit 0) are different strings, but a reader who checks only the exit status — or a script that checks only the exit status — sees the same thing. The machine is not misled; the RUNNER is. That is a real defect, and a much smaller one than the original framing claimed.
WHY IT STILL MATTERS: the probe's value is that it answers a question the declarative resolution CANNOT — a blocker that is in a SHIPPED column but whose work is not actually done, or a card whose blocker is expected to be superseded. Where the declarative path is sufficient, the probe is redundant; where it is not, the probe is the only instrument, and a reader who misreads its sentinel gets the wrong answer about a real dependency. And a PROBE-UNAVAILABLE caused by a missing toolchain is the most likely way for a human to get that wrong — the recipe needs node_modules, so it fails in a fresh clone, in a CI validate-before-install step, and in a worktree.

## Proposed fix

REWRITTEN 2026-10-20 for the corrected premise. The fix is in the PROBE RECIPE and in how the RUNNER reads it, NOT in the doctor: the doctor's declarative resolution is already correct and must not be changed. Three states must be distinguishable TO THE READER: (a) the blocker is not shipped, (b) the blocker IS shipped, (c) the probe could not run. Options, in the order I would try them — (1) make the RECIPE fail closed on its own terms: the unavailable case must EXIT NON-ZERO **and** print a sentinel that CANNOT be confused with a verdict, and the recipe's own comment (the one a runner reads before executing it) must name the three outputs explicitly, so the reader never has to know the exit-code convention; (2) add a machine-readable arm to the doctor — a NEW finding code (e.g. BLOCKER-PROBE-UNAVAILABLE) — that fires when the recorded recipe's CANARY is absent from the corpus, i.e. a DECLARATIVE check that the probe's environment is missing, WITHOUT the doctor ever executing the probe; (3) make the probe not need a toolchain, so it cannot be unavailable. Option 2 is the interesting one: the doctor already validates the recipe's GRAMMAR and requires a `blocker-probe-canary:` — extending that to check the canary is not merely DECLARED but PRESENT is a text check on the corpus, never a spawn. Whatever is chosen, the doctor must NOT start executing the probe — that safety property is why the doctor never spawns `sh -c` from agent-writable frontmatter, and it must survive the fix.: (a) the blocker is not shipped, (b) the blocker IS shipped, (c) the probe could not run. Options, in the order I would try them — (1) make the predicate able to express (c) as its OWN outcome: the probe's stdout carries a distinct sentinel (e.g. PROBE-UNAVAILABLE) and the doctor's rule treats a sentinel as a DIFFERENT verdict (a distinct finding code, e.g. BLOCKER-PROBE-UNAVAILABLE, alongside BLOCKER-RELEASED and BLOCKER-UNRESOLVED) rather than folding it into "holds"; (2) make the probe's unavailability SELF-EVIDENT in the predicate text, so the doctor's existing text-match can separate them; (3) make the probe not NEED a toolchain, so it cannot be unavailable (deriving the terminal set without a TS import is the constraint that forces option 1 or 2 to be necessary). Whatever is chosen, the doctor must NOT start executing the probe — that safety property is the reason the gap exists and must survive the fix.
The probe-side half, in the same card: a probe that cannot run should say so in a way the RUNNER cannot miss — today it prints PROBE-UNAVAILABLE and exits 1, which is the right shape, but a reader checking only the exit status, or a script wrapping the probe and propagating only the exit code, cannot tell it from a genuine hold. The recipe is a git-tracked, agent-writable string, so whatever convention is chosen has to be discoverable from the recipe itself. Today it prints PROBE-UNAVAILABLE and exits 1, which is the right shape, but the exit code is discarded — the doctor reads stdout only.

## Verification

- The three states must be distinguishable TO THE READER, and a test must pin the difference: a recipe whose output is the unavailable sentinel must be distinguishable from one that reports a held block, by whatever mechanism the fix chooses (recipe text, a new doctor finding code, or both). The test must assert the SPECIFIC reason, never merely that the two differ.: seed a card whose probe prints PROBE-UNAVAILABLE and assert the finding is the new code, NOT BLOCKER-RELEASED and NOT the held-block code.
- A NEUTER run: delete the change and the seeded test must go RED, and the red must be on the REASON (the wrong verdict), not on an unrelated precondition — the project's lessons file warns that a red for an unnamed reason reads as the guard working. (the wrong finding code), not on an unrelated precondition — the project's lessons file warns that a red for an unnamed reason reads as the guard working.
- The safety property must be pinned too: a test that asserts the doctor NEVER spawns the probe (the RCE shape the rule exists to prevent) must still pass after the change. If the chosen fix is option 2 (a new doctor finding code), this test is what proves the fix stayed declarative. (the RCE shape the rule exists to prevent) must still pass after the change.
- The DECLARATIVE path must not regress: a card whose `blocked-by:` blockers are all SHIPPED must still be released by the doctor's BLOCKER-RELEASED rule, and one whose blocker is unresolved must still be held and reported BLOCKER-UNRESOLVED. The fix is to the RECIPE and the RUNNER's reading, so these must be untouched — and a test that pins them is what proves the fix did not quietly re-route liveness through the probe.
