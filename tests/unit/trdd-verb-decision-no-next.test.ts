/**
 * lib/trdd-verb-decision.ts must bundle WITHOUT next/server: the `trddgrep archive` CLI loads
 * it in an esbuild ESM bundle, where next's compiled ua-parser-js dies on `__dirname`.
 * lib/trdd-authz.ts (which imports NextResponse) is the positive control.
 */
import { describe, it, expect } from 'vitest'
import { buildSync } from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

function bundledInputs(entry: string): string[] {
  const res = buildSync({
    entryPoints: [path.join(REPO, entry)],
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    platform: 'node',
    external: ['better-sqlite3'],
    logLevel: 'silent',
  })
  return Object.keys(res.metafile.inputs)
}

describe('trdd-verb-decision bundle', () => {
  it('pulls in nothing from node_modules/next/', () => {
    const inputs = bundledInputs('lib/trdd-verb-decision.ts')
    expect(inputs.some((p) => p.endsWith('lib/trdd-verb-decision.ts'))).toBe(true)
    expect(inputs.filter((p) => /node_modules\/(@next\/|next\/)/.test(p))).toEqual([])
  })

  it('positive control: trdd-authz.ts DOES pull in node_modules/next/', () => {
    const inputs = bundledInputs('lib/trdd-authz.ts')
    expect(inputs.some((p) => /node_modules\/(@next\/|next\/)/.test(p))).toBe(true)
  })
})
