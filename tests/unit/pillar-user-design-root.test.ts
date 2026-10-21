/**
 * Tests for the USER-scope design-root resolver (TRDD-7KY62GNB, plan Step 2.4).
 * Every test passes a temp fake home explicitly; the real home directory is never touched.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { userDesignRoot } from '@/lib/pillar/user-design-root'
import { collisionRoots } from '@/lib/trdd-create'

const JANITOR_DESIGN_SEGMENTS = ['.claude', 'plugins', 'data', 'ai-maestro-janitor-ai-maestro-plugins', 'design']

let tmp: string
let home: string
let savedEnv: string | undefined

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'userdesignroot-'))
  home = path.join(tmp, 'home')
  fs.mkdirSync(home)
  savedEnv = process.env.PILLARS_USER_DESIGN_DIR
})

afterEach(() => {
  if (savedEnv === undefined) delete process.env.PILLARS_USER_DESIGN_DIR
  else process.env.PILLARS_USER_DESIGN_DIR = savedEnv
  fs.rmSync(tmp, { recursive: true, force: true })
})

function makeJanitorDesign(): string {
  const dir = path.join(home, ...JANITOR_DESIGN_SEGMENTS)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

describe('userDesignRoot', () => {
  // The env var is an explicit override and wins over the janitor directory.
  it('PILLARS_USER_DESIGN_DIR wins even when the janitor design dir exists', () => {
    makeJanitorDesign()
    const envDir = path.join(tmp, 'explicit')
    expect(userDesignRoot({ PILLARS_USER_DESIGN_DIR: envDir }, home)).toBe(path.resolve(envDir))
  })

  // An empty override is treated as unset, so the janitor directory is used.
  it('an empty PILLARS_USER_DESIGN_DIR is ignored and the janitor dir is used', () => {
    const janitor = makeJanitorDesign()
    expect(userDesignRoot({ PILLARS_USER_DESIGN_DIR: '' }, home)).toBe(janitor)
  })

  // Existing USER cards stay reachable through the janitor directory.
  it('with no env var and the janitor design dir present, returns the janitor design dir', () => {
    const janitor = makeJanitorDesign()
    expect(userDesignRoot({}, home)).toBe(janitor)
  })

  // A host without the janitor gets the janitor-independent default, and nothing is created.
  it('with no env var and no janitor dir, returns 3-pillars/design and creates no directory', () => {
    const expected = path.join(home, '.claude', '3-pillars', 'design')
    expect(userDesignRoot({}, home)).toBe(expected)
    expect(fs.existsSync(expected)).toBe(false)
    expect(fs.existsSync(path.join(home, '.claude'))).toBe(false)
  })
})

describe('collisionRoots', () => {
  // The collision scan must include the env-var USER root when it exists.
  it('collisionRoots includes the PILLARS_USER_DESIGN_DIR root when it exists', () => {
    const projectDesign = path.join(tmp, 'project', 'design')
    fs.mkdirSync(projectDesign, { recursive: true })
    const envDir = path.join(tmp, 'user-design')
    fs.mkdirSync(envDir)
    process.env.PILLARS_USER_DESIGN_DIR = envDir
    expect(collisionRoots(projectDesign)).toContain(path.resolve(envDir))
  })
})
