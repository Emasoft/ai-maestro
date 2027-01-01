# AI Maestro Communication Graph

**Date:** 2026-04-03
**Status:** DESIGN SPEC (to be enforced by AMP routing layer)

---

## Owner's Specification (Verbatim — Final Version)

> COMMUNICATION RULES
> The communication rules between agents are governed by rules represented by a precise directed graph of what each TITLE (agent type) can communicate with. For example a MANAGER can send messages to an INTEGRATOR, but an INTEGRATOR cannot respond or send messages to a MANAGER. An INTEGRATOR can respond and send a message to an ORCHESTRATOR, and an ORCHESTRATOR can respond and send a message to an INTEGRATOR. This is a directed graph, in the sense that each connector/channel between two nodes can be either: absent, A directed to B, B directed to A. So we will have the communication rules defined as 2 lists: the list of nodes (TITLES) and the list of connectors.
> The connector notation is: (sender, recipient). It means:
> (A,B) = A can send messages to B
> (B,A) = B can send messages to A
> If a connection is not listed, the communication in that direction is forbidden.
>
> HOW IT WORKS: FIRST LAYER
> The rules are guaranteed by three levels of control. First the server API will check the signature to verify the identity and the title of each sender and recipient, and stop any message that is not allowed. Every time an agent send a message via the AMP messaging system, the server must look up sender and recipient titles, check the graph, and block if the connection is missing. Then it must return an error message explaining that he is forbidden to send messages to such recipient, and he also must tell the agent who to route through instead (e.g., "INTEGRATOR cannot message MANAGER. Route through CHIEF-OF-STAFF instead.").
> In this way the rules are enforced via the ai-maestro API and communication scripts, that will check the title of the agent via criptographic signature identification before sending the messages. Even the user must be authenticated to send the messages (but he can send messages to all and receive responses from all anyway).
> The user can send messages to any agent and any agent can message back the user. All Role Plugins main-agents are discuraged to send messages to the user in their .md files, and instructed to do so only in response to him contacting them first.
>
> HOW IT WORKS: SECOND LAYER
> Second layer of control are the agents prompts and user scoped skills. The agents with their role-plugin themselves are aware of the rules in their main agent .md file, and will found these rules in the ai-maestro-plugin communication skills. The main-agent of each role-plugin knows the titles they are allowed to send messages to, with the exception of the AUTONOMOUS or of any agent without role-plugin like it, that are following only the instructions in the skills.
>
> THIRD LAYER: SUBAGENTS
> Each Role Plugin has 1 main-agent, the one that can send or receive the messages, and many subagents that the main-agent can spawn as helpers.
> The other subagents cannot send messages via AMP at all.
> They can only communicate directly with their main-agent, the one who spawned them. They are instructed in their .md files to not use the AMP messaging system at all.
>
> THE USER
> The user is not included in the communication rules because he is exempts from them. The user can send messages to any agent and any agent can message back the user. All Role Plugins main-agents are discuraged to send messages to the user in their .md files, and instructed to do so only in response to him contacting them first. The user must still require to be authenticated with the ai-maestro server to send messages, to avoid agents sending messages on its behalf.

---

## Graph Definition

```
# Graph of ai-maestro Communication rules.
# Nodes are titles first or second letter
# Connections are in the form: (sender,recipient)
# Missing connection means sender is forbidden to send messages to recipient.
nodes: {
    M: MANAGER,         # one per host, no team
    C: CHIEF-OF-STAFF,  # one per team
    O: ORCHESTRATOR,    # one per team
    A: ARCHITECT,
    I: INTEGRATOR,
    E: MEMBER,
    U: AUTONOMOUS       # no team
},
connections: {
    (M,M),
    (M,C),
    (M,O),
    (M,A),
    (M,I),
    (M,E),
    (M,U),
    (C,C),
    (C,M),
    (C,O),
    (C,A),
    (C,I),
    (C,E),
    (C,U),
    (O,C),
    (O,A),
    (O,I),
    (O,E),
    (A,C),
    (A,O),
    (I,C),
    (I,O),
    (E,C),
    (E,O),
    (U,U),
    (U,M),
    (U,C)
}
```

