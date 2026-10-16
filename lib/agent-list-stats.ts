// P5RB1L01 — the sidebar "online/total" count must agree with the status each agent is LISTED with.
// A tmux session whose pane is a bare shell (client exited) is listed `idle`; counting it online
// (the old `session.status === 'online'` test) made the counter disagree with the list. "Online"
// means the client is running (status `active`). One definition for the stats counter, imported by
// the server listing and the client hook. Keep this module free of server imports.
// The switch is exhaustive over AgentStatus: adding a member fails tsc here until it is classified.
// That guard is compile-time only. An unknown value arriving at runtime (e.g. from a peer host on
// another version) still counts as neither online nor offline. It is not thrown: on the server a
// throw would fail the whole listing (listAgents returns 500 from its catch); the client hook's
// handling of a throw was not checked.

import type { AgentStatus } from '@/types/agent'

export function countAgentListStats(
  agents: ReadonlyArray<{ status?: AgentStatus }>
): { online: number; offline: number } {
  let online = 0
  let offline = 0
  for (const agent of agents) {
    switch (agent.status) {
      case 'active':
        online++
        break
      case 'offline':
        offline++
        break
      // idle = session exists but the client exited; deleted = not live; undefined = unknown.
      case 'idle':
      case 'deleted':
      case undefined:
        break
      default: {
        // Exhaustiveness: a new AgentStatus member fails tsc here until it is classified above.
        const unhandled: never = agent.status
        void unhandled
      }
    }
  }
  return { online, offline }
}
