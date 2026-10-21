/**
 * Atomic DIRECTORY publication — TRDD-NPAEP3QJ / Emasoft/ai-maestro issue #150.
 *
 * "Populate plugin/CLI directories via staging dir + atomic rename — a
 * half-written tree is indistinguishable from a complete one."
 *
 * WHAT THIS PINS
 * --------------
 * The publish of a plugin directory is a TRANSITION, and the property under
 * test is that a reader of the destination never sees a PARTIAL tree:
 *
 *   1. A successful publish leaves the destination holding the complete
 *      expected content.
 *   2. DURING the publish, the destination holds the OLD complete tree — not
 *      a half-written one. This is PROVEN, not asserted: the build is
 *      instrumented to fail after the first file, and the destination is read
 *      at that instant.
 *   3. A publish that fails leaves the destination with the OLD complete
 *      content and REPORTS the failure. A lost tree is a worse outcome than
 *      the half-written one this removes, so the recovery is pinned too.
 *   4. The staging directory is gone afterwards — on success AND on failure.
 *   5. A cross-device rename is REPORTED, not silently swallowed.
 *
 * The NEUTER is the in-place write this replaced: restore
 * `await mkdir(targetDir)` + a per-file `writeFile` into the live
 * destination, and the "destination is never partial" test must FAIL. A test
 * that passes with the in-place write restored pins nothing.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, mkdtempSync } from 'fs'
import path from 'path'
import { tmpdir } from 'os'

/**
 * The swap is the only window in which the destination is momentarily absent
 * (POSIX cannot replace a non-empty directory with `rename(2)`), so the
 * swap-failure and cross-device cases need to interrupt `rename` itself.
 *
 * `vi.mock('fs/promises')` rather than `vi.spyOn(fs.promises, 'rename')`: the
 * module under test takes `rename` as a NAMED import, and an ESM namespace
 * export is not reliably configurable after the fact.
 */
const swap = vi.hoisted(() => ({
  /** Fail the Nth rename (1-based). 0 = never. */
  failRenameNth: 0,
  /** Make every rename fail with EXDEV. */
  failExdev: false,
  /** Every rename's (from, to), in order. */
  calls: [] as Array<{ from: string; to: string }>,
}))

vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs/promises')>()
  const rename = async (from: Parameters<typeof actual.rename>[0], to: Parameters<typeof actual.rename>[1]) => {
    swap.calls.push({ from: String(from), to: String(to) })
    if (swap.failExdev) {
      const err: NodeJS.ErrnoException = new Error('EXDEV: cross-device link not permitted')
      err.code = 'EXDEV'
      throw err
    }
    if (swap.failRenameNth > 0) {
      swap.failRenameNth--
      if (swap.failRenameNth === 0) throw new Error('EIO: the swap failed')
    }
    return actual.rename(from, to)
  }
  return { ...actual, rename, default: { ...actual, rename } }
})

const { publishDirectoryAtomically, CrossDevicePublishError } = await import('@/lib/atomic-publish')

let ROOT: string

beforeEach(() => {
  ROOT = mkdtempSync(path.join(tmpdir(), 'atomic-publish-'))
  swap.failRenameNth = 0
  swap.failExdev = false
  swap.calls = []
})

afterEach(() => {
  rmSync(ROOT, { recursive: true, force: true })
})

/** Recursively collect every file path under `root`, relative to it. */
function walk(root: string, prefix = ''): string[] {
  if (!existsSync(root)) return []
  const out: string[] = []
  for (const e of readdirSync(root, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...walk(path.join(root, e.name), rel))
    else out.push(rel)
  }
  return out
}

/** Every directory entry in `dir`, sorted — used to spot staging debris. */
function entries(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).sort()
}

