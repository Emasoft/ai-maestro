/**
 * ai-maestro#176 — `trddgrep why` printed a WRONG TREE.
 *
 * Two defects, both in `scripts/trddgrep.mjs`'s `printChain`:
 *
 *   1. It OMITTED the intermediate blocked cards' own rows. A card that was ITSELF
 *      blocked printed only its `blocked by` header, so its blockers hung off the
 *      PREVIOUS sibling and the card was never named anywhere in the chain.
 *   2. It printed DUPLICATED blockers — a card naming the same blocker in BOTH
 *      `npt:` and `blocked-by:` printed that blocker twice.
 *
 * These spawn the real CLI, because the thing under test is what an agent gets when
 * it types the command: the shape of the printed tree, not a library's return value.
 * `$HOME` is redirected per spawn (jailed) so the index lands in a temp state dir and
 * never in the developer's real `~/.aimaestro`.
 */
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'

const REPO = process.cwd()
let corpus: string
let home: string

/** trddgrep colours its output; the escapes land BETWEEN the fields an assertion
 *  wants to relate, so they are stripped once here rather than in every assertion. */
const stripAnsi = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, '')

function runCli(args: string[], dir?: string, homeDir?: string): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(
    process.execPath,
    ['--import', 'tsx', path.join('scripts', 'trddgrep.mjs'), ...args, '--design-dir', dir ?? corpus, '--no-index'],
    { cwd: REPO, encoding: 'utf-8', env: { ...process.env, TRDD_DEBUG: '', HOME: homeDir ?? home } },
  )
  return { status: r.status ?? -1, stdout: stripAnsi(r.stdout ?? ''), stderr: stripAnsi(r.stderr ?? '') }
}

/**
 * A minimal well-formed card. `extra` is spliced in as raw frontmatter lines.
 *
 * The id is EIGHT characters: `normalizeTrddRef` slices to 8 and the FILENAME carries
 * the id, so a shorter one would not resolve at all — the card would be invisible to
 * the graph and the test would pass (or fail) for the wrong reason.
 *
 * The title deliberately does NOT repeat the id: `occurrences` counts how many times
 * an id appears, and a title carrying it would double every count for a reason that
 * has nothing to do with the chain.
 */
function card(id: string, column: string, extra = '', dir?: string): void {
  const fm = [
    `trdd-id: ${id}`,
    `title: a fixture card`,
    `column: ${column}`,
    ...(extra ? [extra] : []),
  ].join('\n')
  const target = dir ?? corpus
  fs.mkdirSync(path.join(target, 'tasks'), { recursive: true })
  fs.writeFileSync(
    path.join(target, 'tasks', `TRDD-20260101_000000+0000-${id}-fixture.md`),
    `---\n${fm}\n---\n\n# a fixture card\n`,
  )
}

/** The count of times `id` appears — the measure of "how many times was it printed". */
const occurrences = (s: string, id: string): number => s.split(id).length - 1

/** The chain itself: everything before the ROOT CAUSE summary. */
const chainOf = (s: string): string => s.slice(0, s.indexOf('ROOT CAUSE'))

/** The indentation of a line — the tree is carried by the indentation, not by a glyph. */
const indentOf = (l: string): number => l.length - l.trimStart().length

/**
 * The DIRECT children of the card the chain starts from: every row one level below
 * the first `blocked by` header, EXCEPT the headers themselves.
 *
 * This is a STRUCTURAL measure — the tree's INDENTATION — so it distinguishes a chain
 * that lists a card's dependency ONCE from one that lists it once per NAME the
 * dependency appeared under, without pinning the exact wording of a back-reference
 * line. A card with N distinct dependencies must show exactly N children here.
 */
function childRows(chain: string): string[] {
  const lines = chain.split('\n')
  const headerIdx = lines.findIndex((l) => l.includes('blocked by'))
  if (headerIdx === -1) return []
  const depth = indentOf(lines[headerIdx]) + 2
  const out: string[] = []
  for (const l of lines.slice(headerIdx + 1)) {
    if (!l.trim()) continue
    const d = indentOf(l)
    if (d < depth) break
    // A `blocked by` line is a HEADER, not a child.
    if (d === depth && !l.includes('blocked by')) out.push(l)
  }
  return out
}

beforeEach(() => {
  corpus = fs.mkdtempSync(path.join(os.tmpdir(), 'why-chain-'))
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'why-chain-home-'))
  fs.mkdirSync(path.join(corpus, 'tasks'), { recursive: true })
})
afterEach(() => {
  fs.rmSync(corpus, { recursive: true, force: true })
  fs.rmSync(home, { recursive: true, force: true })
})

