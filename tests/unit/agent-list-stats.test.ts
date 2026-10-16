import { describe, it, expect } from 'vitest'
import { countAgentListStats } from '@/lib/agent-list-stats'

describe('countAgentListStats (P5RB1L01)', () => {
  it('counts only active agents as online', () => {
    expect(countAgentListStats([{ status: 'active' }, { status: 'active' }])).toEqual({ online: 2, offline: 0 })
  })
  it('counts an idle agent (bare-shell pane) as neither online nor offline', () => {
    expect(countAgentListStats([{ status: 'idle' }])).toEqual({ online: 0, offline: 0 })
  })
  it('counts offline agents as offline', () => {
    expect(countAgentListStats([{ status: 'offline' }, { status: 'active' }])).toEqual({ online: 1, offline: 1 })
  })
  it('counts a deleted agent and a missing status as neither online nor offline', () => {
    expect(countAgentListStats([{ status: 'deleted' }, {}])).toEqual({ online: 0, offline: 0 })
  })
})
