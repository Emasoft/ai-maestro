# TRDD-4BMUJT4Z — the statusline capture script leaks a detached ingest tree

**Issue:** https://github.com/Emasoft/ai-maestro/issues/180
**Card:** `design/tasks/TRDD-20261020_182615+0200-4BMUJT4Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md`
**Branch:** `governance-rules`
**Files changed:** `scripts/aimaestro-statusline-capture.sh` (modified), `tests/unit/statusline-capture-reap.test.ts` (new)
**Not changed (measured, not assumed):** `scripts/aimaestro-statusline.sh` — the ingest CLI needs no change.
**Not committed** — the main agent stages and commits by file name.

---

## 1. The defect, as the script's own header already named it

`scripts/aimaestro-statusline-capture.sh` forks `aimaestro-statusline.sh ingest` (which
forks a `curl`) so the status bar never waits on the POST. Two leaks follow:

1. **The detached tree outlives the cancel.** Claude Code cancels the in-flight status-line
   script whenever a new update arrives (300 ms debounce — routine, not an edge case).
   The already-forked ingest + curl are reparented to `launchd` (ppid 1) and nothing reaps
   them. Measured on the live host: 19 → 30 live copies over 80 seconds.
2. **The payload temp file leaks.** `trap 'rm -f "$PAYLOAD"' EXIT` cannot run when the
   script is SIGKILLed — a limitation the script's own comment already documents and defers
   to the OS temp cleaner.

## 2. What was implemented

### 2.1 The ingest gets its own process group

`setsid(1)` does not exist on macOS, so job control is the only portable way:

```bash
set -m
( ... ) </dev/null >/dev/null 2>&1 &
CHILD=$!
set +m
disown "$CHILD" 2>/dev/null
```

**MEASURED:** with `set -m` the subshell's pgid == its own pid and differs from the
wrapper's; the CLI and the `curl` inside it inherit that group, so one group kill reaches
the whole tree. Without it the fork SHARES the wrapper's group — the leaky shape. `set +m`
on the next line restores default grouping, and `set -m` prints no job-control noise on
bash 3.2 or 5.3.

The child also does `trap - TERM` (restoring the default disposition) so it does not
inherit the parent's cancel trap, and `trap '' HUP INT` so it survives a HUP.

### 2.2 The parent kills that group on its exit path, SIGTERM included

`trap '_term_cleanup' TERM` is installed **before** the payload capture, and the handler:

- group-kills the ingest tree, guarded twice — `kill -0 -- -PGID` proves the group exists,
  and `ps -o pgid= -p $$` proves it is **not** the parent's own group (the card's MEDIUM-risk
  hazard, measured rather than assumed);
- removes the payload, the capture copy and the lease;
- exits with the inner's status.

**Placement matters and was caught by smoke test:** an earlier draft installed the TERM trap
*after* the capture, so a cancel landing during the capture hit the default TERM
disposition, the EXIT trap never ran, and the payload leaked. The whole lease block was
moved ahead of the capture to fix it.

**Also measured:** bash DEFERS a trap while a FOREGROUND child runs, so the trap fires only
once the inner command returns. That is why the lease exists at all.

### 2.3 The lease — the net for the case no trap can reach

The parent writes a receipt (`aimaestro-statusline.<parent>.<leader>.lease`) naming the
ingest's group, its own pid, the payload path and the capture path. The parent removes the
receipt on a normal exit, so:

> a receipt that SURVIVES its parent can only mean the parent was killed before it could
> clean up — which is exactly the SIGKILL case, and exactly the case in which the ingest
> tree was orphaned to launchd.

The next run reclaims it: kill the group, remove both files, remove the receipt.

**THE DISCRIMINATOR IS THE PARENT'S LIVENESS, NOT THE INGEST'S.** The ingest is detached by
design and is *meant* to outlive the parent, so "the ingest is alive" says nothing about
whether it is an orphan. What makes it an orphan is the parent that was supposed to clean up
after it being gone. (An earlier design gated on the *leader* being alive — it would never
have fired, because in the SIGKILL case the orphan is precisely the thing still running.)

**THE LEASE DOES NOT IDENTIFY A PROCESS BY ITS PID ALONE**, per the card's constraint. Before
killing, the reaper confirms the group is still *ours* by matching a member's **command
line** against the capture path recorded in the lease (`ps -eo pgid=,command=` + awk, with a
≥12-character marker minimum). A recycled pid can therefore never point the kill at an
unrelated process. This was verified against a fixture whose `exec -a` had erased the marker
from its argv: the reaper correctly refused to kill it.

**A TTL was considered and rejected.** Deciding freshness from the clock needs the wall
clock; on bash 3.2 (still the macOS default) there is no builtin clock and `date` is a
~12 ms fork on the statusline's hot path. Liveness needs no clock at all: `kill -0` is a
builtin and costs nothing.

**Lease directory** is a *sibling* of `$TMPDIR`, not a child — a reader of `$TMPDIR` expects
payloads only. It falls back to `$TMPDIR` itself when the sibling is not writable, and is
overridable with `AIMAESTRO_STATUSLINE_LEASE_DIR` (used by the tests).

### 2.4 What is deliberately NOT claimed

- The SIGKILL case is not "closed" in the sense that nothing survives the kill instant: the
  receipt and the two files survive **until the next refresh**. That is the mechanism the
  card's own wording asks for ("the parent removes the group on the next run if the lease is
  stale").
- The original script's claim that "SIGKILL is still unreachable (nothing can trap it)"
  remains true of *traps*. What changed is that the unreachable case now has a next-run net
  instead of only the OS temp cleaner.
