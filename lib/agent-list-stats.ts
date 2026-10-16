// P5RB1L01 — the sidebar "online/total" count must agree with the status each agent is LISTED with.
// A tmux session whose pane is a bare shell (client exited) is listed `idle`; counting it online
// (the old `session.status === 'online'` test) made the counter disagree with the list. "Online" means
// the client is running (status `active`). One definition, imported by the server listing and
// the client hook, so the two cannot drift apart again. Keep this module free of server imports.
// Typing against AgentStatus makes a misspelled or newly added status value a compile-time question
// instead of silently counting as neither online nor offline.

import type { AgentStatus } from '@/types/agent'
export function countAgentListStats(
  agents: ReadonlyArray<{ status?: AgentStatus }>
): { online: number; offline: number } {
  let online = 0
  let offline = 0
  for (const agent of agents) {
    if (agent.status === 'active') online++
    else if (agent.status === 'offline') offline++
  }
  return { online, offline }
}
