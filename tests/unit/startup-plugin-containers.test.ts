import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ensureLocalPluginContainers } from '@/lib/startup-marketplaces.mjs'

describe('ensureLocalPluginContainers — a host with no ~/agents gets it back at boot', () => {
  let home: string
  beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'aim-containers-')) })
  afterEach(() => { rmSync(home, { recursive: true, force: true }) })

  it('creates ~/agents and the manifests Claude registers, from an empty home', () => {
    const created = ensureLocalPluginContainers(home)
    expect(created).toHaveLength(14) // 2 Claude + 3 containers x 4 other clients
    for (const [dir, name] of [
      ['role-plugins', 'ai-maestro-local-roles-marketplace'],
      ['custom-plugins', 'ai-maestro-local-custom-marketplace'],
    ]) {
      const m = JSON.parse(readFileSync(join(home, 'agents', dir, '.claude-plugin', 'marketplace.json'), 'utf-8'))
      expect(m).toMatchObject({ name, plugins: [] })
    }
    // R20.25: no local Claude marketplace for the core plugin
    expect(existsSync(join(home, 'agents', 'core-plugins', '.claude-plugin'))).toBe(false)
    expect(existsSync(join(home, 'agents', 'core-plugins', 'codex-core-marketplace', 'marketplace.json'))).toBe(true)
  })

  it('leaves an existing manifest untouched', () => {
    const file = join(home, 'agents', 'role-plugins', '.claude-plugin', 'marketplace.json')
    mkdirSync(join(file, '..'), { recursive: true })
    const mine = '{"name":"ai-maestro-local-roles-marketplace","plugins":[{"name":"kept"}]}'
    writeFileSync(file, mine)
    expect(ensureLocalPluginContainers(home)).not.toContain(join('role-plugins', '.claude-plugin', 'marketplace.json'))
    expect(readFileSync(file, 'utf-8')).toBe(mine)
  })

  it('creates nothing on the second run', () => {
    ensureLocalPluginContainers(home)
    expect(ensureLocalPluginContainers(home)).toEqual([])
  })
})
