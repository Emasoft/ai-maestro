// WHY (TRDD-X5MVYUTO): error text written to logs/ (crash.log from server.mjs, pm2-error.log /
// pm2-out.log from pm2) can carry secrets (an execFile error embeds its argv), so logs/ must be
// 0700 and every regular file in it 0600. pm2 opens its log files before server.mjs runs, so they
// cannot be created with a mode; they are chmodded here at every start instead. Residual: a file
// pm2-logrotate creates later keeps its default mode until the next server start.
import fs from 'fs'
import path from 'path'

export function lockDownLogsDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  // mkdir's mode does not change an already-existing directory
  fs.chmodSync(dir, 0o700)
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name)
    // lstat, not stat: a symlink must never be followed out of the directory
    if (fs.lstatSync(file).isFile()) fs.chmodSync(file, 0o600)
  }
}
