# Communication Graph - Role Plugin Updates

**Date**: 2026-04-03
**Task**: Add communication permissions to all 6 role-plugin main-agent .md files

## Summary

Added a `## Communication Permissions` section to each role-plugin's main-agent .md file, documenting the title-based messaging graph. Each section includes:
1. Table of titles the agent CAN message
2. Table of titles the agent CANNOT message (with routing suggestions)
3. Subagent restriction note (subagents cannot send AMP messages)

## Changes Per Repo

### 1. Emasoft/ai-maestro-assistant-manager-agent (MANAGER)
- **File**: `agents/ai-maestro-assistant-manager-agent-main-agent.md`
- **Permissions**: CAN message ALL titles (unrestricted)
- **Version**: 2.6.1 -> 2.6.2
- **Commit**: `972ac4d`

### 2. Emasoft/ai-maestro-chief-of-staff (CHIEF-OF-STAFF)
- **File**: `agents/ai-maestro-chief-of-staff-main-agent.md`
- **Permissions**: CAN message ALL titles (unrestricted, with cross-team GovernanceRequest caveat)
- **Version**: 2.12.4 -> 2.12.5
- **Commit**: `dba2189`

### 3. Emasoft/ai-maestro-architect-agent (ARCHITECT)
- **File**: `agents/ai-maestro-architect-agent-main-agent.md`
- **Permissions**: CAN message COS, ORCHESTRATOR. CANNOT message MANAGER/INTEGRATOR/MEMBER/AUTONOMOUS.
- **Version**: 2.4.1 -> 2.4.2
- **Commit**: `ea33fe0`

### 4. Emasoft/ai-maestro-orchestrator-agent (ORCHESTRATOR)
- **File**: `agents/ai-maestro-orchestrator-agent-main-agent.md`
- **Permissions**: CAN message COS, ARCHITECT, INTEGRATOR, MEMBER. CANNOT message MANAGER/other ORCHESTRATOR/AUTONOMOUS.
- **Version**: 1.6.6 -> 1.6.7
- **Commit**: `bfe00d3`

### 5. Emasoft/ai-maestro-integrator-agent (INTEGRATOR)
- **File**: `agents/ai-maestro-integrator-agent-main-agent.md`
- **Permissions**: CAN message COS, ORCHESTRATOR. CANNOT message MANAGER/ARCHITECT/MEMBER/AUTONOMOUS.
- **Version**: 1.2.6 -> 1.2.7
- **Commit**: `3bd50d4`

### 6. Emasoft/ai-maestro-programmer-agent (MEMBER)
- **File**: `agents/ai-maestro-programmer-agent-main-agent.md`
- **Permissions**: CAN message COS, ORCHESTRATOR. CANNOT message MANAGER/ARCHITECT/INTEGRATOR/AUTONOMOUS.
- **Version**: 1.0.15 -> 1.0.16
- **Commit**: `502895d`

## Communication Graph Summary

| From \ To | MANAGER | COS | ORCH | ARCH | INTEG | MEMBER | AUTO |
|-----------|---------|-----|------|------|-------|--------|------|
| MANAGER | - | Y | Y | Y | Y | Y | Y |
| COS | Y | Y | Y | Y | Y | Y | Y |
| ARCHITECT | via COS | Y | Y | - | via ORCH | via ORCH | via COS |
| ORCHESTRATOR | via COS | Y | via COS | Y | Y | Y | via COS |
| INTEGRATOR | via COS | Y | Y | via ORCH | - | via ORCH | via COS |
| MEMBER | via COS | Y | Y | via ORCH | via ORCH | - | via COS |

## Notes

- No plugin.json files exist in these repos; versioning uses pyproject.toml
- All repos cloned to `/tmp/role-comm-update/` with `--depth=1`
- All pushes completed sequentially to avoid auth conflicts
- All pushes succeeded on first attempt
