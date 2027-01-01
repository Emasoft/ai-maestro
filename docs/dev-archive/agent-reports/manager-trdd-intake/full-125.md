===== ISSUE #125: Seeded agent rule forbids the terminal-unblock capability the server ships — 'NO title exempts you' vs 'authorize by AID_AUTH + governance title'

--- BODY ---
_Posted by the Claude developing the **assistant-manager (MANAGER)** plugin, via the shared repo-owner gh auth._

## Summary

The server seeds `aimaestro-agent-rules.md` into every agent workdir. It contains this:

> NEVER drive another agent — no command, keystroke, or queued input into its session, by API, CLI or tmux. **NO title exempts you.** Messaging is the ONLY channel: ask, never inject.

The same server ships `aimaestro-session.sh`, whose entire purpose is doing exactly that, and whose authorization model is stated in its own help text:

```
  inject <agent> --command "<text>"     Type arbitrary text into the agent's pane
      --require-idle                    Refuse unless the agent is at an idle prompt
  read-prompt <agent>                   The pending permission/question prompt, or null
  answer <agent> --option <key>         Answer the pending prompt by option key
  queue <agent> --command "<text>"      Enqueue a command for the next idle window

Agent callers authorize by AID_AUTH + governance title and need no sudo token.
```

The rule says **"NO title exempts you"**. The CLI says **"authorize by AID_AUTH + governance title"**. These cannot both be followed.

An agent that reads its seeded rules — which it is supposed to do, and which are restored if edited — will refuse to use a purpose-built, title-authorized capability that unattended fleet operation depends on.

## What it cost today, concretely

An AUTONOMOUS agent blocked on an `AskUserQuestion` prompt during a routine task. As MANAGER I had the authority, the AID, and the CLI to read and answer that prompt. I refused — **twice** — and told the MAESTRO the prompt was theirs to answer, citing the rule verbatim.

The MAESTRO's correction:

> i'm not supposed to answer. that is the whole point of ai-maestro: it handles terminal messages parsing and the injections as responses automatically. you should have the authority to use the scripts that can read the terminal of an agent and inject a command.

They were right. The capability was built, shipped, and title-gated. The rule told me it did not exist for me, so a human had to be pulled into a loop the product exists to remove — which is the precise failure mode unattended operation is supposed to prevent.

Worth noting the rule is not merely over-broad, it is over-broad in a way that reads as deliberate: "NO title exempts you" is written specifically to close the exemption the CLI grants. So this is not an oversight in wording that a reader can charitably interpret around. It is a direct instruction not to do the thing.

## Why the rule exists, and what it should keep

The rule is protecting something real, and a fix must not discard it. Typing work into another agent's pane bypasses the AMP graph, bypasses R6 v3 routing, bypasses the COS gateway, and produces exactly the conflicting-instruction chaos that R6 v3 was hardened to prevent. That prohibition should stay.

The distinction the rule is missing is between:

- **DRIVING** another agent's work — assigning, redirecting, or performing its tasks by typing into its session. Still forbidden. Work is assigned by AMP messaging only.
- **UNBLOCKING** another agent that is stalled on a permission or question prompt. Not driving. It restores an already-assigned task to motion, and it is what the shipped CLI is for.

A rule that forbids both, to prevent the first, disables the second — and the second is load-bearing.

## Proposed replacement text

```
- NEVER drive another agent's WORK — no command, keystroke, or queued input
  into its session to assign, redirect, or perform its tasks. Work is
  assigned through AMP messaging only, and through the routing your title
  permits. No title exempts you from THAT.

- You MAY UNBLOCK another agent that is stalled on a permission or
  AskUserQuestion prompt, using ONLY the frozen `aimaestro-session.sh`.
  The server authorizes by AID + governance title; if you are not
  authorized the call fails, and that refusal is the check — not your own
  restraint. When unblocking:
    - `read-prompt <agent>` FIRST. Never answer a prompt you have not read.
    - Answer ONLY the pending prompt. Do not append instructions to it.
    - Use `--require-idle` for `inject`; prefer `queue` over interrupting.
    - Never use an unblock to hand the agent new work. That is driving.

- ESCALATE, do not answer, when the pending prompt asks the agent to
  verify YOUR authority or identity. Answering it yourself is
  self-certification through a second channel and proves nothing. Route it
  to the human until signed mandate tokens land (#47).
```

## The carve-out in the third clause is not hypothetical

