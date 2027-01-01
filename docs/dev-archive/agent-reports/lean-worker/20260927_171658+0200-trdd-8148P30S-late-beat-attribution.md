# TRDD-8148P30S stage 1 — late-beat diagnostic attribution fields

Date: 2026-09-27T17:16+0200 · Branch: fix/pillar-cli-issues-165-167 · Worker: lean-worker

## Outcome

DONE. The late-beat line in `lib/server-liveness.ts` now carries five attribution fields, and the
new test drives the actual late-beat branch and asserts every field.

## Changes (files touched — exactly the two owned)

### lib/server-liveness.ts (+36/−5)

- Added `import * as os` (only new import).
- The `setInterval` callback now keeps beats on one path: gap ≤ 2x → `writeServerLiveness()` as
  before (no added per-beat cost); gap > 2x → the attributed warn line.
- Emitted line (single line, original prefix preserved for greppability):
  `[server-liveness] late beat: gap <gap>ms exceeds 2x interval <interval>ms load1=<x.xx> freemem=<bytes> lagMs=<ms> clockDriftMs=<ms> writeMs=<ms>`
- Field semantics:
  - `load1` — `os.loadavg()[0].toFixed(2)` (host pressure).
  - `freemem` — `os.freemem()` bytes.
  - `lagMs` — actual fire time (`now()` seam) minus `lastBeatMs + intervalMs` (the SAME timer's
    scheduled fire): event-loop deschedule detector.
  - `clockDriftMs` — wall-clock jump detector: `process.hrtime.bigint()` is anchored to
    `Date.now()` once (first late beat, module-instance-lifetime `let hrtimeAnchorMs`), then the
    anchor is re-projected at fire time and compared to `Date.now()`. Because hrtime is
    monotonic, only a real wall-clock step (NTP, sleep) can move the value.
  - `writeMs` — `performance.now()` around the atomic `writeServerLiveness()` call
    (writeFileSync+renameSync): IO-stall detector.
- All fields computed ONLY inside the late-beat branch. The normal-beat path is a plain
  `writeServerLiveness()` — zero added cost.
- WHY comment at the change cites TRDD-8148P30S and each field's detector role.

### tests/unit/server-liveness.test.ts (+48)

- New test in the existing `startServerLiveness` describe: `the late-beat line carries every
  attribution field: load1 freemem lagMs clockDriftMs writeMs (TRDD-8148P30S)`.
- Uses the file's existing pattern: `vi.useFakeTimers()` + the injected `now` seam
  (`simulatedNowMs = 7000`, one 1000 ms advance → the branch EXECUTES, not a format-only check).
- Asserts: `load1` finite, `freemem` ≥ 0 (os.loadavg/freemem are non-configurable ESM exports —
  `vi.spyOn` cannot redefine them; noted in a comment), `lagMs === '6000'` (exact — 7000 fired
  minus 0+1000 scheduled), `clockDriftMs` within ±1000 (no wall step in a test process),
  `writeMs` ≥ 0, single-line, starts with `[server-liveness] late beat: gap`.

## Verification

| Check | Result |
|---|---|
| `bash scripts/with-node.sh npx tsc --noEmit` | exit 0 |
| `bash scripts/with-node.sh npx vitest run tests/unit/server-liveness.test.ts` | 25 passed / 0 failed |
| Scope audit (`git diff --stat`) | only the two owned files changed |

## Notes for the orchestrator

- Line prefix `"[server-liveness] late beat: gap"` unchanged; nothing external parses the line
  (grepped lib/, app/, services/, tests/, janitor plugin data/cache — no consumers), so the
  added fields break nothing.
- One correctness detour during the edit: a first draft compared `hrtime` and `performance.now`
  raw values, which measures only their epoch offset (both monotonic, both time-origin based) —
  useless as drift. The shipped form anchors hrtime to Date.now and re-projects, which is the
  actual wall-jump measurement.
- The existing 6-field test (`silent on normal beats`) is untouched and still passes.
- Not done (out of scope per instructions): no commit, no build, no restart, no TRDD card move.
