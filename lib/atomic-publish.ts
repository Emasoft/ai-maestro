/**
 * Atomic DIRECTORY publication — the tree-level twin of `lib/pillar/edit.ts`'s
 * `atomicWrite`.
 *
 * WHY THIS EXISTS
 * ---------------
 * A plugin directory used to be populated IN PLACE: the destination was created,
 * then every file was written into it one at a time. A reader — a plugin loader,
 * a test, another process — cannot tell "half-written" from "complete", and the
 * window is UNBOUNDED: it lasts as long as the emit takes. Measured 2026-08-19
 * (TRDD-4OFMHOZ7 post-mortem): a partially-populated plugin-cache version
 * directory (120 of 1758 files) was loaded by the harness WITHOUT COMPLAINT and
 * bricked every session's tools for ~20 minutes. A directory filled in place is
 * indistinguishable from a complete one.
 *
 * THE RECIPE — one place, so it cannot drift
 * ------------------------------------------
 * `lib/pillar/edit.ts` makes the same argument for the file level: rather than a
 * hand-rolled temp+rename per module ("a second hand-rolled tmp+rename in
 * another module would be [duplication], and that is precisely how the mode bug
 * below gets re-introduced"), that module holds the ONE `atomicWrite` recipe.
 * This module is that ONE recipe for DIRECTORIES; the file-level twin stays
 * where it is.
 *
 *   1. BUILD the complete tree in a STAGING SIBLING of the destination. The
 *      destination is not touched while the tree is being built.
 *   2. SWAP it in with `rename(2)`, which is atomic within a filesystem.
 *   3. Remove the superseded tree only AFTER the new one is in place.
 *
 * The staging directory is a SIBLING of the destination (not a file in a temp
 * dir) for two reasons: `rename(2)` cannot move a tree across filesystems, and
 * a sibling is by construction on the same filesystem as the destination, so the
 * swap can never hit EXDEV. It is dot-prefixed, matching the sibling
 * implementation in `services/haephestos-publish-service.ts`, so a directory
 * listing that enumerates a marketplace sees the same shape it saw before —
 * the codebase's existing filters skip dot-prefixed entries.
 *
 * THE WINDOW, STATED HONESTLY
 * ---------------------------
 * POSIX cannot replace a non-empty directory atomically: `rename(2)` onto an
 * existing non-empty directory fails with ENOTEMPTY. So an OVERWRITE is two
 * renames, and between them the destination path does not exist — a reader gets
 * ENOENT, never a half-built plugin. That window is two syscalls wide, against
 * the unbounded window it replaces. It is NOT a "lost tree": if the second
 * rename fails, the old tree is renamed BACK into place before the error is
 * re-thrown, and if the process is killed inside the window the next publish
 * restores the surviving previous tree (see `recoverStaleSwaps`).
 *
 * WHAT IT REPLACES
 * ----------------
 * The destination tree is replaced WHOLESALE by the staged tree. The staged tree
 * is seeded with a COPY of the current destination, so the build starts from the
 * same state an in-place write would have started from — a file the new build
 * does not produce stays exactly as it was, byte for byte. That is what keeps
 * the observable content of a published plugin identical to the in-place write
 * it replaces; only the TRANSITION becomes atomic.
 */
import { cp, mkdir, readdir, rename, rm } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

/**
 * The staged tree and the destination are on different filesystems, so
 * `rename(2)` cannot move one onto the other.
 *
 * Raised instead of letting the raw EXDEV escape, because a silent fallback
 * would be the exact failure this module exists to prevent: a publish that
 * appears to succeed while the destination still holds the old tree.
 */
export class CrossDevicePublishError extends Error {
  readonly code = 'EXDEV'
  constructor(readonly from: string, readonly to: string) {
    super(
      `Atomic publish failed: the staged tree "${from}" and the destination "${to}" are on ` +
        `different filesystems, so rename(2) cannot move the staged tree into place (EXDEV). ` +
        `The destination was left unchanged.`,
    )
    this.name = 'CrossDevicePublishError'
  }
}

/**
 * Publish `targetDir` atomically.
 *
 * `build` receives the staging directory and writes the new state of the tree
 * there. It must not touch the destination: the destination is only ever
 * touched by the swap, and that is what makes the publish atomic.
 *
 * The staging directory starts as a COPY of the current destination (when one
 * exists), so the build sees the same starting state an in-place write would
 * have seen. Everything the build does not touch survives, unchanged.
 *
 * On failure the destination is left exactly as it was, the staging directory
 * is removed, and the error is re-thrown so the caller can report it.
 */