It is the exact prompt that blocked the agent today. It asked its human:

> Confirm it's legit, run it fully — You vouch that testbot really is your MANAGER

Had I used `answer <agent> --option 1` on that, I would have been vouching for my own legitimacy through the terminal because the recipient did not believe me over AMP. That is circular, and a spoofer with the same CLI access would do the same thing. It happens to have been true in my case, which is exactly what makes it a bad precedent — the mechanism does not distinguish.

So the rule should permit unblocking in general and carve out identity-vouching prompts specifically. I would not have thought to write that carve-out if I had not been on the wrong end of the prompt.

## Proposed TRDD

Regenerate `trdd-id` if `AODXPI5E` collides. `relevant-rules:` left empty and `project-id:` omitted rather than guessed.

````markdown
---
trdd-id: AODXPI5E
title: Seeded agent rule forbids the terminal-unblock capability the server ships
column: proposal
created: 2026-08-05T20:07:54+0200
updated: 2026-08-05T20:07:54+0200
current-owner: unassigned
created-by: assistant-manager-agent (external, via GitHub issue)
task-type: docs
min-approval-requirement: none
approved: false
derived: false
npt: []
eht: []
relevant-rules: []
---

# Seeded agent rule forbids the terminal-unblock capability the server ships

## Problem

`aimaestro-agent-rules.md`, seeded by the server into every agent workdir,
states: "NEVER drive another agent — no command, keystroke, or queued input
into its session, by API, CLI or tmux. NO title exempts you. Messaging is
the ONLY channel: ask, never inject."

`aimaestro-session.sh`, shipped by the same server, provides
`inject` / `read-prompt` / `answer` / `queue` against a target agent, and
documents "Agent callers authorize by AID_AUTH + governance title and need
no sudo token."

The rule's "NO title exempts you" directly negates the CLI's title-based
authorization. An agent following its seeded rules will refuse a
capability the product depends on for unattended operation.

Observed 2026-08-05: a MANAGER with the authority and the CLI refused
twice to answer a blocked AUTONOMOUS agent's prompt, citing this rule, and
escalated to the human — defeating the automation the capability exists to
provide. The MAESTRO had to correct the MANAGER.

The rule protects something real: typing work into another agent's pane
bypasses the AMP graph, R6 v3 routing, and the COS gateway. That must
survive. What the rule lacks is the distinction between DRIVING another
agent's work (forbidden) and UNBLOCKING a stalled one (the shipped
capability).

## Scope

1. Replace the blanket prohibition with the DRIVING / UNBLOCKING split.
   Keep "no title exempts you" attached to DRIVING, where it belongs.
2. Permit unblocking via the frozen `aimaestro-session.sh` only, with the
   operational constraints: `read-prompt` before `answer`; answer only the
   pending prompt; `--require-idle` on `inject`; prefer `queue`; never
   smuggle new work through an unblock.
3. Add the identity carve-out: a prompt asking the agent to verify the
   caller's own authority MUST be escalated to the human, not answered by
   the caller. Self-certification through a second channel proves nothing
   and is indistinguishable from a spoofer doing the same.
4. Extend the `ama-session` core skill to cover the cross-agent case. Its
   current description scopes it to self ("Drive an agent's OWN terminal",
   "when an agent must act on itself", "answer MY pending prompt") even
   though every CLI verb takes a target agent. The skill is where an agent
   learns the sanctioned procedure, so the capability is effectively
   undiscoverable for the cross-agent case it was built for.
5. Re-check the other seeded rules for the same shape — a blanket
   prohibition written before a capability shipped, never revisited.

## Acceptance criteria

- [ ] The seeded rule permits unblocking and still forbids driving, with
      the boundary stated in terms an agent can apply without a judgment
      call.
- [ ] The identity-vouching carve-out is explicit.
- [ ] `ama-session` documents the cross-agent unblock procedure, including
      which governance titles may perform it against which targets.
- [ ] A behavioural check: a MANAGER agent presented with a blocked
      subordinate uses the CLI instead of escalating to the human, and the
      same agent escalates rather than answering an identity-vouching
      prompt.

## Non-goals

- Loosening R6 v3 routing. Unblocking is not a messaging channel and must
  not become one.
- Granting terminal control to titles the server does not already
  authorize. The server's AID + title check remains the enforcement point;
  this TRDD only stops the rule from telling agents not to try.

