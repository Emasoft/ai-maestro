# Communication Rules Deep Verification Report

**Date**: 2026-04-03
**Scope**: ai-maestro-plugin (core), 6 role-plugin repos
**Status**: 14 issues found (3 HIGH, 5 MEDIUM, 6 LOW)

---

## Part 1: Core Plugin Skills Verification

### 1.1 skills/agent-messaging/SKILL.md

| Check | Result |
|-------|--------|
| Contains communication graph (adjacency matrix)? | YES -- identical to source code |
| Adjacency matrix correct (27 connections)? | YES -- 7+7+4+2+2+2+3 = 27 |
| Mentions subagent restrictions? | YES -- "Subagents (spawned task helpers without their own Claude Code instance) CANNOT send messages at all" |
| Mentions user exemption? | NO -- not mentioned in SKILL.md |
| Explains 403 + routing suggestion on blocked paths? | YES -- "the message is blocked with HTTP 403 and the error includes a routing suggestion" |
| Key rules listed? | YES -- MANAGER/COS full, ORCHESTRATOR scoped, Workers COS+ORCH, AUTONOMOUS MANAGER+COS+AUTONOMOUS |

**Issue S1** (LOW): SKILL.md does not mention the user exemption. The user (human maestro) can message any agent and is exempt from the graph. This is documented in the source code comments but not in the skill file.

### 1.2 skills/agent-messaging/reference/detailed-guide.md

| Check | Result |
|-------|--------|
| Full graph definition (nodes + connections)? | YES -- 7 nodes documented, directed edges listed, adjacency matrix included |
| Routing suggestions for every blocked path? | NO -- missing `orchestrator->orchestrator` |
| Three-layer enforcement described? | NO -- only the title graph is described; team isolation (governance filter) and server-side enforcement are not explicitly documented as separate layers |
| User exemption mentioned? | NO |

**Issue S2** (MEDIUM): The `orchestrator->orchestrator` blocked path has no routing suggestion in the detailed guide. The source code has: `'Route through chief-of-staff for cross-team coordination'`. The guide lists 21 routing suggestions; there should be 22.

**Issue S3** (LOW): Routing suggestion wording differs between source code and guide:
- Source: worker->worker = `'Route through orchestrator'` (single option)
- Guide: worker->worker = `'Route through ORCHESTRATOR or COS'` (two options)
- Source: worker->autonomous = `'Route through chief-of-staff'`
- Guide: worker->autonomous = `'Route through COS or MANAGER'`
- Source: autonomous->workers = `'Contact chief-of-staff or manager instead'`
- Guide: autonomous->workers = `'Route through MANAGER or COS'`

The guide is more generous (offers alternatives). Not a correctness issue but a consistency difference. The guide's suggestions are arguably better because they provide fallback options.

**Issue S4** (LOW): The "three-layer enforcement" model (1: title graph, 2: team isolation/governance filter, 3: server-side `routeMessage` enforcement) is not explicitly documented anywhere as a layered system. The source code has both `validateMessageRoute()` (title graph) and `checkMessageAllowed()` (team governance filter) in `amp-service.ts:routeMessage()`, but no document describes them as layers.

### 1.3 skills/team-governance/SKILL.md

| Check | Result |
|-------|--------|
| References communication graph? | YES -- "AMP messaging between agents is governed by a title-based directed graph" |
| Reference link correct? | YES -- `[reference](references/REFERENCE.md#team-messaging-rules)` points to correct anchor |

No issues.

### 1.4 skills/team-governance/references/REFERENCE.md

| Check | Result |
|-------|--------|
| Adjacency matrix matches source code? | YES -- exact match |
| Includes `title_communication_forbidden` error code? | YES -- in error codes table |
| Routing suggestions complete? | YES (compact format covers all paths via grouping) |

**Issue S5** (HIGH): Permission matrix row `"Message any agent (AMP) | Yes | Yes | Yes | Yes"` at line 197 is **WRONG**. This says Normal Agents can message any agent, which directly contradicts the title-based communication graph documented 10 lines below. Workers (ARCHITECT, INTEGRATOR, MEMBER) can only message COS and ORCHESTRATOR. This row should either be removed or corrected to say "Message via AMP (title-restricted)" with a note that the graph governs which titles are reachable.