describe('`why` prints the chain as a CHAIN — every node gets its own row (ai-maestro#176)', () => {
  /**
   * The issue's own reproducer: TOP is blocked by MID, MID is blocked by ROOT. The old
   * implementation printed TOP, then TWO `blocked by` headers, then ROOT — MID was
   * never named, so ROOT looked like it blocked TOP directly.
   */
  beforeEach(() => {
    card('ROOTAAAA', 'todo')
    card('MIDBBBBB', 'blocked', 'blocked-by: [TRDD-ROOTAAAA]')
    card('TOPCCCCC', 'blocked', 'blocked-by: [TRDD-MIDBBBBB]')
  })

  it('the intermediate blocked card gets its OWN row, between the card asked about and the root', () => {
    const r = runCli(['why', 'TOPCCCCC'])
    expect(r.status).toBe(0)
    // The middle card is named, not just its header.
    expect(r.stdout).toMatch(/MIDBBBBB/)
    // And it is named BETWEEN the top card and the root, in that order.
    expect(r.stdout.indexOf('TOPCCCCC')).toBeLessThan(r.stdout.indexOf('MIDBBBBB'))
    expect(r.stdout.indexOf('MIDBBBBB')).toBeLessThan(r.stdout.indexOf('ROOTAAAA'))
  })

  it('the root is UNDER the intermediate card, not a sibling of it', () => {
    const r = runCli(['why', 'TOPCCCCC'])
    // The root's row is INDENTED deeper than the intermediate card's row — that
    // indentation is the tree. A sibling would share a column.
    const midLine = r.stdout.split('\n').find((l) => l.includes('MIDBBBBB'))!
    const rootLine = r.stdout.split('\n').find((l) => l.includes('ROOTAAAA') && l.includes('ROOT'))!
    expect(indentOf(rootLine)).toBeGreaterThan(indentOf(midLine))
  })

  it('the intermediate card appears EXACTLY ONCE in the chain', () => {
    const r = runCli(['why', 'TOPCCCCC'])
    // Once in the chain, once in the ROOT CAUSE summary — never twice in the chain.
    expect(occurrences(chainOf(r.stdout), 'MIDBBBBB')).toBe(1)
  })
})

describe('a blocker named in BOTH `npt:` and `blocked-by:` is ONE dependency (ai-maestro#176)', () => {
  beforeEach(() => {
    card('ROOTAAAA', 'todo')
    card('MIDBBBBB', 'blocked', 'blocked-by: [TRDD-ROOTAAAA]')
    // The same two dependencies, named in both fields — the issue's card P.
    card('BOTHCCCC', 'blocked', 'npt: [TRDD-ROOTAAAA, TRDD-MIDBBBBB]\nblocked-by: [TRDD-ROOTAAAA, TRDD-MIDBBBBB]')
  })

  it('each dependency is printed ONCE in the chain, not twice', () => {
    const r = runCli(['why', 'BOTHCCCC'])
    expect(r.status).toBe(0)
    expect(occurrences(chainOf(r.stdout), 'ROOTAAAA')).toBe(1)
    expect(occurrences(chainOf(r.stdout), 'MIDBBBBB')).toBe(1)
  })

  it('the card declares TWO dependencies, so the chain lists TWO — not one per NAME', () => {
    // The card names each of its two dependencies under BOTH `npt:` and `blocked-by:`.
    // One dependency is ONE edge, so the chain must list two children of the card,
    // not four. The measure is the tree's INDENTATION, so it holds whatever wording
    // a back-reference line carries.
    const r = runCli(['why', 'BOTHCCCC'])
    expect(childRows(chainOf(r.stdout)).length).toBe(2)
  })

  it('the ROOT CAUSE summary is unchanged — one root, once', () => {
    const r = runCli(['why', 'BOTHCCCC'])
    const summary = r.stdout.slice(r.stdout.indexOf('ROOT CAUSE'))
    expect(occurrences(summary, 'ROOTAAAA')).toBe(1)
  })
})

