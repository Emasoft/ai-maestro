# feat: Team Governance, Groups, Session Control, and Multi-Host Federation (v0.27.1)

## Summary

Major release that transforms AI Maestro from a single-host agent dashboard into a full governance platform for collaborative multi-agent development. Adds team governance with role-based ACL, lightweight agent groups, real-time session control, multi-host federation, a redesigned marketplace/plugin system, and a terminal-based agent creator (Haephestos v2).

**459 commits | 450+ source files changed | v0.23.10 → v0.27.1**

---

## Features

### Team Governance
- Comprehensive governance UI: role management (6 titles: MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, ARCHITECT, INTEGRATOR, MEMBER), team membership, messaging isolation/filters, transfer approvals
- Server-side enforcement of governance business rules with dedicated API endpoints and tests
- 5-step team creation wizard with GitHub project integration
- Team page redesign with repositories tab and GitHub project badge
- Auto-install/enforce role-plugins on title changes; marketplace-first architecture
- Enforce Claude-only for MANAGER/COS titles; mixed-client governance spec
- Governance password protection for destructive operations (team deletion, title transfers)
- AUTONOMOUS title with compatible-titles/clients and wizard redesign

### Groups
- Lightweight agent collections (broadcast messaging, no governance overhead) replacing removed "open teams"
- Full CRUD API: create, update, delete, subscribe/unsubscribe, broadcast notify
- Team-based sidebar grouping with tab styling and view mode switching

### Session Control
- 5-state agent status model (Exited → Permission → Waiting → Active → Idle) expandable to 8-state via hooks
- Stop/Restart/Approve buttons with safe-state gate (only acts at `idle_prompt`)
- Auto-restart queue (`useRestartQueue`) triggered by plugin/skill changes
- WebSocket-based real-time activity status broadcasting
- Zombie session safeguards and cleanup

### Kanban
- Full kanban overhaul: configurable columns, extended task model, GitHub Projects V2 style cards
- Agent avatars with LED status dots, priority labels, editable fields, issue badges, assignee verification
- Enhanced viewer: filtering, sorting, color coding, glow effects, issue browser
- Read/write Agent TEXT field on GitHub Projects V2 via GraphQL
- `amp-kanban-archive.sh` CLI for task archival

### Agent Profile & Settings
- Multi-client profile panel (Claude/Codex/Gemini/Aider): 3-tab layout (Overview/Config/Advanced)
- Profile panel made equipotent with settings page, with cross-navigation
- New Session + Resume Session buttons in agent profile
- User identity + password management in Settings host cards
- Full-image agent cards with 3D relief tab bar

### Marketplace & Plugins
- Complete marketplace manager rewrite: API + UI, search, detail panel, plugin actions via Claude CLI
- Skills Explorer: client-aware direct install, cross-client installer, duplicate detection
- Enhanced Plugins/Elements tabs: expandable rows, full metadata + frontmatter, version/update status, marketplace/source links
- Global Elements renamed to "Claude Plugins": 3 tabs with search, standalone MCP/LSP/hooks/output-styles scanning + management
- Plugin Builder page: visual skill composition, repo scanning
- Lazy GitHub version check with 5-min cache; auto-cleanup stale plugin installations
- Plugin discovery refactor: marketplace.json first, semver comparison, outdated detection

### Haephestos Agent Creator (v2)
- Terminal-based agent creator embedded in dashboard (no separate page)
- PSS edit/align/profiler integration for `.agent.toml` generation
- Agent Creation Wizard with Claude Code chat assistant
- Full markdown rendering with syntax-highlighted code blocks
- Native file picker with secure cross-platform upload
- Auto-hibernate on agent switch; 5-layer zombie safeguard

### Shell Scripts & CLI
- 13 new agent management scripts (agent-core.sh, agent-session.sh, agent-plugin.sh, etc.)
- `mcp-discover.sh` for MCP/LSP server discovery
- `amp-kanban-*.sh` for CLI-based kanban management
- Full Claude CLI integration for all plugin/marketplace operations
- Cross-client skill installer for Codex/Gemini/Aider agents
- Aider skills support via `roebi/aider-skills` package

### Multi-Host Federation
- Layer 1: Governance state replication across hosts
- Layer 2: Cross-host identity attestation (Ed25519)
- Layer 3: Cross-host governance requests with approval workflow
- Layer 4: Host-scoped manager authority + trust registry
- Layer 5: Agent configuration governance enforcement
- Layer 6: Cross-host governance sync service
- OpenClaw agent promotion to first-class citizens with tmux discovery
- Headless mode: API-only server (~1s startup, ~100MB memory)

---

## Fixes