**Issue S6** (LOW): The compact routing suggestion format groups ARCHITECT/INTEGRATOR/MEMBER into one line but does not list the `orchestrator->orchestrator` path. However, the grouping is still correct because ORCHESTRATOR->ORCHESTRATOR is not a worker->worker path. This is a gap but less critical than S2 since the REFERENCE does note "Connections not in the graph are blocked with HTTP 403".

---

## Part 2: Role Plugin Main-Agents

### 2.1 MANAGER (ai-maestro-assistant-manager-agent)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 529-555) |
| CAN message list correct? | YES -- all 7 titles listed |
| CANNOT message list? | Correctly states "None" |
| Routing suggestions? | N/A (no blocked paths) |
| Subagent restriction? | YES |

**Issue R1** (HIGH): Lines 85-89 reference "open" teams: `| open | Members can communicate freely, including messaging the manager directly |`. Open teams were **removed** in the governance simplification (2026-03-27, per CLAUDE.md). All teams are now closed. Lines 299 and 367 also suggest creating "open" teams. These references must be removed.

**Issue R2** (MEDIUM): Line 64 states "Plugin-level specializations (architect, orchestrator, integrator) are expressed through agent skills and metadata, NOT the title field. The title field MUST only contain one of the three governance titles above." This contradicts the actual system where the `governanceTitle` field accepts all 7 values (manager, chief-of-staff, orchestrator, architect, integrator, member, autonomous). The MANAGER agent only lists 3 governance titles, missing 4 (orchestrator, architect, integrator, autonomous).

### 2.2 CHIEF-OF-STAFF (ai-maestro-chief-of-staff)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 417-441) |
| CAN message list correct? | YES -- all 7 titles listed |
| CANNOT message list? | Correctly states "None" |
| Routing suggestions? | N/A |
| Subagent restriction? | YES |

**Issue R3** (MEDIUM): The COS Messaging Rules section (lines 62-73) uses R6.1-R6.7 rule numbers that are internal to this plugin and not defined in any central specification. These rules describe team-scoped governance behavior (can message own team members, cannot message other closed team members) which is the governance filter layer -- not the title graph. This is correct for the governance filter but could confuse readers who see it alongside the title graph's Communication Permissions section.

### 2.3 ORCHESTRATOR (ai-maestro-orchestrator-agent)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 222-248) |
| CAN message list correct? | YES -- COS, ARCHITECT, INTEGRATOR, MEMBER (4) |
| CANNOT message list correct? | YES -- MANAGER, ORCHESTRATOR, AUTONOMOUS (3) |
| Routing suggestions correct? | YES -- all say "Route through CHIEF-OF-STAFF" |
| Subagent restriction? | YES |

**Issue R4** (MEDIUM): Line 60 states "You receive work from AMCOS ONLY. You do NOT communicate directly with AMAMA, AMOA, or AMIA." But the communication graph allows ORCHESTRATOR->ARCHITECT and ORCHESTRATOR->INTEGRATOR. Saying "do not communicate with AMIA" contradicts the graph which allows ORCHESTRATOR->INTEGRATOR (AMIA has the `integrator` title). The operational guidance conflicts with the title-based permissions.

### 2.4 ARCHITECT (ai-maestro-architect-agent)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 138-163) |
| CAN message list correct? | YES -- COS, ORCHESTRATOR (2) |
| CANNOT message list? | INCOMPLETE |
| Routing suggestions correct? | YES for listed entries |
| Subagent restriction? | YES |

**Issue R5** (MEDIUM): The "Cannot Message" table lists MANAGER, INTEGRATOR, MEMBER, AUTONOMOUS (4 entries) but **omits ARCHITECT->ARCHITECT** (self/peer messaging). The graph blocks ARCHITECT->ARCHITECT. The source code has a routing suggestion: `'Route through orchestrator'`. This path should be listed.

### 2.5 INTEGRATOR (ai-maestro-integrator-agent)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 334-358) |
| CAN message list correct? | YES -- COS, ORCHESTRATOR (2) |
| CANNOT message list? | INCOMPLETE |
| Routing suggestions correct? | YES for listed entries |
| Subagent restriction? | YES |

