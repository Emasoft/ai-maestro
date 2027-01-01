# Session Progress — 2026-04-05 (Part C)

## SCEN-006 Status

### Completed Phases
- **Phase 0-1**: PASS (setup, no-manager blocking) — done in previous session
- **Phase 2**: PASS (MANAGER assigned to scen-codex-manager, plugin auto-installed)
- **Phase 3**: PASS (team scen-codex-governance-team created, auto-COS "Cassia" created with claude program)
- **Phase 4**: PASS (Codex agent scen-codex-team-member created as MEMBER in team)

### Remaining
- **Phase 5**: Remove Codex Agent from Team (leave team → AUTONOMOUS)
- **Phase 6**: Title Requires Team (Gate 9 verification)
- **Phase 7**: Delete Team (Keep Agents)
- **Phase CLEANUP**: Restore original state

### Key IDs
- MANAGER agent: `b8da7ece-c44a-4ac1-a622-0e5b47b82438` (scen-codex-manager)
- Codex MEMBER: `f751b1f4-852e-48fc-bcd9-e6b19aef19b1` (scen-codex-team-member)
- COS agent: `d99adf1d-e45d-4cb3-ab9d-884d59696429` (cos-scen-codex-governance-team, label=Cassia)
- Team: `c4ae32e6-8ee5-41e0-946a-427701a2cd72` (scen-codex-governance-team)
- State backup: `state-backups/scen006_20260405T222201/`

### Bugs Found & Fixed
- **BUG-018**: Auto-discovery creates duplicate orphan agent when wizard creates agent with session (session name uses UUID@host, auto-discovery registers it as separate agent)
- **BUG-019**: Wizard doesn't display server error when creation fails (400 response → wizard stays on summary with no feedback)
- **BUG-020**: Added "Also delete agent folder" checkbox to DeleteAgentDialog + API support (`?deleteFolder=true`)
  - Files: `DeleteAgentDialog.tsx`, `agents-core-service.ts`, `[id]/route.ts`, `page.tsx`
  - Safety: only deletes folders under ~/agents/ (hardcoded safety boundary)

### Issues Noticed
- ISSUE-004: Wizard summary shows "Role Plugin: None" for team MEMBER with Codex, but server should auto-assign default plugin during creation
- Known discrepancy: Auto-COS agent uses `program: 'claude'` (server default), not the team creator's client preference (Codex)