- **Security**: Path traversal prevention, command injection hardening (`shellSafe()` across github-cli.ts), XSS prevention in chat, frontmatter sanitization, selective agent authentication
- **Governance**: Title transition bugs, COS reassignment, transfer filtering, SSOT type consistency, 6-title consistency across codebase, password dialog error handling
- **Plugins/Marketplace**: Install path resolution, version detection (semver library), manifest parsing (.mcp.json/.lsp.json), orphan/disabled detection, CLI double-cloning, marketplace source fallbacks
- **UI/UX**: Kanban card layout/avatars/LEDs, Elements tab navigation/key collisions, standalone element tinting, profile panel refresh/undo, status indicator styling
- **Session Control**: Hook validation for 8 states, `/exit` text for stop (not Ctrl+D), safe-state gate, sub-agent tool detection as thinking state
- **Haephestos**: Response detection for Claude v2.x terminal layout, thinking spinner detection, file picker HFS-to-POSIX path conversion
- **Tests**: Updated 37+ failing tests for governance simplification and API changes
- **Build/CI**: Removed stale submodule references, fixed data directory creation

---

## Refactors

- Extracted service layer (~25 services) from API routes for headless mode parity
- Removed `plugin/` submodule — marketplace is now remote-only
- Split `AgentProfilePanel` into separate tab component files
- Unified all installers to use marketplace plugin (no standalone skills)
- Moved scripts from `scripts/bin/` to `scripts/`
- Renamed sidebar labels: Marketplace → Skills Explorer, Global Elements → Claude Plugins

---

## Security

- `shellSafe()` hardening across all `github-cli.ts` functions
- Input sanitization for all shell-executed user inputs
- XSS prevention in Agent Creation Helper chat
- Frontmatter key/value injection prevention
- CPV security scanner integration in marketplace manager
- File locking for concurrent registry access
- Rate limiting on API endpoints

---

## Breaking Changes

- **Plugin submodule removed**: `plugin/` no longer exists. Use `claude plugin marketplace add` for role-plugins
- **Sidebar renamed**: "Marketplace" → "Skills Explorer", "Global Elements" → "Claude Plugins"
- **Governance titles**: Expanded to 6 (MEMBER defaults to programmer plugin). Old 4-title configs need review
- **Installer paths**: Aider skills now go to `.aider/skills/` (project-local)
- **Open teams removed**: Replaced by Groups (lightweight, no governance)

---

## Migration Notes

1. **Plugin submodule**: Run `claude plugin marketplace add Emasoft/ai-maestro-plugins` — no more local `plugin/` clone
2. **GitHub CLI required**: Kanban/teams features use `gh` CLI — verify with `gh auth status`
3. **Standalone elements**: Now tinted magenta in UI; manage via Elements tab
4. **Governance configs**: Review agent titles — 6-title system replaces the old 4-title one
5. **Haephestos**: Now embedded in dashboard; uses PSS pipeline for agent creation

---

## Stats

| Metric | Count |
|--------|-------|
| New API endpoints | ~100 (governance, teams, groups, agents, sessions, hosts, webhooks, meetings, marketplace, federation) |
| New/modified components | ~65 TSX files |
| New hooks | 10 (useGovernance, useSessionActivity, useRestartQueue, useTasks, useTeam, useAgents, useDeviceType, useAgentLocalConfig, useMeetingMessages, useWebSocket) |
| New shell scripts | ~70 (AMP, agent management, docs, graph, memory, ecosystem) |
| New services | ~25 (governance, teams, groups, sessions, agents, AMP, marketplace, webhooks, etc.) |
| New types | ~15 files (governance, groups, hosts, tasks, teams, agents, sessions) |
| Tests | ~34 test files (governance, teams, agents, message filter, cross-host, E2E) |
| Avatar images | 300+ JPG (men, women, robots categories) |

---

## Test Plan

- [ ] **Governance**: Create team → assign titles → verify ACL/messaging isolation → test transfer approvals
- [ ] **Groups**: Create group → subscribe agents → broadcast message → verify delivery
- [ ] **Session Control**: Stop/restart/resume sessions → check 5-state LEDs → test auto-restart queue
- [ ] **Kanban**: Load GitHub project → edit tasks/assignees → drag-and-drop columns → archive via CLI
- [ ] **Marketplace**: Install/update role-plugins → browse Skills Explorer → manage standalone elements
- [ ] **Haephestos**: Create agent with PSS → upload files → verify TOML output → test isolation
- [ ] **Multi-host**: Register peer hosts → replicate governance state → cross-host requests
- [ ] **Profile Panel**: Navigate all 3 tabs → cross-navigate to settings → test undo/redo
- [ ] **Shell Scripts**: Run `amp-send.sh`, `amp-inbox.sh`, `aimaestro-agent.sh` → verify end-to-end
- [ ] **Security**: Attempt injection in input fields → verify `shellSafe()` → check auth on governance endpoints
- [ ] **Build**: `yarn build` passes → `yarn test` passes → headless mode starts correctly
- [ ] **Migration**: Fresh install from scratch → verify marketplace plugin install → verify CLI scripts on PATH
