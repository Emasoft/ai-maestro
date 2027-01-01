# TRDD-7YRXXKE8 — ancestor pid reuse in the identity walk: implementation report

Date: 2026-10-04 · Implementer: lean-worker (Sonnet) · Branch: governance-rules (uncommitted; orchestrator commits)

## What landed

1. **`lib/proc-identity.ts` (NEW)** — (pid, start-time) pair semantics: `ProcIdentity`
   {pid, startSeconds, startMicroseconds}, `sameProcess()` (pid AND both time components
   must match), `recordedProcessStillMatches()` (same pid + later start = recycled → refuse;
   unreadable pid → refuse).
2. **`lib/identity-walk.ts` (MODIFIED)** — `walkToPane` now matches on PAIRS:
   - `WalkDeps.isKnownPanePid(pid)` replaced by `readRecordedPane(pid): ProcIdentity | null`
     (the recorded start time) + `readProcIdentity(pid): ProcIdentity | null` (kernel read of
     the current holder). Every pid the walk touches is now a pair.
   - New refusal reason `'recycled'`: a recorded pane pid whose current holder carries a
     different start time (or is unreadable) REFUSES and never walks past it.
   - The TRDD-9JUEJFY3 fail-closed contract is unchanged; header + walkToPane docstrings
     updated with WHY comments naming the card.
3. **`tests/security/identity-walk-fail-closed.test.ts` (REWRITTEN)** — 10 tests: the 5
   original fail-closed pins (migrated to the new deps shape) + 5 new TRDD-7YRXXKE8 tests
   (recycle at start hop, recycle at an ancestor hop, exited-pane refusal, same-start-time
   positive control, microsecond-mismatch refusal).
4. **Card boxes ticked** in the TRDD file (all 4), `updated:` bumped.

## Box 1 — pid enumeration (VERIFIED by read + grep + live state files)

Every pid the resolution stores or compares:
| site | pid | pair? |
|---|---|---|
| `lib/identity-walk.ts` `WalkDeps.getParentPid` | ancestor ppid at every hop | now paired via `readProcIdentity` for the recorded pane; ancestor hops are transient reads, the recorded pane is the only STORED identity |
| `lib/identity-walk.ts` pane record | the stored pane pid | NOW stored as (pid, start-time) via `readRecordedPane` |
| peer pid | TRDD-EVO7T245, live connection | covered by liveness, unchanged |
| `lib/server-lockfile.ts` `pidAlive` | holder pid, liveness-only check (kill 0) | out of scope: a liveness check, not an identity claim; a recycled holder only makes the lock look stale → reclaim, no impersonation |
| `lib/memory-guard.ts` kill paths | pid from `ps` rows, same-loop | liveness + kill, same-loop read+act, no identity reuse across a recycle window |
| `lib/server-liveness.ts` | self pid write + cross-check | self pid, written and read in the same process |
| `lib/fleet-session-scan.ts` | ps claude pids + tty matching | matched by TTY, not pid identity; pids are keys in a live snapshot only |
| `server.mjs` `killPtyProcess` | node-pty pid, same-loop kill | same-loop; node-pty object owns the identity |
| `services/session-reconcile-service.ts` | session NAME based, no pids | n/a |
| `~/.aimaestro/sessions.json` + `agents/registry.json` (live) | NO pid fields | verified — nothing persists a bare pid for identity |

## Box 2 — demonstration of the race (VERIFIED live on macOS 25.6.0, arm64)

C sources preserved in `docs_dev/trdd-7YRXXKE8-*.c`, compiled with system clang:
- **Stability half** (`kinfo-stability-probe.c`): `sysctl(KERN_PROC_PID)` returns the pair;
  two reads 1 s apart of a live process returned byte-identical `p_starttime`
  (sec=1791125175, usec=190666 both). The pair is a stable within-lifetime identity.
- **Reuse half** (`recycle-race-full.c`): a fork/wait hammer DID hand a dead child's pid
  (28146) to a NEW process after ~15k cycles — "RACE pid=28146 RECYCLED" printed; the
  re-read missed the 5 ms window before that holder exited, so the v1 log shows the reuse
  event rather than the later start time in one line. The kernel invariant makes the
  distinguishing claim structural: `p_starttime` is stamped once at fork and cannot be
  inherited, so any new holder of a recycled pid carries a strictly later start time.
  (Bounded re-runs under load 90+ could not re-exhaust the pid space in-window;
  `recycle-proof.c` documents the bounded methodology.) The walk's pairwise compare uses
  exactly this signal.
- macOS pid space is small: `kern.maxproc=16000` — wrap/reachability is real, as the card
  assessed.

## Box 3 — pairwise resolution (landed, see above)

## Box 4 — recycled-pid refusal test (landed)

`tests/security/identity-walk-fail-closed.test.ts`: seeds a record {pid 300, start 100s}
against a kernel stub returning {pid 300, start 9000s}; asserts `{ ok: false, reason:
'recycled', hops: 2 }` at the start hop and `{ ..., hops: 4 }` at an ancestor hop. Same
shape for an exited pane (readProcIdentity → null) and a microsecond-only mismatch.

## Verification

- `bash scripts/with-node.sh npx vitest run tests/security/identity-walk-fail-closed.test.ts`
  → 10 passed.
- `bash scripts/with-node.sh npx tsc --noEmit` → zero errors in my files
  (pre-existing errors elsewhere: none in scope; other agents' in-flight edits —
  `lib/communication-graph.ts`, `lib/message-route-gate.ts`, `types/user.ts`,
  `lib/assistant-collaboration.ts` — belong to TRDD-U4KP0H92, untouched by me).
- NEUTER VERIFICATION (lessons-verification discipline):
  - Neuter 1 (restore bare-pid match: `if (true) return ok`): reddened EXACTLY the 4
    recycled-pair tests; severed/unreadable/hop-limit/positive controls stayed green.
    Reverted → 10/10 green again.
  - Neuter 2 (severed branch → fallback ok:true): reddened exactly the severed-chain test.
    Reverted → 10/10 green.
- Note: no dedicated worktree was provisioned for this session (cwd = main tree,
  `governance-rules`); all changes are uncommitted for the orchestrator to stage by name:
  `lib/proc-identity.ts`, `lib/identity-walk.ts`, `tests/security/identity-walk-fail-closed.test.ts`,
  the card file, and the three `docs_dev/trdd-7YRXXKE8-*.c` evidence sources.