describe('publishDirectoryAtomically — the destination is never partial', () => {
  it('publishes the complete tree, and the destination holds exactly what was built', async () => {
    const target = path.join(ROOT, 'marketplace', 'my-plugin')

    await publishDirectoryAtomically(target, async (staging) => {
      mkdirSync(path.join(staging, '.claude-plugin'), { recursive: true })
      writeFileSync(path.join(staging, '.claude-plugin', 'plugin.json'), '{"name":"my-plugin"}')
      writeFileSync(path.join(staging, 'SKILL.md'), 'body')
    })

    expect(walk(target).sort()).toEqual(['.claude-plugin/plugin.json', 'SKILL.md'])
    expect(readFileSync(path.join(target, '.claude-plugin', 'plugin.json'), 'utf-8')).toBe('{"name":"my-plugin"}')
  })

  it('a reader sees the OLD complete tree WHILE the new one is being built, never a partial one', async () => {
    // The destination starts with a COMPLETE old tree.
    const target = path.join(ROOT, 'marketplace', 'my-plugin')
    mkdirSync(path.join(target, 'skills'), { recursive: true })
    writeFileSync(path.join(target, 'skills', 'old.md'), 'OLD')
    writeFileSync(path.join(target, 'OLD-ONLY.md'), 'OLD-ONLY')

    // The build writes the new tree and then FAILS — the injected failure is
    // the instrument: it fires after the first file is written, which is
    // exactly the moment the in-place write left the destination partial.
    let observedDuringBuild: string[] | null = null

    await expect(
      publishDirectoryAtomically(target, async (staging) => {
        writeFileSync(path.join(staging, 'new-first.md'), 'NEW')
        // THE OBSERVATION — the destination, read at the moment a partial
        // in-place write would have been visible.
        observedDuringBuild = walk(target)
        throw new Error('EIO: injected failure after the first file')
      }),
    ).rejects.toThrow('EIO: injected failure after the first file')

    // PROVEN, not asserted: at that instant the destination held the OLD
    // complete tree — the new file was NOT there, and the old one still was.
    expect(observedDuringBuild).toEqual(['OLD-ONLY.md', 'skills/old.md'])
    expect(observedDuringBuild).not.toContain('new-first.md')
  })

  it('a FAILED publish leaves the destination with the OLD complete content', async () => {
    const target = path.join(ROOT, 'marketplace', 'my-plugin')
    mkdirSync(path.join(target, 'skills'), { recursive: true })
    writeFileSync(path.join(target, 'skills', 'old.md'), 'OLD')
    writeFileSync(path.join(target, 'OLD-ONLY.md'), 'OLD-ONLY')

    await expect(
      publishDirectoryAtomically(target, async (staging) => {
        writeFileSync(path.join(staging, 'new-first.md'), 'NEW')
        throw new Error('EIO: the emit failed')
      }),
    ).rejects.toThrow('EIO: the emit failed')

    // The old tree is INTACT — a lost tree would be a worse outcome than the
    // half-written one this change removes.
    expect(walk(target)).toEqual(['OLD-ONLY.md', 'skills/old.md'])
    expect(readFileSync(path.join(target, 'skills', 'old.md'), 'utf-8')).toBe('OLD')
  })

  it('a failed publish removes the staging directory', async () => {
    const target = path.join(ROOT, 'marketplace', 'my-plugin')

    await expect(
      publishDirectoryAtomically(target, async (staging) => {
        writeFileSync(path.join(staging, 'half.md'), 'x')
        throw new Error('EIO: the emit failed')
      }),
    ).rejects.toThrow('EIO: the emit failed')

    const parent = path.dirname(target)
    // The destination never existed, so nothing was published and the parent
    // is empty — but critically, the STAGING directory is gone.
    expect(existsSync(target)).toBe(false)
    expect(entries(parent).filter(e => e.includes('staging'))).toEqual([])
    expect(entries(parent)).toEqual([])
  })

  it('a SUCCESSFUL publish leaves no staging directory behind', async () => {
    const target = path.join(ROOT, 'marketplace', 'my-plugin')

    await publishDirectoryAtomically(target, async (staging) => {
      writeFileSync(path.join(staging, 'a.md'), 'a')
    })

    const parent = path.dirname(target)
    expect(entries(parent)).toEqual(['my-plugin'])
    expect(entries(parent).filter(e => e.includes('staging'))).toEqual([])
    expect(entries(parent).filter(e => e.includes('previous'))).toEqual([])
  })

  it('an OVERWRITE publishes the same content the in-place write produced, and leaves no debris', async () => {
    const target = path.join(ROOT, 'marketplace', 'my-plugin')
    mkdirSync(target, { recursive: true })
    writeFileSync(path.join(target, 'old.md'), 'OLD')

    await publishDirectoryAtomically(target, async (staging) => {
      writeFileSync(path.join(staging, 'new.md'), 'NEW')
    })

    // The staging directory is SEEDED from the destination, so a file the
    // build does not touch survives — the published content is identical to
    // what the in-place write produced.
    expect(walk(target).sort()).toEqual(['new.md', 'old.md'])
    expect(entries(path.dirname(target))).toEqual(['my-plugin'])
  })

  it('a publish that fails DURING the swap restores the old tree', async () => {
    // The swap is the window where the destination is momentarily absent.
    // Inject a failure into the SECOND rename — the one that moves the staged
    // tree into place — and the old tree must come back.
    const target = path.join(ROOT, 'marketplace', 'my-plugin')
    mkdirSync(target, { recursive: true })
    writeFileSync(path.join(target, 'old.md'), 'OLD')

    // rename #1 = destination moved aside; rename #2 = staged tree moved in.
    swap.failRenameNth = 2

    await expect(
      publishDirectoryAtomically(target, async (staging) => {
        writeFileSync(path.join(staging, 'new.md'), 'NEW')
      }),
    ).rejects.toThrow('EIO: the swap failed')

    // The old tree is BACK — the destination is not left empty.
    expect(existsSync(target)).toBe(true)
    expect(walk(target)).toEqual(['old.md'])
  })

  it('a cross-device rename is REPORTED, not silently swallowed', async () => {
    // The staging directory is a SIBLING of the destination, so EXDEV cannot
    // happen in practice — which is exactly why a silent fallback would be
    // invisible. This pins the named error for the case where it somehow does.
    const target = path.join(ROOT, 'marketplace', 'my-plugin')
    mkdirSync(path.join(ROOT, 'marketplace'), { recursive: true })
    swap.failExdev = true

    await expect(
      publishDirectoryAtomically(target, async (staging) => {
        writeFileSync(path.join(staging, 'a.md'), 'a')
      }),
    ).rejects.toBeInstanceOf(CrossDevicePublishError)
  })
})
