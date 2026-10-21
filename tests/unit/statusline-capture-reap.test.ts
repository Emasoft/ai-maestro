/**
 * `scripts/aimaestro-statusline-capture.sh` — the LEAK fix (TRDD-4BMUJT4Z, ai-maestro#180).
 *
 * THE DEFECT THIS FILE EXISTS TO PIN. The wrapper forks a detached
 * `aimaestro-statusline.sh ingest` + `curl` grandchild. When Claude Code cancels the in-flight
 * capture — which it does routinely, at a 300ms debounce — that detached tree was orphaned to
 * launchd (ppid 1) and nothing reaped it. MEASURED on the reporting host: 19-30 live copies of
 * the script, each with a detached ingest + curl grandchild, and the curl grandchild IS the
 * network POST, so every status-line refresh left a detached POST running. Separately, the
 * payload temp file leaked, because the EXIT trap cannot run when the script is SIGKILLed.
 *
 * DRIVEN AS REAL SUBPROCESSES, because every claim here is a claim about a PROCESS TREE: "the
 * ingest is in its own process group", "a cancelled capture leaves no live orphan", "a cancelled
 * capture leaves no file behind". None of them is expressible against a mocked shell.
 *
 * The five claims, each mapped to the risk it retires:
 *
 *   1. **THE PASS-THROUGH CONTRACT IS UNCHANGED** — the inner command receives the identical stdin
 *      bytes, and its stdout and exit code pass through untouched. The fix adds a process group, a
 *      lease and a trap; a status line that renders differently is a worse bug than a leak.
 *   2. **THE FORKED INGEST IS IN ITS OWN PROCESS GROUP.** That is what makes the tree ONE
 *      addressable unit, and it is what the group kill acts on. Measured: without `set -m` the
 *      child SHARES the parent's group — which is the shape that leaks.
 *   3. **A CANCELLED CAPTURE LEAVES NO LIVE ORPHANED INGEST/CURL BEHIND.** The defect itself.
 *   4. **A CANCELLED CAPTURE LEAVES NO PAYLOAD FILE BEHIND.** The second, smaller leak.
 *   5. **THE LEASE DOES NOT KILL AN INGEST THAT IS STILL LEGITIMATELY RUNNING.** The safety
 *      property that makes the lease safe to ship: a reaper that killed live ingests would trade
 *      a leak for dropped status-line updates, and it would do so on the NORMAL path, every tick.
 *
 * Plus the POSITIVE CONTROLS that make 3-5 mean anything: a fixture that proves the ingest
 * actually STARTED (a marker file), and assertions that the lease was really written. Without
 * them, "no orphan left behind" is satisfied by an ingest that never ran, and "the lease did not
 * kill it" is satisfied by a reaper that never looked.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { spawn, spawnSync } from 'child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const WRAPPER = resolve(__dirname, '..', '..', 'scripts', 'aimaestro-statusline-capture.sh')

/** How long the ingest fixture blocks — long enough to be unmistakably alive across the
 *  cancel, short enough to survive a slow CI box. */
const SLEEP = 30

/** How long the inner command blocks. The wrapper sits in the inner while the cancel lands, and
 *  bash DEFERS a trap behind a foreground child, so this bounds how long the cancel takes to
 *  be serviced. It is short so the suite stays quick, and long enough that the cancel is
 *  guaranteed to arrive while the inner is still running. */
const INNER_SLEEP = 3

let dir: string
let privateTmp: string
let leaseDir: string
let inner: string
/** A slow inner — the wrapper is still RUNNING while it waits, which is the state a cancel
 *  arrives in. A fast inner would let the wrapper exit before the test could cancel it, and
 *  then the test would assert against a wrapper that had already cleaned up after itself. */
let slowInner: string
let cli: string
/** Written by the ingest fixture as its FIRST act — proves the ingest really started. */
let startedFile: string