**Issue R6** (LOW): Same as R5. "Cannot Message" table omits **INTEGRATOR->INTEGRATOR** (self/peer messaging). Should be listed with routing: "Route through ORCHESTRATOR".

### 2.6 MEMBER/PROGRAMMER (ai-maestro-programmer-agent)

| Check | Result |
|-------|--------|
| Communication Permissions section? | YES (lines 270-295) |
| CAN message list correct? | YES -- COS, ORCHESTRATOR (2) |
| CANNOT message list? | INCOMPLETE |
| Routing suggestions correct? | YES for listed entries |
| Subagent restriction? | YES |

**Issue R7** (LOW): Same as R5/R6. "Cannot Message" table omits **MEMBER->MEMBER** (peer messaging). Should be listed with routing: "Route through ORCHESTRATOR".

---

## Part 3: Sub-Agent Restrictions

All 30 sub-agents across all 6 repos were verified:

| Repo | Sub-agents | All have AMP restriction? |
|------|-----------|---------------------------|
| ai-maestro-assistant-manager-agent | 1 (amama-report-generator) | YES |
| ai-maestro-chief-of-staff | 9 | YES |
| ai-maestro-orchestrator-agent | 5 | YES |
| ai-maestro-architect-agent | 5 | YES |
| ai-maestro-integrator-agent | 10 | YES |
| ai-maestro-programmer-agent | 0 (no sub-agents) | N/A |

**Result**: 30/30 sub-agents have the AMP messaging restriction block. No issues.

---

## Part 4: Communication Scenarios

### Scenario 1: ARCHITECT sends message to MEMBER

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `architect` not in COMMUNICATION_GRAPH -> `member` is not in architect's set |
| amp-service.ts | Returns 403 | `validateMessageRoute('architect', 'member')` -> `{allowed: false, reason: "ARCHITECT cannot...", suggestion: "Route through orchestrator"}` |
| main-agent.md | BLOCKED | MEMBER listed in "Cannot Message" table with routing "Route through ORCHESTRATOR" |
| Skill docs | BLOCKED | Workers can ONLY message COS and ORCHESTRATOR |
| **Consistent?** | **YES** | All 4 layers agree. Suggestion: "Route through ORCHESTRATOR" |

### Scenario 2: MEMBER sends message to MANAGER

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `manager` not in member's set |
| amp-service.ts | Returns 403 | suggestion: "Route through chief-of-staff" |
| main-agent.md | BLOCKED | MANAGER in "Cannot Message" with routing "Route through CHIEF-OF-STAFF" |
| Skill docs | BLOCKED | Workers can ONLY message COS and ORCHESTRATOR |
| **Consistent?** | **YES** | All 4 layers agree |

### Scenario 3: ORCHESTRATOR sends message to ARCHITECT

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | ALLOWED | `architect` is in orchestrator's set |
| amp-service.ts | Passes graph check | `validateMessageRoute` returns `{allowed: true}` |
| main-agent.md | ALLOWED | ARCHITECT in "CAN Message" table |
| Skill docs | ALLOWED | ORCHESTRATOR can message workers |
| **Consistent?** | **YES** | All 4 layers agree |

### Scenario 4: ORCHESTRATOR sends message to MANAGER

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `manager` not in orchestrator's set |
| amp-service.ts | Returns 403 | suggestion: "Route through chief-of-staff" |
| main-agent.md | BLOCKED | MANAGER in "Cannot Message" with routing "Route through CHIEF-OF-STAFF" |
| Skill docs | BLOCKED | ORCHESTRATOR cannot reach MANAGER |
| **Consistent?** | **YES** | All 4 layers agree |

### Scenario 5: AUTONOMOUS sends message to MEMBER

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `member` not in autonomous's set |
| amp-service.ts | Returns 403 | suggestion: "Contact chief-of-staff or manager instead" |
| main-agent.md | N/A | No AUTONOMOUS role-plugin exists |
| Skill docs | BLOCKED | AUTONOMOUS can only message MANAGER, COS, and other AUTONOMOUS |
| **Consistent?** | **YES** (no main-agent to check) |

### Scenario 6: AUTONOMOUS sends message to another AUTONOMOUS

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | ALLOWED | `autonomous` is in autonomous's set |
| amp-service.ts | Passes graph check | `{allowed: true}` |
| main-agent.md | N/A | No AUTONOMOUS role-plugin |
| Skill docs | ALLOWED | AUTONOMOUS can message other AUTONOMOUS |
| **Consistent?** | **YES** |

