# Communication Graph Plugin Update Report

**Date:** 2026-04-03
**Plugin:** ai-maestro-plugin at `/tmp/ai-maestro-plugin/`
**Version:** 2.4.0 -> 2.4.1
**Commit:** `9184fb4` on `main`, pushed to `origin/main`

## Files Modified (5)

### 1. `skills/agent-messaging/SKILL.md`
- Added "Communication Rules (Title-Based Graph)" section after Overview
- Includes the full 7x7 adjacency matrix
- Lists key rules: MANAGER/COS full access, ORCHESTRATOR -> COS + workers, workers -> COS + ORCHESTRATOR, AUTONOMOUS -> MANAGER + COS + AUTONOMOUS
- Notes subagents cannot send messages
- Notes 403 + routing suggestion on blocked connections

### 2. `skills/agent-messaging/reference/detailed-guide.md`
- Added "Communication Graph (Title-Based Directed Graph)" section before Extended Workflow Examples
- Includes: Graph Nodes table, Directed Edges (text format), Adjacency Matrix, full Routing Suggestions table (21 rows), Error Response Format (JSON example)

### 3. `skills/team-governance/SKILL.md`
- Added brief communication graph reference paragraph in Overview
- Links to `references/REFERENCE.md#team-messaging-rules` for full details

### 4. `skills/team-governance/references/REFERENCE.md`
- Replaced old "Team Messaging Rules" section (title-based: Unaffiliated/Team member/COS/MANAGER simple table)
- New section uses directed graph terminology, includes adjacency matrix, key rules, compact routing suggestions table (6 rows), subagent exclusion note
- Removed references to "Unaffiliated agent" messaging model (was implicitly an "open-world" pattern)
- Preserved "Contacting a Closed Team from Outside" subsection

### 5. `.claude-plugin/plugin.json`
- Version bumped from `2.4.0` to `2.4.1`

## Adjacency Matrix (Canonical)

| Sender \ Recipient | MANAGER | COS | ORCHESTRATOR | ARCHITECT | INTEGRATOR | MEMBER | AUTONOMOUS |
|---------------------|:-------:|:---:|:------------:|:---------:|:----------:|:------:|:----------:|
| MANAGER             |    Y    |  Y  |      Y       |     Y     |     Y      |   Y    |     Y      |
| CHIEF-OF-STAFF      |    Y    |  Y  |      Y       |     Y     |     Y      |   Y    |     Y      |
| ORCHESTRATOR        |         |  Y  |              |     Y     |     Y      |   Y    |            |
| ARCHITECT           |         |  Y  |      Y       |           |            |        |            |
| INTEGRATOR          |         |  Y  |      Y       |           |            |        |            |
| MEMBER              |         |  Y  |      Y       |           |            |        |            |
| AUTONOMOUS          |    Y    |  Y  |              |           |            |        |     Y      |