- The card's original suggestion — a lease identifying the process by PID alone — was
  **not** implemented, for the PID-reuse reason the card itself states.

## 3. Verification

| check | command | result |
|---|---|---|
| new tests | `bash scripts/with-node.sh npx vitest run tests/unit/statusline-capture-reap.test.ts` | **6/6 pass** |
| existing wrapper tests | `bash scripts/with-node.sh npx vitest run tests/unit/statusline-capture-wrapper.test.ts` | **21/21 pass** |
| existing CLI tests | `bash scripts/with-node.sh npx vitest run tests/unit/statusline-cli.test.ts` | **12/12 pass** |
| lint | `bash scripts/with-node.sh npx eslint tests/unit/statusline-capture-reap.test.ts --quiet` | exit **0** |
| parse | `bash -n scripts/aimaestro-statusline-capture.sh` | **PARSE OK** |
| **neuter** | original restored, new tests re-run | **5 of 6 RED**, only the pass-through test GREEN |

### 3.1 The neuter check, in detail

With the original script restored from `/tmp/reap-backup/aimaestro-statusline-capture.sh.orig`:

| test | on the ORIGINAL | what it proves |
|---|---|---|
| pass-through contract | **GREEN** | it pins the contract, not the fix — as intended |
| own process group | RED | the fork's group is the fix |
| no live orphaned ingest | RED | the cancel-path group kill is the fix |
| reaps payload + capture after SIGKILL | RED | the lease is the fix |
| bounded count over a burst | RED | the bound is the fix |
| lease does not reap a live ingest | RED | the lease exists at all |

The file was restored afterwards and confirmed byte-identical with `cmp`.

### 3.2 Two tests that were VACUOUS and were rewritten

**The "no payload file after a cancel" test was vacuous.** It cancelled with a SIGTERM and
asserted the temp dir was empty — but the ORIGINAL script already installs
`trap 'rm -f "$PAYLOAD"' EXIT`, and a SIGTERM runs the EXIT trap, so the payload was already
removed on the cancel path in the original. The test passed on the unfixed script and pinned
nothing. It was replaced by a test that SIGKILLs the capture (the case no trap can reach),
asserts the payload and capture copy are stranded, and then asserts the **next** run reclaims
them. The neuter now shows it RED.

**The "no live orphan" test would have been vacuous with a group cancel.** Without `set -m`
the forked ingest *shares* the wrapper's process group, so a group cancel kills it even on
the unfixed script — the very defect — and the assertion passes. The card's own evidence
justifies the bare-TERM cancel instead: the child is "reparented to launchd (ppid 1) as soon
as the parent is cancelled", and a child that had been *signalled* would have died, not been
reparented. Only the bare TERM distinguishes them.

### 3.3 Performance (the capture path must stay non-blocking)

Measured with `resource.getrusage(RUSAGE_CHILDREN)` (load-independent CPU time), interleaved
arms, 100 iterations each, reversed order:

```
ORIGINAL child CPU: 42.0ms
FIXED    child CPU: 49.5ms
delta: +7.5ms
```

A control that replaced the **whole** lease block with an equal number of pure comment lines
measured ~48 ms — so **~4.5 ms of the ~7.5 ms is bash parsing the ~355 added lines**, and
only ~3 ms is lease behaviour (all builtins: `kill -0`, `rm`, a glob and a `read`).

`ps` — the expensive part of the reaper, ~55 ms on this 879-process box — runs on the
**abandoned path only**: a PATH-shimmed counter proved it is invoked **zero** times on the
happy path, because the liveness gate is `kill -0 "$_parent"`, a builtin.

Nothing in the fix waits on the POST. The wrapper still returns immediately.

## 4. Files

| file | change |
|---|---|
| `scripts/aimaestro-statusline-capture.sh` | modified — process group, TERM trap, lease, reaper |
| `tests/unit/statusline-capture-reap.test.ts` | new — 6 tests |
| `design/tasks/TRDD-…-4BMUJT4Z-….md` | appended one implementation line to `## Approval log` via `trddgrep append` |

### New test file — the six claims

| # | test | claim |
|---|---|---|
| 1 | PASSES THE INNER COMMAND THE IDENTICAL BYTES AND ITS EXIT CODE THROUGH | the pass-through contract is unchanged |
| 2 | puts the forked ingest in its OWN PROCESS GROUP, separate from the wrapper | one kill reaches the whole tree |
| 3 | leaves NO LIVE ORPHANED INGEST behind when the capture is CANCELLED | the cancel path reaps the tree |
| 4 | reaps the PAYLOAD and CAPTURE a SIGKILLed capture left behind, on the NEXT run | the lease closes the untrappable case |
| 5 | holds the live ingest count to a BOUND over a burst of cancelled refreshes | the card's bound criterion (M=6, N=1) |
| 6 | does NOT reap an ingest that is STILL LEGITIMATELY RUNNING | the safety property that makes the lease safe to ship |

Every one of 2–6 carries a **positive control** (a marker file proving the ingest really
started; an assertion that the lease really was written), so "no orphan left behind" cannot
be satisfied by an ingest that never ran, and "the lease did not kill it" cannot be satisfied
by a reaper that never looked.

## 5. Environment notes

- macOS 27.0.0, `/bin/bash` 3.2.57 (the macOS default) and homebrew bash 5.3.20.
- `setsid(1)` is absent on macOS — hence job control.
- The card's `column:` remains `backburner`; the main agent owns the board transition.
