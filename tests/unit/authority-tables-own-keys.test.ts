/**
 * Own-key lookups on the authority tables (TRDD-6KD79BQD).
 * A prototype key (constructor, toString, __proto__) passes `in` and a bare
 * bracket lookup on a plain object, so each table lookup must test own keys.
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/team-registry', () => ({ loadTeams: () => [] }))
import { isValidRole, isValidNode, getEdgeType, getAllowedRecipients } from '@/lib/communication-graph'
import { authorize } from '@/lib/authorization'

const PROTO_KEYS = ['constructor', 'toString', '__proto__', 'hasOwnProperty']
const agent = (title: string) => ({ agentId: '55555555-5555-4555-8555-555555555555', governanceTitle: title })

describe('communication graph routing helpers reject prototype senders', () => {
  it.each(PROTO_KEYS)('getEdgeType(%s, manager) denies without throwing', (k) => {
    expect(getEdgeType(k as never, 'manager')).toBe('deny')
  })
  it.each(PROTO_KEYS)('getAllowedRecipients(%s) is empty without throwing', (k) => {
    expect(getAllowedRecipients(k as never)).toEqual([])
  })
  it.each([
    ['human', 'manager', 'allow'],
    ['manager', 'human', 'allow'],
    ['member', 'human', 'reply-only'],
  ] as const)('positive control: %s to %s is %s', (sender, recipient, edge) => {
    expect(getEdgeType(sender, recipient)).toBe(edge)
  })
  it('positive control: manager recipients retain their order', () => {
    expect(getAllowedRecipients('manager')).toEqual(['manager', 'chief-of-staff', 'autonomous', 'maintainer'])
  })
  it('positive control: assistant has no static recipients', () => {
    expect(getAllowedRecipients('assistant')).toEqual([])
  })
})
describe('communication graph validity checks reject prototype keys', () => {
  it.each(PROTO_KEYS)('isValidRole(%s) is false', (k) => {
    expect(isValidRole(k)).toBe(false)
  })
  it.each(PROTO_KEYS)('isValidNode(%s) is false', (k) => {
    expect(isValidNode(k)).toBe(false)
  })
  it('positive control: manager is a valid role and node', () => {
    expect(isValidRole('manager')).toBe(true)
    expect(isValidNode('manager')).toBe(true)
  })
})

describe('manage-trdd authority lookups reject prototype keys', () => {
  it('positive control: a manager caller may approve a manager-tier card', () => {
    expect(authorize(agent('manager'), 'manage-trdd', undefined, { verb: 'approve', minApproval: 'manager' }).allowed).toBe(true)
  })

  it.each(PROTO_KEYS)('a caller whose title is %s has no approval authority', (k) => {
    const res = authorize(agent(k), 'manage-trdd', undefined, { verb: 'approve', minApproval: 'manager' })
    expect(res.allowed).toBe(false)
    expect(res.reason).toMatch(/cannot approve a TRDD requiring manager approval/i)
  })

  it.each(PROTO_KEYS)('a card whose minApproval is %s is treated as manager-level', (k) => {
    // positive control above: an orchestrator may approve an orchestrator-tier card
    expect(authorize(agent('orchestrator'), 'manage-trdd', undefined, { verb: 'approve', minApproval: 'orchestrator' }).allowed).toBe(true)
    const res = authorize(agent('orchestrator'), 'manage-trdd', undefined, {
      verb: 'approve',
      minApproval: k as never,
    })
    expect(res.allowed).toBe(false)
    expect(res.reason).toMatch(new RegExp('cannot approve a TRDD requiring ' + k, 'i'))
  })
})