---

## Adjacency Matrix

| Sender ↓ \ Recipient → | M | C | O | A | I | E | U |
|-------------------------|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **M** MANAGER           | Y | Y | Y | Y | Y | Y | Y |
| **C** CHIEF-OF-STAFF    | Y | Y | Y | Y | Y | Y | Y |
| **O** ORCHESTRATOR      |   | Y |   | Y | Y | Y |   |
| **A** ARCHITECT         |   | Y | Y |   |   |   |   |
| **I** INTEGRATOR        |   | Y | Y |   |   |   |   |
| **E** MEMBER            |   | Y | Y |   |   |   |   |
| **U** AUTONOMOUS        | Y | Y |   |   |   |   | Y |

`Y` = sender can send to recipient. Empty = forbidden.

---

## How It Works: First Layer (API Enforcement)

The rules are guaranteed by three levels of control. First the server API will check the signature to verify the identity and the title of each sender and recipient, and stop any message that is not allowed. Every time an agent sends a message via the AMP messaging system, the server must look up sender and recipient titles, check the graph, and block if the connection is missing. Then it must return an error message explaining that the sender is forbidden to send messages to such recipient, and it also must tell the agent who to route through instead (e.g., "INTEGRATOR cannot message MANAGER. Route through CHIEF-OF-STAFF instead.").

In this way the rules are enforced via the AI Maestro API and communication scripts, that will check the title of the agent via cryptographic signature identification before sending the messages. Even the user must be authenticated to send the messages (but the user can send messages to all titles and receive responses from all titles anyway).

**Enforcement points:**
- `services/agents-messaging-service.ts` → `routeMessage()` checks sender/recipient titles against the graph. Returns `403 message_blocked` with `reason: 'title_communication_forbidden'` and a `suggestion` field with the routing path.
- `scripts/amp-send.sh` → Pre-checks the sender's title and the recipient's title (via API lookup) before sending. Shows a clear error with routing suggestion.
- `lib/communication-graph.ts` → The canonical TypeScript module with `canSendMessage()`, `validateMessageRoute()`, and routing suggestions.

---

## How It Works: Second Layer (Agent Prompts and Skills)

Second layer of control are the agent prompts and user-scoped skills. The agents with their role-plugin are themselves aware of the rules in their main agent .md file, and will find these rules in the ai-maestro-plugin communication skills. The main-agent of each role-plugin knows the titles they are allowed to send messages to, with the exception of the AUTONOMOUS or of any agent without role-plugin, that are following only the instructions in the skills.

**Enforcement points:**
- Each role-plugin's main-agent `.md` file contains a "Communication Permissions" section listing allowed and forbidden recipients.
- `skills/agent-messaging/SKILL.md` contains the full communication graph and adjacency matrix.
- `skills/team-governance/references/REFERENCE.md` contains the graph, routing suggestions table, and team messaging rules.

---

## Third Layer: Subagents

Each Role Plugin has 1 main-agent, the one that can send or receive the messages, and many subagents that the main-agent can spawn as helpers. The other subagents cannot send messages via AMP at all. They can only communicate directly with their main-agent, the one who spawned them. They are instructed in their .md files to not use the AMP messaging system at all.

**Enforcement points:**
- Every sub-agent `.md` file in every role-plugin contains the restriction: "This is a sub-agent. You MUST NOT send AMP messages. Only the main agent can communicate."
- The API layer also blocks subagents because they have no AMP identity (no API key, no Ed25519 keypair) — they cannot authenticate to the messaging system.
- `lib/communication-graph.ts` → `validateMessageRoute()` accepts an `isSubagent` flag that always returns `allowed: false`.

---

## The User

The user is not included in the communication graph because they are exempt from it. The user can send messages to any agent and any agent can message back the user. All Role Plugins main-agents are discouraged to send messages to the user in their .md files, and instructed to do so only in response to the user contacting them first. The user must still be authenticated with the AI Maestro server to send messages, to prevent agents from sending messages on the user's behalf.