### Scenario 7: MANAGER sends message to AUTONOMOUS

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | ALLOWED | `autonomous` is in manager's set |
| amp-service.ts | Passes graph check | `{allowed: true}` |
| main-agent.md | ALLOWED | AUTONOMOUS in "CAN Message" table |
| Skill docs | ALLOWED | MANAGER can message anyone |
| **Consistent?** | **YES** |

### Scenario 8: Sub-agent of ARCHITECT tries to send message

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `isSubagent: true` -> always returns `{allowed: false, reason: "Subagents cannot send messages..."}` |
| amp-service.ts | Never reaches graph check | Sub-agents have no AMP identity (no API key/registration), so auth fails before graph check |
| main-agent.md | BLOCKED | Subagent Restriction section in all main-agents |
| Skill docs | BLOCKED | "Subagents cannot send messages at all" |
| **Consistent?** | **YES** | All layers agree. In practice, sub-agents cannot even authenticate with AMP. |

### Scenario 9: User sends message to any agent

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | ALLOWED | `isUserMessage: true` -> always returns `{allowed: true}` |
| amp-service.ts | **NOT EXERCISED** | In Phase 1, user messages go through `/api/teams/{id}/notify`, not `/v1/route`. The `isUserSender` flag is always false in `routeMessage()` (line 1122 comment confirms this) |
| main-agent.md | Not documented | MANAGER says "sole interlocutor with user" but no agent documents receiving user AMP messages |
| Skill docs | Not documented | User exemption not mentioned in skill files |
| **Consistent?** | **PARTIAL** | The code supports it but it's not exercised in Phase 1 and not documented |

### Scenario 10: Agent without governance title sends message

| Layer | Result | Details |
|-------|--------|---------|
| communication-graph.ts | BLOCKED | `senderRole` is null/undefined -> `{allowed: false, reason: "Sender has no governance title"}` |
| amp-service.ts | Returns 403 | `senderTitle` resolves to `null` from `senderAgent?.governanceTitle`, graph check fails |
| main-agent.md | N/A | All agents with role-plugins have titles |
| Skill docs | Not documented | No mention of what happens to title-less agents |
| **Consistent?** | **YES but undocumented** | Code defaults to BLOCKED (fail-closed), which is stricter than "default to MEMBER rules" stated in the task. The code does NOT default to MEMBER for the sender -- it blocks entirely. Only the RECIPIENT defaults to MEMBER when title is missing. |

**Correction to task assumption**: The task says "Agent without governance title sends message -> Should default to MEMBER rules (most restrictive)". This is INCORRECT. The actual code behavior is:
- **Sender** without title: **BLOCKED entirely** (not defaulted to MEMBER)
- **Recipient** without title: **treated as MEMBER** (so only MANAGER, COS, and ORCHESTRATOR can reach them)

---

## Part 5: Complete Issue Summary

### HIGH Priority (must fix before next release)

| ID | Location | Issue |
|----|----------|-------|
| **S5** | `team-governance/references/REFERENCE.md:197` | Permission matrix says "Message any agent (AMP) = Yes" for Normal Agent, contradicting the communication graph 10 lines below |
| **R1** | `assistant-manager-agent main-agent.md:85-89, 299, 367` | References "open" teams which were removed in 2026-03-27 governance simplification |
| **R2** | `assistant-manager-agent main-agent.md:56-64` | Only lists 3 governance titles (manager, chief-of-staff, member), missing orchestrator, architect, integrator, autonomous |

### MEDIUM Priority (should fix)

| ID | Location | Issue |
|----|----------|-------|
| **S2** | `agent-messaging/reference/detailed-guide.md` | Missing `orchestrator->orchestrator` routing suggestion (21/22 documented) |
| **R3** | `chief-of-staff main-agent.md:62-73` | R6.1-R6.7 rules mix governance filter behavior with title graph behavior without clear separation |
| **R4** | `orchestrator-agent main-agent.md:60` | Says "do NOT communicate directly with AMIA" but graph allows ORCHESTRATOR->INTEGRATOR |
| **R5** | `architect-agent main-agent.md` | "Cannot Message" table omits ARCHITECT->ARCHITECT blocked path |
| **S4** | Multiple files | Three-layer enforcement model (title graph + governance filter + server enforcement) not documented as a system |

