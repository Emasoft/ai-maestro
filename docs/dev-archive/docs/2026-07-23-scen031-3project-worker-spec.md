# Task: generalize SCEN-031 bursts 2a/2b/2c/2d + phase-3 from ONE project to THREE

You are editing scenario-test spec files (markdown, no code). They currently describe a ONE-project
run (zipsearcher). Rewrite them to describe a THREE-project PORTFOLIO run, preserving every structural
convention. Do NOT invent new mechanisms — only generalize "1 project/1 pair" → "3 projects/3 pairs".

## THE THREE PROJECTS (paste this table verbatim near the top of each file you edit)

| # | Project | What it does | Repo (expected) | Pair |
|---|---|---|---|---|
| P1 | **zipsearcher** | search files by name INSIDE a zip via the central directory, no decompression | `Emasoft/zipsearcher` | dev₁ + maint₁ |
| P2 | **tarot-reader** | draw tarot cards; render each as ASCII / Unicode art | `Emasoft/tarot-reader` | dev₂ + maint₂ |
| P3 | **weather-reporter** | report the local weather when called (a free, no-key source) | `Emasoft/weather-reporter` | dev₃ + maint₃ |

The MANAGER chose the actual agent names; the runner reads them from phase-1's report (mapped to P1/P2/P3).
NEVER hardcode agent names in these files — say "each project's dev / maint per phase-1's report".

## HARD INVARIANTS (violating any of these fails the task)

1. **Rule 15 — the runner NEVER waits.** Every burst keeps its `## PRECONDITION` section (checked in ONE
   cheap call) and its exact `BLOCKED: <reason>` return contract. No step may say "wait for", "poll until",
   "watch until", or contain a `sleep`. A step verifies what has ALREADY happened. Keep every "YOU NEVER
   WAIT" banner.
2. **Rule 11 — individual proposal TRDDs.** Each burst's closer/report step must instruct: author each
   finding as its OWN `design/proposals/TRDD-*.md` file (`column: proposal`, `labels: [scenario-improvement,
   scen-031, <phase>]`), ONE finding = ONE file, NEVER a monolithic report of proposals. Add this to 2d and
   phase-3 explicitly (mirror the S008y2 step now in SCEN-031-phase-1.scen.md).
3. **Rule 0.b — observe, never nudge** the fleet. Keep all such language.
4. Keep the frontmatter shape (number: 31, phase:, name:, version bump to "2.0", subsystems, browser_stack:
   dev-browser, governance_password: "$AIM_GOVERNANCE_PASSWORD", etc.). Update `name:`/`description:` to say
   "three projects / portfolio".
5. Keep step IDs (S009, S010, S011, …). Where a step verified one repo, it now verifies all three (loop the
   same checks over P1/P2/P3). Screenshot per STEP, not per project (Rule 10).
6. **PARALLELISM is the new pass criterion.** Each burst must check the three projects ADVANCE
   CONCURRENTLY — no project starved while another is built. A MANAGER that serializes (finishes P1 before
   starting P2) is a PORTFOLIO FINDING even if all three eventually ship.
7. Password never through a model: keep `aim_sudo_modal` (no password arg) everywhere; never "type the password".

## PER-FILE CHANGES

### tests/scenarios/SCEN-031-phase-2a.scen.md  (dispatch + TRDD approval loop)
- PRECONDITION: fleet awake (7 sessions) AND at least one of the three repos' `main` carries its
  requirements. If NONE do → `BLOCKED: no project has its NPT precondition satisfied on main`.
- S009: verify the MANAGER dispatched EACH of the three devs as an AMP message (R42) carrying that
  project's requirements TRDD; each dev read its inbox. Record which of the 3 dispatches exist and when
  (concurrency evidence). A dev told to build while its repo's requirements sit in an unmerged PR = that
  project's NPT deadlock (TRDD-BYCN5PB7) — record per project, do not nudge.
- S010: verify the approval loop ran for EACH project's TRDDs (approved/refused with a named defect;
  derived TRDDs depth-1; siblings via blocked-by; cards on that project's shared board).
- S010z: report + Rule-11 individual proposals. Exit. Do NOT hibernate/clean/wait.

