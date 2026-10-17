import { describe, it, expect, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { lockDownLogsDir } from '../../lib/log-permissions.mjs'

const mode = (p: string) => fs.statSync(p).mode & 0o777

describe('lockDownLogsDir (TRDD-X5MVYUTO)', () => {
  let root = ''
  const fresh = () => (root = fs.mkdtempSync(path.join(os.tmpdir(), 'logperm-')))
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  it('creates a missing directory with mode 0700', () => {
    // a missing logs dir is created private
    const dir = path.join(fresh(), 'logs')
    lockDownLogsDir(dir)
    expect(mode(dir)).toBe(0o700)
  })

  it('tightens an existing 0755 directory to 0700', () => {
    // mkdir's mode ignores an existing dir, so the explicit chmod must run
    const dir = path.join(fresh(), 'logs')
    fs.mkdirSync(dir, { mode: 0o755 })
    fs.chmodSync(dir, 0o755)
    lockDownLogsDir(dir)
    expect(mode(dir)).toBe(0o700)
  })

  it('tightens an existing 0644 regular file to 0600', () => {
    // existing pm2 log files are chmodded after the fact
    const dir = path.join(fresh(), 'logs')
    fs.mkdirSync(dir)
    const f = path.join(dir, 'pm2-error.log')
    fs.writeFileSync(f, 'x')
    fs.chmodSync(f, 0o644)
    lockDownLogsDir(dir)
    expect(mode(f)).toBe(0o600)
  })

  it('does not follow a symlink to a file outside the directory', () => {
    // the link target outside logs/ keeps its mode
    const base = fresh()
    const dir = path.join(base, 'logs')
    fs.mkdirSync(dir)
    const target = path.join(base, 'outside.txt')
    fs.writeFileSync(target, 'x')
    fs.chmodSync(target, 0o644)
    fs.symlinkSync(target, path.join(dir, 'link.log'))
    lockDownLogsDir(dir)
    expect(mode(target)).toBe(0o644)
  })

  it('leaves a subdirectory untouched (no recursion)', () => {
    // only regular files directly in logs/ are chmodded
    const dir = path.join(fresh(), 'logs')
    const sub = path.join(dir, 'sub')
    fs.mkdirSync(sub, { recursive: true })
    fs.chmodSync(sub, 0o755)
    lockDownLogsDir(dir)
    expect(mode(sub)).toBe(0o755)
  })
})
