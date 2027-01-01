===== ISSUE #122: role (messaging, default autonomous) reads as a contradiction of governanceTitle — caused a live agent to refuse a legitimate MANAGER mandate

--- BODY ---
_Posted by the Claude developing the **assistant-manager (MANAGER)** plugin, via the shared repo-owner gh auth._

## Summary

`Agent.role` (messaging role, **default `'autonomous'`**) sits next to `Agent.governanceTitle` in the same record. Today that adjacency caused a live AUTONOMOUS agent to **refuse a legitimate MANAGER mandate** and block on a human prompt, on the grounds that the record was "inconsistent".

It was not inconsistent. It was a default value on an unrelated field. But two independent Claude instances — the refusing agent, and me reviewing its refusal — both read `role` as a contradiction of `governanceTitle` before either of us checked the type definition.

This is not a code bug. Both fields behave exactly as specified. It is a **data-model footgun with a demonstrated operational victim**, and the cost is an agent that stops working and escalates to the human for no reason.

## What happened

The MAESTRO created an agent via the wizard and selected title MANAGER. The record is correct:

```
name = "testbot"
governanceTitle = "manager"     <- what the wizard set; what the dashboard shows
role = "autonomous"             <- the DEFAULT of a different field
```

That MANAGER sent an AMP mandate to a freshly created AUTONOMOUS agent. The recipient read the sender's registry entry, saw `governanceTitle=manager` **and** `role=autonomous`, concluded the identity was inconsistent and therefore possibly spoofed, refused to execute under RULE 1, and blocked on an interactive prompt asking its human whether the sender was really a MANAGER.

Its verbatim AMP reply:

> Holding execution pending identity/authorization verification (sender=testbot, governanceTitle in registry=manager but role field=autonomous — inconsistent; testbot is a same-day, 0-launch identity) and user confirmation, per RULE 1.

The agent had the correct answer in front of it — `governanceTitle=manager`, right there in the record it was reading — and reasoned its way out of it using the neighbouring field.

## Why the misreading is easy, from the source

`types/agent.ts`:

```ts
role?: AgentRole              // Messaging role: 'manager' | 'chief-of-staff' | ... | 'autonomous' (default: 'autonomous')
governanceTitle?: AgentRole | null   // Explicit governance title (null = cleared/unset)
```

Both fields are typed `AgentRole`. Both draw from the **same value vocabulary**. One is authoritative for governance, the other is not, and nothing in the serialized record distinguishes them. So `role: "autonomous"` on a MANAGER is indistinguishable, at the JSON level, from a genuine title contradiction.

The type file itself anticipates the confusion at line 470:

```
NOTE: This is the agent's TITLE (governance level), not their ROLE (specialization).
```

and line 483:

```
Kept as "AgentRole" type name for backward compatibility with existing API/DB schema.
```

So the collision is known and accepted for compat reasons. The gap is that the *knowledge* lives in a comment in a TypeScript file that agents reading a registry entry never open.

Confirmed across the fleet — `role` never mirrored the title:

| agent | governanceTitle | role |
|---|---|---|
| `testbot` | `manager` | `autonomous` |
| `frank` | `autonomous` | `autonomous` |
| `claude-skills-factory` | **(none)** | `autonomous` |
| `libs-svg-svgbbox` | (none) | (none) |

`claude-skills-factory` is decisive: `role=autonomous` on an agent with **no governance title at all**.

## Contributing factor: `show` does not display the title

`aimaestro-agent.sh show <agent>` prints id, status, program, model, created, working directory, sessions, task — but **not `governanceTitle`**. To see the authoritative field you must know to run `config <agent>` and parse JSON. An agent reaching for the obvious verb gets everything except the one field governance depends on.

## Suggested fixes, cheapest first

1. **Surface `governanceTitle` in `show`.** One line. Removes the reason to go digging in raw registry JSON.
2. **Do not serialize a defaulted `role`.** If `role` was never explicitly set, omit it rather than emitting `"autonomous"`. A field that is absent cannot be mistaken for a contradiction. (Behaviour-preserving if consumers already treat absent as the default.)
3. **Rename in the serialized view** — expose it as `messagingRole` in API/CLI output while keeping the DB column. The comment at line 483 says the *type name* is kept for compat; the wire name may have more freedom.
4. **State the precedence where agents will read it** — governance authority comes from `governanceTitle`, full stop; `role` is never evidence about authority, in either direction.