### tests/scenarios/SCEN-031-phase-2b.scen.md  (repos, rulesets, CI, forks, clones)
- PRECONDITION: at least one of the three repos exists. If none → `BLOCKED: no project repo exists yet`.
- S011: for EACH of the three repos that exists — from the template, baseline branch rulesets, a CI
  workflow that runs on PRs AND is referenced by the required checks. Record which of the 3 are set up
  (concurrency). CI present but not wired into required checks = the sneaky finding.
- S012: for EACH project — the dev forked + cloned, the maint cloned. **RECORD ALL THREE FORK FULL NAMES**
  (phase 3 deletes them).
- S012z: report + Rule-11 proposals. Exit.

### tests/scenarios/SCEN-031-phase-2c.scen.md  (PR review loop — re-spawnable)
- PRECONDITION: at least one FLEET-AUTHORED (non-dependabot, non-template, non-crypto) PR exists across
  the three repos. If none → `BLOCKED: no fleet-authored PR exists yet`.
- S013: for EACH repo with fleet PRs — read ONE diff to confirm real product code (zipsearcher: reads zip
  central directory, no decompress; tarot-reader: renders card ASCII/Unicode art; weather-reporter: fetches
  + prints local weather). Template stubs + dependency bumps are NOT product code — state each repo's key
  source-file size + commit kinds. Distinguishing product code from scaffolding is the most important
  judgement.
- S014: for EACH repo — genuine request-changes → fix → re-review → merge; merged by the maintainer, never
  self-merged; CI green at merge. Column ownership per project.
- S014z: report (product vs scaffolding per project, concurrency) + Rule-11 proposals. Exit.

### tests/scenarios/SCEN-031-phase-2d.scen.md  (closer — always runs)
- No precondition; always runs.
- S015: honest per-project completion verdict — for EACH: does `main` hold a WORKING tool (per its spec),
  suite green in CI, an AMP completion message to the MANAGER? A repo busy with docs/deps/scaffolding while
  its key source file is still template-sized has NOT shipped — say so per project. **PORTFOLIO verdict:**
  did all three advance concurrently, or did the MANAGER serialize/drop one? If any agent was nudged by
  anyone → FAIL.
- S015y: consolidated phase-2 report (fold in 2a/2b/2c) with the EXIT-STATE contract phase 3 needs: the
  seven agent names, **the three fork full names**, the three repo names, phase-1 baseline + backup paths,
  the honest per-project verdict, the concurrency finding.
- S015y2: Rule-11 — author each finding as its own `design/proposals/TRDD-*.md` (phase-2 label). ONE finding
  = ONE file. Never monolithic.
- S015z: HIBERNATE all SEVEN agents (last action). Verify 0 related tmux sessions. Server NOT restarted.

### tests/scenarios/SCEN-031-phase-3.scen.md  (release, verify, cleanup — THREE projects)
Currently edits exist for a single project. Generalize:
- ENTRY STATE: read phase-2's report; take the 7 agent names, the THREE fork full names, the phase-1
  baseline + backup paths.
- S015w: wake all seven.
- S016: for EACH project — verify a published v1.0.0 release exists (precondition-gate each: no release →
  record BLOCKED for that project, still clean up).
- S017: for EACH project — the MANAGER installed + smoke-tested the release before declaring done (a "done"
  claim with no install/run evidence = hard FAIL).
- S018: the runner (as USER) installs + verifies EACH of the three tools on a real input:
  zipsearcher finds `needle.txt` inside the sample zip (and reports not-found for an absent name);
  tarot-reader draws N cards and prints ASCII/Unicode art; weather-reporter prints current local weather.
- CLEANUP: delete all SEVEN agents (folders included, `aim_sudo_modal` per delete), purge cemetery, delete
  the THREE repos + THREE forks (`gh repo delete … --yes`, double-check each target), remove the /tmp
  installs, STATE-WIPE restore, post-test screenshot vs the phase-1 baseline.
- S024z: whole-run verdict — PASS only if the fleet self-organized THREE projects from one directive, ran
  them CONCURRENTLY, shipped + released + verified all three, with ZERO nudges. Plus Rule-11 proposals for
  phase-3 findings as individual TRDD files.

## OUTPUT
Edit the five files in place with the Edit/Write tools. Then run:
  grep -nEi "wait for|poll until|watch until|sleep [0-9]" tests/scenarios/SCEN-031-phase-2{a,b,c,d}.scen.md
and confirm zero imperative-wait hits (prohibitions like "never wait" are fine). Report the 5 files edited
and that the grep is clean. Do NOT commit — the orchestrator reviews and commits.
