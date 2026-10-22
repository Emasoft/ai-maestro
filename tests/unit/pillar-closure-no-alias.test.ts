import { describe, it, expect } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'url'
import { spawnSync } from 'child_process'
import { buildSync } from 'esbuild'

// WHY: scripts/{trddgrep,prrdgrep,specgrep}.mjs run under tsx from ANY cwd, where the repo's '@/' tsconfig paths do not
// resolve ('Cannot find module @/...'). Every module reachable from those entry points must use relative imports.
// The closure and every import specifier come from esbuild's own parse (metafile), not from regexes over source text, so
// comments, strings and template literals cannot fool it. BLIND SPOT: a module reached ONLY through a non-literal dynamic
// import (import(someVariable) or a template with substitutions) is invisible to esbuild and therefore to this guard;
// the smoke test below covers what actually loads at startup.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const ENTRIES = ['trddgrep', 'prrdgrep', 'specgrep'] as const
// Sentinels prove the walk reached the real closure; floors sit just under the measured sizes (trddgrep 59, others 17).
const SENTINELS: Record<(typeof ENTRIES)[number], string[]> = {
  trddgrep: ['lib/pillar/kinds.ts', 'lib/pillar/index-db.ts'],
  prrdgrep: ['lib/pillar/kinds.ts', 'lib/pillar/cli.ts'],
  specgrep: ['lib/pillar/kinds.ts', 'lib/pillar/cli.ts'],
}
const FLOOR = { trddgrep: 55, prrdgrep: 15, specgrep: 15 }

function metafileOf(entryFile: string, tsconfigRaw?: string) {
  return buildSync({
entryPoints: [entryFile],
    tsconfigRaw,
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    logLevel: 'silent',
  }).metafile
}

// esbuild reports `original` (the specifier as written) whenever it rewrote an import via tsconfig paths.
function aliasOffenders(inputs: ReturnType<typeof metafileOf>['inputs']): string[] {
  const offenders: string[] = []
  for (const [f, info] of Object.entries(inputs)) {
    for (const imp of info.imports) {
      const original = (imp as { original?: string }).original
      if (original?.startsWith('@/') || imp.path.startsWith('@/')) offenders.push(`${f} -> ${original ?? imp.path}`)
    }
  }
  return offenders
}

// POSITIVE CONTROL: esbuild is only a transitive dependency; if a version stopped recording the specifier, the guard
// above would pass vacuously. A known '@/' import must be reported exactly once.
describe('alias detection positive control', () => {
  it("reports exactly one offender for a fixture importing '@/lib/kinds' via a paths map", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-alias-ctl-'))
    try {
      const entry = path.join(tmp, 'entry.ts')
// A tsconfig paths map makes esbuild REWRITE '@/lib/kinds' to the real file, so imp.path no longer starts with '@/'
      // and only `original` still carries the specifier: that is the field the guard must read.
      fs.mkdirSync(path.join(tmp, 'lib'))
      fs.writeFileSync(path.join(tmp, 'lib', 'kinds.ts'), 'export default 1\n')
      fs.writeFileSync(entry, "import x from '@/lib/kinds'\nexport default x\n")
const tsconfigRaw = JSON.stringify({ compilerOptions: { baseUrl: tmp, paths: { '@/*': ['./*'] } } })
      expect(aliasOffenders(metafileOf(entry, tsconfigRaw).inputs)).toHaveLength(1)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('pillar CLI import closure carries no @/ alias', () => {
  for (const entry of ENTRIES) {
    it(`${entry}: no module reachable from the entry point imports through '@/'`, () => {
      const inputs = metafileOf(path.join(REPO, 'scripts', `${entry}.mjs`)).inputs
      const files = Object.keys(inputs)
      expect(files.length).toBeGreaterThanOrEqual(FLOOR[entry])
      for (const s of SENTINELS[entry]) expect(files).toContain(s)
      expect(aliasOffenders(inputs)).toEqual([])
    })
  }
})

describe('pillar CLIs start from a cwd outside the repo', () => {
  const tsxEntry = path.join(REPO, 'node_modules', 'tsx', 'dist', 'loader.mjs')
  const VERBS: Record<(typeof ENTRIES)[number], string> = { trddgrep: 'help', prrdgrep: 'env', specgrep: 'env' }
  for (const entry of ENTRIES) {
    it(`${entry} ${VERBS[entry]}: exits 0 with no module-resolution error`, () => {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-smoke-'))
      try {
        expect(path.relative(REPO, tmp).startsWith('..')).toBe(true)
        const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1', HOME: tmp, AIM_PILLAR_INDEX_DIR: tmp }
        delete env.TSX_TSCONFIG_PATH // A developer's TSX_TSCONFIG_PATH would silently restore the old '@/' alias workaround.
        const r = spawnSync(process.execPath, ['--import', `file://${tsxEntry}`, path.join(REPO, 'scripts', `${entry}.mjs`), VERBS[entry]], {
          cwd: tmp,
          encoding: 'utf-8',
          env,
        })
        expect(r.stderr ?? '').not.toContain('Cannot find module')
        expect(r.status).toBe(0)
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true })
      }
    })
  }
})