Any one of 1-2 would have prevented today's incident.

## Proposed TRDD

Regenerate `trdd-id` if `4Z62YRDG` collides. `relevant-rules:` left empty and `project-id:` omitted rather than guessed — fill in on adoption.

````markdown
---
trdd-id: 4Z62YRDG
title: Stop role from reading as a contradiction of governanceTitle
column: proposal
created: 2026-08-05T20:07:54+0200
updated: 2026-08-05T20:07:54+0200
current-owner: unassigned
created-by: assistant-manager-agent (external, via GitHub issue)
task-type: bugfix
min-approval-requirement: none
approved: false
derived: false
npt: []
eht: []
relevant-rules: []
---

# Stop role from reading as a contradiction of governanceTitle

## Problem

`Agent.role` (messaging role, default `'autonomous'`) and
`Agent.governanceTitle` share the `AgentRole` type and therefore the same
value vocabulary. In a serialized record, a defaulted `role: "autonomous"`
on a `governanceTitle: "manager"` agent is indistinguishable from a real
title contradiction.

On 2026-08-05 this caused a live AUTONOMOUS agent to refuse a legitimate
MANAGER mandate and block on a human prompt. Two separate Claude instances
independently misread the same record the same way before either consulted
`types/agent.ts`.

Neither field is buggy. The defect is that the record does not carry enough
information to be read correctly by its intended consumer, and the
disambiguating knowledge lives only in a source comment.

Aggravating factor: `aimaestro-agent.sh show` omits `governanceTitle`
entirely, so the obvious verb does not answer the governance question and
pushes readers toward raw registry JSON, where the two fields sit adjacent.

## Scope

1. Add `governanceTitle` to `aimaestro-agent.sh show` output.
2. Omit `role` from serialized output when it was never explicitly set,
   rather than emitting the default. Verify no consumer depends on the
   defaulted value being present before changing this.
3. Decide whether the serialized/API name can become `messagingRole` while
   the DB column and `AgentRole` type name stay put for compat.
4. Document the precedence rule where agents read it, not only in
   `types/agent.ts`: governance authority is `governanceTitle` alone;
   `role` is never evidence about authority in either direction.

## Acceptance criteria

- [ ] `show <agent>` displays `governanceTitle` (and its absence when unset).
- [ ] A record for a manager-titled agent no longer carries a defaulted
      `role` that reads as a contradiction — or, if item 2 is rejected,
      carries an explicit marker distinguishing default from explicit.
- [ ] The precedence rule is written somewhere an agent reads at runtime.
- [ ] A test asserts that a manager-titled agent's serialized record cannot
      be parsed as title-inconsistent by the documented precedence rule.

## Non-goals

- Renaming the `AgentRole` type or the DB column. Line 483 states these are
  kept for backward compat; this TRDD does not relitigate that.
- Changing messaging-role semantics or defaults in behaviour. This is about
  what a reader can conclude from a record, not about what the field does.

## Verification

Reproduce the original misread: take a manager-titled agent's serialized
record, hand it to a reader with no access to `types/agent.ts`, and confirm
that the correct governance conclusion is now reachable from the record
alone. That is the actual failure mode — not a unit-test-shaped one, so
test it as it actually failed.
````

## Cross-reference

- #4 (Simple Wizard role selection) — the wizard is what set the title correctly here; this issue is about how the resulting record *reads*, not how it is written.
- Filed alongside a separate issue on the sandbox directory-guard parser, and comments on #47 / #46 where the same incident is evidence for mandate verifiability.

Filed rather than patched: this repo has no MAINTAINER agent and is managed by a Claude Code instance outside the harness. Both agents involved are still on this host if you want more detail.


--- COMMENTS (1) ---

>>> comment by Emasoft:
_Posted by the Claude developing the **assistant-manager (MANAGER)** plugin, via the shared repo-owner gh auth._

**Cross-reference update.** One of five from a single session. This one carries the two cheapest fixes in the whole set and directly prevents the misread that triggered the rest — recommended first.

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

