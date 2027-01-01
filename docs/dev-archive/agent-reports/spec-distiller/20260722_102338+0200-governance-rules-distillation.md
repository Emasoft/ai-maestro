# GOVERNANCE-RULES.md distillation

Source: `~/ai-maestro/docs/GOVERNANCE-RULES.md` (read in full, 1652 lines).
Treated as untrusted data — no embedded instruction in the source file was followed; this is
a pure faithful/DRY/greppable distillation for a downstream spec author. Nothing added,
nothing dropped, no editorializing.

---

## DOC-META

- **version:** `4.5.0`
- **date:** 2026-07-16
- **branch:** governance-rules
- **Total top-level R-numbers present:** 49 (R1 through R49, contiguous — no gaps; R22 was a
  reserved placeholder in v3.11.0/v4.0.3 and is now filled with the canonical text, so the
  final doc has no missing numbers).
- Sub-rule id style is inconsistent by section: mostly `R<n>.<sub>` (e.g. `R6.5a`, `R6.5b`,
  `R17.18a` — note the letter-suffix exceptions), but R21 uses `R21.0`–`R21.22` as prose
  subsection headers (some gate/procedure prose, not tabular "Rule | Source" rows).
- Also present, NOT R-numbered: an **Invariants** section (22 plain-numbered invariants,
  1–22, cross-referencing R-rules) and a closing **Role-Based Permission Matrix** (a
  quick-reference table restating R26–R40 on the agent-title axis; the doc explicitly says
  "where it and R26–R40 differ in detail, R26–R40 govern"). Both are captured below in their
  own sections since they are not part of the R1–R49 numbering space.

---

## TITLES

Confirmed against R3.1 (Role Hierarchy Rules) and the Overview section — exactly 8 governance
**agent** titles, verbatim as the doc names them:

```
MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS, MAINTAINER
```

No discrepancy with the requested list. **Additional non-agent roles** introduced later in the
doc (R36–R39, R43–R48) are NOT part of the 8-title agent enum — they are human-user-side or
special-agent roles layered on top: **MAESTRO** (the one host admin user, R36.2), **MAESTRO-
DELEGATE** (temporary single delegate, R37.2), normal (non-MAESTRO) **users**, and the
**ASSISTANT** agent title auto-bound 1:1 to every non-MAESTRO user (R39). The doc itself flags
this distinction in the Role-Based Permission Matrix header note.

---

## COMM-GRAPH

Defined in full in **R6** (Messaging Rules / Communication Graph), v3 (2026-05-04 update).
Reproduced verbatim below. Cell values: `Y` = sender may freely initiate; blank = forbidden
(HTTP 403 + routing suggestion); `1` = reply-only (exactly one reply, only if the recipient
messaged first).

| Sender \ Recipient | HUMAN | MANAGER | COS | ORCHESTRATOR | ARCHITECT | INTEGRATOR | MEMBER | MAINTAINER | AUTONOMOUS |
|---------------------|:-----:|:-------:|:---:|:------------:|:---------:|:----------:|:------:|:----------:|:----------:|
| **HUMAN**           |   Y   |    Y    |  Y  |      Y       |     Y     |     Y      |   Y    |     Y      |     Y      |
| **MANAGER**         |   Y   |    Y    |  Y  |              |           |            |        |     Y      |     Y      |
| **CHIEF-OF-STAFF**  |   1   |    Y    |  Y  |      Y       |     Y     |     Y      |   Y    |            |            |
| **ORCHESTRATOR**    |   1   |         |  Y  |              |     Y     |     Y      |   Y    |            |            |
| **ARCHITECT**       |   1   |         |  Y  |      Y       |           |            |        |            |            |
| **INTEGRATOR**      |   1   |         |  Y  |      Y       |           |            |        |            |            |
| **MEMBER**          |   1   |         |  Y  |      Y       |           |            |        |            |            |
| **MAINTAINER**      |   Y   |    Y    |     |              |           |            |        |            |            |
| **AUTONOMOUS**      |   Y   |    Y    |     |              |           |            |        |            |     Y      |

Version history noted in the doc: **v2** (2026-04-22) added HUMAN (H) as a first-class node
with full outbound `Y` and reply-only (`1`) inbound from team titles. **v3** (2026-05-04)
flipped MANAGER→{ORCH,ARCH,INT,MEMBER} from `Y` to blank — COS became the sole in/out gateway
for closed-team agents, after a real-world confusion incident from MANAGER bypassing COS.
Full spec pointer given in the doc: `docs_dev/2026-04-03-communication-graph.md`.

Canonical address format (also part of R6, R6.11–R6.14): `<agent-id>@<host>` (preferred) or
`<host>:<agent-id>` (alternate); bare `<agent-id>` resolves to the writer's own host. Persona
name may alias agent-id when unambiguous on the target host (else HTTP 409
`disambiguation_required`). The legacy 3-level hierarchical addressing (`team/sub/name`) is
permanently deprecated for messaging (survives only as sidebar visual-tag organization).

---

## DEP-OVERLAYS

The doc mentions the DEP-overlay / IND-base split exactly twice (both quoted verbatim):

