/**
 * The one resolver for the pillar index directory (TRDD-7KY62GNB Step 2.2).
 *
 * WHY one rule: the CLI, the verifier and the reaper must never split one corpus's index into
 * two directories, or a reader misses rows a writer just built. CLAUDE_PLUGIN_DATA is deliberately
 * NOT a rung: its value depends on how the tool was launched, so the same corpus would get a
 * different index depending on the launcher. A host without ai-maestro must never receive
 * ~/.aimaestro/, which is why rung d exists.
 *
 * No @/ imports: plain Node scripts load this file as well as the Next bundle. Creates nothing;
 * the caller creates the directory when it opens an index.
 */
import os from 'os'
import path from 'path'
import { statSync } from 'fs'

/**
 * Resolve the pillar index directory. First match wins:
 *  a. AIM_PILLAR_INDEX_DIR (non-empty)  -> that path, must be absolute (else throws)
 *  b. PILLARS_INDEX_DIR (non-empty)     -> that path, must be absolute (else throws)
 *  c. <home>/.aimaestro is a directory  -> <home>/.aimaestro/pillar-index (the server's directory)
 *  d. otherwise                         -> <absolute XDG_CACHE_HOME, else <home>/.cache>/3-pillars/pillar-index
 */
export function pillarIndexDir(env: Partial<NodeJS.ProcessEnv> = process.env, home: string = os.homedir()): string {
  if (env.AIM_PILLAR_INDEX_DIR) return indexDirOverride('AIM_PILLAR_INDEX_DIR', env.AIM_PILLAR_INDEX_DIR)
  if (env.PILLARS_INDEX_DIR) return indexDirOverride('PILLARS_INDEX_DIR', env.PILLARS_INDEX_DIR)
  const aimDir = path.join(home, '.aimaestro')
  if (statSync(aimDir, { throwIfNoEntry: false })?.isDirectory()) return path.join(aimDir, 'pillar-index')
  // XDG Base Directory spec: "All paths set in these environment variables must be absolute. If an implementation
  // encounters a relative path in any of these variables it should consider the path invalid and ignore it."
  // So a relative XDG_CACHE_HOME falls back, while a relative index-dir override THROWS: XDG_CACHE_HOME is
  // desktop-wide and set by something other than this tool, the overrides are set on purpose for this tool only.
  const cacheRoot = env.XDG_CACHE_HOME && path.isAbsolute(env.XDG_CACHE_HOME) ? env.XDG_CACHE_HOME : path.join(home, '.cache')
  return path.join(cacheRoot, '3-pillars', 'pillar-index')
}

/**
 * A relative override would resolve against each caller's cwd, so one corpus would get a
 * different index folder per cwd. Refuse it loudly instead of guessing a base directory.
 */
function indexDirOverride(name: string, value: string): string {
  if (!path.isAbsolute(value)) throw new Error(`${name} must be an absolute path, got "${value}"`)
  return path.resolve(value)
}
