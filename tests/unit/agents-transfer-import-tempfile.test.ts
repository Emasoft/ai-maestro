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
import { Writable } from 'stream'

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

/** Minimal multi-entry "stored" ZIP (entry names and contents in order). */
function buildZipMulti(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0
  for (const { name: entryName, content } of entries) {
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
    central.writeUInt32LE(offset, 42)
    const localPart = Buffer.concat([local, name, content])
    localParts.push(localPart)
    centralParts.push(Buffer.concat([central, name]))
    offset += localPart.length
  }
  const centralAll = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralAll.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...localParts, centralAll, eocd])
}

/** Spy on mkdtemp so a test can prove the staging dir was really created under the fake temp root. */
function trackMkdtemp(): string[] {
  const created: string[] = []
  const realMkdtemp = fs.promises.mkdtemp.bind(fs.promises)
  vi.spyOn(fs.promises, 'mkdtemp').mockImplementation((async (prefix: string, ...rest: unknown[]) => {
    const dir = await (realMkdtemp as (p: string, ...r: unknown[]) => Promise<string>)(prefix, ...rest)
    created.push(dir)
    return dir
  }) as typeof fs.promises.mkdtemp)
  return created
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
    // created[0] is importAgent's extraction dir, created[1] extractZip's staging dir
    expect(created).toHaveLength(2)
    expect(path.dirname(created[1])).toBe(fakeTmp)
    expect(path.basename(created[1]).startsWith('aimaestro-import-')).toBe(true)
    // ...and (b) it is gone, as is everything else the import staged
    expect(fs.existsSync(created[1])).toBe(false)
    expect(fs.readdirSync(fakeTmp).filter(n => n.startsWith('aimaestro-import-') || n.startsWith('aimaestro-extract-'))).toEqual([])
  })

  it('extracts a valid archive fully and removes the private staging directory', async () => {
    const created = trackMkdtemp()
    const { importAgent } = await import('@/services/agents-transfer-service')
    // Extraction succeeds; the archive has no registry.json so importAgent then answers 400 for that reason.
    const zip = buildZipMulti([
      { name: 'manifest.json', content: Buffer.from('{"version":"1.0.0"}') },
      { name: 'other.txt', content: Buffer.from('y') },
    ])
    const result = await importAgent(zip)

    expect(result.status).toBe(400)
    expect(result.error).toContain('missing registry.json')
    expect(created).toHaveLength(2)
    expect(path.dirname(created[0])).toBe(fakeTmp)
    expect(path.basename(created[0]).startsWith('aimaestro-extract-')).toBe(true)
    // Both the extraction dir (early 400 return path) and the zip staging dir are gone.
    expect(fs.existsSync(created[0])).toBe(false)
    expect(fs.existsSync(created[1])).toBe(false)
    expect(fs.readdirSync(fakeTmp).filter(n => n.startsWith('aimaestro-extract-'))).toEqual([])
  })

  it('removes the extraction directory on the missing-manifest early 400 return', async () => {
    const created = trackMkdtemp()
    const { importAgent } = await import('@/services/agents-transfer-service')
    const result = await importAgent(buildZip('other.txt', Buffer.from('y')))

    expect(result.status).toBe(400)
    expect(result.error).toContain('missing manifest.json')
    // positive control: the extraction dir really was created under the fake temp root
    const extractDirs = created.filter(d => path.basename(d).startsWith('aimaestro-extract-'))
    expect(extractDirs).toHaveLength(1)
    expect(path.dirname(extractDirs[0])).toBe(fakeTmp)
    expect(fs.existsSync(extractDirs[0])).toBe(false)
    expect(fs.readdirSync(fakeTmp).filter(n => n.startsWith('aimaestro-extract-'))).toEqual([])
  })

  it('keeps the early 400 result when the extraction dir cannot be removed (EPERM is logged, not thrown)', async () => {
    const realRmSync = fs.rmSync.bind(fs)
    const rmSpy = vi.spyOn(fs, 'rmSync').mockImplementation(((p: fs.PathLike, ...rest: unknown[]) => {
      if (String(p).includes('aimaestro-extract-')) {
        throw Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' })
      }
      return (realRmSync as (p: fs.PathLike, ...r: unknown[]) => void)(p, ...rest)
    }) as typeof fs.rmSync)
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const { importAgent } = await import('@/services/agents-transfer-service')
    const result = await importAgent(buildZip('other.txt', Buffer.from('y')))

    expect(result.status).toBe(400)
    expect(result.error).toContain('missing manifest.json')
    // positive control: the removal really was attempted on the extraction dir and really threw
    expect(rmSpy.mock.calls.some(([p]) => String(p).includes('aimaestro-extract-'))).toBe(true)
    expect(errSpy).toHaveBeenCalledWith('[import] could not remove extraction dir:', 'EPERM')
  })

  it('stops extracting after an in-loop write error and leaves no aimaestro-import- entry', async () => {
    const created = trackMkdtemp()
    const realCreateWriteStream = fs.createWriteStream.bind(fs)
    const spy = vi.spyOn(fs, 'createWriteStream').mockImplementation(((p: fs.PathLike, ...rest: unknown[]) => {
      if (spy.mock.calls.length === 1) {
        // First entry: a stream whose write fails, then closes (autoDestroy) like a real failing stream.
        return new Writable({ write(_c, _e, cb) { cb(new Error('boom')) } })
      }
      return (realCreateWriteStream as (p: fs.PathLike, ...r: unknown[]) => fs.WriteStream)(p, ...rest)
    }) as unknown as typeof fs.createWriteStream)

    const { importAgent } = await import('@/services/agents-transfer-service')
    const zip = buildZipMulti([
      { name: 'first.txt', content: Buffer.from('a') },
      { name: 'second.txt', content: Buffer.from('b') },
    ])
    const result = await importAgent(zip)
    // Give a (buggy) in-flight 'close' -> readEntry() time to extract the second entry.
    await new Promise(r => setTimeout(r, 100))

    expect(result.status).toBe(500)
    expect((result.data as { success: boolean }).success).toBe(false)
    expect(created).toHaveLength(2)
    expect(path.dirname(created[1])).toBe(fakeTmp)
    // The second entry was never opened for writing after the failure.
    expect(spy).toHaveBeenCalledTimes(1)
    expect(fs.readdirSync(fakeTmp).filter(n => n.startsWith('aimaestro-import-') || n.startsWith('aimaestro-extract-'))).toEqual([])
  })
})