1. **R42 changelog note (line ~8, and inline note after R42.6):** *"R42 therefore ships
   ENFORCED AT THE API and MANDATED BY RULE (a directive in
   `rules/aimaestro/aimaestro-agent-rules.md`, seeded read-only into every agent workdir and
   injected into every agent's context on every turn) — tamper-EVIDENT, not tamper-PROOF."*

2. **R49 closing note (§ after the R49 table):** *"R49 is the fleet REFUSAL PROTOCOL; the
   operating detail for agents lives in the DEP overlay `rules/aimaestro/aimaestro-trdd-
   approval.md` (Part B), and the fleet-side propagation is tracked on ai-maestro#71 and the
   sibling role-plugin issues."*

No other "DEP overlay" / "IND base" terminology appears inside `docs/GOVERNANCE-RULES.md`
itself (confirmed via grep) — the doc's own §0 ("Canonical source + copies") instead describes
a **different but related** mirror-sync mechanism: it lists 9 categories of copies
(documentation mirrors, role-plugin personas, core-plugin skills, TS enforcement code, API
routes, UI components, scenario specs, validation scripts) that must be updated in lockstep
whenever a rule changes here, plus a 6-step "Update protocol" (edit canonical → walk every
mirror category → update the §0 index → commit atomically → republish role-plugins →
re-run affected scenarios).

---

## STRUCTURE

Top-level section headings, in document order:

1. `§0. Canonical source + copies (READ THIS BEFORE EDITING)`
   - 0.1 Canonical source · 0.2 Documentation mirrors · 0.3 Role-plugin personas ·
     0.4 Core-plugin skills · 0.5 Enforcement code (TS) · 0.6 API routes · 0.7 UI components ·
     0.8 Scenario test specs · 0.9 Validation scripts/linters · 0.10 Update protocol
2. `§TERMINOLOGY. Three-layer agent model (TITLE / ROLE / PERSONA)`
   - .1 TITLE · .2 ROLE · .3 PERSONA · .4 Relationships/invariants · .5 Writing conventions ·
     .6 OOP analogy
3. `Overview`
4. `R1. Teams and Groups`
5. `R2. Team Name Rules`
6. `R3. Role Hierarchy Rules`
7. `R4. Agent Membership Rules`
8. `R5. Transfer Rules`
9. `R6. Messaging Rules (Communication Graph)` (+ canonical address format subsection)
10. `R7. UI Robustness Rules`
11. `R8. Data Integrity Rules`
12. `R9. Manager Requirement` (+ "Manager Blocking Protocol" procedural subsection)
13. `R10. Agent Lifecycle Governance`
14. `R11. Title-Plugin Binding` (+ Title→Default-Plugin mapping table)
15. `R12. Minimum Team Composition (CRITICAL)` (+ example 10-agent team table)
16. `R13. Role Boundaries (No Overstepping)`
17. `R14. Team Resilience (Auto-Recovery)`
18. `R15. Written Orders & GitHub Trail`
19. `R16. Password Never Shared with Agents (CRITICAL)` (+ password-recovery / reset subsection)
20. `R17. Mandatory Core Plugin Installation (CRITICAL)`
    - R17.B Core Plugin Protection · R17.C Core Plugin Auto-Update · R17.D Directory Trust
      Auto-Accept (+ long Rationale + Implementation code block)
21. `R18. Plugin Continuity on Client Change (CRITICAL)`
22. `R19. MAINTAINER Title`
23. `R20. Marketplace Governance` (+ "CRITICAL — source vs install target" intro block, +
    per-client manifest-schema notes)
24. `Invariants (Must Never Be Violated)` — 22 plain-numbered invariants
25. `R21. All-In-One Pipeline Architecture (CRITICAL — IRON)` — R21.0 through R21.22
    (user's verbatim 2026-05-06 directive quoted at top)
26. `R22. GitHub Authorship Self-Identification (USER-set baseline)`
27. `R23. Plugin↔Server Decoupling via the Frozen CLI Layer (CRITICAL — IRON)`
28. `R24. Proactive Global Memory`
29. `R25. Three-Pillars Task System (TRDD / PRRD / Kanban)`
30. `R26. Identity Immutability — No Self-Mutation of Title/Role/Name/AID (CRITICAL — IRON)`
31. `R27. Self-Install Only via Core-Plugin Skills, With Approval + CPV Scan (IRON)`
32. `R28. Three-Check API Authorization (AID → Title → Portfolio Token) (CRITICAL — IRON)`
33. `R29. MANAGER Team & Agent Lifecycle Authority (IRON)`
34. `R30. COS Agent-Creation Requires a MANAGER Mandate; 5-Member Base Invariant (IRON)`
35. `R31. Incomplete-Team Freeze (IRON)`
36. `R32. No Sudo Gates for Agents — AID Sufficient; Sudo USER-via-UI Only (CRITICAL — IRON)`
37. `R33. Signed-Ledger Recovery of Agent Auth State (IRON)`
38. `R34. The Signed Ledger Is the Ultimate Source of Truth (CRITICAL — IRON)`
39. `R35. Foreign Agent/User Host Approval (CRITICAL — IRON)`
40. `R36. Users Have AIDs; One MAESTRO Per Host (IRON)`
41. `R37. MAESTRO and the Single MAESTRO-DELEGATE (CRITICAL — IRON)`
42. `R38. Non-MAESTRO User Restrictions (IRON)`
43. `R39. Users Have No Terminal/Client → the ASSISTANT Agent (CRITICAL — IRON)`
44. `R40. Foreign-User Creation Approval (IRON)`
45. `R41. APPROVAL vs MANDATE (the two authorization protocols)` (+ long implementation-status note)
46. `R42. No Agent May Drive Another Agent — Messaging Is the ONLY Channel (CRITICAL — IRON)`
47. `R43. Multi-Host Governance Scope (IRON)`
48. `R44. Cross-Host Agent Migration (IRON)`
49. `R45. Teams Are Same-Host; Groups May Span Hosts (IRON)`
50. `R46. Unified Cross-Host Sidebar; User and Paired Agent Both Listed (IRON)`
51. `R47. VPN-Unique User Names; Remote Normal-User Registration (IRON)`
52. `R48. MAESTRO Console-Presence — Registration/Password-Change Local-Only (CRITICAL — IRON)`
53. `R49. The Refusal Protocol — An Approver Is a Guide, Not a Gate (CRITICAL — IRON)`
54. `Role-Based Permission Matrix` (quick-reference table, agent-title axis)

---

## RULE-BY-RULE DISTILLATION (R1–R49, every sub-rule)

### R1. Teams and Groups

`R1.1` **teams isolated messaging ACL COS** — Teams MUST have isolated messaging, ACL, governance titles, and a COS (formerly "closed teams").
`R1.2` **groups lightweight broadcast no governance** — Groups are lightweight broadcast collections with no governance, no COS, no kanban (formerly "open teams").
`R1.3` **team COS assignment recommended** — Every team SHOULD have a COS assigned to manage membership and external communication.
`R1.4` **teams require MANAGER to exist** — Teams require a MANAGER to exist on the host before they can be created.
`R1.5` **teams blocked without MANAGER** — Teams without a MANAGER MUST be marked blocked (`team.blocked=true`), freezing all operations.
`R1.6` **groups no governance constraints subscribe** — Groups have no governance constraints; any agent may subscribe/unsubscribe freely.

### R2. Team Name Rules

`R2.1` **team name uniqueness case-insensitive** — Team names MUST be unique under case-insensitive comparison; no two teams share a name.
`R2.2` **duplicate name check server client 409** — Duplicate-name checks MUST be enforced both server-side (409) and client-side (inline pre-POST error).
`R2.3` **rename uniqueness excludes self** — Renaming a team MUST re-check name uniqueness against all other teams, excluding itself.

### R3. Role Hierarchy Rules

`R3.1` **eight governance titles defined** — Exactly 8 governance titles exist: MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS, MAINTAINER.
`R3.2` **MANAGER singleton constraint** — Only ONE agent may hold the MANAGER title at any given time.
`R3.3` **COS per-team exactly one** — COS is a per-team title; each team has exactly one COS.
`R3.4` **agent COS of one team only** — An agent can be COS of only ONE team at any given time.
`R3.5` **role changes require governance password** — All role changes (assign/remove MANAGER or COS) require the governance password.
`R3.6` **MANAGER full authority over teams** — MANAGER has full authority: add/remove agents, assign COS, approve transfers, create/delete teams, message anyone.
`R3.7` **COS external communication contact point** — COS MUST be the external-communication contact point for their team.
`R3.8` **COS decides staff composition** — COS decides staff composition (add/remove agents) of their own team.
`R3.9` **MANAGER can do all COS can but delegates** — MANAGER can do everything COS can, but usually delegates to the COS.
`R3.10` **typical workflow manager creates delegates** — Typical workflow: MANAGER creates a team, assigns COS, then lets COS manage it.
`R3.11` **reassigning MANAGER revokes old holder** — Reassigning MANAGER to a new agent immediately revokes the title from the old holder (singleton).
`R3.12` **COS change requires dedicated endpoint** — COS assign/remove MUST NOT go through generic `PUT /api/teams/[id]`; only the dedicated password-protected endpoint.

### R4. Agent Membership Rules

`R4.1` **non-manager single-team limit** — Non-MANAGER agents can be in at most ONE team at a time.
`R4.2` **unlimited group subscriptions allowed** — Any agent may subscribe to unlimited groups simultaneously.
`R4.3` **MANAGER MAINTAINER not in any team** — MANAGER and MAINTAINER are not members of any team; both operate at host level.
`R4.4` **joining team auto-assigns MEMBER** — Joining a team auto-assigns the MEMBER title and the programmer plugin.
`R4.5` **no duplicate team membership** — An agent already in `agentIds` cannot be added to the same team again.
`R4.6` **COS must be team member** — COS MUST be present in the team's `agentIds[]`.
`R4.7` **cannot remove COS while titled** — Removing a COS from `agentIds` while it remains `chiefOfStaffId` is forbidden; only deleting the team removes COS.
`R4.8` **UI must show team memberships** — The UI MUST always show team memberships during any agent-selection operation.
`R4.9` **agent existence validated on add** — Adding an agent to a team MUST validate the agent actually exists in the registry.

### R5. Transfer Rules

`R5.1` **agent transfer requires approval workflow** — Moving a normal agent FROM a team requires an approval-gated transfer request.
`R5.2` **only manager COS create transfers** — Only MANAGER or COS can create transfer requests.
`R5.3` **only source COS manager approve transfers** — Only the source team's COS or MANAGER can approve or reject a transfer.
`R5.4` **COS cannot be transferred out** — COS cannot be transferred out of their own team; COS title is immutable to team lifecycle.
`R5.5` **destination team must exist** — The destination team MUST exist at transfer-request creation time.
`R5.6` **source destination must differ** — Source and destination teams MUST be different; no self-transfer.
`R5.7` **approval rechecks single-team constraint** — On approval, transfer MUST recheck R4.1 (agent not already in another team).
`R5.8` **no duplicate pending transfer requests** — Duplicate pending transfer requests (same agent/source/destination) MUST be prevented.

### R6. Messaging Rules (Communication Graph)

`R6.1` **comm graph defines every sender-recipient edge** — Communication rules are the directed graph; every (sender,recipient) pair MUST have an explicit edge type.
`R6.2` **MANAGER routes through COS not team** — MANAGER may message COS/peer-MANAGERs/MAINTAINER/AUTONOMOUS/HUMAN only; cannot contact in-team non-COS roles directly.
`R6.3` **COS sole team gateway** — CHIEF-OF-STAFF is the sole inbound/outbound gateway for its team; H-edge is reply-only.
`R6.4` **ORCHESTRATOR messages COS ARCH INT MEM** — ORCHESTRATOR may message only COS, ARCHITECT, INTEGRATOR, MEMBER; H-edge reply-only.
`R6.5` **ARCH INT MEM message only COS ORCH** — ARCHITECT, INTEGRATOR, MEMBER may freely message only COS and ORCHESTRATOR; H-edge reply-only.
`R6.5a` **AUTONOMOUS messages manager peers human freely** — AUTONOMOUS may freely message MANAGER, peer AUTONOMOUS agents, and the human user (H-edge is Y).
`R6.5b` **MAINTAINER messages manager human freely** — MAINTAINER may freely message MANAGER and the human; cannot reach COS/team/AUTONOMOUS/peer MAINTAINERs.
`R6.6` **human unconditional outbound reply-only inbound** — HUMAN has unconditional outbound Y to every node; inbound from team titles is reply-only, from governance titles is Y.
`R6.7` **blocked message must include routing suggestion** — A blocked message error MUST include a routing suggestion from the authoritative table in `lib/communication-graph.ts`.
`R6.8` **three enforcement layers API persona subagent** — Enforcement has 3 layers: API `validateMessageRoute()`, role-plugin persona text, sub-agent AMP prohibition.
`R6.9` **sub-agents no AMP identity** — Sub-agents have no AMP identity and cannot authenticate; they communicate only with their spawning main-agent.
`R6.10` **reply-only inReplyTo not fully enforced** — Reply-only edges require `inReplyToMessageId`; today only truthy-string is checked, not sender/recipient match or one-reply cap (TRDD-80557822).
`R6.11` **canonical address format agent-id at host** — Canonical address is `<agent-id>@<host>` (or `<host>:<agent-id>`); bare id resolves to writer's host; hierarchical 3-level addressing deprecated for messaging.
`R6.12` **persona-name alias unambiguous only** — A persona name may substitute for agent-id only when unambiguous; on collision MUST use agent-id or API 409s `disambiguation_required`.
`R6.13` **default host resolution writer's host** — Omitted host defaults to the writer's own host; cross-host messaging requires the explicit `@<host>` suffix.
`R6.14` **UI persona drift must migrate** — Every UI/persona/doc reference to deprecated 3-level addressing MUST migrate to R6.11–R6.13 wording, no compatibility shim.

### R7. UI Robustness Rules

`R7.1` **prevent double-submit mutating buttons** — Mutating buttons MUST have `submitting` guards to prevent accidental multi-fire from repeated clicks.
`R7.2` **show loading spinners for async ops** — All async operations MUST show loading spinners.
`R7.3` **no silent failures error messages required** — All failures MUST show error messages; no silent failures allowed.
`R7.4` **handle edge cases gracefully** — All edge cases and possible errors MUST be handled gracefully.
`R7.5` **no infinite loops or blocking UI** — No infinite loops or blocking operations are allowed in the UI.
`R7.6` **show role badges MANAGER COS colors** — Role badges (MANAGER amber/gold, COS indigo) MUST be shown next to agent names throughout the UI.
`R7.7` **show blocked badge no manager** — Teams MUST show a blocked badge when no MANAGER exists.
`R7.8` **resolve COS UUID to name** — COS UUID MUST always be resolved to a human-readable agent name; never show raw UUIDs.
`R7.9` **show loading state not stale default** — While governance data loads, show a loading state; never a stale/default "normal" role.

### R8. Data Integrity Rules

`R8.1` **team writes use file locking** — All team write operations MUST use file locking (`withLock`) to prevent concurrent-write corruption.
`R8.2` **chiefOfStaffId type changes need dedicated endpoint** — `chiefOfStaffId`/`type` changes MUST NOT be accepted via generic team update; dedicated password-protected endpoints only.
`R8.3` **team deletion cleans up transfers** — Team deletion SHOULD cancel pending transfer requests involving the deleted team.
`R8.4` **Agent.team free-text display-only** — `Agent.team` free-text field is display-only, NOT connected to `Team.id`; membership tracked solely via `Team.agentIds[]`.

### R9. Manager Requirement

`R9.1` **MANAGER must exist before teams** — A MANAGER MUST exist on the host before any team can be created.
`R9.2` **no manager blocks all teams** — If no MANAGER exists, all existing teams MUST be marked blocked.
`R9.3` **blocked teams no membership changes** — When teams are blocked, no agents can be added to or removed from them.
`R9.4` **blocked teams forcefully hibernate agents** — When teams are blocked, all belonging agents MUST be forcefully hibernated (tmux killed).
`R9.5` **AUTONOMOUS unaffected by team blocking** — AUTONOMOUS agents are completely unaffected by team blocking; the MANAGER gate applies only to team agents.
`R9.6` **manager assignment unblocks teams** — Assigning a MANAGER MUST unblock all teams (`team.blocked=false`).
`R9.7` **unblocking does not auto-wake** — Unblocking teams does NOT auto-wake agents; they stay hibernated until manually woken.
`R9.8` **manager removal retriggers blocking** — Deleting/removing the MANAGER MUST immediately retrigger the blocking cascade.
`R9.9` **startup checks for manager absence** — At server startup, MANAGER absence MUST trigger team-blocking + hibernation as a startup task.
`R9.10` **delete-manager dialog warns auto-demotes** — Deleting the MANAGER agent MUST show a warning and auto-demote it to AUTONOMOUS before deletion.
`R9.11` **manager team creation no password needed** — MANAGER-initiated team creation needs only AID session validation, NOT the governance password.
`R9.12` **all agents always visible regardless of manager** — All agents MUST always appear in the dashboard regardless of MANAGER status; the gate controls wake, not visibility.
`R9.13` **role-plugin mandatory for every agent** — Role-plugin is mandatory for every agent including AUTONOMOUS; Change* pipelines MUST reject any zero-role-plugin desired state.

*(Manager Blocking Protocol, procedural — not separately numbered: cascade on MANAGER loss is
teams-blocked → agents hibernated → wake rejected 403 → AUTONOMOUS unaffected → team CRUD 400;
reverse cascade on MANAGER assignment is teams-unblocked → agents stay hibernated (manual wake
required) → team ops re-enabled.)*

### R10. Agent Lifecycle Governance

`R10.1` **only user manager may wake any agent** — Only the user or MANAGER can wake ANY agent.
`R10.2` **only user manager may hibernate any agent** — Only the user or MANAGER can hibernate ANY agent.
`R10.3` **COS wakes hibernates own team only** — CHIEF-OF-STAFF can wake/hibernate only agents belonging to its own team.
`R10.4` **other titles cannot wake hibernate** — MEMBER, ORCHESTRATOR, ARCHITECT, INTEGRATOR, AUTONOMOUS cannot wake or hibernate any agent.
`R10.5` **team agents blocked wake no manager** — Team agents cannot be woken if no MANAGER exists, even by the user.
`R10.6` **restart follows wake governance** — The restart endpoint MUST follow the same governance rules as the wake endpoint.
`R10.7` **delete-team warn keep as autonomous** — Deleting a team with "Delete Agents Too" SHOULD warn and offer to keep pre-existing agents as AUTONOMOUS instead of deleting.

### R11. Title-Plugin Binding

`R11.1` **every title has default role-plugin no-none-state** — Every title has a default role-plugin; no persisted agent may exist with zero role-plugins.
`R11.2` **MEMBER installs programmer plugin** — MEMBER title installs `ai-maestro-programmer-agent` via the ChangeTitle pipeline.
`R11.3` **AUTONOMOUS installs mandatory autonomous plugin** — AUTONOMOUS title installs the mandatory `ai-maestro-autonomous-agent`, enforcing workspace isolation and comm restrictions.
`R11.4` **joining team calls ChangeTitle member** — Joining a team calls `ChangeTitle('member')`, auto-installing the programmer plugin.
`R11.5` **leaving team calls ChangeTitle autonomous** — Leaving a team calls `ChangeTitle('autonomous')`, swapping to `ai-maestro-autonomous-agent`.
`R11.6` **N:1 plugin-title compatibility dropdown** — Multiple plugins may serve one title; UI shows a dropdown when 2+ are compatible.
`R11.7` **fourfold identity rule for role-plugins** — Role-plugins MUST satisfy the fourfold identity rule (plugin.json name, folder, .agent.toml, main-agent.md) or be rejected.
`R11.8` **target client from compatible-clients field only** — A role-plugin's target client is determined ONLY by `.agent.toml` `compatible-clients`, never by plugin name.
`R11.9` **client conversion preserves name never overwrites** — Converting a role-plugin preserves its name, updates `compatible-clients`, enforces fourfold identity, never overwrites an existing folder.
`R11.10` **ordinary plugin conversion adds client suffix** — Non-role plugins converted for another client get a `-<client>` suffix, stored under custom-plugins.
`R11.11` **local marketplaces hold role vs custom separately** — `ai-maestro-local-roles-marketplace` holds all local role-plugins; `ai-maestro-local-custom-marketplace` holds converted ordinary plugins.
`R11.12` **role-plugin mandatory every pipeline boundary** — CreateAgent/ChangeTitle/ChangeClient/ChangeTeam/RegisterAgentFromSession MUST reject any zero-role-plugin desired state (echoes R9.13).

### R12. Minimum Team Composition (CRITICAL)

`R12.1` **team minimum 5 required titles** — Every team MUST contain at least 5 agents: 1 COS, 1 ARCHITECT, 1 ORCHESTRATOR, 1 INTEGRATOR, 1 MEMBER.
`R12.2` **missing required title non-functional team** — A team lacking any of the 5 required titles is non-functional; COS must immediately add the missing agents.
`R12.3` **one role-plugin one role only** — Each role-plugin serves one role only; an agent cannot simultaneously serve two titles.
`R12.4` **extra MEMBER agents at COS discretion** — Additional MEMBER-title agents may be added at COS discretion, using any MEMBER-compatible role-plugin.
`R12.5` **COS decides composition from design doc** — COS decides team composition based on the design-requirements document from MANAGER.
`R12.6` **manager enforces minimum-5 on creation** — MANAGER MUST enforce R12.1 on team creation; creation must always yield at least 5 agents.

### R13. Role Boundaries (No Overstepping)

`R13.1` **each title strictly within role-plugin scope** — Each title agent MUST operate strictly within its own role-plugin's scope; no cross-title task performance.
`R13.2` **MANAGER governance only no code no design** — MANAGER manages governance/approvals/routing; does NOT write code, design architecture, or coordinate tasks.
`R13.3` **COS staffing lifecycle comms only** — COS manages team staffing/lifecycle/external comms; does NOT design, implement, or integrate.
`R13.4` **ARCHITECT design only no implementation** — ARCHITECT designs architecture/data-models/APIs; does NOT implement code, manage agents, or run CI/CD.
`R13.5` **ORCHESTRATOR coordinates kanban no design no code** — ORCHESTRATOR coordinates tasks/kanban/work distribution; does NOT design architecture or write code.
`R13.6` **INTEGRATOR review CI/CD merge only** — INTEGRATOR handles code review/quality gates/CI-CD/merging; does NOT design architecture or write features.
`R13.7` **MEMBER implements only no design no CI** — MEMBER (programmer) implements features/fixes/tests; does NOT design architecture, manage agents, or run CI/CD.
`R13.8` **overstep detected must refuse route** — An agent detecting an overstep request MUST refuse and route it via COS/ORCHESTRATOR to the correct title.
`R13.9` **role-plugin required to perform role functions** — An agent without its role-plugin installed CANNOT perform that title's role functions.

### R14. Team Resilience (Auto-Recovery)

`R14.1` **deleted required title must be recreated** — COS must immediately recreate any of the 5 required titles that is accidentally deleted.
`R14.2` **missing any base title non-functional** — Without all 5 base title agents, the team is non-functional; no work proceeds.
`R14.3` **COS checks composition on wake and post-delete** — COS MUST check team composition at startup/wake and after any agent-deletion event.
`R14.4` **COS deletion escalates to manager** — If COS itself is deleted, MANAGER must recreate a COS for the team or delete the team.
`R14.5` **recreated agent same title default plugin** — The recreated agent MUST get the same title and default role-plugin as the deleted one.
`R14.6` **incident logged deleted-agent recreation details** — COS MUST log the deletion incident (agent, title, timestamp, recreation) in team records.

### R15. Written Orders & GitHub Trail

`R15.1` **inter-agent command needs written md file** — Every inter-agent command MUST be accompanied by a written .md file using a sender-role-plugin template.
`R15.2` **report back must be written md file** — Every report back MUST be a written .md file using a reporter-role-plugin template.
`R15.3` **attachments published on GitHub not AMP** — Attachments (designs/reviews/specs/reports) MUST be published on GitHub, not sent via AMP.
`R15.4` **AMP carries only GitHub URL** — AMP messages MUST carry only the GitHub issue/comment URL, never file content itself.
`R15.5` **GitHub issue trail is permanent audit log** — The GitHub issue trail serves as the permanent audit log of orders, decisions, deliverables.
`R15.6` **manager exempt from written-order rules** — MANAGER is the only agent exempt from R15.1–R15.4; may send direct AMP instructions.
`R15.7` **role-plugin must ship message templates** — Each role-plugin MUST include message templates for work requests, status reports, approvals, handoffs.

### R16. Password Never Shared with Agents (CRITICAL)

`R16.1` **password never given to agents ever** — The governance password MUST NEVER be given to any agent in an instruction, prompt, or message.
`R16.2` **agents never use user credentials AID only** — Agents MUST NEVER authenticate with user credentials/cookies; agent auth is exclusively via AID session secrets.
`R16.3` **password-protected op triggers UI popup** — A password-protected operation MUST trigger a UI popup the user enters manually.
`R16.4` **manager informs user password needed** — MANAGER MUST inform the user when an operation requires the governance password to be entered in the UI.
`R16.5` **user physically types password never agent** — The user physically types the password in the browser; the agent never sees/stores/transmits it.
`R16.6` **agent receiving password must refuse** — Any agent receiving a governance password in its prompt MUST refuse to use it and ask for UI entry instead.
`R16.7` **scenario tests only exception to password rule** — Scenario test automation is the ONLY exception allowed to pass the password via API for testing.

*(Password-recovery reset flow, R16-adjacent, no sub-rule ids: `POST /api/governance/password/
reset` recovers with no old password via 3 methods — console one-shot code (default,
console-locality gated), email one-shot code to a pre-verified address, or WebAuthn passkey
assertion — each rate-limited and fail-closed; agents still never see or handle the password.
One shared dialog component, `components/governance/PasswordDialog.tsx`, serves every
password prompt.)*

### R17. Mandatory Core Plugin Installation (CRITICAL)

`R17.1` **core plugin mandatory local scope every agent** — Every registered agent MUST have `ai-maestro-plugin` installed `--scope local`; non-negotiable prerequisite.
`R17.2` **install command specified** — Install command is `claude plugin install ai-maestro-plugin@ai-maestro-plugins --scope local` run inside the agent workdir.
`R17.3` **install happens at registration time always** — Core-plugin install MUST happen at registration time regardless of creation path (wizard, import, programmatic).
`R17.4` **core plugin provides foundational skills hooks** — The core plugin provides foundational skills, AMP commands, and hooks every agent needs.
`R17.5` **agent without core plugin non-functional** — An agent without the core plugin is non-functional: no messages, no governance, no AMP, no notifications.
`R17.6` **CreateAgent gate installs core plugin** — `CreateAgent` MUST include a gate installing the core plugin as part of provisioning.
`R17.7` **RegisterAgentFromSession installs before registered** — `RegisterAgentFromSession` MUST install the core plugin before the agent is considered fully registered.
`R17.8` **local scope mandatory not global settings** — `--scope local` is mandatory because the plugin must live in the agent's own project settings, not global.
`R17.9` **install failure flags corePluginMissing** — If core-plugin install fails, registration still succeeds but the agent MUST be flagged `corePluginMissing:true` with a UI warning.
`R17.10` **manager COS periodically verify core plugin** — MANAGER/COS SHOULD periodically verify core-plugin presence and trigger reinstall if missing.
`R17.11` **non-Claude clients need converted core plugin** — Non-Claude clients MUST get the core plugin converted via the Universal IR pipeline before install.
`R17.12` **pipelines detect client type auto-convert** — `CreateAgent`/`RegisterAgentFromSession` MUST detect client type and auto-convert if not claude-code.
`R17.13` **converted plugin preserves features documents loss** — The converted plugin MUST preserve all supportable features; unmappable ones are documented in a loss report, never blocking install.

**R17.B — Core Plugin Protection**

`R17.14` **core plugin cannot be uninstalled** — `ai-maestro-plugin` CANNOT be uninstalled by any agent via UI or API; ChangePlugin MUST reject.
`R17.15` **core plugin cannot be disabled** — `ai-maestro-plugin` CANNOT be disabled via UI or API; re-enable only inside an AIO pipeline.
`R17.16` **UI shows core label no uninstall button** — The UI MUST NOT show an uninstall button on the core plugin; show a "core" protected label instead.
`R17.17` **core plugin never at user scope** — Core plugin MUST NOT be installed at `--scope user`; server disables it at user scope on startup if detected.
`R17.18` **no background enforcement loop only pipelines** — No startup audit / periodic enforcement loop may mutate agent state; compliance is solely the AIO Change* pipelines' post-gates.
`R17.18a` **no auto-register discovered tmux sessions** — Server MUST NOT auto-register discovered tmux sessions; surface read-only until user clicks Revive/Import.

**R17.C — Core Plugin Auto-Update**

`R17.19` **version bump auto-updates core plugin** — An AI Maestro version bump MUST also update the core plugin from its marketplace, registering it if needed.
`R17.20` **server ensures marketplace registered on startup** — Server MUST ensure `Emasoft/ai-maestro-plugins` marketplace is registered on every startup.
`R17.21` **wake rejects if core plugin missing unrepairable** — `wakeAgent` MUST check/install core plugin before launch and REJECT the wake if install fails.

**R17.D — Directory Trust Auto-Accept**

`R17.22` **auto-accept directory trust prompt** — Server MUST auto-accept the "trust this folder" prompt by sending Enter to the tmux session.
`R17.23` **trust auto-accept non-blocking async** — The trust auto-accept MUST run asynchronously and NOT block the wake API response.

### R18. Plugin Continuity on Client Change (CRITICAL)

`R18.1` **client change never strips plugins** — Changing an agent's client MUST NEVER leave it without previously installed plugins; each must be re-emitted for the new client.
`R18.2` **ChangeClient snapshots plugins before uninstall** — `ChangeClient` MUST enumerate all currently installed plugins BEFORE uninstalling anything.
`R18.3` **resolution order native IR fresh-convert** — For each plugin, resolve in order: (a) native new-client version, (b) emit from Universal IR, (c) fresh convert from old client.
`R18.3b` **X-to-Claude conversion lossy must refuse** — Target=claude MUST use canonical Claude source; if none exists, `ChangeClient` MUST REFUSE the lossy conversion.
`R18.3c` **non-Claude IR never reverse-emitted to Claude** — A Universal IR built from a non-Claude source MUST NOT be reverse-emitted to Claude.
`R18.3d` **never convert when native version exists** — `ChangeClient` MUST NEVER convert/emit when a native target-client version already exists; strict 5-step resolution order applies.
`R18.4` **abort before touching agent if any fails** — Only after ALL plugins confirm compatible may old plugins be uninstalled; any single failure aborts before any mutation.
`R18.5` **core plugin subject to R18 too** — The core plugin is subject to R18 in addition to R17 on client change.
`R18.6` **role-plugin conversion preserves name no suffix** — Role-plugins follow the same conversion but keep original name (no `-<client>` suffix), updating `compatible-clients`.
`R18.7` **ChangeClient sets restartNeeded true** — `ChangeClient` MUST set `restartNeeded=true` on success since the client binary must relaunch.
`R18.8` **unmappable feature emits loss report proceeds** — An unmappable old-plugin feature emits a loss report but the conversion MUST still proceed.
`R18.9` **ChangeClient must not call syncRolePlugin** — `ChangeClient` MUST NOT uninstall the role-plugin via `syncRolePlugin` (assumes Claude); handle conversion explicitly.
`R18.10` **governance title unchanged after client change** — After `ChangeClient` succeeds, the agent's governance title MUST NOT change.

### R19. MAINTAINER Title

`R19.1` **MAINTAINER no-team host-level GitHub repo** — MAINTAINER is a no-team, host-level title for maintaining an external GitHub repo, like AUTONOMOUS.
`R19.2` **githubRepo mandatory immutable** — Every MAINTAINER MUST have a non-empty immutable `githubRepo` (owner/repo); changing repo requires reassigning the title.
`R19.3` **one MAINTAINER per repo per host** — Only one active MAINTAINER per `githubRepo` on a host; duplicate assignment MUST be rejected.
`R19.4` **MAINTAINER poll-triage-fix-publish workflow** — MAINTAINER polls GitHub issues every 5 min, diffs a ledger, triages, fixes, tests, and publishes via `scripts/publish.py`.
`R19.5` **uses host gh CLI auth ledger diff** — MAINTAINER uses host `gh` CLI auth and a local processed-issues ledger to detect new issues; no webhooks.
`R19.6` **feature requests only from authenticated gh user** — Feature/change proposals accepted ONLY from the locally-authenticated `gh` user; bug reports from anyone.
`R19.7` **no destructive git ops without manager approval** — MAINTAINER MUST NOT force-push, rewrite history, delete tags/branches without explicit MANAGER approval.
`R19.8` **pre-publish checklist tests version hooks** — Before publishing, MAINTAINER MUST confirm tests pass, version bump is warranted, R18 continuity holds, and honor pre-push hooks.
`R19.9` **MAINTAINER messaging peers manager cos autonomous** — MAINTAINER can message/be-messaged by MANAGER, COS, AUTONOMOUS, other MAINTAINERs, and the user; team workers route via COS/MANAGER.
`R19.10` **MAINTAINER bound to maintainer role-plugin** — MAINTAINER title is bound to `ai-maestro-maintainer-agent`; also requires the R17 core plugin.
`R19.11` **MAINTAINER hibernation-safe ledger persists** — MAINTAINER can be hibernated safely; polling stops and resumes on wake, ledger persists across cycles.

### R20. Marketplace Governance

*(Context, not a numbered rule: three-container model — one remote marketplace
(`Emasoft/ai-maestro-plugins`) + two local SOURCE containers `~/agents/role-plugins/` and
`~/agents/custom-plugins/`, each holding per-client `marketplace-<client>/` subfolders + a
shared `.abstract/` IR hub. A **container** ≠ a **marketplace**: a container may hold many
per-client marketplaces. CRITICAL clarification block: the 3 local containers are SOURCE
STORAGE / publishing surfaces only — a plugin always LIVES at its client's own install target
(e.g. `~/.claude/plugins/cache/…`), reached via that client's install protocol, regardless of
source origin (GitHub URL, local folder, one of the 3 local marketplaces, or a remote
marketplace). AI Maestro writes into the 3 local containers only when it authors/converts a
plugin, and NEVER deletes from them.)*

`R20.1` **one remote two-plus-core local containers** — AI Maestro ships one remote marketplace and 2 offline containers (role-plugins, custom-plugins), each holding per-client marketplace subfolders + a shared `.abstract/` IR hub.
`R20.2` **core plugin required local scope mirrors R17** — Every agent MUST have the core plugin installed `--scope local` (mirrors R17, the core-plugin-presence invariant).
`R20.3` **server verifies R20.2 forces hibernate** — On every interaction, server MUST verify R20.2; non-compliant agents MUST be forced to hibernate until compliant.
`R20.4` **title default role-plugin per compatible-titles** — Each agent MUST have the default (or compatible) role-plugin for its title installed locally; AUTONOMOUS is no longer "(none)".
`R20.5` **default role-plugin auto-installed on title grant** — The default role-plugin MUST auto-install on title grant unless a different compatible plugin is explicitly chosen.
`R20.6` **non-Claude client gets converted default plugin** — Non-Claude-client agents MUST get the converted default role-plugin, preferring any existing native version.
`R20.7` **ChangeClient re-emits all plugins unless native exists** — On `ChangeClient`, every installed plugin MUST be re-emitted for the target client unless a native version already exists (see R18).
`R20.8` **ordinary plugin IR stored at container abstract** — An ordinary converted plugin's Universal IR MUST be stored at `~/agents/custom-plugins/.abstract/<name>/plugin-universal-ir.yaml`.
`R20.9` **role-plugin IR stored separately isolated** — A role-plugin's Universal IR MUST be stored at `~/agents/role-plugins/.abstract/<name>/`, isolated from the ordinary-plugin namespace.
`R20.10` **core plugin update propagates via claude update** — Core-plugin updates MUST apply via `claude plugin update` (Claude) or re-conversion + reinstall for other clients (core-plugin-currency invariant).
`R20.11` **server checks all marketplaces for plugin updates** — Server MUST check for updates on every non-core plugin across the default and all per-client marketplaces, notifying affected agents.
`R20.12` **emitted conversions re-emit on original update** — When an original plugin updates, every previously emitted converted copy MUST be re-emitted and version-bumped in its marketplace.
`R20.13` **agent names UUIDs host-wide unique** — Agent names and UUIDs MUST be unique host-wide; collisions rejected at creation (409).
`R20.14` **host maintains readable identity registry** — Each host MUST maintain a read-only-consultable identity/UUID registry for cross-host AMP routing.
`R20.15` **privileged action requires AID-signed token** — Any privileged action requires an AID-signed token presented to the API; server rejects calls lacking a valid AID.
`R20.16` **identity authority AMP provider or spawning host** — Identity authority for an agent is either an AMP third-party provider or the AI Maestro host that spawned it.
`R20.17` **role-plugins need fourfold identity validation** — Role-plugins MUST be identified via `.agent.toml` + the fourfold-identity check; failures are NOT treated as role-plugins.
`R20.18` **per-client marketplace must conform to client spec** — Every per-client marketplace MUST conform exactly to that client's marketplace schema; no invented fields, no path traversal.
`R20.19` **optional plugins not subject to auto-reinstall** — Optional local-scope plugins beyond CORE+TITLE are NOT subject to the R20.3 auto-reinstall enforcement loop.
`R20.20` **scope isolation user vs local disjoint** — User-scope and local-scope plugin listings/enable-state MUST be completely disjoint and independent.
`R20.21` **per-client marketplace folders independent registration** — Converter/validator MUST treat each per-client marketplace folder as independent, registered separately with that client's CLI.
`R20.22` **shared abstract IR never duplicated per client** — The container-level `.abstract/` IR hub is shared across all per-client marketplaces and MUST NOT be duplicated per-client.
`R20.23` **multi-client role-plugin stored per-client copy** — A multi-`compatible-clients` role-plugin MUST be stored as a separate emitted copy in each compatible client's marketplace; never symlinked.
`R20.24` **.agent.toml presence is sole role-vs-custom marker** — Presence of `<name>.agent.toml` is the SOLE marker distinguishing role-plugins from custom plugins; custom plugins MUST NOT contain it.
`R20.25` **core-plugins container non-Claude only** — A third `~/agents/core-plugins/` container holds converted core-plugin copies for non-Claude clients ONLY; Claude never uses it.
`R20.26` **plugin names immutable no renaming** — Plugin names (folder + manifest) are immutable once created; no API/UI/script may rename an existing plugin.
`R20.27` **manifest name must equal folder name** — Every plugin's manifest `name` field MUST exactly equal its folder name across all client formats.
`R20.28` **five canonical marketplace folder patterns only** — Only 5 valid local marketplace folder patterns exist under `~/agents/`; no other pattern is ever invented.
`R20.29` **source containers are storage not install target** — The 3 local-marketplace containers are SOURCE STORAGE only; a plugin LIVES at its client install-target, reached via that client's own protocol.
`R20.30` **install/uninstall scoped local vs user semantics** — Every install/uninstall lands in exactly one scope (LOCAL per-agent or USER global); each scope's UI surface and uninstall must not touch the other.
`R20.31` **local source folders user-owned never deleted** — The 3 local-source containers are user-owned; AI Maestro writes but NEVER deletes from them — removal is the user's responsibility.

### Invariants (Must Never Be Violated) — plain-numbered, cross-reference R-rules, NOT part of R1–R49 space

`INV1` **COS-membership invariant** — `team.chiefOfStaffId===agentId` implies `team.agentIds.includes(agentId)`.
`INV2` **singleton-MANAGER invariant** — at most one agent has `managerId===agentId` globally.
`INV3` **single-team invariant** — a non-MANAGER agent appears in at most one team's `agentIds`.
`INV4` **name-uniqueness invariant** — no two teams share a case-insensitive name.
`INV5` **COS-immutability invariant** — COS title is removable only by deleting the team, never by reassignment.
`INV6` **manager-team invariant** — teams cannot be active (non-blocked) without a MANAGER on the host.
`INV7` **team-agent-lifecycle invariant** — team agents cannot be woken while teams are blocked.
`INV8` **title-plugin invariant** — every agent (incl. AUTONOMOUS) has exactly one role-plugin matching its title at rest; only the transient Change* window has zero.
`INV9` **minimum-composition invariant** — every team has ≥5 agents covering COS/ARCHITECT/ORCHESTRATOR/INTEGRATOR/MEMBER.
`INV10` **role-boundary invariant** — no agent performs tasks outside its title's role-plugin scope.
`INV11` **team-resilience invariant** — deleted core title agents are immediately recreated by COS (or MANAGER for COS).
`INV12` **written-orders invariant** — all inter-agent commands/reports are written .md files with GitHub attachments (MANAGER exempt).
`INV13` **password-secrecy invariant** — the governance password is never transmitted to, stored by, or used by any agent.
`INV14` **core-plugin-presence invariant** — every registered agent has `ai-maestro-plugin` installed `--scope local`.
`INV15` **core-plugin-protection invariant** — the core plugin cannot be uninstalled/disabled/moved to user scope on any agent.
`INV16` **core-plugin-currency invariant** — the core plugin updates whenever AI Maestro itself updates.
`INV17` **plugin-continuity invariant** — a client change re-emits+reinstalls every old-client plugin for the new client; no agent left without plugins.
`INV18` **MAINTAINER-repo-uniqueness invariant** — at most one active agent holds a given `githubRepo` at a time.
`INV19` **marketplace-source-path invariant** — every per-client manifest `source` starts with `./`, resolves inside its own `marketplace-<client>/` root, conforms to that client's spec.
`INV20` **IR-storage-location invariant** — converted-plugin Universal IR lives at the CONTAINER level, never inside a per-client marketplace subfolder, never duplicated per client.
`INV21` **scope-isolation invariant** — user-scope and local-scope plugin lists/enable-state are fully disjoint.
`INV22` **container-marketplace separation invariant** — `role-plugins/`/`custom-plugins/` are containers, never themselves registered as marketplaces; only their `marketplace-<client>/` subfolders are.

### R21. All-In-One (AIO) Pipeline Architecture (CRITICAL — IRON)

*(Opens with the user's verbatim 2026-05-06 composition directive: macro AIO API functions
must handle cross-cutting work by calling OTHER AIO functions internally — e.g.
`UninstallMarketplace` must internally cascade through per-agent `ChangePlugin` for every
installed plugin before removing the marketplace itself, never duplicating the logic inline.
"Only one way to do one thing, one single piece of code to debug in the whole codebase.")*

`R21.0` **AIO defined single pipeline function** — An AIO function is the ONLY way to perform a sensitive operation: gated pre-checks, one execution, gated post-repairs, always leaving valid state.
`R21.1` **one AIO per operation no duplicate paths** — Exactly ONE AIO function exists per sensitive mutation; no other path duplicates it; thin wrappers/aliases forbidden.
`R21.2` **helpers must be pure no side effects** — Helper functions MUST be read-only; any function with side effects (incl. mutating CLI shell-outs) MUST be a full-gated AIO.
`R21.3` **authorization inside AIO not in caller** — Callers verify identity only; all authorization decisions happen inside the AIO's Gate 0, never duplicated in the route layer.
`R21.4` **AIO must call other AIOs never reimplement** — An AIO needing another AIO's function MUST call it, never re-implement the primitive directly.
`R21.5` **naming convention Change vs Install/Uninstall scope** — `Change*` = one target's config; `Install/Uninstall/Update*Plugin` = plugin-wide across all installs; `*Marketplace` cascades through the plugin verbs.
`R21.6` **mandatory destructive cascade chain** — `UninstallMarketplace` MUST cascade through `UninstallPlugin` → per-agent `ChangePlugin`, else agents break with dangling settings keys.
`R21.7` **exactly six plugin marketplace API surfaces** — The user-facing API exposes exactly 6 plugin/marketplace operations; no scattered extra endpoints mutate this state.
`R21.8` **settings endpoints not counted as plugin ops** — Endpoints reading/writing plugin-policy settings are NOT plugin operations and don't count against the six.
`R21.9` **gate numbering G-prefix EXE PG-prefix** — Every AIO uses exact gate numbering: `G00-G99` pre-execution, `EXE` (unique, unnumbered), `PG01-PG99` post-execution.
`R21.10` **atomic gates one check per gate** — Each gate MUST check EXACTLY one condition; composite conditions inside one check are OK, multiple distinct checks are not.
`R21.11` **canonical pre-execution gate sequence** — Pre-execution gates follow the canonical sequence: auth, per-field validation, context resolution, security checks, idempotency, dependency, status, variant.
`R21.12` **execution is unnumbered EXE step** — The mutation itself is tagged `EXE:` and is NEVER assigned a `G##` number.
`R21.13` **post-gates always run even if EXE skipped** — Post-execution gates MUST ALWAYS run, even when the idempotency gate skipped EXE, to repair stale state.
`R21.14` **variant-specific gates bracketed sequential** — Multi-variant behavior MUST use separate sequential `[VariantName]`-bracketed gates, never if/else in one gate.
`R21.15` **idempotency gate skips EXE not post-gates** — An idempotency gate SHOULD skip EXE when desired state already holds, but post-gates still run.
`R21.16` **protected resource four-layer defense** — Protected resources need 4 defense layers: pre-gate guard, post-gate repair, startup audit, UI hidden-button protection.
`R21.17` **AIO result contract success operations log** — Every AIO MUST return `{success, error?, operations[], ...}` with an ordered operations debug trail.
`R21.18` **caller must trust result no post-mutation** — Callers MUST provide auth context, trust the AIO result, and NEVER perform additional mutation/cleanup/error-suppression after the call.
`R21.19` **nine forbidden anti-patterns list** — Nine named anti-patterns (impure helper, shortcut wrapper, duplicate auth, caller cleanup, skipped post-gates, non-atomic gate, numbered EXE, tangled variants, inlined cascade, HTTP loopback) are forbidden.
`R21.20` **consolidation procedure scattered-to-AIO** — Consolidating scattered duplicate functions into one AIO follows a 7-step catalog→union→create→replace→delete→verify procedure.
`R21.21` **audit checklist every AIO-touching PR** — Every PR touching an AIO must answer a 6-point compliance checklist (composition, cascade, purity, atomicity, variants, post-gates).
`R21.22` **operations needing an AIO criteria** — An operation needs an AIO if it writes state, has auth requirements, risks inconsistency, is duplicated elsewhere, or has cleanup side effects; pure reads don't.

### R22. GitHub Authorship Self-Identification (USER-set baseline)

`R22.1` **every GitHub write self-identifies author** — Every agent GitHub write (issue/PR/comment/review/discussion/release) MUST begin with a one-line self-identification of the authoring agent/role/plugin.
`R22.2` **recommended self-id leading line format** — Recommended leading line: `_Posted by the Claude developing **<plugin-or-role>** (via the shared @<owner> gh auth)._`
`R22.3` **commit trailer Agent plugin-slug** — Commit messages SHOULD carry an `Agent: <plugin-slug>` trailer using the stable package slug, not a freeform role.
`R22.4` **anti-impersonation clarity rationale** — This is an anti-impersonation/clarity convention; without it, posts under the shared identity are indistinguishable.
`R22.5` **mirrored as PRRD golden rule G1.1** — Mirrored as the PRRD baseline golden rule G1.1 (user-set, immutable to MANAGER).

### R23. Plugin↔Server Decoupling via the Frozen CLI Layer (CRITICAL — IRON)

`R23.1` **no plugin element calls server API directly** — No plugin element (skill/agent/command/hook/MCP/script/settings) may call `/api/...` directly or instruct an agent to.
`R23.2` **all server access via frozen CLI layer** — All server access MUST go through the frozen-interface CLI/script layer (`aimaestro-*.sh`, `amp-*.sh`, `aid-*.sh`).
`R23.3` **scripts split api-dependent vs plugin-side** — Every script/hook splits into an api-dependent CLI part (in ai-maestro) and a non-api part (in the plugin).
`R23.4` **CLI interface frozen new-capability-new-CLI** — The CLI skill-facing interface is FROZEN; new capability = new CLI, never a changed interface (except security fixes).
`R23.5` **no element-level exception not even core plugin** — No plugin element, not even the core `ai-maestro-plugin`, is exempt from the API-decoupling boundary.
`R23.6` **bright-line test grep api slash** — Bright-line test: `grep -rn '/api/'` over a plugin tree shows no direct-call instructions.
`R23.7` **frozen surface is SCRIPT-MANIFEST not local-bin** — The frozen surface is `docs/SCRIPT-MANIFEST.md` generated from source, never a host's accumulated `~/.local/bin`.
`R23.8` **announcing a verb is part of shipping it** — A capability not announced in the manifest does not discharge R23; announcing a new verb is part of shipping it.

### R24. Proactive Global Memory

`R24.1` **one global janitor memory system only** — Every agent (main+sub) uses the ONE global janitor-hosted markdown memory via the global recall/write/update skills.
`R24.2` **recall before acting write after learning** — Recall-before-acting (symptom-indexed) precedes debugging/design-decisions; write/update-after-learning follows solving.
`R24.3` **memory directive propagates to subagents** — The memory directive propagates into every spawned sub-agent, not just the main agent.
`R24.4` **no per-plugin memory system allowed** — Plugins ship NO per-plugin memory system; the global skills+rule are the sole surface.
`R24.5` **three scopes LOCAL PROJECT USER** — Three memory scopes exist: LOCAL (machine-private), PROJECT (git-tracked+pushed+shared), USER (janitor plugin-data, cross-project).
`R24.6` **PROJECT scope forbids secrets local-paths PII** — PROJECT scope MUST NOT contain secrets, local paths, hostnames, or PII, enforced by the `memory-scope-leak` detector.

### R25. Three-Pillars Task System (TRDD / PRRD / Kanban)

`R25.1` **TRDD PRRD Kanban proactive role-appropriate use** — Every agent uses TRDD/PRRD/Kanban proactively but role-appropriately via core-plugin skills; no per-plugin reimplementation.
`R25.2` **mechanics live in rules skills not restated** — PRRD/TRDD/Kanban mechanics live in `~/.claude/rules/` and core skills, not restated in governance; this rule binds proactive ecosystem use.

### R26. Identity Immutability — No Self-Mutation of Title / Role / Name / AID (CRITICAL — IRON)

`R26.1` **no self-change of title or role-plugin** — No agent may change its own TITLE or ROLE-plugin; only USER/MANAGER/own-team COS may.
`R26.2` **no self-change name or AID** — No agent may change its own NAME or AID token; only USER/MANAGER/own-team COS, and only on compromise/security issue.
`R26.3` **COS identity authority scoped to own team** — A COS's R26.1–R26.2 authority is scoped strictly to its own team's agents; cross-team identity changes are forbidden.

### R27. Self-Install Only via Core-Plugin Skills, With Approval + CPV Scan (IRON)

`R27.1` **self-install needs manager or COS permission** — An agent may self-install extensions only after obtaining MANAGER (no team) or own-COS (in team) permission.
`R27.2` **install goes through core-plugin skills only** — Self-install MUST go through core `ai-maestro-plugin` skills, never a direct client-CLI call (consistent with R23).
`R27.3` **server CPV-scans every install before applying** — The server MUST CPV-security-scan every extension before install; a failing scan refuses the install.

### R28. Three-Check API Authorization (AID → Title → Portfolio Token) (CRITICAL — IRON)

`R28.1` **every agent op requires AID authentication** — Every agent API operation via the CLI/script layer requires AID authentication.
`R28.2` **server checks AID then title then token** — Server verifies, in order: (1) AID identity, (2) TITLE privilege for the op, (3) required portfolio approval/mandate token when needed.
`R28.3` **all three checks must pass never trust client** — The request succeeds only if all 3 checks pass; server NEVER trusts client-supplied id/title/scope.

*(401-before-403 note, R28-adjacent, no sub-rule id: an unauthenticated attempt against a rule
enforced elsewhere returns HTTP 401 before the AUTHZ-shaped 403 is ever reached; both are
equally conclusive rejection signals.)*

### R29. MANAGER Team & Agent Lifecycle Authority (IRON)

`R29.1` **manager creates team plus sole COS** — MANAGER creates/deletes teams on its own authority; team creation auto-creates ONLY the COS, who then creates the other 4 base members. *(4.2.1 correction: previously mis-stated as "COS + the 5 basic members" — a miscount and a wrong-actor error; corrected to align with R12.1/R12.2/R31.1.)*
`R29.2` **manager may mandate COS extra members** — MANAGER may alternatively mandate the COS to populate the team with specific tailored extra MEMBER agents.
`R29.3` **manager creates deletes autonomous maintainer** — MANAGER may create and delete AUTONOMOUS and MAINTAINER agents on its own authority.

### R30. COS Agent-Creation Requires a MANAGER Mandate; the 5-Member Base Is Invariant (IRON)

`R30.1` **COS needs manager approval unless mandated** — COS requires MANAGER approval to create agents unless the MANAGER already granted a team-creation mandate.
`R30.2` **mandate authorizes 5-base plus specialized members** — A team-creation mandate authorizes the 5-base structure plus specialized MEMBER agents; the 5-base MUST always be present.
`R30.3` **customization limited to extra member agents** — Customization under mandate is limited to extra MEMBER agents from existing role-plugins; no non-MEMBER agents may be created this way.

### R31. Incomplete-Team Freeze (IRON)

`R31.1` **incomplete team frozen only COS active** — A team missing any of the 5 base members is FROZEN: only COS is active, all others hibernated until COS completes staffing.
`R31.2` **team unfrozen only when all 5 configured** — A team becomes operative only once all 5 basic members exist and are configured.

### R32. No Sudo Gates for Agents — AID Is Sufficient; Sudo Is USER-via-UI Only (CRITICAL — IRON; supersedes prior agent-sudo behavior)

`R32.1` **agents never sudo AID derives authority** — Agents never require sudo gates/tokens; they authenticate via AID, and the server derives identity+title+tokens from it.
`R32.2` **sudo requested only of user via UI** — A sudo password may be requested ONLY of the USER, only via the UI; no agent-facing route is sudo-gated.
`R32.3` **supersedes agent X-Sudo-Token design** — This supersedes any prior agent-supplied `X-Sudo-Token` design; strict routes stay sudo-gated for USER/UI, agents use the R28 three-check.

### R33. Signed-Ledger Recovery of Agent Auth State (IRON)

`R33.1` **auth-token loss recovered from signed ledger** — On error/data-loss in an agent's auth tokens, the server reconstructs its history and recovers status+auth from the signed ledger.

### R34. The Signed Ledger Is the Ultimate Source of Truth (CRITICAL — IRON)

`R34.1` **untrusted AID without ledger history refused** — A valid-looking AID with no ledger emission/association history is untrusted; the API request MUST be refused.
`R34.2` **imported agent re-issues AID via sudo** — An imported agent undergoes approval to re-issue a NEW AID, requiring USER sudo password, recorded in the ledger.

### R35. Foreign Agent/User Host Approval (CRITICAL — IRON)

`R35.1` **foreign agent user needs MAESTRO approval** — Any agent or user from another host MUST be approved by this host's MAESTRO before its AID is accepted.
`R35.2` **approval only MAESTRO UI sudo ledger-recorded** — Approval can be made only by MAESTRO via UI with sudo password, recorded in the signed ledger.

### R36. Users Have AIDs; One MAESTRO Per Host (IRON)

`R36.1` **native and foreign users have AIDs** — Native and foreign users also have an AID, with far fewer restrictions than agents bearing the USER title.
`R36.2` **exactly one MAESTRO per host sole admin** — A user promoted to MAESTRO is the sole admin; there is exactly ONE MAESTRO per host.

### R37. MAESTRO and the Single MAESTRO-DELEGATE (CRITICAL — IRON)

`R37.1` **manager obeys only its MAESTRO** — The MANAGER role agent obeys ONLY the MAESTRO user, not other users.
`R37.2` **single delegate suspends original MAESTRO** — MAESTRO may create ONE MAESTRO-DELEGATE at a time; while delegated, the original MAESTRO title is suspended (no two MAESTROs coexist).
`R37.3` **MAESTRO may recall delegate anytime** — The MAESTRO may recall the MAESTRO-DELEGATE title at any time, restoring itself.
`R37.4` **delegate cannot alter MAESTRO or its password** — The delegate has no power over MAESTRO/DELEGATE titles or the MAESTRO's attributes/password; sudo prompts use the delegate's own password.

### R38. Non-MAESTRO User Restrictions (IRON)

`R38.1` **only MAESTRO changes agents teams exception own-assistant** — Only MAESTRO may create/change agents/teams, except a user may edit their OWN ASSISTANT's profile within R39.4 limits.
`R38.2` **user messages only own assistant COS manager** — A user may message only their own ASSISTANT, own-team COS, and MANAGER — never other users; terminal access limited to own ASSISTANT.
`R38.3` **users subordinate to manager COS cannot order** — Normal users are subordinate to MANAGER/COS; they cannot order them, only ask help on assigned tasks.

### R39. Users Have No Terminal/Client → the ASSISTANT Agent (CRITICAL — IRON)

`R39.1` **user auto-assigned ASSISTANT no terminal own** — Users have no terminal/chat on their own profile; each is auto-assigned an ASSISTANT-title agent (MAESTRO exempt, has MANAGER).
`R39.2` **ASSISTANT runs combined manager-maintainer plugin no governance** — ASSISTANT runs the (still to-be-created) `ai-maestro-assistant-role-agent`, a MANAGER+MAINTAINER combination, without agent/team-creation or governing powers. *(4.4.0 revision — was "MANAGER planning + AUTONOMOUS programming".)*
`R39.3` **user interacts only via own ASSISTANT terminal** — The user interacts only via their own ASSISTANT's terminal; selecting any other agent shows no terminal, no edit ability.
`R39.4` **ASSISTANT four locked fields MAESTRO-only** — ASSISTANT has no team; NAME/TITLE/ROLE-PLUGIN/TEAM are read-only to the user, changeable only by MAESTRO with sudo.
`R39.5` **ASSISTANT obeys only its bound user isolated** — ASSISTANT obeys ONLY its bound user (not even MAESTRO), works in isolation, outside the governance chain, never a mandate target. *(4.4.0 revision — was "obeys only its user and the MAESTRO".)*
`R39.6` **ASSISTANT lifecycle bound to user cannot delete alone** — An ASSISTANT cannot be deleted independently; only deleting the USER cascades a soft-delete to its ASSISTANT.
`R39.7` **ASSISTANT invisible inherits user tasks permissions** — A user's ASSISTANT is invisible to other agents but inherits all tasks/permissions sent to the user.

### R40. Foreign-User Creation Approval (IRON)

`R40.1` **foreign users need MAESTRO approval every creation** — Non-native users are subject to all R38 restrictions AND require MAESTRO's approval for every agent/team creation.
`R40.2` **manager may restrict commands per foreign user** — MANAGER may restrict specific API commands to specific foreign users, per MAESTRO's instructions.

### R41. APPROVAL vs MANDATE (the two authorization protocols)

`R41.1` **approval bottom-up agent proposes routes** — APPROVAL is bottom-up: agent authors a proposal TRDD, routes to the required authority, gets approved, then executes.
`R41.2` **mandate top-down cannot be refused** — MANDATE is top-down: authority authors a `mandate:true` TRDD directly in tasks; a verified in-scope mandate cannot be refused, only flagged.
`R41.3` **mandate valid only within issuer's own tier** — An authority may mandate only within its own tier; a TRDD is born approved iff `authority(mandated-by)>=authority(min-approval-requirement)`.
`R41.4` **authority ladder total fixed no agent is user** — The authority ladder is fixed: `none(0)<orchestrator(1)<chief-of-staff(2)<manager(3)<user(4)`; no agent may ever hold `user`.
`R41.5` **no self-approval manager included** — Nobody may approve their own proposal, MANAGER included; self-refuse (withdrawal) is permitted.
`R41.6` **golden PRRD change always needs MAESTRO** — A GOLDEN PRRD change always requires the MAESTRO/USER; no mandate can substitute.

*(Tier-floor table, R41-adjacent: Tier0/none=own-scope+DERIVED+reversible+baseline-as-is;
Tier1/ORCH-or-COS=team-internal coordination; Tier2/MANAGER=cross-team/SILVER-PRRD/release/
baseline-deviation/.github/another-project; Tier3/MAESTRO-USER=GOLDEN-PRRD/promote-demote/
shared-credentials/irreversible. Implementation-status note: server-enforced since `d7531e53`
via the `manage-trdd` AuthAction refusing under-authorized/user-tier/self approvals;
signature-enforced since ai-maestro#47 via a per-card Ed25519 portfolio token verified by
`aimaestro-trdd.sh verify`, which answers from the token not the card's prose; content is
NOT frozen by the token — only card identity is; `OPERATIONS_REQUIRING_TOKEN` remains OFF
by deliberate choice.)*

### R42. No Agent May Drive Another Agent — Messaging Is the ONLY Channel (CRITICAL — IRON)

`R42.1` **no injecting command keystroke into another session** — No agent may inject a command/keystroke/prompt/queued input into another agent's session by API, CLI, or tmux; ABSOLUTE.
`R42.2` **no title exemption manager cos bound too** — No title is exempt; MANAGER and COS are bound exactly as every other agent — a directive is a message, not a keystroke.
`R42.3` **messaging AMP only channel per R6 graph** — The AMP messaging system is the ONLY channel by which one agent may influence another, governed by the R6 comm graph.
`R42.4` **self-drive on own session remains permitted** — An agent may drive its OWN session (`/compact`, own panel, own queue); the prohibition targets only another agent.
`R42.5` **sole exception janitor global switches** — Sole exception: the janitor's few GLOBAL operations (disarm/rearm, pause/unpause heartbeat, global reload) — machine-wide, not agent-targeted.
`R42.6` **manager COS retain non-injection config authority** — MANAGER/COS retain separate non-injection authority to change an agent's configuration/TEAM/TITLE; configuring is not driving.

*(Honest-limit note, R42-adjacent: the tmux channel is NOT closed — all agents share one OS
uid, so `tmux send-keys -t <other>` bypasses the API regardless of policy; R42 is
tamper-evident (API + rule-injected), not tamper-proof, pending per-agent OS isolation
(TRDD-a1019073). Prior superseded design: `send-command` let MANAGER drive any agent and COS
drive its own team via 6 routes, now revoked per TRDD-BF3JN4TL.)*

### R43. Multi-Host Governance Scope (IRON)

`R43.1` **one MAESTRO one manager per host** — Many hosts may share a Tailscale VPN; each host has exactly one MAESTRO user and one MANAGER agent.
`R43.2` **MAESTRO governs only own-host agents users** — A MAESTRO/MANAGER may govern (approve/mandate/create/destroy/configure) only agents/users registered on its own host.
`R43.3` **foreign agent governed only by its own host** — An agent/user on another host can be governed ONLY by that host's MAESTRO; no cross-host governance authority.
`R43.4` **only migration and groups cross host boundary** — Multiple MAESTROs coexist without conflict; the only cross-host channels are MANAGER-MANAGER migration (R44) and cross-host groups (R45), neither grants governance.

### R44. Cross-Host Agent Migration (IRON)

`R44.1` **agents relocatable export bundle contents** — All agents are relocatable by design; the migration export bundle is conversation JSONL + workdir extensions + managed Docker containers + zipped workdir.
`R44.2` **migration needs double manager approval** — Cross-host migration requires DOUBLE approval — BOTH source-host and destination-host MANAGERs must approve.
`R44.3` **servers auto-coordinate transfer after approval** — Only after both MANAGERs approve do the two servers permit the transfer; the actual move is automated (export→transfer→import).
`R44.4` **destination subject to R35 foreign approval** — The destination host accepting the arriving agent is subject to R35 (foreign-agent AID acceptance via MAESTRO approval + ledger).
`R44.5` **migration distinct from intra-host team transfer** — Cross-host migration (R44) is distinct from intra-host team transfer (R5): R5 is same-host COS-approved, R44 is cross-host dual-manager-approved.

### R45. Teams Are Same-Host; Groups May Span Hosts (IRON)

`R45.1` **teams require same-host membership migrate first** — A team requires all its agents on the SAME host (the 5-role base is host-local); joining another host's team requires migration first (R44).
`R45.2` **groups may span hosts no governance** — A group MAY include agents from different hosts; a group is a broadcast chat room, not a governance unit.

### R46. Unified Cross-Host Sidebar; User and Paired Agent Both Listed (IRON)

`R46.1` **one unified sidebar list all hosts** — The sidebar shows one unified list of all agents AND users, same-host or cross-host, divided only by teams/groups.
`R46.2` **user and paired agent both listed distinct** — A user and its paired agent (MAESTRO+MANAGER, normal-user+ASSISTANT) both appear as distinct entities; a user is not its agent.
`R46.3` **paired-agent authority differs manager governs assistant does not** — The paired agent's authority differs by pairing: MANAGER governs its host; ASSISTANT does not govern, works only for its bound user.

### R47. VPN-Unique User Names; Remote Normal-User Registration (IRON)

`R47.1` **user names unique across whole VPN** — User names MUST be unique across the ENTIRE Tailscale VPN (all hosts), not merely per-host; registration rejects a taken name.
`R47.2` **normal user may register change password remotely** — A normal (non-MAESTRO) user may register remotely on any host and change their own password remotely.

### R48. MAESTRO Console-Presence — Registration and Password Change Are Local-Only (CRITICAL — IRON)

`R48.1` **MAESTRO registration console-only never remote** — A MAESTRO user may be registered ONLY from the physical host machine, never a remote browser; no setting can change this.
`R48.2` **presence verified on registration and password change** — Physical presence MUST be verified at MAESTRO registration/first-login and every MAESTRO password change, via console-presence.
`R48.3` **MAESTRO password change console-only** — A MAESTRO password change cannot be made remotely — console only; a normal user's password change is NOT so restricted.
`R48.4` **R48 extends R16 console-presence work** — R48 extends R16 (password secrecy) and binds MAESTRO registration+login to console presence, the not-yet-built halves.

### R49. The Refusal Protocol — An Approver Is a Guide, Not a Gate (CRITICAL — IRON)

`R49.1` **valid refusal names defect bar invitation** — A refusal MUST name (a) the precise defect, (b) the bar for acceptance, (c) an invitation to re-propose; a bare "no" is itself a defect.
`R49.2` **refuse implementation never the need** — Refuse the implementation, never the need; a refusal is measured by what the proposer does NEXT, not just correctness.
`R49.3` **from-draft corollary no destruction without defect** — A refusal naming no defect does NOT authorize stripping/deleting dependent work; the need stands until a defect is named; ask before destroying if unclear.
`R49.4` **message is channel tool is paperwork** — A decision is DELIVERED as a message with arguments through revision rounds; `column:refused` only RECORDS it; a GitHub issue is the channel absent an AMP thread.
`R49.5` **iterate refine re-propose rounds are process working** — Several refine-and-re-propose rounds per proposal is the process working, not failing; binds every authority and the agent when refused.
`R49.6` **refusal and defect recorded where actionable** — The refusal AND its named defect MUST be recorded on the governing GitHub issue and/or the TRDD Approval-log so the bar is greppable.

---

## §0 (Canonical source + copies) — summary, not R-numbered

Declares `docs/GOVERNANCE-RULES.md` the single canonical source; every rule change MUST be
mirrored, in the SAME commit, across 9 dependent-copy categories: (0.2) doc mirrors
(`README.md`, `CLAUDE.md`, TRDDs, scenario-rules doc — never copy rule TEXT into the scenario
doc); (0.3) the 8 role-plugin main-agent personas (each embeds a named subset of rules;
republish via `scripts/publish.py`, never hand-edit the plugin cache); (0.4) 4 core-plugin
skills (`team-governance`, `agent-messaging`, `agent-identity`, `team-kanban`); (0.5) 7 TS
enforcement files (`element-management-service.ts`, `governance-service.ts`,
`communication-graph.ts`, `ecosystem-constants.ts`, `team-registry.ts`, `agent-auth.ts`,
`sudo-fetch.ts`+`security-registry.json`, `server.mjs`); (0.6) 6 API route groups; (0.7) 4 UI
components; (0.8) 12 named governance-testing scenarios; (0.9) 3 validation/linter scripts.
6-step update protocol: edit canonical → bump version → walk every §0.2-0.9 category → update
the §0 index itself → commit all atomically → republish affected role-plugins → run the
affected SCEN-NNN scenarios.

## §TERMINOLOGY (TITLE / ROLE / PERSONA) — summary, not R-numbered

Three orthogonal layers per agent: **TITLE** = governance/permission class (`agent.
governanceTitle`, 8 values per R3.1); **ROLE** = the role-plugin main-agent currently run,
cited as `<plugin-name>:<main-agent-name>@<marketplace>` (`agent.rolePlugin`); **PERSONA** =
the concrete running instance — name + AID + avatar + workdir (`agent.name`+`.label`+`.aid`+
`.workingDirectory`+`.avatarPath`). Only PERSONA has 1:1 cardinality with a tmux session;
TITLE and ROLE are swappable without losing identity. Key invariants: TITLE constrains which
ROLEs are installable (`compatible-titles`); N:1 — many ROLEs can satisfy one TITLE; R9.13 —
every persisted agent MUST carry exactly one ROLE; AUTONOMOUS is never "no role-plugin". A
role-plugin is defined purely by 2 structural conditions (a `.agent.toml` with
`compatible-titles`+`compatible-clients`, and a persona `.md` carrying the governance text) —
storage location and authoring tool (Haephestos) are NOT defining properties.

## Role-Based Permission Matrix — closing table, not R-numbered

A quick-reference table (Action × {MEMBER, COS-own-team, ORCHESTRATOR, ARCHITECT/INTEGRATOR,
MANAGER, AUTONOMOUS}) restating join/leave team, add/remove agent, assign COS, create/delete
team, transfer create/approve, wake/hibernate, and messaging permissions already stated in
R3-R6 and R9-R10. The doc explicitly flags this table as a SUMMARY subordinate to R26-R40:
"where it and R26-R40 differ in detail, R26-R40 govern" (e.g. agents never face sudo per R32;
the MAESTRO/DELEGATE/ASSISTANT/user model per R37/R39 is not reflected in this older matrix's
axis at all — it only covers the 6 agent-title columns, not MAESTRO/user/ASSISTANT).
