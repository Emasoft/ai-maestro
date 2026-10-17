// WHY (TRDD-X5MVYUTO): error text written to logs/ (crash.log from server.mjs, pm2-error.log /
// pm2-out.log from pm2) can carry secrets (an execFile error embeds its argv), so logs/ must be
// 0700 and every regular file in it 0600. pm2 opens its log files before server.mjs runs, so they
// cannot be created with a mode; they are chmodded here at every start instead. A file created
// after start keeps its default mode; the 0700 directory is what keeps other users out of it.
import fs from 'fs'
import path from 'path'

export function lockDownLogsDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  // mkdir's mode does not change an already-existing directory
  fs.chmodSync(dir, 0o700)
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name)
    try {
      // lstat, not stat: a symlink must never be followed out of the directory
      if (fs.lstatSync(file).isFile()) fs.chmodSync(file, 0o600)
    } catch (err) {
      // WHY (TRDD-X5MVYUTO): an entry renamed/deleted after readdirSync is a legal absence; anything else must fail loudly
      if (err.code === 'ENOENT') continue
      throw err
    }
  }
}