function write(path: string, body: string) {
  writeFileSync(path, body, 'utf-8')
  chmodSync(path, 0o755)
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'aim-sl-reap-'))
  privateTmp = join(dir, 'private-tmp')
  leaseDir = join(dir, 'lease')
  mkdirSync(privateTmp)
  mkdirSync(leaseDir)
  inner = join(dir, 'inner.sh')
  slowInner = join(dir, 'slow-inner.sh')
  cli = join(dir, 'cli.sh')
  startedFile = join(dir, 'cli-started')

  // The stand-in status line: echoes what it received and exits with a code of our choosing.
  write(inner, ['#!/usr/bin/env bash', 'cat', 'exit "${INNER_EXIT_CODE:-0}"'].join('\n'))
  // The slow one: consumes stdin, then blocks. The wrapper is inside it when the cancel lands.
  write(slowInner, ['#!/usr/bin/env bash', 'cat > /dev/null', `sleep ${INNER_SLEEP}`].join('\n'))
  // The ingest fixture. It keeps `--file <capture>` in its ARGV, exactly like the real CLI does
  // (and like the curl inside it), because the reaper's ownership check is an argv marker.
  write(cli, ['#!/usr/bin/env bash', `echo started > "${startedFile}"`, `sleep ${SLEEP}`].join('\n'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

/** Every child the wrapper leaves behind, matched by our own marker so we never match a
 *  sibling test's process. The marker is in the ingest fixture's path, so it survives exec. */
function ingestProcesses(): string[] {
  const out = spawnSync('ps', ['-eo', 'pid=,pgid=,command='], { encoding: 'utf-8' }).stdout ?? ''
  return out.split('\n').filter((l) => l.includes(cli))
}

/** The pids of the live ingest processes. */
function ingestPids(): number[] {
  return ingestProcesses()
    .map((l) => Number(l.trim().split(/\s+/)[0]))
    .filter((n) => Number.isInteger(n) && n > 0)
}

/** Is the process alive? */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** Kill whatever ingest fixtures are still running — a test that leaks a process is a bug in
 *  the test, not an acceptable cost. */
function reapIngestFixtures() {
  // Kill the ingest's PROCESS GROUP, not a group named after its pid: the ingest is the
  // leader of its own group under `set -m`, but the pid that `ps` reports for the CLI is
  // the CLI's, and the group's id is the LEADING shell's. Killing `-pgid` reaches the whole
  // tree (the subshell, the CLI and anything it forked); killing `-pid` reaches a group that
  // may not exist at all.
  for (const line of ingestProcesses()) {
    const pgid = Number(line.trim().split(/\s+/)[1])
    const pid = Number(line.trim().split(/\s+/)[0])
    if (Number.isInteger(pgid) && pgid > 1) {
      try {
        process.kill(-pgid, 'SIGKILL')
      } catch {
        // Already gone.
      }
    }
    if (Number.isInteger(pid) && pid > 1) {
      try {
        process.kill(pid, 'SIGKILL')
      } catch {
        // Already gone.
      }
    }
  }
}

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (predicate()) return true
    await new Promise((r) => setTimeout(r, 25))
  }
  return predicate()
}

