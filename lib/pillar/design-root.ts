/**
 * Design-root discovery for the pillar CLIs.
 *
 * WHY its own module (TRDD-7KY62GNB Step 1): lib/pillar/kinds.ts has 27 importers, some bundled
 * into .next; putting findDesignRoot there would make all of them inherit child_process (via
 * ./freshness gitRoot). Only the CLIs need it, so only they import this file.
 */

import fs from 'fs'
import path from 'path'
import { DESIGN_DIRNAME } from './kinds'
import { gitRoot } from './freshness'

export type DesignRootRule = 'cwd' | 'walk-up' | 'not-found' | 'no-git'

/**
 * Find the project design/ corpus from any subdirectory, never crossing a git boundary.
 *
 * WHY (TRDD-7KY62GNB Step 1): the CLIs used to read only <cwd>/design, so running them from a
 * subdirectory silently answered about an empty/absent corpus. The walk stops at the git
 * toplevel (inclusive) so a nested repo can never resolve its parent project's corpus, and
 * outside git nothing is walked (unchanged behaviour). process.cwd() is already a kernel
 * realpath, so for the default start the lexical and real spellings agree; the lexical path
 * is still what gets returned because the pillar index is keyed by the designDir string.
 * The boundary FAILS CLOSED: containment is tested with path.relative on realpaths (equality
 * alone would walk past the repo when it is reached through a symlink), and an unresolvable
 * dir ends the walk as not-found. A start at or under .claude/local never walks (start guard
 * below): its design/ is the gitignored LOCAL-scope corpus, not the project corpus.
 */
export function findDesignRoot(start: string = process.cwd()): {
  designDir: string
  rule: DesignRootRule
  boundary: string | null
} {
  const lexStart = path.resolve(start)
  const top = gitRoot(lexStart)
  if (top === null) {
    return { designDir: path.join(lexStart, DESIGN_DIRNAME), rule: 'no-git', boundary: null }
  }
  const notFound = {
    designDir: path.join(lexStart, DESIGN_DIRNAME),
    rule: 'not-found' as const,
    boundary: top,
  }
  let realTop: string
  try {
    realTop = fs.realpathSync(top)
  } catch {
    return notFound
  }
  // WHY a START guard (TRDD-18X03E6N): <x>/.claude/local/design is the gitignored LOCAL-scope
  // corpus. Walking up from anywhere at or under .claude/local would land on the git-tracked,
  // PUSHED project design/ and let machine-private LOCAL work be written into it. So such a start
  // never walks: it answers exactly what the CLIs answered before walk-up existed (<cwd>/design).
  // The leading separator anchors to a real .claude dir (my.claude/local does not count).
  const localSuffix = path.sep + path.join('.claude', 'local')
  for (let a = lexStart; ; a = path.dirname(a)) {
    if (a.endsWith(localSuffix)) {
      const own = path.join(lexStart, DESIGN_DIRNAME)
      const isDir = fs.existsSync(own) && fs.statSync(own).isDirectory()
      return { designDir: own, rule: isDir ? 'cwd' : 'not-found', boundary: top }
    }
    let realA: string
    try {
      realA = fs.realpathSync(a)
    } catch {
      break
    }
    if (realA === realTop || path.dirname(a) === a) break
  }
  let d = lexStart
  for (;;) {
    let realD: string
    try {
      realD = fs.realpathSync(d)
    } catch {
      return notFound
    }
    const rel = path.relative(realTop, realD)
    // WHY not startsWith('..'): a directory literally named `..foo` inside the repo is
    // legitimate. Belt-and-braces only: no test reaches a fail-open case that the realD === realTop
    // equality below would miss; this is not pinned by a test.
    if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return notFound
    const cand = path.join(d, DESIGN_DIRNAME)
    if (fs.existsSync(cand) && fs.statSync(cand).isDirectory()) {
      return { designDir: cand, rule: d === lexStart ? 'cwd' : 'walk-up', boundary: top }
    }
    if (realD === realTop) return notFound
    const parent = path.dirname(d)
    if (parent === d) return notFound
    d = parent
  }
}
