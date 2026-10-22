---
trdd-id: 4BMUJT4Z
title: aimaestro-statusline-capture.sh leaks a detached ingest tree on every status-line refresh and the payload temp file leaks with it
column: backburner
status: tasked
created: 2026-10-20T18:26:15+0200
updated: 2026-10-22T20:27:50+0200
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
approval-datetime: 2026-10-20T18:26:15+0200
implementation-commits: [56f6968c7e7099a82ae3b365e5cb77694beb4291]
eht: [O912ES26]
---

# aimaestro-statusline-capture.sh leaks a detached ingest tree on every status-line refresh and the payload temp file leaks with it

# TRDD-20261020_182306+0200-K32Q93CL — aimaestro-statusline-capture.sh leaks a detached ingest tree on every status-line refresh and the payload temp file leaks with it

## Problem

`~/.local/bin/aimaestro-statusline-capture.sh` leaks a process tree on every status-line refresh. On a host with 8 concurrent Claude Code sessions and `statusLine.refreshInterval: 3`, the capture family churns continuously: 19–30 live copies of the script, each with a detached `ingest` + `curl` grandchild.

Measured (live host, 2026-10-20):

```
12:56:40 capture=19 ingest=15 curl=15
12:56:52 capture=28 ingest=22 curl=21
12:57:03 capture=25 ingest=19 curl=19
12:57:14 capture=30 ingest=26 curl=23
12:57:20 capture=27 ingest=22 curl=22
```

The detached child is reparented to `launchd` (ppid 1) as soon as the parent is cancelled, and nothing reaps it. The `curl` grandchild is the actual network POST, so every refresh leaves a detached POST running.

## Root cause — the script already documents it

The script's own header says the design is deliberately non-blocking, and the failure mode is already named in its comments:

> "If a new update triggers while your script is still running, Claude Code cancels the in-flight script", debounced at 300ms. A synchronous POST would stall the bar and get itself cancelled. We fork, redirect the child's stdio to /dev/null, and NEVER wait.

> SIGKILL is still unreachable (nothing can trap it), so this narrows the leak rather than closing it; the OS temp cleaner is the backstop for that last case.

So there are two distinct leaks, and the second one is the bigger one:

1. **The `trap 'rm -f "$CAPTURE"' EXIT` cannot run when the script is SIGKILLed.** The payload files in `$TMPDIR` are never removed. The comment acknowledges this and defers to the OS temp cleaner.
2. **The detached child's descendants outlive the cancel.** When Claude Code cancels the in-flight capture script, the already-forked `aimaestro-statusline.sh ingest` + `curl` process group is orphaned to `launchd` and runs to completion on its own. There is no `wait`, no process-group kill, and no reap.

## Why this is worth fixing

On the same host, 8 concurrent Claude Code sessions plus an Xcode build pushed the machine into memory exhaustion: macOS's compressor hit 100% of its segment limit with 69 swapfiles, and the ARM watchdog fired (`watchdog timeout: no checkins from watchdogd in 90 seconds`), panicking the kernel. The status-line path is the only component that runs continuously rather than in bursts — at ~160 refreshes/min across 8 sessions, it is a steady contributor to the process and fork pressure in exactly that regime.

## Requested (THE ISSUE'S REQUEST, with this card's constraints added)

