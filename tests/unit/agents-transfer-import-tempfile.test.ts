/**
 * TRDD-X5MVYUTO (F5): the import zip may carry keys/private.pem, so extractZip stages it in a
 * private mkdtemp directory that a single finally removes on EVERY exit path. Real fs, real
 * yauzl; the temp root is redirected via TMPDIR (os.tmpdir() honours it) to a per-test dir.
 *
 * Note: yauzl itself rejects `../` entry names while opening, so a hostile entry is refused
 * before extractZip's own Zip Slip branch is reachable; the rejection path still exits through
 * the same finally, which is what this test pins.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import zlib from 'zlib'

const TMP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'aim-import-tmpfile-home-'))
vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>()
  return {
    ...actual,
    default: { ...actual, homedir: () => TMP_HOME, hostname: () => 'this-host' },
    homedir: () => TMP_HOME,
    hostname: () => 'this-host',
  }
})

/** Minimal single-entry "stored" ZIP with an arbitrary (hostile) entry name. */
function buildZip(entryName: string, content: Buffer): Buffer {
  const name = Buffer.from(entryName)
  const crc = zlib.crc32(content)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(content.length, 18)
  local.writeUInt32LE(content.length, 22)
  local.writeUInt16LE(name.length, 26)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(content.length, 20)
  central.writeUInt32LE(content.length, 24)
  central.writeUInt16LE(name.length, 28)
  const localPart = Buffer.concat([local, name, content])
  const centralPart = Buffer.concat([central, name])
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(1, 8)
  eocd.writeUInt16LE(1, 10)
  eocd.writeUInt32LE(centralPart.length, 12)
  eocd.writeUInt32LE(localPart.length, 16)
  return Buffer.concat([localPart, centralPart, eocd])
}

let fakeTmp: string
let prevTmpdir: string | undefined

beforeEach(() => {
  fakeTmp = fs.mkdtempSync(path.join(TMP_HOME, 'fake-tmp-'))
  prevTmpdir = process.env.TMPDIR
  process.env.TMPDIR = fakeTmp
})

afterEach(() => {
  if (prevTmpdir === undefined) delete process.env.TMPDIR
  else process.env.TMPDIR = prevTmpdir
  vi.restoreAllMocks()
  fs.rmSync(fakeTmp, { recursive: true, force: true })
})

describe('importAgent temp zip staging (TRDD-X5MVYUTO)', () => {
  it('rejects a hostile archive and leaves no aimaestro-import- entry in the temp root', async () => {
    const created: string[] = []
    const realMkdtemp = fs.promises.mkdtemp.bind(fs.promises)
    vi.spyOn(fs.promises, 'mkdtemp').mockImplementation((async (prefix: string, ...rest: unknown[]) => {
      const dir = await (realMkdtemp as (p: string, ...r: unknown[]) => Promise<string>)(prefix, ...rest)
      created.push(dir)
      return dir
    }) as typeof fs.promises.mkdtemp)

    const { importAgent } = await import('@/services/agents-transfer-service')
    const zip = buildZip('../evil', Buffer.from('x'))
    const result = await importAgent(zip)

    // (a) rejected as before
    expect(result.status).toBe(500)
    expect((result.data as { success: boolean }).success).toBe(false)
    // positive control: the staging dir was really created under the redirected temp root...
    expect(created).toHaveLength(1)
    expect(path.dirname(created[0])).toBe(fakeTmp)
    expect(path.basename(created[0]).startsWith('aimaestro-import-')).toBe(true)
    // ...and (b) it is gone, as is everything else the import staged
    expect(fs.existsSync(created[0])).toBe(false)
    expect(fs.readdirSync(fakeTmp).filter(n => n.startsWith('aimaestro-import-'))).toEqual([])
  })
})
