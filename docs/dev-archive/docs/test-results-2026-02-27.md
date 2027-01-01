yarn run v1.22.22
(node:39489) [DEP0169] DeprecationWarning: `url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.
(Use `node --trace-deprecation ...` to show where the warning was created)
warning ../package.json: No license field
$ vitest run

 RUN  v4.0.18 ~/ai-maestro

[baseline-browser-mapping] The data in this module is over two months old.  To ensure accurate Baseline data, please update: `npm i baseline-browser-mapping@latest -D`
stdout | tests/host-keys.test.ts > getOrCreateHostKeyPair > generates a new keypair when no keys exist on disk
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > getOrCreateHostKeyPair > returns the same keys on subsequent calls (from cache)
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > getOrCreateHostKeyPair > regenerates keys when existing files are corrupt (too short)
[host-keys] Generated new Ed25519 host keypair

stderr | tests/host-keys.test.ts > getOrCreateHostKeyPair > regenerates keys when existing files are corrupt (too short)
[host-keys] Key files exist but appear corrupt (unexpected length), regenerating

stdout | tests/host-keys.test.ts > key persistence > writes keys to disk using atomic rename pattern
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > key persistence > creates the host-keys directory if it does not exist
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > getHostPublicKeyHex > returns only the public key hex string
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > signHostAttestation > produces a valid base64 signature for given data
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > signHostAttestation > produces different signatures for different data
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > verifyHostAttestation > returns true for a valid signature matching data and key
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > verifyHostAttestation > returns false when data has been tampered with
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > verifyHostAttestation > returns false when verified with a different public key
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > verifyHostAttestation > returns false for malformed signature input without throwing
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > edge cases > signs and verifies empty string data
[host-keys] Generated new Ed25519 host keypair

stdout | tests/host-keys.test.ts > edge cases > signs and verifies very long data (100KB)
[host-keys] Generated new Ed25519 host keypair

 ✓ tests/host-keys.test.ts (15 tests) 46ms
stderr | tests/task-registry.test.ts > loadTasks > returns empty array when file contains invalid JSON
Failed to load tasks for team aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa: SyntaxError: Expected property name or '}' in JSON at position 2 (line 1 column 3)
    at JSON.parse (<anonymous>)
    at Module.loadTasks (~/ai-maestro/lib/task-registry.ts:40:36)
    at ~/ai-maestro/tests/task-registry.test.ts:136:19
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)

stderr | tests/task-registry.test.ts > loadTasks > rejects path traversal teamId by returning empty array
Failed to load tasks for team ../../../etc/passwd: Error: Invalid team ID
    at tasksFilePath (~/ai-maestro/lib/task-registry.ts:27:35)
    at Module.loadTasks (~/ai-maestro/lib/task-registry.ts:35:22)
    at ~/ai-maestro/tests/task-registry.test.ts:150:19
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)

stderr | tests/task-registry.test.ts > createTask > rejects non-UUID teamId
Failed to load tasks for team not-a-uuid: Error: Invalid team ID
    at tasksFilePath (~/ai-maestro/lib/task-registry.ts:27:35)
    at loadTasks (~/ai-maestro/lib/task-registry.ts:35:22)
    at ~/ai-maestro/lib/task-registry.ts:108:19
    at withLock (~/ai-maestro/lib/file-lock.ts:107:18)
    at processTicksAndRejections (node:internal/process/task_queues:104:5)

 ✓ tests/task-registry.test.ts (47 tests) 14ms
stderr | tests/services/teams-service.test.ts > createNewTeam > returns 500 when createTeam throws
Failed to create team: Error: disk full
    at ~/ai-maestro/tests/services/teams-service.test.ts:199:44
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/teams-service.test.ts > updateTeamById > returns 500 when updateTeam throws
Failed to update team: Error: write error
    at ~/ai-maestro/tests/services/teams-service.test.ts:293:44
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/teams-service.test.ts > createTeamTask > returns 500 when createTask throws
Failed to create task: Error: boom
    at ~/ai-maestro/tests/services/teams-service.test.ts:484:44
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/teams-service.test.ts > updateTeamTask > returns 500 when updateTask throws
Failed to update task: Error: write fail
    at ~/ai-maestro/tests/services/teams-service.test.ts:594:44
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/teams-service.test.ts > createTeamDocument > returns 500 when createDocument throws
Failed to create document: Error: boom
    at ~/ai-maestro/tests/services/teams-service.test.ts:741:47
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/teams-service.test.ts > updateTeamDocument > returns 500 when updateDocument throws
Failed to update document: Error: write error
    at ~/ai-maestro/tests/services/teams-service.test.ts:831:47
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stdout | tests/services/sessions-service.test.ts > listSessions > returns sessions and caches subsequent calls
[Sessions] Fetching from 1 host(s)...

stdout | tests/services/sessions-service.test.ts > listSessions > returns sessions and caches subsequent calls
[Agents] Found 1 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > returns local sessions
[Agents] Found 1 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > returns empty when no self host configured
[Agents] Found 0 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > returns empty when no sessions found
[Agents] Found 0 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > add-skill creates skill directory and SKILL.md
[config-deploy] Deployed 1 skill(s) to /tmp/test-agent/.claude

stderr | tests/agent-config-governance-extended.test.ts > config deploy service > add-skill creates skill directory and SKILL.md
[config-deploy] WARNING: Skill "test-analysis-skill" deployed WITHOUT ToxicSkills scan (not yet implemented). Skills are NOT checked for malicious content.

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > remove-skill removes existing skill directory
[config-deploy] Removed 1 skill(s) from /tmp/test-agent/.claude

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > remove-skill is idempotent for non-existent skill (no error)
[config-deploy] Removed 1 skill(s) from /tmp/test-agent/.claude

 ✓ tests/services/teams-service.test.ts (73 tests) 14ms
stdout | tests/agent-config-governance-extended.test.ts > config deploy service > add-plugin creates plugin directory
[config-deploy] Deployed 1 plugin(s) to /tmp/test-agent/.claude

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > remove-plugin removes existing plugin directory
[config-deploy] Removed 1 plugin(s) from /tmp/test-agent/.claude

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > update-hooks merges hooks into settings.json
[config-deploy] Updated hooks in /tmp/test-agent/.claude/settings.json

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > update-mcp merges mcpServers into settings.json
[config-deploy] Updated mcpServers in /tmp/test-agent/.claude/settings.json

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > update-model calls updateAgentById with the new model
[config-deploy] Updated model for agent 550e8400-e29b-41d4-a716-446655440000 to 'claude-sonnet-4-20250514'

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > bulk-config handles multiple operations in one deployment
[config-deploy] Deployed 1 skill(s) to /tmp/test-agent/.claude

stderr | tests/agent-config-governance-extended.test.ts > config deploy service > bulk-config handles multiple operations in one deployment
[config-deploy] WARNING: Skill "bulk-skill-1" deployed WITHOUT ToxicSkills scan (not yet implemented). Skills are NOT checked for malicious content.

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > bulk-config handles multiple operations in one deployment
[config-deploy] Updated hooks in /tmp/test-agent/.claude/settings.json

stderr | tests/team-registry.test.ts > loadTeams > returns empty array for invalid JSON
Failed to load teams: SyntaxError: Expected property name or '}' in JSON at position 2 (line 1 column 3)
    at JSON.parse (<anonymous>)
    at Module.loadTeams (~/ai-maestro/lib/team-registry.ts:215:36)
    at ~/ai-maestro/tests/team-registry.test.ts:115:12
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > marks session as active when recently active
[Agents] Found 1 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > marks session as disconnected when no activity recorded
[Agents] Found 1 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > marks session as idle when activity is old
[Agents] Found 1 local tmux session(s)

stdout | tests/services/sessions-service.test.ts > listLocalSessions > links agentId from registry
[Agents] Found 1 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > bulk-config handles multiple operations in one deployment
[config-deploy] Bulk config deployed for agent 550e8400-e29b-41d4-a716-446655440000

stdout | tests/agent-config-governance-extended.test.ts > config deploy service > update-hooks handles missing settings.json gracefully (creates from scratch)
[config-deploy] Updated hooks in /tmp/test-agent/.claude/settings.json

stderr | tests/agent-config-governance-extended.test.ts > config deploy service > deployConfigToAgent returns 500 when filesystem operation throws unexpected error
[config-deploy] Deployment failed for agent 550e8400-e29b-41d4-a716-446655440000: EACCES: permission denied

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > receiveCrossHostRequest accepts configure-agent as a valid type
[cross-host-governance] Received request req-ext-001 (type=configure-agent) from host host-remote

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > approveCrossHostRequest triggers execution for configure-agent when dual-approved
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > approveCrossHostRequest triggers execution for configure-agent when dual-approved
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent working directory '/tmp/test-agent' does not exist

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > approveCrossHostRequest triggers execution for configure-agent when dual-approved
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stdout | tests/team-registry.test.ts > createTeam > creates a team with name and agentIds
[Hosts] No configuration found, using self host only

stdout | tests/services/sessions-service.test.ts > createSession > creates a local session successfully
[Sessions] Registered new agent: my-agent (new-agent-id)

stdout | tests/services/sessions-service.test.ts > createSession > creates a local session successfully
[Sessions] Set AMP_DIR=/tmp/amp/test for agent my-agent

stderr | tests/agent-registry.test.ts > loadAgents > returns an empty array when registry file contains invalid JSON
Failed to load agents: SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)
    at JSON.parse (<anonymous>)
    at Module.loadAgents (~/ai-maestro/lib/agent-registry.ts:180:25)
    at ~/ai-maestro/tests/agent-registry.test.ts:174:20
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)

 ✓ tests/team-registry.test.ts (24 tests) 15ms
stdout | tests/agent-registry.test.ts > deleteAgent > soft-deletes agent by default (marks deletedAt, keeps in registry)
[Agent Registry] Killed tmux session: delete-me
[Agent Registry] Soft-deleted agent delete-me (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > deleteAgent > hard-deletes agent when hard=true (removes from registry)
[Agent Registry] Killed tmux session: hard-delete-me
[Agent Registry] Backed up agent hard-delete-me to ~/.aimaestro/backups/agents/00000000-0000-0000-0000-000000000001-2026-02-27T04-38-45-550Z
[Agent Registry] Removed hard-delete-me from AMP index

stdout | tests/agent-registry.test.ts > deleteAgent > soft-deletes the correct agent when multiple exist
[Agent Registry] Killed tmux session: delete-me
[Agent Registry] Soft-deleted agent delete-me (id: 00000000-0000-0000-0000-000000000002)

stdout | tests/agent-registry.test.ts > deleteAgent > hard-deletes the correct agent when multiple exist
[Agent Registry] Killed tmux session: delete-me
[Agent Registry] Backed up agent delete-me to ~/.aimaestro/backups/agents/00000000-0000-0000-0000-000000000002-2026-02-27T04-38-45-551Z
[Agent Registry] Removed delete-me from AMP index

stdout | tests/agent-registry.test.ts > soft-delete filtering > getAgent() returns null for soft-deleted agent
[Agent Registry] Killed tmux session: soft-del-lookup
[Agent Registry] Soft-deleted agent soft-del-lookup (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > soft-delete filtering > getAgent() returns soft-deleted agent with includeDeleted=true
[Agent Registry] Killed tmux session: soft-del-include
[Agent Registry] Soft-deleted agent soft-del-include (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > soft-delete filtering > getAgentByName() excludes soft-deleted agents
[Agent Registry] Killed tmux session: soft-del-byname
[Agent Registry] Soft-deleted agent soft-del-byname (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > soft-delete filtering > listAgents() excludes soft-deleted agents
[Agent Registry] Killed tmux session: list-delete
[Agent Registry] Soft-deleted agent list-delete (id: 00000000-0000-0000-0000-000000000002)

stdout | tests/agent-registry.test.ts > soft-delete filtering > searchAgents() excludes soft-deleted agents
[Agent Registry] Killed tmux session: searchable-soft-del
[Agent Registry] Soft-deleted agent searchable-soft-del (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > soft-delete filtering > createAgent() succeeds with same name as soft-deleted agent
[Agent Registry] Killed tmux session: name-reuse-test
[Agent Registry] Soft-deleted agent name-reuse-test (id: 00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > soft-delete filtering > listAgents(true) includes soft-deleted agents
[Agent Registry] Killed tmux session: listall-delete
[Agent Registry] Soft-deleted agent listall-delete (id: 00000000-0000-0000-0000-000000000002)

stdout | tests/services/agents-core-service.test.ts > listAgents > returns empty list when no agents and no sessions
[Agents] Found 0 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > performRequestExecution handles deployment failure gracefully for configure-agent
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > performRequestExecution handles deployment failure gracefully for configure-agent
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent '550e8400-e29b-41d4-a716-446655440000' not found

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > performRequestExecution handles deployment failure gracefully for configure-agent
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stdout | tests/services/agents-core-service.test.ts > listAgents > returns agents from registry with session status
[Agents] Found 1 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > receiveCrossHostRequest auto-approves configure-agent via manager trust
[cross-host-governance] Received request req-ext-001 (type=configure-agent) from host host-remote
[cross-host-governance] Auto-approving request req-ext-001 from trusted manager on host host-remote

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > receiveCrossHostRequest auto-approves configure-agent via manager trust
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > receiveCrossHostRequest auto-approves configure-agent via manager trust
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent working directory '/tmp/test-agent' does not exist

stdout | tests/agent-config-governance-extended.test.ts > cross-host configure-agent > receiveCrossHostRequest auto-approves configure-agent via manager trust
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stdout | tests/services/agents-core-service.test.ts > listAgents > creates orphan agents for sessions without registry entries
[Agents] Found 1 local tmux session(s)
[Agents] Auto-registered 1 orphan session(s) as agents

stdout | tests/agent-config-governance-extended.test.ts > config notifications > approved configure-agent triggers notification with approved outcome
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > config notifications > approved configure-agent triggers notification with approved outcome
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent working directory '/tmp/test-agent' does not exist

stdout | tests/agent-registry.test.ts > renameAgent > renames an agent successfully
[Agent Registry] Renaming agent from "old-name" to "new-name"
[Agent Registry] Updated AMP index: old-name -> new-name (00000000-0000-0000-0000-000000000001)

stdout | tests/agent-registry.test.ts > renameAgent > normalizes new name to lowercase
[Agent Registry] Renaming agent from "rename-case" to "upper-name"
[Agent Registry] Updated AMP index: rename-case -> upper-name (00000000-0000-0000-0000-000000000001)

stderr | tests/agent-registry.test.ts > renameAgent > rejects duplicate name on same host
[Agent Registry] Cannot rename: agent "existing-name" already exists on host "test-host"

stdout | tests/services/agents-core-service.test.ts > listAgents > marks agents offline when no matching tmux session
[Agents] Found 0 local tmux session(s)

stdout | tests/services/agents-core-service.test.ts > listAgents > marks agents active when matching tmux session exists
[Agents] Found 1 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > config notifications > approved configure-agent triggers notification with approved outcome
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stdout | tests/services/agents-core-service.test.ts > listAgents > sorts online agents before offline
[Agents] Found 1 local tmux session(s)

stdout | tests/services/agents-core-service.test.ts > listAgents > includes host info in response
[Agents] Found 0 local tmux session(s)

stdout | tests/agent-config-governance-extended.test.ts > config notifications > non-configure-agent request type does not trigger notification on approval
[cross-host-governance] Executing request req-ext-001 (type=add-to-team)

stdout | tests/agent-config-governance-extended.test.ts > config notifications > non-configure-agent request type does not trigger notification on approval
[cross-host-governance] Successfully executed request req-ext-001 (type=add-to-team)

stdout | tests/agent-config-governance-extended.test.ts > config notifications > notification failure does not propagate as error to caller
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > config notifications > notification failure does not propagate as error to caller
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent working directory '/tmp/test-agent' does not exist

stdout | tests/agent-config-governance-extended.test.ts > config notifications > notification failure does not propagate as error to caller
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > config notifications > notification failure does not propagate as error to caller
[cross-host-governance] Failed to send config notification: AMP service unavailable

stdout | tests/agent-config-governance-extended.test.ts > config notifications > auto-approved configure-agent sends notification on receive
[cross-host-governance] Received request req-ext-001 (type=configure-agent) from host host-remote
[cross-host-governance] Auto-approving request req-ext-001 from trusted manager on host host-remote

stdout | tests/agent-config-governance-extended.test.ts > config notifications > auto-approved configure-agent sends notification on receive
[cross-host-governance] Executing request req-ext-001 (type=configure-agent)

stderr | tests/agent-config-governance-extended.test.ts > config notifications > auto-approved configure-agent sends notification on receive
[cross-host-governance] configure-agent execution failed for request req-ext-001: Agent working directory '/tmp/test-agent' does not exist

stdout | tests/agent-config-governance-extended.test.ts > config notifications > auto-approved configure-agent sends notification on receive
[cross-host-governance] Successfully executed request req-ext-001 (type=configure-agent)

stdout | tests/agent-config-governance-extended.test.ts > config notifications > rejected configure-agent on receive does not send notification (only on reject)
[cross-host-governance] Received request req-ext-001 (type=configure-agent) from host host-remote

 ✓ tests/agent-config-governance.test.ts (16 tests) 25ms
 ✓ tests/agent-registry.test.ts (91 tests) 25ms
stderr | tests/services/agents-core-service.test.ts > listAgents > returns 500 on unexpected error
[Agents] Failed to fetch agents: Error: disk error
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:247:67
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at Module.listAgents (~/ai-maestro/services/agents-core-service.ts:419:20)
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:249:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37

 ✓ tests/agent-config-governance-extended.test.ts (56 tests) 36ms
stderr | tests/services/agents-core-service.test.ts > createNewAgent > returns 400 when createAgent throws (e.g., duplicate name)
Failed to create agent: Error: Agent name already exists
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:301:68
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at Module.createNewAgent (~/ai-maestro/services/agents-core-service.ts:621:25)
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:303:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37

stderr | tests/services/agents-core-service.test.ts > getAgentById > returns 500 on unexpected error
Failed to get agent: Error: read error
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:338:65
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at Module.getAgentById (~/ai-maestro/services/agents-core-service.ts:636:19)
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:340:20
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37

stderr | tests/transfer-resolve-route.test.ts > SR-007: saveTeams failure triggers compensating revert > reverts transfer to pending when saveTeams returns false
[TransferResolve] Failed to save teams after approval: Error: ENOSPC: disk full
    at ~/ai-maestro/tests/transfer-resolve-route.test.ts:274:52
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at saveTeams (~/ai-maestro/tests/transfer-resolve-route.test.ts:24:38)
    at Module.POST (~/ai-maestro/app/api/governance/transfers/[id]/resolve/route.ts:175:11)
    at processTicksAndRejections (node:internal/process/task_queues:104:5)
    at ~/ai-maestro/tests/transfer-resolve-route.test.ts:278:17
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:20

stderr | tests/services/agents-core-service.test.ts > updateAgentById > returns 400 when updateAgent throws (e.g., duplicate name)
Failed to update agent: Error: Name taken
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:384:68
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at Module.updateAgentById (~/ai-maestro/services/agents-core-service.ts:681:25)
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:386:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37

stderr | tests/services/agents-core-service.test.ts > deleteAgentById > soft deletes agent
[agents] Failed to auto-reject pending config requests: __vite_ssr_import_0__.default.renameSync is not a function

stderr | tests/services/agents-core-service.test.ts > deleteAgentById > hard deletes agent
[agents] Failed to auto-reject pending config requests: __vite_ssr_import_0__.default.renameSync is not a function

stderr | tests/services/agents-core-service.test.ts > deleteAgentById > allows hard delete of already soft-deleted agent
[agents] Failed to auto-reject pending config requests: __vite_ssr_import_0__.default.renameSync is not a function

 ✓ tests/transfer-resolve-route.test.ts (12 tests) 16ms
stdout | tests/services/agents-core-service.test.ts > wakeAgent > wakes a hibernated agent
[Agents] Set AMP_DIR=/tmp/amp/test for agent my-agent

stdout | tests/services/agents-core-service.test.ts > wakeAgent > wakes a hibernated agent
[Wake] Agent my-agent (agent-1) session 0 woken up successfully

stdout | tests/services/agents-core-service.test.ts > wakeAgent > persists session metadata on wake
[Agents] Set AMP_DIR=/tmp/amp/test for agent my-agent

stdout | tests/services/agents-core-service.test.ts > wakeAgent > persists session metadata on wake
[Wake] Agent my-agent (agent-1) session 0 woken up successfully

stdout | tests/services/agents-core-service.test.ts > wakeAgent > sets up AMP for the session
[Agents] Set AMP_DIR=/tmp/amp/test for agent my-agent

stdout | tests/services/agents-core-service.test.ts > wakeAgent > sets up AMP for the session
[Wake] Agent my-agent (agent-1) session 0 woken up successfully

stdout | tests/services/agents-core-service.test.ts > wakeAgent > uses session index for multi-brain sessions
[Agents] Set AMP_DIR=/tmp/amp/test for agent my-agent

stdout | tests/services/agents-core-service.test.ts > wakeAgent > uses session index for multi-brain sessions
[Wake] Agent my-agent (agent-1) session 2 woken up successfully

stderr | tests/services/agents-core-service.test.ts > wakeAgent > returns 500 when tmux session creation fails
[Wake] Failed to create tmux session: Error: tmux error
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:643:49
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stdout | tests/team-api.test.ts > GET /api/teams > returns all teams
[Hosts] No configuration found, using self host only

 ✓ tests/cross-host-governance.test.ts (40 tests) 71ms
stdout | tests/document-api.test.ts > GET /api/teams/[id]/documents > returns empty documents array for team with no docs
[Hosts] No configuration found, using self host only

 ✓ tests/team-api.test.ts (24 tests) 20ms
 ✓ tests/document-api.test.ts (21 tests) 16ms
 ✓ tests/governance-peers.test.ts (20 tests) 7ms
stdout | tests/governance-sync.test.ts > handleGovernanceSyncMessage > saves peer governance state to disk with correct fields
[governance-sync] Updated peer state for host-remote-1: type=manager-changed, manager=agent-mgr-remote, teams=1

stdout | tests/governance-sync.test.ts > handleGovernanceSyncMessage > handles missing teams in payload by defaulting to empty array
[governance-sync] Updated peer state for host-remote-2: type=manager-changed, manager=agent-mgr-2, teams=0

stdout | tests/governance-sync.test.ts > handleGovernanceSyncMessage > handles null managerId and managerName in payload gracefully
[governance-sync] Updated peer state for host-remote-3: type=team-updated, manager=none, teams=1

 ✓ tests/governance-sync.test.ts (16 tests) 15ms
stderr | tests/document-registry.test.ts > loadDocuments > returns empty array when file contains invalid JSON
Failed to load documents for team 00000000-0000-4000-8000-000000000001: SyntaxError: Expected property name or '}' in JSON at position 2 (line 1 column 3)
    at JSON.parse (<anonymous>)
    at Module.loadDocuments (~/ai-maestro/lib/document-registry.ts:39:44)
    at ~/ai-maestro/tests/document-registry.test.ts:137:18
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)

 ✓ tests/document-registry.test.ts (29 tests) 14ms
stderr | tests/use-governance-hook.test.ts > resolveConfigRequest API contract > handles unparseable error response body gracefully
[useGovernance] Failed to parse response JSON: Error: Unexpected token
    at Object.json (~/ai-maestro/tests/use-governance-hook.test.ts:320:33)
    at resolveConfigRequest (~/ai-maestro/tests/use-governance-hook.test.ts:105:30)
    at processTicksAndRejections (node:internal/process/task_queues:104:5)
    at ~/ai-maestro/tests/use-governance-hook.test.ts:323:20
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:20

 ✓ tests/use-governance-hook.test.ts (12 tests) 11ms
stderr | tests/governance-request-registry.test.ts > loadGovernanceRequests > handles corrupted JSON gracefully and backs up corrupted file
[governance-requests] CORRUPTION: governance-requests.json contains invalid JSON -- returning defaults. Manual inspection required: ~/.aimaestro/governance-requests.json
[governance-requests] Corrupted file backed up to ~/.aimaestro/governance-requests.json.corrupted.1772167125786

 ✓ tests/transfer-registry.test.ts (14 tests) 8ms
stdout | tests/governance-request-registry.test.ts > purgeOldRequests > also expires stale pending requests via 7-day TTL
[governance-requests] Expired 1 pending request(s) past 7-day TTL

stdout | tests/governance-request-registry.test.ts > expirePendingRequests > expires pending requests older than TTL days
[governance-requests] Expired 1 pending request(s) past 7-day TTL

 ✓ tests/governance-request-registry.test.ts (34 tests) 9ms
stderr | tests/manager-trust.test.ts > loadManagerTrust > handles corrupted JSON gracefully
[manager-trust] CORRUPTION: manager-trust.json contains invalid JSON -- returning defaults. Manual inspection required: ~/.aimaestro/manager-trust.json
[manager-trust] Corrupted file backed up to ~/.aimaestro/manager-trust.json.corrupted.1772167125798

 ✓ tests/manager-trust.test.ts (15 tests) 7ms
 ✓ tests/content-security.test.ts (19 tests) 4ms
stderr | tests/governance.test.ts > loadGovernance > returns defaults and backs up when governance file contains invalid JSON
[governance] CORRUPTION: governance.json contains invalid JSON — returning defaults. Manual inspection required: ~/.aimaestro/governance.json
[governance] Corrupted config backed up to ~/.aimaestro/governance.json.corrupted.1772167125807

 ✓ tests/role-attestation.test.ts (27 tests) 16ms
 ✓ tests/governance.test.ts (13 tests) 7ms
 ✓ tests/governance-endpoint-auth.test.ts (13 tests) 6ms
 ✓ tests/message-filter.test.ts (28 tests) 5ms
stdout | tests/services/sessions-service.test.ts > createSession > creates a local session successfully
[Sessions] Launched program "claude" in session my-agent

stdout | tests/services/sessions-service.test.ts > createSession > normalizes name to lowercase
[Sessions] Registered new agent: myagent (id)

stdout | tests/services/sessions-service.test.ts > createSession > normalizes name to lowercase
[Sessions] Set AMP_DIR=/tmp/amp/test for agent myagent

 ✓ tests/validate-team-mutation.test.ts (18 tests) 4ms
 ✓ tests/agent-auth.test.ts (8 tests) 3ms
 ✓ tests/agent-utils.test.ts (21 tests) 3ms
 ✓ tests/amp-address.test.ts (9 tests) 2ms
 ✓ tests/amp-auth.test.ts (19 tests) 3ms
stdout | tests/services/sessions-service.test.ts > createSession > normalizes name to lowercase
[Sessions] Launched program "claude" in session myagent

stdout | tests/services/sessions-service.test.ts > createSession > uses provided working directory
[Sessions] Registered new agent: agent (id)

stdout | tests/services/sessions-service.test.ts > createSession > uses provided working directory
[Sessions] Set AMP_DIR=/tmp/amp/test for agent agent

stdout | tests/services/sessions-service.test.ts > createSession > uses provided working directory
[Sessions] Launched program "claude" in session agent

stdout | tests/services/sessions-service.test.ts > createSession > registers a new agent when not found in registry
[Sessions] Registered new agent: agent (new-id)

stdout | tests/services/sessions-service.test.ts > createSession > registers a new agent when not found in registry
[Sessions] Set AMP_DIR=/tmp/amp/test for agent agent

stdout | tests/services/sessions-service.test.ts > createSession > registers a new agent when not found in registry
[Sessions] Launched program "claude" in session agent

stdout | tests/services/sessions-service.test.ts > createSession > skips registration when agent exists in registry
[Sessions] Set AMP_DIR=/tmp/amp/test for agent agent

stdout | tests/services/sessions-service.test.ts > createSession > skips registration when agent exists in registry
[Sessions] Launched program "claude" in session agent

stdout | tests/services/sessions-service.test.ts > createSession > persists session metadata
[Sessions] Registered new agent: agent (id)

stdout | tests/services/sessions-service.test.ts > createSession > persists session metadata
[Sessions] Set AMP_DIR=/tmp/amp/test for agent agent

stdout | tests/services/agents-core-service.test.ts > hibernateAgent > hibernates an active agent
[Hibernate] Agent my-agent (agent-1) session 0 hibernated successfully

stdout | tests/services/sessions-service.test.ts > createSession > persists session metadata
[Sessions] Launched program "claude" in session agent

stdout | tests/services/sessions-service.test.ts > createSession > initializes AMP for the session
[Sessions] Registered new agent: agent (id)

stdout | tests/services/sessions-service.test.ts > createSession > initializes AMP for the session
[Sessions] Set AMP_DIR=/tmp/amp/test for agent agent

stdout | tests/services/sessions-service.test.ts > createSession > initializes AMP for the session
[Sessions] Launched program "claude" in session agent

stdout | tests/services/sessions-service.test.ts > createSession > accepts valid session names with hyphens and underscores
[Sessions] Registered new agent: my-test_agent (id)

stdout | tests/services/sessions-service.test.ts > createSession > accepts valid session names with hyphens and underscores
[Sessions] Set AMP_DIR=/tmp/amp/test for agent my-test_agent

stdout | tests/services/sessions-service.test.ts > createSession > accepts valid session names with hyphens and underscores
[Sessions] Launched program "claude" in session my-test_agent

 ✓ tests/services/sessions-service.test.ts (60 tests) 2427ms
     ✓ creates a local session successfully  304ms
     ✓ normalizes name to lowercase  301ms
     ✓ uses provided working directory  302ms
     ✓ registers a new agent when not found in registry  302ms
     ✓ skips registration when agent exists in registry  301ms
     ✓ persists session metadata  300ms
     ✓ initializes AMP for the session  301ms
     ✓ accepts valid session names with hyphens and underscores  301ms
stdout | tests/services/agents-core-service.test.ts > hibernateAgent > unpersists session after hibernate
[Hibernate] Agent my-agent (agent-1) session 0 hibernated successfully

stdout | tests/services/agents-core-service.test.ts > hibernateAgent > attempts graceful shutdown before kill
[Hibernate] Agent my-agent (agent-1) session 0 hibernated successfully

stdout | tests/services/agents-core-service.test.ts > initializeStartup > initializes all agents
[Startup] Initializing all agents...

stdout | tests/services/agents-core-service.test.ts > initializeStartup > initializes all agents
[Startup] Complete: 2 agents initialized

stdout | tests/services/agents-core-service.test.ts > initializeStartup > reports partial failures
[Startup] Initializing all agents...

stdout | tests/services/agents-core-service.test.ts > initializeStartup > reports partial failures
[Startup] Complete: 1 agents initialized

stdout | tests/services/agents-core-service.test.ts > initializeStartup > returns 500 on unexpected error
[Startup] Initializing all agents...

stderr | tests/services/agents-core-service.test.ts > initializeStartup > returns 500 on unexpected error
[Startup] Error: Error: init failed
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:990:60
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37
    at Traces.$ (file://~/ai-maestro/node_modules/vitest/dist/chunks/traces.CCmnQaNT.js:142:27)
    at trace (file://~/ai-maestro/node_modules/vitest/dist/chunks/test.B8ej_ZHS.js:239:21)
    at runTest (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:12)

stderr | tests/services/agents-core-service.test.ts > getStartupInfo > returns 500 on error
[Startup] Error: Error: fail
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:1013:72
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at Module.getStartupInfo (~/ai-maestro/services/agents-core-service.ts:1591:20)
    at ~/ai-maestro/tests/services/agents-core-service.test.ts:1015:20
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:145:11
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:26
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1243:20
    at new Promise (<anonymous>)
    at runWithTimeout (file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1209:10)
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:1653:37

 ✓ tests/services/agents-core-service.test.ts (75 tests) 4537ms
     ✓ hibernates an active agent  1503ms
     ✓ unpersists session after hibernate  1502ms
     ✓ attempts graceful shutdown before kill  1502ms

 Test Files  30 passed (30)
      Tests  869 passed (869)
   Start at  05:38:45
   Duration  5.04s (transform 2.90s, setup 0ms, import 4.12s, tests 7.39s, environment 5ms)

Done in 5.63s.