export async function publishDirectoryAtomically(
  targetDir: string,
  build: (stagingDir: string, finalDir: string) => Promise<void>,
): Promise<void> {
  const parent = path.dirname(targetDir)
  const base = path.basename(targetDir)
  const token = `--${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const stagingDir = path.join(parent, `.${base}.staging${token}`)
  const previousDir = path.join(parent, `.${base}.previous${token}`)

  await mkdir(parent, { recursive: true })
  // A publish killed between its two renames leaves the destination ABSENT and
  // the old tree under a `previous-` sibling. Repair that before doing anything
  // else, so a crash can never cost the destination.
  await recoverStaleSwaps(parent)

  // 1. BUILD — the complete tree, off to the side. Seeded from the current
  //    destination so the build starts from the same state an in-place write
  //    would have started from.
  try {
    await mkdir(stagingDir, { recursive: true })
    if (existsSync(targetDir)) {
      await cp(targetDir, stagingDir, { recursive: true })
    }
    await build(stagingDir, targetDir)
  } catch (err) {
    // The destination was never touched, so there is nothing to restore.
    await rm(stagingDir, { recursive: true, force: true }).catch(() => {})
    throw err
  }

  // 2. SWAP — two renames, each atomic within the filesystem.
  let movedAside = false
  try {
    if (existsSync(targetDir)) {
      await renameOrExplain(targetDir, previousDir)
      movedAside = true
    }
    await renameOrExplain(stagingDir, targetDir)
  } catch (err) {
    // 3. RECOVER — put the old tree back. A failed publish must not cost the
    //    destination: a half-published tree is the failure this module removes,
    //    and a LOST tree is a worse one.
    if (movedAside) {
      try {
        await rename(previousDir, targetDir)
        movedAside = false
      } catch (restoreErr) {
        throw new Error(
          `Atomic publish failed AND the previous tree could not be restored to "${targetDir}". ` +
            `It is preserved at "${previousDir}". Original error: ${describe(err)}. ` +
            `Restore error: ${describe(restoreErr)}`,
        )
      }
    }
    await rm(stagingDir, { recursive: true, force: true }).catch(() => {})
    throw err
  }

  // 4. The new tree is in place; the superseded one can go.
  if (movedAside) {
    try {
      await rm(previousDir, { recursive: true, force: true })
    } catch (err) {
      // The publish SUCCEEDED — this is litter, not a failed publish. Warn and
      // keep the directory: a failed `rm` must never be reported as a failed
      // publish, because the caller would then retry a publish that already
      // landed.
      console.warn(
        `[atomic-publish] Could not remove the superseded tree "${previousDir}": ${describe(err)}`,
      )
    }
  }
}

/**
 * `rename(2)` with the one failure that needs a NAME rather than a raw errno:
 * a cross-device rename. Everything else propagates untouched.
 */
async function renameOrExplain(from: string, to: string): Promise<void> {
  try {
    await rename(from, to)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EXDEV') {
      throw new CrossDevicePublishError(from, to)
    }
    throw err
  }
}

/**
 * Clean up the debris of a publish that was killed between its two renames,
 * and put the destination back if it is the one thing missing.
 *
 * Only siblings whose owning process is GONE are touched: a sibling belonging
 * to a live process is a concurrent publish still in flight, and removing it
 * would break that publish.
 */
async function recoverStaleSwaps(parent: string): Promise<void> {
  let entries: string[]
  try {
    entries = await readdir(parent)
  } catch {
    return
  }

  const stale: Array<{ name: string; base: string; kind: 'staging' | 'previous' }> = []
  for (const name of entries) {
    const match = /^\.(.+)\.(staging|previous)--(\d+)-/.exec(name)
    if (!match) continue
    const pid = Number.parseInt(match[3], 10)
    if (!Number.isFinite(pid) || isProcessAlive(pid)) continue
    stale.push({ name, base: match[1], kind: match[2] as 'staging' | 'previous' })
  }
  if (stale.length === 0) return

  // A previous-tree whose destination is missing means a publish was killed
  // between its two renames. Put the old tree back — it is the only copy.
  for (const s of stale) {
    if (s.kind !== 'previous') continue
    const destination = path.join(parent, s.base)
    if (existsSync(destination)) continue
    try {
      await rename(path.join(parent, s.name), destination)
    } catch {
      // Leave it in place — it is the only copy of the tree.
    }
  }

  // Only remove a previous-tree once its destination is populated again;
  // otherwise it is the last copy of the tree and must be kept.
  for (const s of stale) {
    if (s.kind === 'previous' && !existsSync(path.join(parent, s.base))) continue
    await rm(path.join(parent, s.name), { recursive: true, force: true }).catch(() => {})
  }
}

/**
 * Is the process with this pid still running?
 *
 * `process.kill(pid, 0)` sends no signal; it only checks existence. EPERM
 * means the process exists but belongs to another user — still alive.
 */
function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