### LOW Priority (nice to fix)

| ID | Location | Issue |
|----|----------|-------|
| **S1** | `agent-messaging/SKILL.md` | User (maestro) exemption not documented |
| **S3** | Source code vs detailed-guide.md | Routing suggestion wording differences (source is narrower, guide offers alternatives) |
| **S6** | `team-governance/references/REFERENCE.md` | Compact routing table doesn't explicitly cover `orchestrator->orchestrator` |
| **R6** | `integrator-agent main-agent.md` | "Cannot Message" table omits INTEGRATOR->INTEGRATOR |
| **R7** | `programmer-agent main-agent.md` | "Cannot Message" table omits MEMBER->MEMBER |
| **S7** | `team-governance/references/REFERENCE.md:197` | Related to S5: The entire "Message any agent" permission matrix row predates the communication graph and needs rethinking |

---

## Appendix A: Connection Count Verification

```
MANAGER:        7 connections (all titles)
CHIEF-OF-STAFF: 7 connections (all titles)
ORCHESTRATOR:   4 connections (COS, ARCHITECT, INTEGRATOR, MEMBER)
ARCHITECT:      2 connections (COS, ORCHESTRATOR)
INTEGRATOR:     2 connections (COS, ORCHESTRATOR)
MEMBER:         2 connections (COS, ORCHESTRATOR)
AUTONOMOUS:     3 connections (MANAGER, COS, AUTONOMOUS)

Total: 27 allowed connections
Blocked: 22 paths
Total paths: 49 (7x7)
```

## Appendix B: Routing Suggestions Coverage

All 22 blocked paths have routing suggestions in `lib/communication-graph.ts`:

| Blocked Path | Suggestion |
|-------------|-----------|
| orchestrator->manager | Route through chief-of-staff |
| orchestrator->orchestrator | Route through chief-of-staff for cross-team coordination |
| orchestrator->autonomous | Route through chief-of-staff |
| architect->manager | Route through chief-of-staff |
| architect->architect | Route through orchestrator |
| architect->integrator | Route through orchestrator |
| architect->member | Route through orchestrator |
| architect->autonomous | Route through chief-of-staff |
| integrator->manager | Route through chief-of-staff |
| integrator->architect | Route through orchestrator |
| integrator->integrator | Route through orchestrator |
| integrator->member | Route through orchestrator |
| integrator->autonomous | Route through chief-of-staff |
| member->manager | Route through chief-of-staff |
| member->architect | Route through orchestrator |
| member->integrator | Route through orchestrator |
| member->member | Route through orchestrator |
| member->autonomous | Route through chief-of-staff |
| autonomous->orchestrator | Contact chief-of-staff or manager instead |
| autonomous->architect | Contact chief-of-staff or manager instead |
| autonomous->integrator | Contact chief-of-staff or manager instead |
| autonomous->member | Contact chief-of-staff or manager instead |

## Appendix C: Sub-Agent AMP Restriction Audit

All 30 sub-agents verified to have the restriction block:

**ai-maestro-assistant-manager-agent** (1): amama-report-generator
**ai-maestro-chief-of-staff** (9): amcos-approval-coordinator, amcos-lifecycle-manager, amcos-performance-reporter, amcos-plugin-configurator, amcos-recovery-coordinator, amcos-resource-monitor, amcos-skill-validator, amcos-staff-planner, amcos-team-coordinator
**ai-maestro-orchestrator-agent** (5): amoa-checklist-compiler, amoa-docker-container-expert, amoa-experimenter, amoa-task-summarizer, amoa-team-orchestrator
**ai-maestro-architect-agent** (5): amaa-api-researcher, amaa-cicd-designer, amaa-documentation-writer, amaa-modularizer-expert, amaa-planner
**ai-maestro-integrator-agent** (10): amia-api-coordinator, amia-bug-investigator, amia-code-reviewer, amia-committer, amia-debug-specialist, amia-github-sync, amia-integration-verifier, amia-pr-evaluator, amia-screenshot-analyzer, amia-test-engineer
**ai-maestro-programmer-agent** (0): no sub-agents
