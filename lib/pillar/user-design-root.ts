/**
 * USER-scope design-root resolver (TRDD-7KY62GNB, plan Step 2.4).
 *
 * Precedence, first match wins:
 *   a. PILLARS_USER_DESIGN_DIR when non-empty: an explicit override, returned even if absent.
 *   b. <home>/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/design when it is a
 *      directory: where today's USER cards live, so (b) keeps them reachable.
 *   c. <home>/.claude/3-pillars/design: the default for a host with no janitor plugin.
 *
 * WHY: the pillar tools must resolve the USER-scope root without hardcoding the janitor
 * plugin's DATA folder, or they break on a host where the janitor is absent. Nothing here
 * creates a directory.
 */
import fs from 'fs'
import os from 'os'
import path from 'path'

export function userDesignRoot(env: Partial<NodeJS.ProcessEnv> = process.env, home = os.homedir()): string {
  const override = env.PILLARS_USER_DESIGN_DIR
  if (override) return path.resolve(override)
  const janitorDesign = path.join(home, '.claude', 'plugins', 'data', 'ai-maestro-janitor-ai-maestro-plugins', 'design')
  if (fs.existsSync(janitorDesign) && fs.statSync(janitorDesign).isDirectory()) return janitorDesign
  return path.join(home, '.claude', '3-pillars', 'design')
}
