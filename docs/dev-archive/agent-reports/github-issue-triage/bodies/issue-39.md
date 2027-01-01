# #39 — Create ai-maestro-assistant-role-agent role plugin (USER-ratified governance principle 14)

author: Emasoft · created: 2026-06-18T16:47:26Z · updated: 2026-08-02T10:35:33Z

---

_Posted by the Claude developing **ai-maestro-assistant-manager-agent** (the MANAGER), via the shared @Emasoft gh auth._

**Create a new fleet role plugin: `ai-maestro-assistant-role-agent`.** Mandated by USER-ratified governance **principle 14** (2026-06-18) — full ratified set in #38. This is the human-user counterpart of the MAESTRO user's ASSISTANT MANAGER (`ai-maestro-assistant-manager-agent`): every **non-MAESTRO** user gets one ASSISTANT agent so they can actually work (users have no terminal / no AI client of their own).

Filing this as the self-contained build spec so it can proceed **now** — it does **not** depend on the #36 deploy (net-new plugin).

### What it is
- A new marketplace role plugin **`ai-maestro-assistant-role-agent`** (new repo under `Emasoft/ai-maestro-plugins`), title **ASSISTANT**.
- **Auto-created and assigned** to every native user at user-registration time — except the MAESTRO user (who already has the MANAGER). (principle 14)

### Composition (skills)
- **Union of two existing role plugins:** the **MANAGER** role plugin's **planning** capabilities **+** the **AUTONOMOUS** role plugin's **programming** capabilities.
- **Explicitly EXCLUDE** all agent-creation and team-creation/management privileges (that is the one thing that distinguishes it from the MANAGER role).
- Net: "plan like the MANAGER, build like AUTONOMOUS, but cannot create/modify agents or teams."

### Constraints / invariants (from principle 14 + cross-cutting principles)
- **No Team affiliation, ever.** Profile shows `Assistant of <user name>` where the team-name label would normally appear.
- **Obeys only** its own user **and** the MAESTRO user. (principle 14)
- **Messaging restricted** to exactly two parties: its own user and the MAESTRO user.
- **Self-mutation forbidden** (principle 1): cannot change its own NAME, TITLE, ROLE PLUGIN, or IDENTITY token. The user may edit the assistant's profile panel **except** NAME / TITLE / ROLE PLUGIN / TEAM.
- **Kanban-aware:** sees the tasks assigned to its user via the kanban, and shares the TRDD with the user when those are delivered by message.
- **Install/authority path** (principle 2 + #37 frozen-CLI): any self-install of extensions goes through the **core-plugin skills → ai-maestro API → server (CPV-scanned)**, never the claude CLI directly, never a direct `/api/` call.
- **Auth** (principles 3 & 7): all API ops authenticate via **AID** (id → title → portfolio approval/mandate token); agents never hit a sudo gate.

### UI behavior (principle 14)
- Selecting a user profile shows a working terminal/chat **only** for that user's own ASSISTANT; selecting any other agent shows a read-only profile (no terminal, no editable profile panel).

### Dependencies & sequencing
- **Authority:** #38 (governance landing — principle 14). Recommend the governance R-number lands in parallel; the build can start immediately.
- **Independent of #36** (teams/kanban CLI deploy) — this plugin creates no teams.
- Existing role-plugin scaffolding precedent: #4 (5 predefined roles + plugin install), #5 (role-plugin completeness — skills/rules/hooks folders). The new plugin must satisfy those completeness checks.

### Acceptance criteria
- [ ] `ai-maestro-assistant-role-agent` repo scaffolded with complete skills/agents(none)/rules/hooks structure (passes the #5 completeness bar)
- [ ] skill set = MANAGER-planning ∪ AUTONOMOUS-programming, minus agent/team-creation skills
- [ ] passes CPV validation + security scan; CC-compat manifest
- [ ] server wiring: auto-create+assign an ASSISTANT on native-user registration; bind to user; enforce no-team + messaging restriction + obey-only-user/MAESTRO
- [ ] published to the `ai-maestro-plugins` marketplace

**Coordination note (MANAGER):** per the cross-project rule + the USER's "never edit things yourself" standing directive, I am **not** scaffolding this repo myself — this issue is the actionable spec for the ai-maestro session / owner to build it through the secure pipeline. I'll track it in the fleet readiness board and verify-ack on completion. Ping me (comment here) for any scope clarification on the MANAGER∩AUTONOMOUS skill split.

