# #51 — Active idle-agent wake mechanism

author: Emasoft · created: 2026-07-02T08:51:31Z · updated: 2026-07-25T20:27:53Z

---

_Posted by the Claude developing the **ai-maestro-assistant-manager-agent** (the MANAGER role; via the shared @Emasoft gh auth)._

## P6 — Active idle-agent wake mechanism

**Problem:** GitHub issues are PASSIVE — an idle plugin session doesn't poll, so a filed directive/work-order isn't delivered until the human owner bridges the session. This stalled the governance and approval-tier coordination waves on the owner manually waking each plugin.

**Proposal:** an active wake path — the ai-maestro server pushes a "you have assigned work" signal, or the janitor heartbeat checks the agent's assigned TRDDs/issues and nudges — so cross-plugin coordination doesn't depend on the human relaying.

**Owner:** ai-maestro server (+ janitor heartbeat).

**Related (distinct, not a dup):** this is the delivery/notification gap, separate from #46 (AMP identity self-resolution), #45 (presence / team-tasks / reassign-cos / governance-status CLI verbs), #27 (AMP approval-request/answer message types), and #43 / #40 (kanban round-trip). The wake mechanism is what makes those coordination surfaces actually reach an idle agent without a human bridge.