describe('a blocker shared by TWO cards is printed once PER CHAIN, not once globally (ai-maestro#176)', () => {
  beforeEach(() => {
    card('SHAROO01', 'todo')
    card('SHARAAAA', 'blocked', 'blocked-by: [TRDD-SHAROO01]')
    card('SHARBBBB', 'blocked', 'blocked-by: [TRDD-SHAROO01]')
    card('SHARTOP1', 'blocked', 'blocked-by: [TRDD-SHARAAAA, TRDD-SHARBBBB]')
  })

  it('within ONE chain, the shared root is printed once', () => {
    const r = runCli(['why', 'SHARTOP1'])
    expect(occurrences(chainOf(r.stdout), 'SHAROO01')).toBe(1)
  })

  it('the second card that waits on it still says SO — the edge is not silently dropped', () => {
    // The blocker is printed once, but the reader must still learn that the second
    // card waits on it: a bare "printed once" would also be satisfied by a chain
    // that dropped the edge entirely.
    const r = runCli(['why', 'SHARTOP1'])
    const chain = chainOf(r.stdout)
    // The second blocked card IS named (it is a node of the chain, not a leaf).
    expect(chain).toMatch(/SHARBBBB/)
    // …and it is still a NODE, one level below the card asked about.
    expect(childRows(chain).length).toBe(2)
  })

  it('but asking about a DIFFERENT card still shows the shared root under it', () => {
    // The de-duplication is PER CHAIN. A reader asking about SHARBBBB must still see
    // that SHAROO01 is what holds it up — a global "already printed" set would hide it.
    const r = runCli(['why', 'SHARBBBB'])
    expect(r.status).toBe(0)
    expect(r.stdout).toMatch(/SHAROO01/)
    expect(occurrences(chainOf(r.stdout), 'SHAROO01')).toBe(1)
  })
})

describe('a CYCLE terminates and says so (ai-maestro#176)', () => {
  beforeEach(() => {
    card('CYCAAAAA', 'blocked', 'blocked-by: [TRDD-CYCBBBBB]')
    card('CYCBBBBB', 'blocked', 'blocked-by: [TRDD-CYCAAAAA]')
  })

  it('the chain terminates and NAMES the cycle', () => {
    const r = runCli(['why', 'CYCAAAAA'])
    expect(r.status).toBe(0)
    expect(r.stdout).toMatch(/CYCLE/)
    // It says WHICH card the cycle comes back to.
    expect(r.stdout).toMatch(/CYCAAAAA/)
  })

  it('it does not hang — the answer arrives', () => {
    const r = runCli(['why', 'CYCAAAAA'])
    // A hang would leave stdout empty; the run returning at all IS the assertion,
    // and the CYCLE marker above is the other half.
    expect(r.stdout.length).toBeGreaterThan(0)
    expect(r.stderr).not.toMatch(/RangeError|maximum call stack/)
  })
})

describe('`why` is still a READ verb — it writes nothing and its exit code is the trichotomy', () => {
  beforeEach(() => {
    card('ROOTAAAA', 'todo')
    card('MIDBBBBB', 'blocked', 'blocked-by: [TRDD-ROOTAAAA]')
    card('TOPCCCCC', 'blocked', 'blocked-by: [TRDD-MIDBBBBB]')
  })

  it('a card with NO blockers still reads READY, exit 0 — the fix did not change the contract', () => {
    const r = runCli(['why', 'ROOTAAAA'])
    expect(r.status).toBe(0)
    expect(r.stdout).toMatch(/READY/)
  })

  it('an unknown id still exits 1 — "no such card" is a finding, not a crash', () => {
    const r = runCli(['why', 'NOSUCHID'])
    expect(r.status).toBe(1)
  })

  it('the corpus is NOT modified by the query', () => {
    const before = fs.readdirSync(path.join(corpus, 'tasks')).sort()
    runCli(['why', 'TOPCCCCC'])
    const after = fs.readdirSync(path.join(corpus, 'tasks')).sort()
    expect(after).toEqual(before)
  })
})


/**
 * The shared-blocker marker must not claim a DIRECTION.
 *
 * `printChain` remembers every card it has VISITED, and a card joins that set at its
 * OWN position in the tree — so the FIRST occurrence of a shared blocker can be DEEPER
 * than the second occurrence that trips the marker. The marker therefore cannot say
 * "above": on this corpus the earlier occurrence is the DEEPER one, and the marker is
 * printed at the shallower position.
 *
 * The corpus is shaped to produce exactly that: `shared` is reached FIRST through the
 * deep path (ROOT → mid → deep → shared) and AGAIN from the shallower path
 * (ROOT → shared). `shared` is NOT a root — it waits on `leaf` — so the ROOT CAUSE
 * summary names `leaf`, and `shared` is named exactly ONCE in the WHOLE output: once
 * in the chain, and not again in the summary. That is the de-duplication this chain
 * printer exists for, and it must keep holding.
 */
