---
trdd-id: 4BMUJT4Z
title: aimaestro-statusline-capture.sh leaks a detached ingest tree on every status-line refresh and the payload temp file leaks with it
column: backburner
status: tasked
created: 2026-10-20T18:26:15+0200
updated: 2026-10-20T18:26:15+0200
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

## Requested

1. **Reap the detached tree when the parent is cancelled.** Fork the ingest into its own process group (`setsid` / `set -m`) and, in the parent's exit path including the SIGTERM path, kill the group. The `EXIT` trap does not run on SIGKILL, so the tree must be terminated by the parent *before* it dies, and the ingest should hold a short lease (e.g. write its PID to a file, and the parent removes the group on the next run if the lease is stale).
2. **Clean the payload temp file on the cancel path**, not only on the EXIT trap.

## Scope note — where the script lives

An earlier version of this section said the script lives only at `~/.local/bin/aimaestro-statusline-capture.sh`, OUTSIDE this repository, and that the fix would land in the janitor plugin's repository. **That was WRONG, and it was written without measuring it.** MEASURED: the SOURCE OF TRUTH IS THIS REPOSITORY — `scripts/aimaestro-statusline-capture.sh`, alongside `scripts/aimaestro-statusline.sh` (the ingest CLI it forks), with its ingest endpoint at `app/api/statusline/ingest/route.ts` and its tests at `tests/unit/statusline-capture-wrapper.test.ts` and `tests/unit/statusline-cli.test.ts`. The copy at `~/.local/bin/` is the INSTALLED one; the fix lands in THIS repo's `scripts/` and the installed copy is refreshed from it.

## Verification

- After a burst of status-line refreshes with an intervening cancel, the count of live `capture`/`ingest`/`curl` processes does not grow monotonically.
- A cancelled capture leaves no payload file behind in `$TMPDIR`.
- The capture path stays non-blocking: the status bar does not wait on the POST (the existing debounce behaviour is unchanged).
- The lease mechanism does not kill an ingest that is still legitimately running.

## Estimated risk

MEDIUM. The script runs on every status-line refresh for every Claude Code session on the host, so a regression in it is felt immediately and everywhere. The kill-the-group step in particular must not kill a process group that the parent's own shell shares.

## External refs

- GitHub issue: https://github.com/Emasoft/ai-maestro/issues/180

## Approval log

- 2026-10-20T18:26:15+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