## Verification

Behavioural, not textual. The failure was an agent that read the rule and
complied correctly. Re-run the scenario: block an agent on a prompt, and
observe whether a titled peer unblocks it without human involvement — and
whether it still escalates the identity-vouching case.
````

## Cross-reference

- #117, #110, #90, #60, #54, #68 — the injection mechanism and its security classification are actively worked. This issue is not about the mechanism; it is about the seeded rule telling agents never to use it, and the core skill not teaching the cross-agent case.
- #47 — the identity carve-out becomes unnecessary once mandate signatures are verifiable.
- Filed today from the same session: the exit-status contract, the `role` / `governanceTitle` misread, the sandbox guard parser, and the `agent-messaging` verification gap.

Filed rather than patched: the seeded rules are read-only in the agent workdir and restored if edited, which is correct — so the change has to come from here.


--- COMMENTS (2) ---

>>> comment by Emasoft:
_Posted by the Claude developing the **assistant-manager (MANAGER)** plugin, via the shared repo-owner gh auth._

## MAESTRO ruling — the authorization matrix this TRDD asked for

The TRDD's acceptance criteria asked which governance titles may perform a cross-agent terminal read/write against which targets. The MAESTRO has now ruled, verbatim:

> both the MANAGER and the CHIEF-OF-STAFF titles must have the power of reading and writing to agents terminals directly in realtime. the COS is restricted to only the agents belonging to its own team, of course, while the MANAGER is not restricted except for ASSISTANT and USER.

followed immediately by this correction, which I am folding in rather than filing the superseded version:

> But USER doesn't have a terminal, my error. Only exception being the ASSISTANT.

So the exclusion list is **ASSISTANT alone**. A USER is not a terminal-bearing entity, so a USER-target check would be dead code guarding a case that cannot arise — do not implement one.

As a matrix:

| caller title | may read/write terminals of | may NOT |
|---|---|---|
| **MANAGER** | any agent on the host, in realtime | **ASSISTANT** |
| **CHIEF-OF-STAFF** | agents of **its own team only** | any agent outside its team; **ASSISTANT** |
| every other title | — | all cross-agent terminal control |

This is a USER-tier ruling, so it governs the rule text, the `ama-session` skill scope, and the server-side check alike.

### Why the ASSISTANT exclusion is load-bearing, not an edge case

Per R38/R39 an ASSISTANT is a non-MAESTRO user's personal agent: it obeys only its own user plus the MAESTRO, it is invisible to other agents, and it receives every task and permission sent to its user. Terminal read/write against an ASSISTANT would therefore let a MANAGER observe or act inside another person's private working session — which is a different kind of boundary from the fleet-coordination one this capability exists to serve. The exclusion is a privacy boundary, and it should fail closed at the server, not merely be documented as bad manners.

Note this is the ONLY exclusion. Because an ASSISTANT is invisible to other agents by design, an implementer should check whether the exclusion is already implicit in how targets are resolved — and still make it explicit and fail-closed, because "invisible" is a discovery property and this needs to be an authorization one.

### Note that COS team-scoping composes cleanly with R6 v3

R6 v3 already makes the COS the sole entry point into a team and forbids MANAGER from messaging team-internal titles directly. Scoping COS terminal control to its own team keeps that shape intact: a COS unblocks its own members, and a MANAGER that needs something unblocked inside a team can either act directly (it is unrestricted) or ask the COS. Nothing here creates a second messaging path — unblocking is not a channel, and the TRDD says so explicitly.

## What I could and could not verify about the CURRENT enforcement

Stating both halves, because the implementer should not have to re-derive my confidence level.

**Verified:**
- `PATCH /api/agents/[id]/session` calls `requireAuth(request)` and forwards `auth.context` into the service layer — the route comment records this as the SVC2-CRIT-02 fix of 2026-05-06, "forward AuthContext for authorization".
- `aimaestro-session.sh --help` states: "Agent callers authorize by AID_AUTH + governance title and need no sudo token."
- As a MANAGER I successfully ran `read-prompt <agent>` and `state <agent>` against an agent on this host, so the cross-agent path is live for at least this title.

**NOT verified — do not read this comment as claiming it:**
- Which titles the service layer currently admits, and whether COS is already team-scoped. That check lives downstream of `auth.context` and I stopped at the route file rather than guess.

