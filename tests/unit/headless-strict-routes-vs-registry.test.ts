import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { DELEGATED_STRICT_ROUTES } from '../../services/headless-router'
import { STRICT_AGENT_RULES, SYSTEM_OWNER_ONLY_STRICT, AGENT_POLICY_PENDING } from '../../lib/sudo-guard'

/**
 * TRDD-HUSKG52P — DELEGATED_STRICT_ROUTES (headless) lists strict routes served by delegating to the full-mode twin
 * (headless-router.ts "TRDD-BZW1QAZ5" comment). Every entry must be a strict route in the canonical source.
 * Canonical = security-registry.json; lib/sudo-guard.ts is checked against it by assertStrictRoutesDeclared.
 * Normalised: registry keys are `METHOD_/path`, the router/guard keys are `METHOD /path` (first `_` after the method → space,
 * the same replace lib/sudo-guard.ts readStrictRouteKeys applies). Path templates (`[id]`) are not normalised: the cemetery
 * entry is a literal path with no template.
 */
const registry = JSON.parse(readFileSync(path.join(process.cwd(), 'security-registry.json'), 'utf8')) as { entries: Record<string, string> }
const registryStrict = Object.entries(registry.entries).filter(([, v]) => v === 'strict').map(([k]) => k.replace(/^([A-Z]+)_/, '$1 '))
const guardKeys = [...SYSTEM_OWNER_ONLY_STRICT, ...AGENT_POLICY_PENDING, ...Object.keys(STRICT_AGENT_RULES)]
const delegated = Object.keys(DELEGATED_STRICT_ROUTES)

describe('TRDD-HUSKG52P — headless DELEGATED_STRICT_ROUTES vs the canonical strict-route set', () => {
  it('POSITIVE CONTROL — the canonical set is non-empty and the guard tables cover exactly the registry', () => {
    /** Guards against a comparison that passes by reading nothing */
    expect(registryStrict.length).toBe(Object.values(registry.entries).filter((v) => v === 'strict').length)
    expect(registryStrict.length).toBeGreaterThan(40)
    expect(new Set(guardKeys)).toEqual(new Set(registryStrict))
  })
  it('POSITIVE CONTROL — the delegated list is non-empty', () => {
    /** An empty list would make the subset check vacuous */
    expect(delegated.length).toBeGreaterThan(0)
  })
  it('every DELEGATED_STRICT_ROUTES entry is a strict route in security-registry.json', () => {
    /** No stale or misspelled entry */
    const stale = delegated.filter((k) => !registryStrict.includes(k))
    expect(stale).toEqual([])
  })
  it('every DELEGATED_STRICT_ROUTES entry is declared in the lib/sudo-guard.ts tables', () => {
    /** The agent-policy side agrees too */
    const undeclared = delegated.filter((k) => !guardKeys.includes(k))
    expect(undeclared).toEqual([])
  })
})
