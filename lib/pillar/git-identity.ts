/**
 * The GIT IDENTITY of a directory — the one question the write gate needs answered
 * about a caller's cwd, and the one it must NOT answer itself (ai-maestro#169).
 *
 * WHY A SEPARATE MODULE. `lib/pillar/write-gate.ts` is deliberately PURE: no `fs`, no
 * `git`, so it is testable with plain strings. Resolving a git common dir needs BOTH.
 * The split is the point: the ENTRY POINT (which may shell out) resolves the identity
 * and hands the gate a string, so the gate keeps its no-fixture testability AND the
 * worktree case becomes answerable.
 *
 * WHAT IT ANSWERS. `git rev-parse --git-common-dir` returns the path to the SHARED
 * `.git` directory of a repository. For the main checkout that is `<repo>/.git`; for
 * every LINKED WORKTREE of that repo it is the SAME `<repo>/.git`. Two directories with
 * the same common dir are therefore the same repository — which is exactly the question
 * the write gate needs, and exactly the question `--show-toplevel` cannot answer (a
 * worktree's toplevel is the worktree itself, so a toplevel comparison would read every
 * worktree as a stranger).
 *
 * FAILURE IS AN ABSENCE, NOT AN ERROR. A directory that is not in a git repository at
 * all (a bare corpus fixture, a /tmp directory) has no identity: the function returns
 * `null`, and the gate falls back to the cwd-prefix answer. It never throws — a git
 * failure must not stop a READ verb from running.
 */
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

/**
 * The realpath of the git common dir for `dir`, or null when there is none.
 *
 * `--path-format=absolute` is NOT optional: without it git prints a RELATIVE path
 * (`.git`, or `../.git` from a subdirectory), and comparing that against an absolute
 * path never matches — the comparison would silently never fire, and the worktree case
 * would stay broken while the code reads as if it handled it.
 */
export function gitCommonDirFor(dir: string): string | null {
  let raw: string
  try {
    raw = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: dir,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    // Not a git repository, or git is not on PATH. An ABSENCE, not a fault: the caller
    // falls back to the cwd-prefix test.
    return null
  }
  if (!raw) return null
  try {
    return fs.realpathSync.native(raw)
  } catch {
    // A common dir that does not exist on disk is not an identity.
    return null
  }
}

/**
 * The git common dir of BOTH the checkout root and the caller's cwd, in one call.
 *
 * The checkout's identity is needed on every run; the CALLER's is needed only when the
 * cwd-prefix test fails, which is the rare case — so the caller's is resolved LAZILY,
 * and only then. A `git` subprocess is ~20 ms; paying it on every read verb to serve a
 * rare case is the wrong trade.
 */
export interface GitIdentity {
  /** The checkout's own common dir, or null when the checkout is not in a repository. */
  checkoutCommonDir: string | null
  /**
   * The caller's common dir, or null. Resolved ONLY when the cwd is not inside the
   * checkout by path — i.e. only when the answer can change the verdict.
   */
  cwdCommonDir: string | null
}

export function resolveGitIdentity(checkoutRoot: string, cwd: string): GitIdentity {
  const checkoutCommonDir = gitCommonDirFor(checkoutRoot)
  if (!checkoutCommonDir) return { checkoutCommonDir: null, cwdCommonDir: null }
  if (cwd === checkoutRoot || cwd.startsWith(checkoutRoot + path.sep)) {
    // Inside by path: the prefix answer already settles it, and resolving the caller's
    // identity would only confirm what is already known.
    return { checkoutCommonDir, cwdCommonDir: null }
  }
  return { checkoutCommonDir, cwdCommonDir: gitCommonDirFor(cwd) }
}
