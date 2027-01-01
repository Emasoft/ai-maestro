# Session Progress — 2026-04-05 (Part B)

## Commits Made (feature/team-governance)
5. `4f4d2d6f` — BUG-017: team delete dialog governance password
6. `1a14a9e4` — enforce ~/agents/<name>/ for all agents
7. `fca129e8` — hard safety check rejecting forbidden dirs
8. `bc128b6c` — G03-OVERLAP rejects shared/nested dirs
9. `541b0b3a` — directory browser in wizard with overlap detection
10. `83c2fa3c` — review fix: prefix matching, path.resolve, $HOME restriction
11. `8ca4141d` — review fix: stale closures, resolve consistency
12. `4b14fdab` — review fix: cross-platform, sanitization, manager logic
13. `e8953205` — CRITICAL fix: FORBIDDEN split tree-blocked vs exact-only

All pushed to `fork` (Emasoft/ai-maestro).

## SCEN-006 Status
- Phases 0-1: PASS (setup, no-manager blocking)
- Phase 2: IN PROGRESS — wizard works with folder step, creation needs re-test after FORBIDDEN fix
- Phases 3-7 + CLEANUP: NOT STARTED
- State-wipe backup: `state-backups/manager-gate-codex-client_20260405T214645/`

## Working Directory Enforcement (New Feature)
- CreateAgent G03: 3 checkpoints (resolve, BLOCKED_TREE/EXACT, OVERLAP)
- BLOCKED_TREE: process.cwd() + /tmp (prefix match — rejects children)
- BLOCKED_EXACT: /, $HOME, ~/Desktop, ~/Documents, ~/Downloads (exact only)
- Wizard: folder step for AUTONOMOUS/MANAGER agents, hidden for team agents
- folders/route.ts: directory browser API with overlap detection
- All creation paths go through CreateAgent AIO (wizard, onboarding, AgentList)

## Additional Commits
14. `bdf10aa8` — dynamic plugin choice (skip step when 0-1 compatible)
15. `e8953205` — CRITICAL fix: FORBIDDEN split tree-blocked vs exact-only

## To Resume SCEN-006
- State-wipe backup: `state-backups/manager-gate-codex-client_20260405T214645/`
- Server running on port 23000, build current at `bdf10aa8`
- No MANAGER exists, no test agents or teams created yet
- All phases need to be re-run from Phase 2 (Phase 0-1 done)

Steps:
1. Open wizard, create scen-codex-manager (Claude, No team, MANAGER, auto-folder ~/agents/scen-codex-manager/, plugin auto-skipped with 1 match)
2. Verify MANAGER assigned, working dir = ~/agents/scen-codex-manager/
3. Create team scen-codex-governance-team (auto-COS, COS gets ~/agents/cos-scen-codex-governance-team/)
4. Create scen-codex-team-member (Codex, select team, MEMBER — no folder step, plugin auto-skipped)
5. Verify Codex agent: program=codex, workDir=~/agents/scen-codex-team-member/
6. Continue Phases 5-7 + CLEANUP

## Requirements Doc
Written to: `docs_dev/2026-04-05-agent-workdir-and-plugin-requirements.md`