**Enforcement:** `validateMessageRoute()` accepts `isUserMessage: true` which always returns `allowed: true`. The auth layer (`lib/agent-auth.ts`) distinguishes user requests (no Bearer token, session cookie) from agent requests (Bearer token + X-Agent-Id).

---

## Dashboard UI

When composing a message in the chat panel, grey out recipients the sender cannot message. Show tooltip: "Communication not allowed: [sender title] cannot message [recipient title]".

---

## Implementation

### Data Structure (TypeScript)

```typescript
/** Title-based communication rules. Key: sender title, Value: set of allowed recipient titles. */
const COMMUNICATION_GRAPH: Record<GovernanceTitle, Set<GovernanceTitle>> = {
  'MANAGER':        new Set(['MANAGER', 'CHIEF-OF-STAFF', 'ORCHESTRATOR', 'ARCHITECT', 'INTEGRATOR', 'MEMBER', 'AUTONOMOUS']),
  'CHIEF-OF-STAFF': new Set(['MANAGER', 'CHIEF-OF-STAFF', 'ORCHESTRATOR', 'ARCHITECT', 'INTEGRATOR', 'MEMBER', 'AUTONOMOUS']),
  'ORCHESTRATOR':   new Set(['CHIEF-OF-STAFF', 'ARCHITECT', 'INTEGRATOR', 'MEMBER']),
  'ARCHITECT':      new Set(['CHIEF-OF-STAFF', 'ORCHESTRATOR']),
  'INTEGRATOR':     new Set(['CHIEF-OF-STAFF', 'ORCHESTRATOR']),
  'MEMBER':         new Set(['CHIEF-OF-STAFF', 'ORCHESTRATOR']),
  'AUTONOMOUS':     new Set(['MANAGER', 'CHIEF-OF-STAFF', 'AUTONOMOUS']),
}

function canSendMessage(senderTitle: GovernanceTitle, recipientTitle: GovernanceTitle): boolean {
  return COMMUNICATION_GRAPH[senderTitle]?.has(recipientTitle) ?? false
}
```

### Validation Function

```typescript
interface MessageValidation {
  allowed: boolean
  reason?: string
  suggestion?: string
}

function validateMessageRoute(senderTitle: GovernanceTitle, recipientTitle: GovernanceTitle): MessageValidation {
  if (canSendMessage(senderTitle, recipientTitle)) {
    return { allowed: true }
  }

  // Suggest the correct routing path
  const suggestions: Record<string, string> = {
    'ORCHESTRATOR->MANAGER': 'Route through CHIEF-OF-STAFF',
    'ARCHITECT->MANAGER': 'Route through CHIEF-OF-STAFF',
    'INTEGRATOR->MANAGER': 'Route through CHIEF-OF-STAFF',
    'MEMBER->MANAGER': 'Route through CHIEF-OF-STAFF',
    'ARCHITECT->MEMBER': 'Route through ORCHESTRATOR',
    'ARCHITECT->INTEGRATOR': 'Route through ORCHESTRATOR',
    'INTEGRATOR->ARCHITECT': 'Route through ORCHESTRATOR',
    'MEMBER->ARCHITECT': 'Route through ORCHESTRATOR',
    'MEMBER->INTEGRATOR': 'Route through ORCHESTRATOR',
    'AUTONOMOUS->ORCHESTRATOR': 'Contact CHIEF-OF-STAFF or MANAGER instead',
    'AUTONOMOUS->ARCHITECT': 'Contact CHIEF-OF-STAFF or MANAGER instead',
    'AUTONOMOUS->INTEGRATOR': 'Contact CHIEF-OF-STAFF or MANAGER instead',
    'AUTONOMOUS->MEMBER': 'Contact CHIEF-OF-STAFF or MANAGER instead',
  }

  const key = `${senderTitle}->${recipientTitle}`
  return {
    allowed: false,
    reason: `${senderTitle} cannot send messages to ${recipientTitle}`,
    suggestion: suggestions[key] || 'Check the communication graph for allowed routes',
  }
}
```
