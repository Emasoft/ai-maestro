---
trdd-id: XGVZUNU4
title: The probe sentinel is indistinguishable from a verdict to the human who must run it
column: proposal
status: proposed
created: 2026-10-20T02:01:40+0200
updated: 2026-10-20T02:05:01+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
approved: false
priority: 2
---

# The probe sentinel is indistinguishable from a verdict to the human who must run it

## Approval log

## Problem

RE-MINTED 2026-10-20 from TRDD-QJYKURIL, which was self-minted at tier `none` and therefore could not carry a governance-linter change at the manager tier the objective floor requires. This copy is minted with `min-approval-requirement: manager` and sits in design/proposals/ awaiting a manager's approval. The body below is QJYKURIL's body, corrected on 2026-10-20 after reading the enforcement sites.
A blocked TRDD's probe recipe prints one of several strings, and the recipe's own output makes "it could not run" and "the block genuinely holds" look alike TO THE READER: PROBE-UNAVAILABLE (exit 1) and NOT-ALL-SHIPPED (exit 0) are different strings, but a reader who checks only the exit status — or a script wrapping the probe and propagating only the exit code — cannot tell them apart.
THE MACHINE IS NOT AFFECTED, and this is the correction that made the card's shape right. NOTHING executes a blocker probe. The doctor (lib/trdd-doctor.ts) resolves a blocked card DECLARATIVELY: its BLOCKER-RELEASED rule maps each id in `blocked-by:` through the cross-zone byId map and fires when EVERY blocker is SHIPPED; an id that resolves to no card in any zone is reported BLOCKER-UNRESOLVED and the card stays blocked. The doctor touches `blocker-holds-if` only to validate its GRAMMAR (exit-0 | exit-nonzero | match:<re> | not-match:<re>) and to require that a `blocker-probe:` exists at all — a shape check, never a verdict. The janitor's trdd-drift.py does the same declaratively (it holds the card until every blocked-by id has actually SHIPPED; is_done_column treats failed/refused/cancelled/superseded as terminal but NOT done; an unresolvable id holds too).
MEASURED 2026-10-20, WIDENED AND POSITIVE-CONTROLLED (a first, narrower measurement was a two-tree string grep presented as a system-wide claim, and a review pointed out the shape of that error — the same class of move round 7 caught, mirrored): `blocker-probe` appears in NO CODE in this repo (lib/, services/, scripts/, app/, server.mjs, lib/*.mjs — hits only in lib/trdd-doctor.ts and its own unit tests), in NO CODE in the janitor plugin (scripts/, hooks/, agents/, skills/ — hits only in card prose), and in NO CODE in any of the role-plugins or the core plugin. The grep is positive-controlled: the same pattern finds the field in lib/trdd-doctor.ts and finds `unblock-when` in the janitor's trdd-drift.py. A separate sweep for a frontmatter-driven shell-out (execSync/spawnSync/exec applied to a frontmatter value) returns ZERO. BOUNDED: this covers this repo and every plugin in the local cache; code outside those trees is not covered. PRECISE FORM: NO AUTOMATED COMPONENT in the searched trees executes a blocker probe; an AGENT OR HUMAN DOES, by design — that is the recipe's stated purpose, and the doctor's own message says so. WHAT THE SEARCH LOOKED FOR: the literal field name and its underscore and camel variants across the trees above, with the positive control, PLUS a sweep for a frontmatter value reaching a shell on the same line. WHAT IT DID NOT LOOK FOR: a recipe executed via a computed key, a wrapper interpolating a whole frontmatter blob into a command, or a reader invoking it by hand. The search's result is bounded to those trees; the DESIGN CONSTRAINT the doctor asserts is what carries the claim beyond them.
WHY IT STILL MATTERS: the probe's value is that it answers a question the declarative resolution CANNOT — a blocker that is in a SHIPPED column but whose work is not actually done, or a card whose blocker is expected to be superseded. Where the declarative path is sufficient the probe is redundant; where it is not, the probe is the ONLY instrument, and a reader who misreads its sentinel gets the wrong answer about a real dependency. A PROBE-UNAVAILABLE caused by a missing toolchain is the most likely way for a human to get that wrong — the recipe needs node_modules, so it fails in a fresh clone, in a CI validate-before-install step, and in a worktree.
SUPERSEDES TRDD-QJYKURIL, whose archived body carries the STALE form of the absence claim (the two-tree version). An archived card is IMMUTABLE — the tool refuses any append, revision or even an updated: bump — so the correction cannot live there. THIS CARD is where the corrected claim lives, and 0SRD09AX points here. Anyone reading the archived QJYKURIL must treat its absence claim as superseded: the corrected form is the one in this card's Problem section.

## Proposed fix

The fix is in the PROBE RECIPE and in how the RUNNER reads it, NOT in the doctor's declarative resolution, which is already correct and must not change. Three states must be distinguishable TO THE READER: (a) the blocker is not shipped, (b) the blocker IS shipped, (c) the probe could not run. Options, in the order I would try them — (1) make the RECIPE fail closed on its own terms: the unavailable case must EXIT NON-ZERO **and** print a sentinel that CANNOT be confused with a verdict, and the recipe's own comment (the one a runner reads before executing it) must name the three outputs explicitly, so the reader never has to know the exit-code convention; (2) restate the doctor-side arm for what it can actually check — the doctor can verify that a recipe DECLARES a `blocker-probe-canary:` (a text check it already does) and that the recipe's text names its three outputs, so a recipe whose output is unanchored is caught AT LINT TIME; what the doctor CANNOT know without running the probe is whether the environment is missing, and this option must not pretend otherwise; (3) make the probe not need a toolchain, so it cannot be unavailable. Whatever is chosen, the doctor must NOT start executing the probe — that safety property is why the doctor never spawns `sh -c` from agent-writable frontmatter, and it must survive the fix.

## Verification

- The three states must be distinguishable TO THE READER, and a test must pin the difference: a recipe whose output is the unavailable sentinel must be distinguishable from one that reports a held block, by whatever mechanism the fix chooses (recipe text, a lint-time check, or both). The test must assert the SPECIFIC reason, never merely that the two differ.
- A NEUTER run: delete the change and the seeded test must go RED, and the red must be on the REASON (the wrong verdict), not on an unrelated precondition — the project's lessons file warns that a red for an unnamed reason reads as the guard working.
- The safety property must be pinned too: a test that asserts the doctor NEVER spawns the probe (the RCE shape the rule exists to prevent) must still pass after the change. If the chosen fix is option 2, this test is what proves the fix stayed declarative.
- The DECLARATIVE path must not regress: a card whose `blocked-by:` blockers are all SHIPPED must still be released by the doctor's BLOCKER-RELEASED rule, and one whose blocker is unresolved must still be held and reported BLOCKER-UNRESOLVED. NOTE ON SHAPE: this is a check on the WORLD, not on the change — the change does not touch that path — so it belongs in this card's body as a CONSTRAINT rather than in its acceptance list.
