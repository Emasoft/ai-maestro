# AI Maestro Full Protocol Diagram — Specification

## Goal
Create a HUGE zoomable/pannable SVG diagram showing the COMPLETE workflow of an AI Maestro project from User creating the first agent to PyPI release. Every AMP message, skill, subagent, MCP, document, and server validation must be visible.

## Technology
- D3.js v7 for pan+zoom (`https://cdn.jsdelivr.net/npm/d3@7`)
- Custom SVG rendering (NOT Mermaid — too limited)
- Pan: click+drag background
- Zoom: scroll wheel, pinch, +/- buttons
- Reset view button
- Mini-map in corner
- Start from skeleton: `~/.claude/plugins/marketplaces/careerhackeralex/skills/visualize/references/skeleton.md`
- Output: `~/Downloads/ai-maestro-full-protocol.html`

## Actors (Swimlane Columns)
Each actor is a vertical column. Every step is a node placed in the actor's lane.

| Actor | Color | Icon | Column |
|-------|-------|------|--------|
| USER | #94a3b8 (gray) | Human silhouette | 0 |
| MANAGER (AMAMA) | #ef4444 (red) | Crown | 1 |
| AI MAESTRO SERVER | #f97316 (orange) | Lock/Server | 2 |
| COS (AMCOS) | #eab308 (yellow) | Shield | 3 |
| ARCHITECT (AMAA) | #8b5cf6 (purple) | Compass | 4 |
| ORCHESTRATOR (AMOA) | #3b82f6 (blue) | Megaphone | 5 |
| INTEGRATOR (AMIA) | #06b6d4 (cyan) | Merge icon | 6 |
| PROGRAMMER (AMPA) | #10b981 (green) | Code brackets | 7 |

## Document Types (Icons)
- 📄 PDRD = Project Design Requirements Document (small, fits in AMP message)
- 📋 APDRD = Actionable Project Design Requirements Document (posted as GitHub issue)
- 📝 ATRDD = Actionable Task Requirement Design Document (one per kanban task, posted as GitHub issue)
- 🔀 PR = Pull Request
- 🏷️ Issue = GitHub Issue (generic)

