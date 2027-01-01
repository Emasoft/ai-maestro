# AI Maestro — Communication Graph (S->R notation)

Formatting:

- `S -> R` = sender S can send to recipient R.
- `S -x R` = sender S is forbidden from sending to recipient R.
- `S 1> R` = sender S can only send 1 reply to recipient R if S previously received a message from R. Otherwise forbidden.

## Nodes

```
TITLES (titles are bestowed by MANAGER or HUMAN)

# Agent Titles outside of teams:
H : HUMAN (human user)
M : MANAGER
T : MAINTAINER
A : AUTONOMOUS

# Agent Titles inside a team:
C : CHIEF-OF-STAFF (mandatory 1 per team)
O : ORCHESTRATOR
R : ARCHITECT
I : INTEGRATOR
E : MEMBER (default for new agents assigned to a team)
```

## Edges

Grouped by sender. Every sender lists all 9 possible recipients so the graph is complete (no implicit allow/deny — every pair is stated).

### M — MANAGER (full graph access)

```
M -> H
M -> M
M -> C
M -> O
M -> R
M -> I
M -> E
M -> T
M -> A
```

### C — CHIEF-OF-STAFF (team messaging gateway)

```
C 1> H
C -> M
C -> C
C -> O
C -> R
C -> I
C -> E
C -x T
C -x A
```

### O — ORCHESTRATOR (team-internal router)

```
O 1> H
O -x M
O -> C
O -x O
O -> R
O -> I
O -> E
O -x T
O -x A
```

### R — ARCHITECT (team-internal role)

```
R 1> H
R -x M
R -> C
R -> O
R -x R
R -x I
R -x E
R -x T
R -x A
```

### I — INTEGRATOR (team-internal role)

```
I 1> H
I -x M
I -> C
I -> O
I -x R
I -x I
I -x E
I -x T
I -x A
```

### E — MEMBER (team-internal role)

```
E 1> H
E -x M
E -> C
E -> O
E -x R
E -x I
E -x E
E -x T
E -x A
```

### T — MAINTAINER (repo-scope, governance upward only)

```
T -> H
T -> M
T -x C
T -x O
T -x R
T -x I
T -x E
T -x T
T -x A
```

### A — AUTONOMOUS (governance upward + peer AUTONOMOUS)

```
A -> H
A -> M
A -x C
A -x O
A -x R
A -x I
A -x E
A -x T
A -> A
```

### H — HUMAN USER

H has a special privilege: if H sends a message to an agent, even if the agent cannot freely initiate messages to H, the agent is bestowed with the permission to write exactly ONE reply to answer H. The reply must be to the same user that sent the inbound message.

```
H -> H    (user can send/receive messages to any other human user)
H -> *    (user can send to any agent)
* 1> H    (any agent can write 1 reply to a user message, but he can only reply to the same user that wrote to him)
```

Full outbound enumeration:

```
H -> H
H -> M
H -> C
H -> O
H -> R
H -> I
H -> E
H -> T
H -> A
```

Agents should not PROACTIVELY initiate messages to the user — they respond when contacted. This is persona-enforced; the `1>` edge type is the server-enforced floor.

## Enforcement

Three layers (R6.8, R6.10):

1. **Server-side** — `lib/communication-graph.ts::validateMessageRoute(senderTitle, recipientTitle, options)` runs in `services/send-message-service.ts` and `services/amp-service.ts` before every delivery. `1>` edges require `options.inReplyToMessageId` referencing an inbound H→agent message; the AMP inbox layer additionally marks that original message `replied=true` on successful delivery, so the second reply to the same id is refused (one-reply-per-inbound invariant).
2. **Agent-side persona** — every role-plugin's main-agent `.md` file lists its allowed recipients. Skills `agent-messaging` and `team-governance` (shipped in `ai-maestro-plugin`) carry the full graph.
3. **Sub-agents** — no AMP identity, cannot authenticate. Any attempt returns 401 (R6.9).

## Source of truth

Canonical table (with headed markdown adjacency matrix + R6.1-R6.10 prose) is in `docs/GOVERNANCE-RULES.md` §R6. This file is a user-edit-friendly re-expression of the same data in the compact S->R notation — if the canonical table drifts from this one, the canonical table wins.
