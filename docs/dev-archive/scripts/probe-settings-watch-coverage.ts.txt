// Probe: does the settings watcher's target set cover every agent workdir and every
// ~/.claude/projects working directory (TRDD-MN0Q1IA2 item 9)? Read-only; watches nothing.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { discoverSettingsTargets, watchDirs, decodeProjectCwds } from '../lib/settings-watch-targets'

const home = os.homedir()
const rel = (d: string) => d.replace(home, '~')
const dirs = watchDirs(discoverSettingsTargets())
const agentsRoot = path.join(home, 'agents')
const onDisk = fs.readdirSync(agentsRoot, { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => path.join(agentsRoot, e.name))
const claudeRoot = dirs.filter(d => d === path.join(home, '.claude'))
const agents = dirs.filter(d => d.startsWith(agentsRoot + path.sep))
const other = dirs.filter(d => !agents.includes(d) && !claudeRoot.includes(d))

console.log(`watch dirs: ${dirs.length}`)
console.log(`  ~/.claude root      : ${claudeRoot.length}`)
console.log(`  ~/agents/* workdirs : ${agents.length}  (on disk: ${onDisk.length})`)
console.log(`  other (decoded cwds): ${other.length}`)
other.forEach(d => console.log(`      ${rel(d)}`))
const missAgents = onDisk.filter(d => !dirs.includes(d))
console.log(`agent workdirs NOT watched: ${missAgents.length}`)
missAgents.forEach(d => console.log(`      MISSING ${rel(d)}`))
if (typeof decodeProjectCwds === 'function') {
  const decoded = decodeProjectCwds(path.join(home, '.claude', 'projects'))
  const existing = decoded.filter(d => fs.existsSync(d))
  const miss = existing.filter(d => !dirs.includes(d))
  console.log(`decoded cwds: ${decoded.length}  existing: ${existing.length}  NOT watched: ${miss.length}`)
  miss.slice(0, 15).forEach(d => console.log(`      MISSING ${rel(d)}`))
} else {
  console.log('decodeProjectCwds unavailable at runtime — decoded-cwd coverage NOT measured')
}