## Badge Types
Small rounded rectangles below each step node:
- **Skills** (blue bg #3b82f6): `amp-send`, `amp-kanban-create-task`, `gh-issue-create`, `team-governance`, `amaa-design-lifecycle`, etc.
- **Subagents** (purple bg #8b5cf6): `plan-agent`, `code-review-agent`, `research-agent`
- **MCPs** (green bg #10b981): `serena-mcp`, `grepika-mcp`

## Message Arrows
Arrows between actors have text labels BELOW them explaining what the message contains. AMP messages always route through AI MAESTRO SERVER (shown as two-hop: sender→server→recipient).

## Layout
- 8 swimlane columns, ~300px each = ~2400px wide
- 8 phases vertically, ~800px each = ~6400px tall
- Phase dividers: horizontal lines with phase name centered
- Step nodes: rounded rectangles 250px wide, variable height based on content
- Total canvas: ~2400 x 6400px, zoomable

---

## THE COMPLETE FLOW

### PHASE 1: INITIALIZATION (y ≈ 0-800)

**Step 1** — Lane: USER → AI MAESTRO SERVER
- Action: "Create first agent session"
- Arrow USER→SERVER: "aimaestro-agent.sh create <name>"
- SERVER validates: password auth (bcrypt)
- Badges: `aimaestro-agent.sh`
- Result: Agent tmux session created

**Step 2** — Lane: USER → AI MAESTRO SERVER → MANAGER
- Action: "Assign MANAGER title"
- Arrow USER→SERVER: "POST /api/governance/manager {agentId, password}"
- SERVER: validates password, assigns title, auto-installs ai-maestro-assistant-manager-agent plugin
- Badges: `team-governance` skill, `role-plugin-service`
- Result: Agent now has MANAGER title (red crown badge)

**Step 3** — Lane: USER → MANAGER
- Action: "Send project instructions"
- Arrow: "Build a Python CLI tool for data processing with CSV import, filtering, export to JSON/Parquet"
- Direct message (USER has direct access to MANAGER via terminal/chat)

**Step 4** — Lane: MANAGER
- Action: "Create 📄 PDRD"
- MANAGER converts user instructions into structured PDRD (Project Design Requirements Document)
- Small document — fits in a single AMP message body
- Badges: `amama-planning` skill, subagent: `plan-agent`
- Output: 📄 PDRD document (in MANAGER's folder)

### PHASE 2: TEAM CREATION (y ≈ 800-1600)

**Step 5** — Lane: MANAGER → AI MAESTRO SERVER
- Action: "Create team + GitHub project"
- Arrow: "POST /api/teams/create-with-project {name, password, githubProject}"
- SERVER: validates governance password, creates team, auto-creates COS agent
- Badges: `team-governance` skill, `github-cli.ts`
- Result: Team created, COS auto-created with ai-maestro-chief-of-staff plugin

**Step 6** — Lane: AI MAESTRO SERVER → COS
- Action: "COS auto-created"
- Arrow: "You are Chief-of-Staff of team <name>"
- SERVER installs ai-maestro-chief-of-staff plugin, creates tmux session
- Badges: `role-plugin-service`, `autoAssignRolePluginForTitle`

**Step 7** — Lane: MANAGER → AI MAESTRO SERVER → COS
- Action: "Send 📄 PDRD to COS"
- Arrow MANAGER→SERVER: AMP message: "Here is the project: [full PDRD text]"
- Arrow SERVER→COS: SERVER validates MANAGER's Ed25519 signature, routes to COS
- AI MAESTRO SERVER shown in middle with lock icon: "✓ Signature verified, ✓ Delivered"
- Badges: `amp-send.sh`, `agent-messaging` skill
- COS saves PDRD to ~/agents/<cos-name>/

**Step 8** — Lane: COS
- Action: "Analyze PDRD, plan team composition"
- COS reads PDRD, determines what agents are needed for this specific project
- Decides: needs 1 Architect, 1 Orchestrator, N Programmers, M Integrators
- Badges: `amcos-staff-planning`, `amcos-onboarding`

### PHASE 3: TEAM ASSEMBLY (y ≈ 1600-2400)

**Step 9** — Lane: COS → AI MAESTRO SERVER → ARCHITECT
- Action: "Create Architect agent"
- Arrow COS→SERVER: "aimaestro-agent.sh create <architect-name>"
- SERVER creates agent, installs ai-maestro-architect-agent plugin
- Badges: `aimaestro-agent.sh`, `amcos-agent-spawning`

**Step 10** — Lane: COS → AI MAESTRO SERVER → ORCHESTRATOR
- Action: "Create Orchestrator agent"
- Arrow COS→SERVER: "aimaestro-agent.sh create <orchestrator-name>"
- SERVER creates agent, installs ai-maestro-orchestrator-agent, assigns ORCHESTRATOR title
- Badges: `aimaestro-agent.sh`, `amcos-agent-spawning`, `team-governance`

**Step 11** — Lane: COS → AI MAESTRO SERVER → ARCHITECT
- Action: "Send 📄 PDRD to Architect"
- AMP message: "Design this project based on the PDRD: [text or link]"
- SERVER validates COS signature, routes to ARCHITECT
- Badges: `amp-send.sh`, `agent-messaging`

**Step 12** — Lane: COS → AI MAESTRO SERVER → ORCHESTRATOR
- Action: "Stand by notification"
- AMP message: "Architect is designing the project. Stand by for APDRD."
- Badges: `amp-send.sh`

### PHASE 4: ARCHITECTURE & DESIGN (y ≈ 2400-3200)

**Step 13** — Lane: ARCHITECT
- Action: "Clone repo and explore codebase"
- `amp-clone-repo.sh <project-url>`
- Badges: `amp-clone-repo.sh`, `amaa-design-lifecycle`
- MCPs: `serena-mcp`, `grepika-mcp`

**Step 14** — Lane: ARCHITECT
- Action: "Write 📋 APDRD"
- Converts 📄 PDRD into 📋 APDRD (Actionable Project Design Requirements Document)
- APDRD is a large structured document with components, interfaces, dependencies, task breakdown
- Badges: `amaa-design-lifecycle`, subagents: `research-agent`, `plan-agent`
- MCPs: `serena-mcp`

**Step 15** — Lane: ARCHITECT → GitHub
- Action: "Publish 📋 APDRD on GitHub"
- Posts APDRD as a GitHub issue in the project repo
- `gh issue create --repo <owner/repo> --title "APDRD: Project Architecture" --body "<APDRD content>"`
- Badges: `amaa-github-integration`, `gh issue create --repo`
- Document: 📋 APDRD issue icon

**Step 16** — Lane: ARCHITECT → AI MAESTRO SERVER → ALL TEAM
- Action: "Broadcast APDRD link to all team members"
- AMP message to each: "APDRD published: https://github.com/<owner>/<repo>/issues/<N>"
- Each agent saves the APDRD link/content to their own ~/agents/<name>/ folder
- SERVER validates + routes to each recipient
- Badges: `amp-send.sh` × N

**Step 17** — Lane: ARCHITECT → AI MAESTRO SERVER → COS
- Action: "Design complete notification"
- AMP message: "Design complete. APDRD is ready for orchestration."
- Badges: `amp-send.sh`, `amp-task-done.sh`

### PHASE 5: TASK BREAKDOWN & DISTRIBUTION (y ≈ 3200-4000)

**Step 18** — Lane: COS → AI MAESTRO SERVER → ORCHESTRATOR
- Action: "Start orchestrating"
- AMP message: "Architect has completed the APDRD. Begin task breakdown and development orchestration."
- Badges: `amp-send.sh`

**Step 19** — Lane: ORCHESTRATOR
- Action: "Read 📋 APDRD from GitHub"
- `gh issue view <N> --repo <owner/repo>`
- Analyzes the APDRD, identifies all components, interfaces, tasks
- Badges: `amoa-kanban-management`, `gh issue view --repo`

**Step 20** — Lane: ORCHESTRATOR
- Action: "Break APDRD into 📝 ATRDDs"
- Creates 100+ Actionable Task Requirement Design Documents
- Each ATRDD describes one specific implementation task with:
  - Target repo, target file/module
  - Acceptance criteria
  - Dependencies on other tasks
  - Estimated complexity
- Badges: `amoa-task-distribution`, subagent: `plan-agent`

**Step 21** — Lane: ORCHESTRATOR → GitHub
- Action: "Create issues + kanban cards for each 📝 ATRDD"
- For EACH task:
  - `amp-kanban-create-task.sh "<title>" --repo <repo> --assignee <agent>`
  - Creates GitHub issue with 📝 ATRDD as body
  - Links to GitHub Project kanban → card in "To Do"
- Badges: `amp-kanban-create-task.sh`, `gh issue create --repo`, `amoa-kanban-management`
- Kanban status: Backlog → To Do

**Step 22** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → COS
- Action: "Request more agents if needed"
- AMP message: "Need N more programmer agents for the remaining tasks"
- Badges: `amp-send.sh`

**Step 23** — Lane: COS → AI MAESTRO SERVER → PROGRAMMER(s)
- Action: "Create N programmer agents"
- For each: `aimaestro-agent.sh create <random-name>`
- Each gets ai-maestro-programmer-agent plugin
- COS assigns random robot names and avatars
- Badges: `aimaestro-agent.sh` × N, `amcos-agent-spawning`

**Step 24** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → each PROGRAMMER
- Action: "Assign tasks via AMP"
- For each programmer, AMP message: "Task: [ATRDD GitHub link]. Repo: [url]. Branch: feature/<desc>. Acceptance criteria: [list]"
- SERVER validates each message signature and routes
- Badges: `amp-send.sh` × N, `amoa-task-distribution`
- Kanban: card moves to "In Progress"

### PHASE 6: DEVELOPMENT (y ≈ 4000-4800)
(This phase shows ONE programmer's workflow, with a note that N programmers work in parallel)

**Step 25a** — Lane: PROGRAMMER
- Action: "Clone repo"
- `amp-clone-repo.sh <url>` → ~/agents/<name>/repos/<repo>/
- Badges: `amp-clone-repo.sh`, `ampa-task-execution`

**Step 25b** — Lane: PROGRAMMER
- Action: "Create feature branch"
- `amp-create-branch.sh <repo-path> feature/<task-desc>`
- Badges: `amp-create-branch.sh`

**Step 25c** — Lane: PROGRAMMER
- Action: "Implement changes"
- Writes code based on 📝 ATRDD requirements
- Badges: all coding skills, MCPs: `serena-mcp`, `grepika-mcp`
- Subagents: `code-agent` for implementation

**Step 25d** — Lane: PROGRAMMER
- Action: "Run tests"
- Executes test suite in the repo
- Badges: `ampa-task-execution`

**Step 25e** — Lane: PROGRAMMER → GitHub
- Action: "Submit PR 🔀"
- `amp-submit-pr.sh <repo-path> "<title>" --body "Closes #<issue>"`
- Creates pull request on GitHub
- Badges: `amp-submit-pr.sh`, `gh pr create --repo`

**Step 25f** — Lane: PROGRAMMER → AI MAESTRO SERVER → ORCHESTRATOR
- Action: "Report task done"
- `amp-task-done.sh "PR #N submitted for <repo>"`
- SERVER validates + routes to ORCHESTRATOR
- Badges: `amp-task-done.sh`

### PHASE 7: REVIEW CYCLE (y ≈ 4800-5600)

**Step 26** — Lane: ORCHESTRATOR → GitHub
- Action: "Move kanban card to Review"
- `amp-kanban-move.sh <item-id> review`
- Badges: `amp-kanban-move.sh`, `amoa-kanban-management`

**Step 27** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → COS
- Action: "Request integrator agents"
- AMP message: "Need integrator for PR #N in repo X" (can request multiple for parallel review)
- Badges: `amp-send.sh`

**Step 28** — Lane: COS → AI MAESTRO SERVER → INTEGRATOR(s)
- Action: "Create integrator agent(s)"
- One per PR for parallel review
- `aimaestro-agent.sh create <name>`, installs ai-maestro-integrator-agent
- Badges: `aimaestro-agent.sh`, `amcos-agent-spawning`

**Step 29** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → INTEGRATOR
- Action: "Assign PR review"
- AMP message: "Review PR #N in repo <owner/repo>. ATRDD: [issue link]. Acceptance criteria: [list]"
- Badges: `amp-send.sh`, `amoa-task-distribution`

**Step 30** — Lane: INTEGRATOR
- Action: "Review PR 🔀"
- Clone repo, fetch PR branch, review code changes, run tests
- `gh pr review <N> --repo <owner/repo>`
- Badges: `amia-github-pr-workflow`, `gh pr review --repo`
- MCPs: `serena-mcp` for code navigation
- Subagents: `code-review-agent`

**Step 31 (FAIL path)** — Lane: INTEGRATOR → AI MAESTRO SERVER → ORCHESTRATOR
- Action: "PR review FAILED"
- AMP message: "PR #N failed review. Bugs found: [bug list with line references]"
- ORCHESTRATOR:
  - Creates new sub-issues per bug on GitHub
  - Assigns back to original PROGRAMMER
  - Moves kanban card back to "In Progress"
- Badges: `amp-send.sh`, `gh issue create --repo`
- Dashed arrow back to Step 25c (PROGRAMMER implements fixes)

**Step 32 (PASS path)** — Lane: INTEGRATOR → GitHub
- Action: "Merge PR 🔀"
- `gh pr merge <N> --squash --repo <owner/repo>`
- INTEGRATOR → ORCHESTRATOR (via AMP): "PR #N merged in <repo>"
- ORCHESTRATOR moves kanban card to "Done"
- Badges: `gh pr merge --squash --repo`, `amp-task-done.sh`

### PHASE 8: RELEASE (y ≈ 5600-6400)

**Step 33** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → MANAGER
- Action: "All tasks complete — ready for release"
- AMP message: "All kanban cards in Done. Project ready for release."
- Badges: `amp-send.sh`, `amp-kanban-list.sh`

**Step 34** — Lane: ORCHESTRATOR → AI MAESTRO SERVER → INTEGRATOR
- Action: "Vet full dev branch"
- AMP message: "Review the full dev branch for release readiness"
- Badges: `amp-send.sh`

**Step 35** — Lane: INTEGRATOR
- Action: "Full branch review"
- Reviews entire dev branch, runs full test suite, checks CI
- Badges: `amia-quality-gates`, `gh run list --repo`

**Step 36** — Lane: INTEGRATOR → GitHub
- Action: "Create release PR"
- `gh pr create --title "Release v1.0.0" --base main --body "Full release"`
- PR: dev → main
- Badges: `gh pr create --repo`

**Step 37** — Lane: MANAGER → AI MAESTRO SERVER
- Action: "Approve release"
- MANAGER reviews release PR, sends approval with governance password
- SERVER validates MANAGER identity via Ed25519 + password via bcrypt
- Arrow: "POST /api/governance/approve-release {prUrl, password}"
- Badges: `team-governance`, `amama-approval-workflows`

**Step 38** — Lane: INTEGRATOR → GitHub
- Action: "Merge release PR"
- `gh pr merge <N> --squash --repo <owner/repo>`
- Badges: `gh pr merge --repo`

**Step 39** — Lane: GitHub (CI/CD)
- Action: "PyPI publish"
- GitHub Actions triggered on main merge
- Builds package, runs tests, publishes to PyPI
- Badges: `github-actions`, `pypi-publish`

**Step 40** — Lane: MANAGER → AI MAESTRO SERVER → USER
- Action: "Project released! 🎉"
- AMP message to USER: "Project v1.0.0 released on PyPI!"
- Badges: `amp-send.sh`

### SPECIAL FLOWS (Dashed Arrows)

**User Clarification** — At any point, USER can ask any agent for clarification. Dashed arrow from USER to any agent. The agent may need to consult its APDRD/ATRDD reference.

**User Creates Custom Agent** — USER triggers Haephestos to create a new role-plugin.
- USER → AI MAESTRO SERVER: password required
- Haephestos generates .agent.toml → plugin → injects aim-* skills → installs
- New agent appears in team with custom role

**AI MAESTRO SERVER Guarantor Role** — The server appears in EVERY AMP message exchange:
1. Sender signs message with Ed25519 private key
2. SERVER verifies sender's signature against stored public key
3. SERVER verifies recipient exists and is reachable
4. SERVER delivers message (or queues for offline delivery)
5. Recipient verifies SERVER's relay signature

---

## Visual Design Notes

- Dark AI Maestro theme: bg #0A0A0A, nodes #141414 with colored borders
- Each node has: step number (circle), action text, badges row
- Arrows: solid for AMP messages, dashed for optional/conditional flows
- Arrow labels: white text on semi-transparent dark bg
- Phase dividers: horizontal line with phase name in center, slight glow
- Actor headers: fixed at top during scroll (or repeated every phase)
- Kanban status mini-bar shown at bottom of development/review phases

## Legend (MUST explain everything, not just name it)

The legend must be a collapsible panel (always accessible) with FULL explanations:

### Actors
- **USER** (gray) — The human operator. Creates the first agent, provides project instructions, approves releases, can create custom agents via Haephestos at any time.
- **MANAGER** (red, crown) — Singleton governance authority. Receives instructions from USER, creates PDRD, creates teams, approves releases. Only one MANAGER exists system-wide.
- **AI MAESTRO SERVER** (orange, lock) — The central trust guarantor. Validates all identities via Ed25519 asymmetric cryptography, routes all AMP messages after verifying sender signatures, validates governance passwords for team/title operations. Every message between agents passes through the server.
- **COS / Chief-of-Staff** (yellow, shield) — Per-team leader. Receives PDRD from MANAGER, decides what agents the project needs, creates all team member agents, delegates work to ARCHITECT and ORCHESTRATOR. Only COS can create agents for the team.
- **ARCHITECT** (purple, compass) — Designs the project. Converts PDRD into APDRD (the actionable design document), publishes it on GitHub, shares with team. Works once at project start, may be consulted later for design questions.
- **ORCHESTRATOR** (blue, megaphone) — Primary kanban manager. Breaks APDRD into hundreds of ATRDD tasks, creates kanban cards, assigns tasks to programmers, manages the review cycle, coordinates integrators. The main work coordinator.
- **INTEGRATOR** (cyan, merge) — Quality gate. Reviews PRs submitted by programmers, approves or rejects with bug reports, merges approved PRs, vets the final release branch. Multiple integrators can work in parallel.
- **PROGRAMMER** (green, code brackets) — Implements code. Clones repos, creates branches, writes code based on ATRDD requirements, runs tests, submits PRs. Multiple programmers work in parallel on different tasks.

### Document Types
- **📄 PDRD** (Project Design Requirements Document) — Small document created by MANAGER from USER's instructions. Fits in a single AMP message. Describes WHAT the project should do at a high level.
- **📋 APDRD** (Actionable Project Design Requirements Document) — Large structured document created by ARCHITECT from the PDRD. Published as a GitHub issue. Describes HOW to build it: components, interfaces, dependencies, architecture decisions.
- **📝 ATRDD** (Actionable Task Requirement Design Document) — One per task, created by ORCHESTRATOR from the APDRD. Published as a GitHub issue and linked to a kanban card. Describes exactly what ONE agent needs to implement: target files, acceptance criteria, dependencies.
- **🔀 PR** (Pull Request) — Code change submitted by a PROGRAMMER for review. Each ATRDD task results in one PR on one branch.
- **🏷️ Issue** (GitHub Issue) — Generic GitHub issue. APDRDs and ATRDDs are published as issues. Bug reports from failed reviews are also issues.

### Badge Types
- **Skills** (blue badges) — Claude Code skills loaded from plugins. Each skill provides instructions for a specific capability (e.g., `amp-send` for messaging, `gh-issue-create` for GitHub). Shown on each step to indicate WHICH skill the agent used.
- **Subagents** (purple badges) — Helper agents spawned by the main agent to assist with a task. They run in the same Claude session and return results. E.g., `plan-agent` helps break down tasks, `code-review-agent` helps review code.
- **MCPs** (green badges) — Model Context Protocol servers that provide tools. E.g., `serena-mcp` for code navigation, `grepika-mcp` for code search. Shown when an agent uses external tool access.
- **APIs** (orange badges) — AI Maestro server API endpoints called during the step. E.g., `POST /api/teams/create-with-project`, `POST /api/governance/manager`.

### Arrow Types
- **Solid arrow** — Direct AMP message between agents (always passes through AI MAESTRO SERVER for signature validation). Text below the arrow shows the message content.
- **Dashed arrow** — Optional/conditional flow (e.g., USER clarification, review failure loop-back).
- **Double-hop arrow** (sender → server → recipient) — Emphasizes that the AI MAESTRO SERVER validates the message in transit. Both hops shown explicitly.

### Kanban Statuses
- **Backlog** — Task identified but not yet prioritized
- **To Do** — Task ready for assignment
- **In Progress** — Agent is actively working on it
- **Review** — PR submitted, awaiting integrator review
- **Done** — PR merged, task complete

## User's Exact Requirements (verbatim reference)

> "the architect post an issue on github, but that is the message containing the actionable project design requirements document (APDRD). His job was to convert the project design requirement document (PDRD) into an APDRD, and then publish it on the project issue tracker and send the link to all other members, each one saving the APDRD as reference in their own folder, but the ORCHESTRATOR is tasked by the CHIEF-OF-STAFF to start orchestrating the development, so it will start breaking down the APDRD in hundreds of single actionable tasks tailored for the members of the Team (those tasks are called ATRDD or actionable task requirement design document), and using the kanban to assign to each team member its task. and if the team members are not enough, it will ask the CHIEF-OF-STAFF to create more agents"

> "But where did it get the PDRD? The PDRD is created by the MANAGER agent on the base of the User instructions. It is a small document. So small that it can be sent as plain text from the MANAGER to the CHIEF-OF-STAFF. The CHIEF-OF-STAFF receive this document by message from the MANAGER when the team was just created and did not have any member except the CHIEF-OF-STAFF. It is the CHIEF-OF-STAFF that wait for the PDRD to start creating the other agents, because it needs the PDRD to decide what agents are required by the specific project the MANAGER has entrusted to its team. And it is the CHIEF-OF-STAFF that after creating all the team members persona agents, including the Architect, will provide to the architect the PDRD, always via amp messaging."

> "So why no amp messages are seen in the diagram flying from an agent to another with the instructions written under it? And why we do not see the github gh skill used to posting or reading? or the amp skill to send or receive the messages? Every skill used by each agent must be shown at each step as badges (similar to the svg badges of the readme.md files) and they are representing the actual skill used to do the step. But not only skills: subagents and mcp too."

> "And where is the most important other actor, the ai-maestro server? the approvals requests and their answers are made via the ai-maestro api, and the ai-maestro server acts like the guarantor of the trustworthiness of any approval request from any agent and of the validity approval response to each one of them from the MANAGER. Because the ai-maestro server is the only one that can validate the identities of the agents via asymmetric cryptography, and also validating the amp messages as truly sent by the agent reported as the sender, and that it is truly delivered to the agent reported as the recipient. so both approvals system and messaging systems need a third actor in the middle acting as guarantor. all this must be visible in the diagram, and each message must be seen with a text under it explaining what instructions it contains."

> "also specific icons must be chosen for the various types of documents published on github, like the APDRD or the ATRDD published on github by the Orchestrator and included as attachment in the issue tagged as task that will be put on the kanban and assigned to an agent by the orchestrator. But the orchestrator or the architect may have used a subagent to help them creating their documents, so the diagram must show on each step the badges of the agents in addition to those of the skills. and of the mcp too."

> "so every element of the flow must be carefully depicted in the diagram, and even the actors must have at least an unique icon or face. you can use the robot avatar images for depicting the various agents, and a human avatar image to depict the User."

> "User that is also active and that sometimes is asked to help for clarifications, or he by himself can decide to create a new special agent persona using haephestos to cover a role that don't exist yet. but when the user do this, it is asked a password from the ai-maestro server to authenticate him, and this must be shown in the diagram too!"

> "no, a huge diagram is enough. size can be huge, it will be zoomable and pannable."

## Implementation Notes

- The background agent `affbd070283319325` is already building a version of this. It may need to be replaced with a version that follows this full spec.
- After compact, read this file first, check if the background agent's output exists and is correct, then iterate.
- Output file: `~/Downloads/ai-maestro-full-protocol.html`
- Run `open ~/Downloads/ai-maestro-full-protocol.html` after creation