1. **Reap the detached tree when the parent is cancelled.** THE ISSUE'S MECHANISM, WHICH THIS CARD DOES NOT ENDORSE AS WRITTEN: fork the ingest into its own process group (`setsid` / `set -m`) and, in the parent's exit path including the SIGTERM path, kill the group; and because the `EXIT` trap does not run on SIGKILL, the ingest should hold a short lease (write its PID to a file, and the parent removes the group on the next run if the lease is stale). **THE ISSUE'S LEASE MECHANISM CARRIES A HAZARD THE ISSUE DOES NOT MENTION, AND IT IS A CONSTRAINT ON THE IMPLEMENTER, NOT A SUGGESTION: a PID-file lease identifies a process by its PID ALONE, and the OS RECYCLES PIDs — so a stale lease whose PID has since been reused points at an UNRELATED process, and the next run's reap step would kill it.** The implementer must validate the lease against something a PID cannot be mistaken for (the process's start time, its command line, or a nonce the ingest holds) and must state which. The process-group shape is a REQUIREMENT; the lease is one way to satisfy the SIGKILL case, and the implementer may satisfy it another way if that way is safe.
2. **Clean the payload temp file on the cancel path**, not only on the EXIT trap.

## Scope note — where the script lives

An earlier version of this section said the script lives only at `~/.local/bin/aimaestro-statusline-capture.sh`, OUTSIDE this repository, and that the fix would land in the janitor plugin's repository. **That was WRONG, and it was written without measuring it.** MEASURED: the SOURCE OF TRUTH IS THIS REPOSITORY — `scripts/aimaestro-statusline-capture.sh`, alongside `scripts/aimaestro-statusline.sh` (the ingest CLI it forks), with its ingest endpoint at `app/api/statusline/ingest/route.ts` and its tests at `tests/unit/statusline-capture-wrapper.test.ts` and `tests/unit/statusline-cli.test.ts`. The copy at `~/.local/bin/` is the INSTALLED one; the fix lands in THIS repo's `scripts/` and the installed copy is refreshed from it.

## Verification

- After a BURST of M status-line refreshes with an intervening cancel, the count of live `capture`/`ingest`/`curl` processes does not exceed N. The bound is REQUIRED, not "does not grow monotonically": the original defect grew 19 → 30 over 80 seconds, and a criterion of "does not grow monotonically" is satisfied by a leak that grows and then plateaus — the signature of a leak is growth OVER A WINDOW, so the criterion must name the window and the bound. The implementer states M and N in the test, and N must be small enough that the pre-fix script fails it.
- A cancelled capture leaves no payload file behind in `$TMPDIR`.
- The capture path stays non-blocking: the status bar does not wait on the POST (the existing debounce behaviour is unchanged).
- The lease mechanism does not kill an ingest that is still legitimately running.
- THE LEASE MUST NOT IDENTIFY A PROCESS BY ITS PID ALONE. A PID-file lease has a REUSE hazard: the OS recycles PIDs, so a stale lease whose PID has since been reused points at an UNRELATED process, and the next run's reap step would kill it. The implementer must validate the lease against something the PID cannot be mistaken for — the process's start time, its command line, or a nonce the ingest holds — and must state which. The lease mechanism is the ISSUE's suggestion, not this card's design, and this constraint is the card's own addition to it.

## Estimated risk

MEDIUM. The script runs on every status-line refresh for every Claude Code session on the host, so a regression in it is felt immediately and everywhere. The kill-the-group step in particular must not kill a process group that the parent's own shell shares.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/180

## Approval log

- 2026-10-20T18:26:15+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T18:58:00+0200 — ADVERSARIAL REVIEW of the four cards added in 3f683eb5 and 5b7c1f1b. The review's load-bearing finding is the VOICE: three of the four cards quoted the ISSUE's claims about the code in the corpus's own present tense, and then asked in their own 'measure first' section whether the claim was true — a card cannot both assert it and ask it. The #180 card had ALREADY been shown wrong by this same commit range (it asserted the script lived outside this repo, and needed a follow-up commit to correct it), so the method was demonstrably wrong, not hypothetically. Every finding below was MEASURED here before anything was applied. APPLIED — (1) VOICE: the #181 card's 'The `move` verb writes `column: complete` but never sets `approved: true`' is now attributed to the issue AND answered by measurement (it HOLDS: `approved: true` is written by exactly one path, `promoteTrdd` at lib/trdd-store.ts:901, and neither `advanceColumn` nor `archiveTrdd` — the two verbs a `move` to a terminal column reaches — writes it), and the card's measure-first section no longer asks a question the Problem section has already answered. The #182 card's Proposed fix now attributes the forward-half design to the issue and states the card's own position, which the measurement CHANGED: the write already exists (`trddgrep archive --superseded-by` at scripts/trddgrep.mjs:1538, `archiveTrdd` writing the field, `lib/trdd-graph.ts:351` reading it into `TrddNode.supersededBy`) and the IND base's rule 12 already permits it (trdd-design-tasks.md:104), so this is a READ-SURFACING card, not a write-path card. (2) CLASSIFICATION: a new `## Approval classification` section on all four cards states the floor's REASONING and a CONDITIONAL RE-CLASSIFICATION TRIGGER, because the review held #182 and #183 under-classified at Tier-0 — a write to a frozen terminal record, and a guard that exists because a GOLDEN rule was corrupted. The #182 trigger is now moot on the measurement (it is a read), but it is stated; the #183 trigger is live: if the fix cannot give a blank line a comparand WITHOUT touching the CAS-defeat guard, the card must be re-classified to `manager` before that path is implemented. (3) SCOPE: the #182 card's data-repair question for cards ALREADY in the state it describes is no longer carried by it — rule 13, one atomic task per card. (4) ACCEPTANCE CRITERIA: the #180 card's 'does not grow monotonically' is replaced by a BOUND over a named window, because a leak that grows and then plateaus satisfies the old wording; the #183 card's 'if the check is meaningful for blanks' is rewritten to name the REQUIRED OUTCOME instead of a precondition on it. (5) THE PID-REUSE HAZARD: the #180 card's lease mechanism (the issue's suggestion) now carries the constraint that a PID alone must not identify the process, because the OS recycles PIDs and a stale lease would then point at an unrelated one. REJECTED — the review's Finding G (the four cards carry no `mandate: true` and would read as FORGED mandates to the D4 watchdog) is VOID: MEASURED, all four carry `mandate: true`, `mandated-by: none`, `approved: true`, `approval-judge: main-agent@ai-maestro` and `approval-datetime`, written by `trddgrep new` — the tool is the only permitted writer, and it did. The review's Finding H (the commit message's ids do not match the files) is also void: the id8 values agree and `TRDD-` is the citation form. The review's Finding E bullet 'The pre-existing contradictory card is handled by a recorded decision, not by a silent one' is REJECTED as a criterion to keep: it has no observable shape, and the data-repair question it refers to is not this card's task — which is why the card's scope section now names it explicitly as out of scope. NOTHING ABOUT THE FOUR ISSUES CHANGED: all four still need the fixes their issues describe, and all four cards remain open.
- 2026-10-20T23:50:00+0200 — IMPLEMENTED. `scripts/aimaestro-statusline-capture.sh` only (`scripts/aimaestro-statusline.sh` measured to need NO change). THREE mechanisms, each closing one of the card's two leaks. (1) THE INGEST IS FORKED INTO ITS OWN PROCESS GROUP: `set -m` around the backgrounded subshell, `set +m` immediately after. `setsid(1)` does not exist on macOS, so job control is the only portable way. MEASURED: the child's pgid == its own pid and differs from the wrapper's; the CLI and the curl inside it inherit that group, so ONE group kill reaches the whole tree. (2) THE PARENT'S EXIT PATH KILLS THAT GROUP — INCLUDING THE SIGTERM PATH: a `trap '_term_cleanup' TERM` is installed BEFORE the payload capture (an earlier placement of it after the capture was found by smoke test to miss a cancel that landed during the capture), and the handler group-kills the tree and removes the payload and the capture copy. The group-kill is guarded twice: `kill -0 -- -PGID` proves the group exists, and `ps -o pgid= -p $$` proves it is NOT the parent's own group — the card's MEDIUM-risk hazard, measured rather than assumed. (3) THE LEASE, for the case NO trap can reach: the parent writes a receipt naming the ingest's group, its own pid, the payload path and the capture path; the parent removes the receipt on a normal exit, so a receipt that SURVIVES its parent can only mean the parent was killed before it could clean up. The next run reclaims it. THE LEASE DOES NOT IDENTIFY A PROCESS BY ITS PID ALONE, per the card's constraint: before killing, the reaper confirms the group is still OURS by matching a member's COMMAND LINE against the capture path recorded in the lease (`ps -eo pgid=,command=` + awk, with a >=12-character marker minimum), so a recycled pid can never point the kill at an unrelated process. THE DISCRIMINATOR IS THE PARENT'S LIVENESS, NOT THE INGEST'S — the ingest is detached by design and is MEANT to outlive the parent, so "the ingest is alive" says nothing about whether it is an orphan; what makes it an orphan is the parent that should have cleaned up after it being GONE. A TTL was considered and REJECTED: on bash 3.2 there is no builtin clock and `date` is a ~12ms FORK on the statusline's hot path, whereas `kill -0` is a builtin and costs nothing. MEASURED END TO END: SIGKILL strands the payload, the capture copy and the ingest tree; the next run kills the tree, removes both files and the receipt, and leaves its OWN new ingest alive. THE PASS-THROUGH CONTRACT IS UNCHANGED AND PINNED: the script still hands the inner command the identical stdin bytes and passes its stdout and exit code through unchanged. VERIFIED: `tests/unit/statusline-capture-reap.test.ts` 6/6 pass; `tests/unit/statusline-capture-wrapper.test.ts` 21/21; `tests/unit/statusline-cli.test.ts` 12/12; `npx eslint tests/unit/statusline-capture-reap.test.ts --quiet` exit 0; `bash -n scripts/aimaestro-statusline-capture.sh` parses. NEUTER CHECK (the fix reverted, the original restored): 5 of the 6 new tests go RED and only the pass-through test stays GREEN — so each defect test pins the fix and the contract test pins the contract. PERFORMANCE: the lease adds ~7.5ms of child CPU to a ~42ms wrapper, of which ~4.5ms is bash PARSING the ~355 added lines (a control that replaced the whole lease block with an equal number of pure comment lines still measured ~48ms) and ~3ms is lease behaviour, all builtins. `ps` — the expensive part of the reaper — runs on the ABANDONED path ONLY: a PATH-shimmed counter proved it is invoked ZERO times on the happy path. The capture path stays NON-BLOCKING: nothing in the fix waits on the POST. WHAT THE FIX DOES NOT CLAIM: the SIGKILL case is not "closed" in the sense of leaving nothing behind at the instant of the kill — the receipt and the two files survive until the NEXT refresh, which is the mechanism the card's own wording asks for ("the parent removes the group on the next run if the lease is stale"); and the original script's claim that "SIGKILL is still unreachable (nothing can trap it)" remains true of traps — what changed is that the unreachable case now has a NEXT-RUN net instead of only the OS temp cleaner.

## Approval classification

**Tier-0 (`min-approval-requirement: none`).** The change touches a SHELL SCRIPT in this repository (`scripts/aimaestro-statusline-capture.sh`), its ingest sibling, and a test file. Under the D3 objective floor it touches no `.github/` workflow, no ruleset, no other repository's source, no PRRD, no persona and no governance file, and it is not a release or a deploy. It is local, reversible, and within this project's own source tree. **Two constraints keep it Tier-0 and are part of the card, not commentary on it.** First, the capture path stays NON-BLOCKING — a change that made the status bar wait on the POST would be a behavioural regression felt on every refresh for every session on the host, and it is the one property the script's existing design exists to protect. Second, the lease mechanism must not identify a process by its PID ALONE, because PID reuse would make a stale lease point at an unrelated process; the implementer must validate the lease against the process's start time, its command line, or a nonce.