describe('the shared-blocker marker names no DIRECTION — the walk does not guarantee one', () => {
  /**
   * ONE spawn, FOUR assertions.
   *
   * `runCli` SPAWNS the CLI as a child process, and this block used to spawn it four
   * times — once per `it`. Under batch contention three of those spawns did not finish
   * inside vitest's 30_000ms budget, so those tests failed as TIMEOUTS with zero
   * assertions ever run. The corpus is FIXED and the query is FIXED, so the OUTPUT is
   * fixed: the CLI runs ONCE in `beforeAll` and every assertion reads that SAME
   * output. The four CLAIMS are unchanged — the same four assertions are made against
   * the same bytes — and the block now costs one spawn instead of four.
   *
   * The corpus lives in a directory of its OWN, built here in `beforeAll`: the
   * file-level `beforeEach`/`afterEach` own `corpus`/`home` and tear them down after
   * every test, so a fixture living there would be gone before the assertions read it.
   * That is also why there is NO `beforeEach` in this block: writing the fixture
   * twice — once per test into a throwaway corpus, once into the one that is read —
   * would leave a future reader editing the copy nothing reads.
   */
  let shared: { status: number; stdout: string; stderr: string } = { status: -1, stdout: '', stderr: '' }
  let sharedCorpus = ''
  let sharedHome = ''

  beforeAll(() => {
    sharedCorpus = fs.mkdtempSync(path.join(os.tmpdir(), 'why-chain-shared-'))
    sharedHome = fs.mkdtempSync(path.join(os.tmpdir(), 'why-chain-shared-home-'))
    fs.mkdirSync(path.join(sharedCorpus, 'tasks'), { recursive: true })
    card('LEAFAA01', 'todo', '', sharedCorpus)
    card('SHARAA02', 'blocked', 'blocked-by: [TRDD-LEAFAA01]', sharedCorpus)
    card('DEEPAA03', 'blocked', 'blocked-by: [TRDD-SHARAA02]', sharedCorpus)
    card('MIDBAA04', 'blocked', 'blocked-by: [TRDD-DEEPAA03]', sharedCorpus)
    card('ROOTAA05', 'blocked', 'blocked-by: [TRDD-MIDBAA04, TRDD-SHARAA02]', sharedCorpus)
    shared = runCli(['why', 'ROOTAA05'], sharedCorpus, sharedHome)
    // A FAILED spawn must not reach the assertions as an empty string. The directional
    // assertion below reads "the line carrying ↺" and would find NOTHING, so a
    // `not.toMatch` on an absent line is VACUOUS — it passes on a crash. One shared
    // spawn means one failure would sink all four assertions at once, so the spawn is
    // checked HERE, where the real cause (the child's own stderr) is still available.
    if (shared.status !== 0) {
      throw new Error(
        `the shared 'why' spawn failed (status ${shared.status}) — the assertions below would read an EMPTY output and pass vacuously.\n` +
          `stdout: ${shared.stdout}\nstderr: ${shared.stderr}`,
      )
    }
  }, 120000)

  afterAll(() => {
    fs.rmSync(sharedCorpus, { recursive: true, force: true })
    fs.rmSync(sharedHome, { recursive: true, force: true })
  })

  it('the shared blocker is reached a SECOND time, so the marker is printed exactly once', () => {
    expect(shared.status).toBe(0)
    const markers = shared.stdout.split('\n').filter((l) => l.includes('↺'))
    expect(markers.length).toBe(1)
  }, 120000)

  it('the shared blocker was reached FIRST through the DEEP path — so "above" would be backwards', () => {
    // This is the fixture's PREMISE, asserted so the test cannot go vacuous: the
    // earlier occurrence of the shared blocker is the DEEPER one, which is exactly the
    // shape in which a directional claim is false.
    const lines = shared.stdout.split('\n')
    const sharedLine = lines.find((l) => l.includes('SHARAA02'))!
    const markerLine = lines.find((l) => l.includes('↺'))!
    expect(indentOf(sharedLine)).toBeGreaterThan(indentOf(markerLine))
  }, 120000)

  it('the marker names NO direction — the tree does not guarantee one', () => {
    const marker = shared.stdout.split('\n').find((l) => l.includes('↺'))
    // The marker line must EXIST before its wording can be judged: `not.toMatch` on an
    // absent line passes vacuously, so the absence is asserted first.
    expect(marker).toBeDefined()
    expect(marker).not.toMatch(/\b(above|below|earlier|higher)\b/i)
  }, 120000)

  it('the shared blocker is still printed exactly ONCE in the WHOLE output', () => {
    // Once in the chain, and NOT again in the ROOT CAUSE summary (that names `leaf`).
    expect(occurrences(shared.stdout, 'SHARAA02')).toBe(1)
  }, 120000)
})