describe('statusline capture — the ingest tree does not outlive a cancelled capture', () => {
  it('PASSES THE INNER COMMAND THE IDENTICAL BYTES AND ITS EXIT CODE THROUGH', () => {
    // The fix adds a process group, a lease and a trap. If any of that changed what the inner
    // command sees — or what the caller sees on stdout — the status bar would be corrupted on
    // every keystroke, which is a far worse failure than the leak this file exists to fix.
    const payload = Buffer.from('{"model":"opus","workspace":{"current_dir":"/tmp/x"}}\n', 'utf-8')
    const res = spawnSync('bash', [WRAPPER, inner], {
      input: payload,
      encoding: 'buffer',
      env: {
        ...process.env,
        AIMAESTRO_STATUSLINE_CLI: cli,
        TMPDIR: privateTmp,
        AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir,
        INNER_EXIT_CODE: '7',
      },
    })

    // stdout is BYTE-IDENTICAL to the inner's own output — no banner, no diagnostic.
    expect(res.stdout.equals(payload)).toBe(true)
    // The exit code is the inner's, not the wrapper's.
    expect(res.status).toBe(7)
  })

  it('puts the forked ingest in its OWN PROCESS GROUP, separate from the wrapper', async () => {
    // Without `set -m` the forked subshell lands in the PARENT's process group — the shape that
    // leaks, because a cancel that reaches the parent's group does not reliably reach the
    // already-detached grandchildren. MEASURED on this machine: with `set -m` the child's pgid
    // == its own pid and differs from the parent's; without it the child SHARES the parent's
    // group.
    const child = spawn('bash', [WRAPPER, slowInner], {
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    child.stdin.end('{"x":1}')

    // POSITIVE CONTROL: the ingest really started, so the group assertions below are about a
    // tree that exists. Without it, "the ingest is in its own group" would pass on a run where
    // the ingest never ran.
    const started = await waitFor(() => existsSync(startedFile))
    expect(started, 'the ingest fixture never started — the assertions below would be vacuous').toBe(true)

    const wrapperPgid = Number(spawnSync('ps', ['-o', 'pgid=', '-p', String(child.pid)], { encoding: 'utf-8' }).stdout.trim())
    const ingestPgids = ingestProcesses().map((l) => Number(l.trim().split(/\s+/)[1])).filter((n) => Number.isInteger(n) && n > 0)

    expect(ingestPgids.length, 'the ingest fixture was not found in the process table').toBeGreaterThan(0)
    // EVERY ingest process is in ONE group, and it is not the wrapper's group.
    expect(new Set(ingestPgids).size, 'the ingest tree is split across groups — one kill cannot reach it').toBe(1)
    expect(ingestPgids[0]).not.toBe(wrapperPgid)

    // Clean up: the ingest fixture sleeps for SLEEP seconds and the test must not leak it.
    reapIngestFixtures()
    child.kill('SIGKILL')
  })

  it('leaves NO LIVE ORPHANED INGEST behind when the capture is CANCELLED', async () => {
    // THE DEFECT. Claude Code cancels the in-flight statusline script whenever a new update
    // arrives while one is running — routine, at a 300ms debounce. Before the fix, the
    // already-forked ingest + curl grandchild were orphaned to launchd (ppid 1) and ran to
    // completion with nothing left to reap them.
    //
    // ⚠ THE CANCEL IS ADDRESSED TO THE WRAPPER ALONE, not to a process group, and that is
    // not a detail of the test — it is what the production cancel IS. The card's own evidence
    // says the detached child is "reparented to launchd (ppid 1) as soon as the parent is
    // cancelled": a child that was signalled would have DIED, not been reparented. A cancel
    // that reached the child's process group would kill it, so the cancel did NOT reach it.
    //
    // MEASURED, and this is why the test would otherwise be vacuous: without `set -m` the
    // forked ingest SHARES the wrapper's process group, so a GROUP cancel kills it even on the
    // UNFIXED script — the very defect — and the assertion passes. Only the bare-TERM cancel
    // distinguishes them, because it is the one the leak survived.
    const child = spawn('bash', [WRAPPER, slowInner], {
      detached: true,
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    child.stdin.end('{"x":1}')

    const started = await waitFor(() => existsSync(startedFile))
    expect(started, 'the ingest fixture never started — the assertion below would be vacuous').toBe(true)
    expect(ingestPids().length, 'no ingest was running to orphan').toBeGreaterThan(0)

    process.kill(child.pid as number, 'SIGTERM')
    await new Promise<void>((r) => child.on('exit', () => r()))

    // The ingest tree must be GONE. The wrapper kills the ingest's process group on the cancel
    // path, so the whole tree — the subshell, the CLI and the curl inside it — dies with it.
    const dead = await waitFor(() => ingestPids().length === 0, 8000)
    expect(dead, `the ingest tree outlived the cancel: ${ingestProcesses().join(' | ')}`).toBe(true)
    reapIngestFixtures()
  })

  it('reaps the PAYLOAD and CAPTURE a SIGKILLed capture left behind, on the NEXT run', async () => {
    // THE UNTRAPPABLE CASE, and the one the original script's own comment named as
    // unclosed: "SIGKILL is still unreachable (nothing can trap it), so this narrows the
    // leak rather than closing it".
    //
    // ⚠ A PLAIN TERM CANNOT PIN THIS. The original script ALREADY installs
    // `trap 'rm -f "$PAYLOAD"' EXIT`, and a TERM runs the EXIT trap — so the payload is
    // already removed on the cancel path in the ORIGINAL, and a test that cancels with a
    // TERM and asserts "no payload" passes on the UNFIXED script and pins nothing. The
    // leak the card measures is the one no trap can reach: SIGKILL. That is the case this
    // test drives, and it is the case the LEASE exists to cover.
    //
    // The sequence is the production one: a capture is killed outright, its payload and
    // capture copy are stranded in $TMPDIR, and the NEXT status-line refresh reclaims
    // them. On the ORIGINAL there is no lease, so the next run has nothing to judge and
    // the files are stranded forever.
    const child = spawn('bash', [WRAPPER, slowInner], {
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    child.stdin.end('{"x":1}')

    // The fixture reached the state under test: the ingest started and the lease was written.
    const started = await waitFor(() => existsSync(startedFile))
    expect(started, 'the ingest fixture never started — the assertions below would be vacuous').toBe(true)
    const leaseName = readdirSync(leaseDir).find((f) => f.endsWith('.lease'))
    expect(leaseName, 'no lease was written — the reaper would have nothing to judge').toBeDefined()
    const lease = readFileSync(join(leaseDir, leaseName as string), 'utf-8')
    const payloadPath = (lease.match(/^payload=(.*)$/m)?.[1] ?? '').trim()
    const capturePath = (lease.match(/^capture=(.*)$/m)?.[1] ?? '').trim()
    expect(payloadPath, 'the lease did not name the payload it protects').not.toBe('')

    // SIGKILL the wrapper: no trap can run, so the payload and the capture copy are stranded.
    child.kill('SIGKILL')
    await new Promise<void>((r) => child.on('exit', () => r()))
    await new Promise((r) => setTimeout(r, 250))
    expect(existsSync(payloadPath), 'the SIGKILL did not strand the payload — the test premise is broken').toBe(true)
    expect(existsSync(capturePath), 'the SIGKILL did not strand the capture copy — the test premise is broken').toBe(true)

    // The NEXT refresh — the reaper runs at the start of every run.
    const next = spawnSync('bash', [WRAPPER, inner], {
      input: Buffer.from('{"x":1}', 'utf-8'),
      encoding: 'buffer',
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    expect(next.status, 'the reaping run failed').toBe(0)

    // The stranded files are gone, and the stranded lease with them.
    expect(existsSync(payloadPath), 'the next run did not reap the payload the SIGKILL stranded').toBe(false)
    expect(existsSync(capturePath), 'the next run did not reap the capture copy the SIGKILL stranded').toBe(false)
    expect(
      readdirSync(leaseDir).filter((f) => f.endsWith('.lease')).length,
      'the next run left the dead lease behind — the reaper did not finish its work',
    ).toBe(0)

    reapIngestFixtures()
  })

  it('holds the live ingest count to a BOUND over a burst of cancelled refreshes', async () => {
    // THE CARD'S OWN CRITERION, which is a BOUND over a named window and not "does not
    // grow monotonically" — a leak that grows and then plateaus satisfies the weaker
    // wording, so the bound is what actually discriminates.
    //
    // M = 6 refreshes, each one CANCELLED (SIGKILL — the case no trap can catch, and the
    // one the card's evidence describes: the tree is reparented to launchd and nothing
    // reaps it). N = 1: after the burst, at most ONE ingest may be alive, and that one is
    // the LAST refresh's own ingest, which is legitimately in flight and is reclaimed by
    // the next refresh. On the ORIGINAL, all M are orphaned to launchd and the count is M.
    //
    // The window is the burst itself plus a settling period, and the count is sampled
    // throughout — so a leak that grows within the window is caught, not just its endpoint.
    const M = 6
    const N = 1

    for (let i = 0; i < M; i++) {
      const c = spawn('bash', [WRAPPER, slowInner], {
        env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
      })
      c.stdin.end('{"x":1}')
      // Wait for THIS iteration's lease — the one naming THIS wrapper's pid. The shared
      // marker file persists from the first iteration, so waiting on it would let later
      // iterations be killed before their ingest had forked, and the burst would not be a
      // burst. The lease count cannot be used either: the reaper DELETES the previous
      // iteration's stale lease at the start of this run, so the count stays flat.
      // Wait for THIS iteration's lease — the one whose name carries THIS wrapper's pid
      // (`aimaestro-statusline.<parent>.<leader>.lease`, and the parent pid is the
      // `bash` this test spawned). The shared marker file persists from the first
      // iteration, so waiting on it would let later iterations be killed before their
      // ingest had forked, and the burst would not be a burst. The lease COUNT cannot be
      // used either: the reaper DELETES the previous iteration's stale lease at the start
      // of this run, so the count stays flat.
      const leased = await waitFor(() =>
        readdirSync(leaseDir).some((f) => f.startsWith(`aimaestro-statusline.${c.pid}.`)),
      )
      expect(leased, `burst iteration ${i}: the capture never wrote a lease`).toBe(true)
      c.kill('SIGKILL')
      await new Promise<void>((r) => c.on('exit', () => r()))
    }

    // Sample the count across the window.
    const deadline = Date.now() + 4000
    let peak = 0
    while (Date.now() < deadline) {
      peak = Math.max(peak, ingestPids().length)
      await new Promise((r) => setTimeout(r, 100))
    }

    expect(
      peak,
      `the burst of ${M} cancelled refreshes left ${peak} live ingests — the bound is ${N}`,
    ).toBeLessThanOrEqual(N)

    // And the next refresh reclaims the last one: the lease is what makes the bound
    // HOLD rather than merely being reached once.
    //
    // ⚠ THE COUNT CANNOT BE EXPECTED TO REACH ZERO: the next refresh FORKS AN INGEST OF
    // ITS OWN, so the right assertion is that the ORPHANS are gone — every pid that was
    // alive before the refresh must be dead after it — and that at most one ingest (the
    // refresh's own) survives. Asserting "zero" would be asserting that the refresh did
    // not work.
    const orphans = new Set(ingestPids())
    expect(orphans.size, 'the burst left no orphan to reclaim — the premise of this check is broken').toBeGreaterThan(0)

    const next = spawnSync('bash', [WRAPPER, inner], {
      input: Buffer.from('{"x":1}', 'utf-8'),
      encoding: 'buffer',
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    expect(next.status, 'the reaping run failed').toBe(0)

    const reclaimed = await waitFor(() => [...orphans].every((p) => !alive(p)), 8000)
    expect(
      reclaimed,
      `the next refresh did not reclaim every orphan: ${[...orphans].filter((p) => alive(p)).join(', ')}`,
    ).toBe(true)
    expect(
      ingestPids().length,
      'more than one ingest survived the refresh — the refresh forked one and the orphans were not all reclaimed',
    ).toBeLessThanOrEqual(1)

    reapIngestFixtures()
  })

  it('does NOT reap an ingest that is STILL LEGITIMATELY RUNNING', async () => {
    // THE SAFETY PROPERTY. The lease is what makes the SIGKILL case reachable, and a reaper
    // that killed live ingests would trade a leak for dropped status-line updates — on the
    // NORMAL path, every tick. A fresh lease must never be reaped.
    //
    // The lease is the PARENT's receipt, and its ABSENCE is the signal: the parent removes it
    // when it cleans up after itself, so a lease that survives its parent is a receipt for a
    // parent that was killed before it could. The discriminator is the PARENT's liveness — not
    // the ingest's, because the ingest is DETACHED BY DESIGN and is meant to outlive the parent.
    //
    // So: a live parent means a live lease, and a live lease must protect its ingest.
    const child = spawn('bash', [WRAPPER, slowInner], {
      env: { ...process.env, AIMAESTRO_STATUSLINE_CLI: cli, TMPDIR: privateTmp, AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir },
    })
    child.stdin.end('{"x":1}')

    const started = await waitFor(() => existsSync(startedFile))
    expect(started, 'the ingest fixture never started').toBe(true)

    // The lease exists, and it names the live parent.
    const lease = readdirSync(leaseDir).find((f) => f.endsWith('.lease'))
    expect(lease, 'no lease was written — the reaper would have nothing to judge').toBeDefined()
    const body = readFileSync(join(leaseDir, lease as string), 'utf-8')
    const parentPid = Number((body.match(/^parent=(\d+)$/m) ?? [])[1])
    expect(parentPid).toBe(child.pid)

    const pidsBefore = ingestPids()
    expect(pidsBefore.length, 'no ingest was running to protect').toBeGreaterThan(0)

    // A LATER run happens — this is the reaper's chance to kill the live ingest.
    const res = spawnSync('bash', [WRAPPER, inner], {
      input: Buffer.from('{"x":1}', 'utf-8'),
      encoding: 'utf-8',
      env: {
        ...process.env,
        AIMAESTRO_STATUSLINE_CLI: cli,
        TMPDIR: privateTmp,
        AIMAESTRO_STATUSLINE_LEASE_DIR: leaseDir,
        INNER_EXIT_CODE: '0',
      },
    })
    expect(res.status).toBe(0)

    // The protected ingest is STILL ALIVE. A reaper that killed it would have dropped a status
    // line update that was still legitimately in flight.
    await new Promise((r) => setTimeout(r, 250))
    for (const pid of pidsBefore) {
      expect(alive(pid), `the reaper killed a live ingest (pid ${pid}) — it must only reap ABANDONED trees`).toBe(true)
    }

    // Clean up: the fixtures are long-lived by design.
    reapIngestFixtures()
    child.kill('SIGKILL')
  })
})