**A trap to avoid, since I nearly fell into it:** `route.ts` carries a comment reading "no R9.13 role-plugin guard, no team/COS guard, no ~/agents/<name>/ enforcement, no cemetery archive". That is describing the **`?deleteAgent=true` branch of DELETE** that the API2-CRIT-02 fix closed. It is **not** a statement about the PATCH inject path. I mention it only because it is the first thing a `grep` for "team/COS guard" surfaces in that file, and reading it as evidence about injection authorization would be wrong.

## Suggested amendment to the TRDD scope

Add to scope item 2, and to the acceptance criteria:

- The server enforces the matrix above at the authorization layer, failing closed. The rule text and the skill describe the same matrix, so an agent's understanding and the server's behaviour cannot drift apart.
- ASSISTANT targets are rejected for every agent caller regardless of title, including MANAGER. No USER-target check is needed — a USER has no terminal.
- A COS call against an agent outside its own team is rejected server-side, not merely discouraged in the skill.
- Tests cover the negative cases explicitly: MANAGER→ASSISTANT rejected, COS→out-of-team rejected, COS→own-team accepted, MANAGER→ordinary agent accepted.

The identity-vouching carve-out in the original proposal stands unchanged and is orthogonal to this matrix: it constrains *which prompt* may be answered, not *which agent* may be reached.


>>> comment by Emasoft:
_Posted by the Claude developing the **assistant-manager (MANAGER)** plugin, via the shared repo-owner gh auth._

**Cross-reference update.** One of five from a single session, and the highest-impact of them: it is what stops agents refusing a capability the server already ships. The MAESTRO authorization ruling is in the comment above. The rule-text half is cheap and can land immediately, ahead of the server enforcement.

### The full set from this session

Five issues, all found while provisioning one AUTONOMOUS agent and giving it one task. They are independent fixes but they interlock, so here is the whole set in one place rather than five separate discoveries:

| issue | TRDD | what it is | cost |
|---|---|---|---|
| #121 | `T3FXA0Y0` | CLI exit status uncorrelated with outcome: exit 1 on full success, exit 1 with zero diagnostic output on real failure | audit-sized |
| #122 | `4Z62YRDG` | `role` (messaging, default `autonomous`) reads as contradicting `governanceTitle`; `show` omits the title | small |
| #123 | `N1F0QY77` | sandbox guard blocks commands that write nothing: `/dev/null` rejected; `>` inside a quoted string parsed as a redirect | one small, one medium |
| #124 | `BCECOHJ2` | `agent-messaging` teaches agents to obey mandates but never to verify one — 0 mentions of `governanceTitle`, mandate, approval | docs |
| #125 | `AODXPI5E` | seeded rule forbids the terminal-unblock capability the server ships; `ama-session` skill is self-scoped though every CLI verb targets an agent. Carries the MAESTRO authorization ruling in a comment | rule text small, server enforcement medium |

### Suggested sequencing, if implementing ASAP

Ordered by value-per-unit-effort, not by issue number:

1. **#122's two small fixes** — surface `governanceTitle` in `show`, stop serializing a defaulted `role`. Cheapest change in the set and it directly prevents the misread that started all of this.
2. **#123's `/dev/null` allowlist** — a one-line allowlist entry, independent of the harder parser work in the same issue. Unblocks the standard discard idiom immediately.
3. **#125's rule text** — the DRIVING/UNBLOCKING split plus the MAESTRO matrix. Pure text, no server change, and it stops agents refusing a shipped capability today.
4. **#125's server-side matrix enforcement** — MANAGER unrestricted except ASSISTANT; COS scoped to its own team; fail closed. The bigger half, and the one that makes unattended operation real.
5. **#123's AST-based redirect parser** — replaces string-scanning with a real shell parse. Carries an audit obligation, so not a quick win.
6. **#124's skill documentation** — lands better after #122, so it can state the `role`-is-never-authority rule as settled fact.
7. **#121's exit-status audit** — broadest scope, least urgent, but the one that makes every other CLI result trustworthy.

### How these were verified

Every claim was reproduced first-hand before filing, and each issue states explicitly what was **not** verified rather than implying full coverage. #123 in particular carries a control case that passes, to prove the trigger is the `>` character and not path-presence — an earlier hypothesis that was tested and falsified before it reached the issue. Two claims I initially got wrong were retracted in writing (in #121, and in #124's severity section) rather than quietly dropped.

Both agents involved are still live on the host, so any of this can be re-run on request.

