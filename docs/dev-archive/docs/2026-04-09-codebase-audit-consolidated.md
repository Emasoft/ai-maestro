# LLM Externalizer Response

- **Tool**: `chat`
- **Model**: `ensemble: google/gemini-2.5-flash + x-ai/grok-4.1-fast + qwen/qwen3.6-plus`
- **Timestamp**: 2026-04-09T14:01:02.329Z
- **Input file**: `~/ai-maestro/llm_externalizer_output/consolidated_c5847024.md`
- **Task**: You are a senior software architect performing a codebase audit consolidation. You are given multiple audit reports from scanning different parts of a Next.js + TypeScript project called AI Maestro (a dashboard for managing AI agents).

Your task: Produce a SINGLE consolidated report with ONLY actionable findings (CRITICAL and HIGH severity). 

RULES:
1. DEDUPLICATE: If the same pattern appears in multiple files (e.g., "missing input validation in API route"), group them as ONE finding listing all affected files.
2. SKIP FALSE POSITIVES: Skip generic advice like "add error boundaries" or "add aria labels" unless it's for a specific critical flow. Skip "consider adding tests" or "add logging". Skip "add TypeScript strict mode".
3. SKIP MEDIUM/LOW: Only include CRITICAL and HIGH.
4. Focus on REAL BUGS: Race conditions, security vulnerabilities, command injection, data corruption, logic errors, missing validation that could crash the server, AIO architecture bypasses (inline execSync/fs.writeSync/direct CLI calls instead of going through service AIO functions).
5. For each finding, include: SEVERITY, CATEGORY, specific FILE:LINE references, DESCRIPTION of what's wrong, and SUGGESTED FIX.
6. Group findings by category (Security, Race Conditions, AIO Violations, Error Handling, Functionality Bugs, Missing Validation).
7. Within each category, sort by severity (CRITICAL first).
8. At the end, produce a summary table: category | count | most critical file.

Output format: Markdown with clear headers per category.

---

SKIPPED (exceeds 800 KB payload budget): 4 file(s)
  - ~/ai-maestro/llm_externalizer_output/consolidated_72d53e93.md
  - ~/ai-maestro/llm_externalizer_output/consolidated_31e2eb8e.md
  - ~/ai-maestro/llm_externalizer_output/consolidated_f607a252.md
  - ~/ai-maestro/llm_externalizer_output/consolidated_0f64a1d5.md

---

## Model: google/gemini-2.5-flash

## Security

### CRITICAL

*   **Unauthenticated API Requests**
    *   `~/ai-maestro/lib/websocket-proxy.mjs`: `createRemoteProxy`
    *   **DESCRIPTION**: Missing authentication and authorization checks allow any caller to establish a proxy to arbitrary remote hosts and sessions. Implement a pre-execution authorization gate that validates the caller's access rights before initiating the WebSocket connection.
*   **SQL Injection Vulnerability**
    *   `~/ai-maestro/lib/agent-db-sync.mjs`: `initializeAgentDatabase`
    *   **DESCRIPTION**: `agentId` is directly interpolated into the CozoDB query string instead of using parameterized queries. Fix by using CozoDB's parameterized query syntax or proper escaping for all dynamic values.
*   **Command Injection via `execSync`**
    *   `~/ai-maestro/scripts/register-agent-from-session.mjs`: `renameSessionToStructured`, `getSessionWorkingDir`
    *   `~/ai-maestro/scripts/setup-agent-amp.mjs`: `main`
    *   **DESCRIPTION**: Unsanitized `sessionName` (or `tmuxSession`) interpolation in `execSync` allows arbitrary shell command execution if the session name contains metacharacters. Validate `sessionName` against a strict alphanumeric regex before interpolation, or switch to `child_process.spawn` with an argument array to bypass shell parsing entirely.
*   **Direct Filesystem Writes and Shell Execution Bypassing AIO Pipeline**
    *   `~/ai-maestro/server.mjs`: `startServer` (R17 startup block)
    *   **DESCRIPTION**: Direct filesystem writes (`writeFileSync`) and shell execution (`execSyncMkt`) bypass the `InstallElement` AIO pipeline, creating an unguarded mutation path that violates the "One Function Per Operation" rule. Refactor startup to call `InstallElement` with appropriate flags instead of raw file/CLI manipulation.
*   **Global State Exposure**
    *   `~/ai-maestro/services/shared-state-bridge.mjs`: `globalThis._sharedState`
    *   **DESCRIPTION**: Exposing raw `Map` and `Set` instances via `globalThis` allows any imported module to directly mutate `terminalSessions` or inject unauthorized subscribers without authentication. Encapsulate state behind a module-scoped proxy or enforce all mutations through authenticated AIO functions to prevent unauthorized state manipulation.

### HIGH

*   **Unvalidated `host.url` Usage (SSRF)**
    *   `~/ai-maestro/lib/websocket-proxy.mjs`: `createRemoteProxy`
    *   **DESCRIPTION**: The function blindly constructs `workerWsUrl` from the retrieved host configuration without verifying the protocol, hostname, or port against an allowlist. Validate the URL against a strict allowlist of known worker endpoints and enforce `http`/`https` protocols before protocol swapping.
*   **IP Filter Inactivity**
    *   `~/ai-maestro/server.mjs`: `isAllowedSource`
    *   **DESCRIPTION**: The IP filter only activates when `tailscaleIp` is detected, leaving the server completely exposed to the LAN/internet if `HOSTNAME=0.0.0.0` is set without Tailscale running. Always enable the IP filter when binding to `0.0.0.0` or `::`, regardless of Tailscale availability.
*   **XSS Vulnerability in Search Results**
    *   `~/ai-maestro/hooks/useAgentSearch.ts`: `highlightResults`
    *   **DESCRIPTION**: Injecting raw `<mark>` HTML tags into `highlightedText` without sanitizing `result.text` creates a direct XSS vulnerability if the API returns unescaped content. Sanitize the input string before injection or return a structured array of text/mark segments for the UI to render safely.
*   **API Key Exposure in Local Storage**
    *   `~/ai-maestro/hooks/useTTS.ts`: `saveConfig`, `loadConfig`
    *   **DESCRIPTION**: `saveConfig` and `loadConfig` store full `TTSConfig` (including `openaiApiKey` and `elevenLabsApiKey`) in localStorage, exposing secrets to XSS, dev tools inspection, or malware. Remove API keys from stored config (e.g., exclude them in `saveConfig` or prompt for keys per-session without persistence); use server-side proxy for TTS calls.

## Race Conditions & Concurrency

### CRITICAL

*   **Concurrent `initializeTerminal` Calls**
    *   `~/ai-maestro/hooks/useTerminal.ts`: `initializeTerminal`
    *   **DESCRIPTION**: Rapid successive calls to `initializeTerminal` allow stale async operations to overwrite `terminalRef.current` and `setTerminalInstance` after a newer terminal has already been initialized. Implement a generation counter or `AbortController` to track the latest initialization call and ignore stale promise resolutions.
*   **Concurrent `fetch` Requests without Cancellation**
    *   `~/ai-maestro/hooks/useTasks.ts`: `createTask`, `updateTask`, `deleteTask`
    *   `~/ai-maestro/hooks/useAgentSearch.ts`: `performSearch`
    *   **DESCRIPTION**: Concurrent `fetch` requests lack cancellation, allowing stale responses to overwrite newer search results when queries change rapidly. Implement an `AbortController` stored in a ref, pass its `signal` to `fetch`, and call `abort()` before initiating a new request.
*   **Stale WebSocket Connection on `sessionId` Change**
    *   `~/ai-maestro/hooks/useWebSocket.ts`: `useEffect` (auto-connect)
    *   **DESCRIPTION**: The auto-connect `useEffect` calls `connect()` directly when `sessionId`, `hostId`, or `socketPath` change, but `connect()` returns early if `wsRef.current.readyState === WebSocket.OPEN`, leaving a stale WebSocket connected to the old URL/parameters. Fix by modifying the `useEffect` body to always call `disconnect()` first, then `if (autoConnect) connect()`.
*   **Stale `participantIds` in `fetchMessages`**
    *   `~/ai-maestro/hooks/useMeetingMessages.ts`: `fetchMessages`
    *   **DESCRIPTION**: When `participantKey` changes, initial `useEffect` calls the new `fetchMessages` synchronously during render, but `stableParticipantIds.current` still holds old `participantIds` because the updating `useEffect` runs after render. Fix by computing `participantIds` directly in `fetchMessages` without ref (remove stable ref and use `participantIds` prop in deps, accept recreation cost) or add `useLayoutEffect` for stable update.
*   **Concurrent PTY Spawns**
    *   `~/ai-maestro/server.mjs`: `wss.on('connection')`
    *   **DESCRIPTION**: Concurrent WebSocket connections for the same `sessionName` can both pass the `!sessionState` check and spawn separate PTY processes before either registers in `terminalSessions`. Implement a mutex or use an atomic `setIfAbsent` pattern on `terminalSessions` to ensure only one PTY spawn proceeds per session name.

### HIGH

*   **No AbortController for Fetch Calls**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `fetchConfig`
    *   `~/ai-maestro/hooks/useAgentPlayback.ts`: `loadPlaybackState`, `updatePlaybackState`
    *   `~/ai-maestro/hooks/useRestartQueue.ts`: `fetch` call
    *   `~/ai-maestro/hooks/useTranscriptExport.ts`: `exportTranscript`, `startPolling`, `cancelJob`
    *   `~/ai-maestro/hooks/useAgents.ts`: `useAgents` (overall hook)
    *   **DESCRIPTION**: Fetch calls lack `AbortController`, allowing requests to complete after unmount, wasting resources and risking race conditions on concurrent calls. Create `AbortController` ref, pass signal to fetch, and abort in `useEffect` cleanup and before new fetches.
*   **Concurrent `loadAgents` Invocations**
    *   `~/ai-maestro/hooks/useAgents.ts`: `loadAgents`
    *   **DESCRIPTION**: Concurrent invocations of `loadAgents` (e.g., from interval ticks and host list changes) race to update state, potentially overwriting fresh data with stale responses. Implement a monotonically increasing request ID stored in a ref and ignore state updates if the completion ID doesn't match the latest call.
*   **Concurrent `fetchHosts` Calls**
    *   `~/ai-maestro/hooks/useHosts.ts`: `useEffect`
    *   **DESCRIPTION**: `AbortController` and `timeoutId` are created inside the async function with no unmount cleanup, allowing fetch to continue post-unmount and potentially race with remounts. Hoist controller and `timeoutId` to `useEffect` scope, abort controller and `clearTimeout` in returned cleanup function, and check `controller.signal.aborted` before state updates.
*   **Overlapping Polling Requests**
    *   `~/ai-maestro/hooks/useMeetingMessages.ts`: `fetchMessages`
    *   `~/ai-maestro/hooks/useTranscriptExport.ts`: `startPolling`
    *   **DESCRIPTION**: `fetchMessages` uses `setInterval` without `AbortController` or overlap guards, causing concurrent network requests to race and potentially overwrite `messages` state out of order when network latency exceeds 7s. Replace `setInterval` with a recursive `setTimeout` pattern or attach an `AbortController` to each fetch and abort pending requests on cleanup or dependency change.
*   **Concurrent `updateTeam` Calls**
    *   `~/ai-maestro/hooks/useTasks.ts`: `updateTask`
    *   **DESCRIPTION**: Concurrent `updateTask` calls on same `taskId` stomp optimistic updates (e.g., update1 sets status, update2 overwrites with assignee, update1 error reverts both via `fetchTasks`). Use task version (e.g., etag in optimistic, reject stale) or queue mutations serially per `taskId` with a Map ref.
*   **`TerminalOutputBuffer.write` Iteration Mutation**
    *   `~/ai-maestro/lib/host-hints-server.mjs`: `broadcastAll`
    *   **DESCRIPTION**: Iterating over `this.listeners` with a `for...of` loop throws a `TypeError` if any listener callback synchronously calls `subscribe` or `unsubscribe`, because mutating a `Map` during iteration invalidates the iterator. Convert the map to a static array before looping (`[...this.listeners.entries()]`) to safely isolate the iteration from concurrent mutations.
*   **TOCTOU in `setOrganization` and `adoptOrganization`**
    *   `~/ai-maestro/lib/hosts-config-server.mjs`: `setOrganization`, `adoptOrganization`
    *   **DESCRIPTION**: `setOrganization` and `adoptOrganization` use synchronous read-modify-write on shared `HOSTS_CONFIG_PATH` without file locking, enabling TOCTOU races where concurrent calls overwrite each other's organization settings. Implement atomic writes using `fs.promises.writeFile` with `proper-lockfile` npm package or rename-based atomicity.
*   **`globalThis._sharedState` Non-Atomic Initialization**
    *   `~/ai-maestro/services/shared-state-bridge.mjs`: `globalThis._sharedState` initialization
    *   **DESCRIPTION**: Initialization of `globalThis._sharedState` uses a simple if-check without atomicity; concurrent imports from `server.mjs` and API routes could lead to partial initialization or overwrites if executed in interleaved async contexts during server startup. Fix by using a singleton pattern with a lock (e.g., a Promise-based lazy init) or Atomics for thread-safety if using worker threads.
*   **`ws.onclose` Reconnection Race**
    *   `~/ai-maestro/hooks/useWebSocket.ts`: `connect()`
    *   **DESCRIPTION**: Calling `connect()` while a previous WebSocket is `CONNECTING` closes the old instance but leaves its `onclose` handler attached, causing it to fire asynchronously and trigger duplicate reconnection logic. Assign `ws.onclose = null` before invoking `ws.close()` in `connect()`, or implement a `connectionIdRef` to ignore stale close events.
*   **`refresh` Callback Early Return**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `refresh`
    *   **DESCRIPTION**: `refresh` callback's `.finally` block returns early when `signal?.aborted` is true, permanently skipping `setLoading(false)` and trapping the UI in a loading state. Remove the abort guard from `.finally` or ensure `setLoading(false)` executes unconditionally.

## AIO Violations

### CRITICAL

*   **Direct Filesystem Mutations without AIO Pipeline**
    *   `~/ai-maestro/lib/agent-db-sync.mjs`: `initializeAgentDatabase`
    *   **DESCRIPTION**: `initializeAgentDatabase` directly mutates filesystem (mkdirSync, DB creation, SQL inserts) without AIO pipeline (no G00-G99 pre-gates for validation like path security/idempotency/auth, no EXE tag, no PG01+ post-gates for verification/invariants like DB integrity check or registry update). Convert to full AIO function with gates.
*   **Direct `execSync` for Tmux and Plugin Install**
    *   `~/ai-maestro/scripts/register-agent-from-session.mjs`: `registerSession`
    *   **DESCRIPTION**: Direct `execSync` for tmux rename and plugin install bypasses AIO pipeline for agent registration mutations (no gates for validation, idempotency, post-repair). Refactor into AIO function `RegisterAgentFromSession` with G00-G99 pre-gates, EXE, PG01-PG08; call from script.
*   **Direct Filesystem/Shell/API Operations in Setup Script**
    *   `~/ai-maestro/scripts/setup-agent-amp.mjs`: `main()`, `migrateSharedAMPInbox`, `migrateOldMessages`
    *   **DESCRIPTION**: Script performs sensitive mutations (fs.mkdir, fs.writeFile, fs.copyFile, execSync tmux, fetch /register) directly without AIO pipeline gates for validation, idempotency, auth, or post-repair. Consolidate all mutations into server-side AIO functions (e.g., call `/api/v1/agent-setup` with gates G00-G10, EXE, PG01-PG08), replace direct fs/shell/API ops with authenticated endpoint calls.
*   **Startup R17 Enforcement Bypassing AIO**
    *   `~/ai-maestro/server.mjs`: `startServer` (R17 startup block)
    *   **DESCRIPTION**: Startup R17 enforcement block directly reads/writes agent `.claude/settings.local.json` and user `~/.claude/settings.local.json` using `fs.readFileSync`/`writeFileSync`, bypassing `InstallElement` AIO pipeline. Replace all direct fs operations with `InstallElement` calls.

### HIGH

*   **Direct Mutation of Global Shared State**
    *   `~/ai-maestro/lib/cerebellum/session-bridge.mjs`: `removeBuffer`
    *   `~/ai-maestro/lib/hosts-config-server.mjs`: `setOrganization`, `adoptOrganization`
    *   `~/ai-maestro/services/shared-state-bridge.mjs`: exported state objects (sessionActivity, terminalSessions, etc.), `broadcastStatusUpdate`, `broadcastGovernanceUpdate`
    *   **DESCRIPTION**: Direct mutations to shared Maps/Sets (e.g., adding/removing terminals, sessions, companions) bypass AIO pipeline. Sensitive state mutations should route through a single AIO function with gates for auth, idempotency, and post-repair.
*   **Direct API Calls Bypassing Server-Side AIO**
    *   `~/ai-maestro/scripts/register-agent-from-session.mjs`: `createAgentAPI`, `linkSessionAPI`
    *   **DESCRIPTION**: The script directly calls `fetch` to interact with the API (`/api/agents`, `/api/agents/:id/session`, `/api/agents/:id`). These are direct mutations that bypass any potential AIO function on the server side. The script should ideally call a single, well-defined AIO function on the server for agent registration.
*   **Startup `execSync` for Plugin Marketplace**
    *   `~/ai-maestro/server.mjs`: `startServer` (R17 startup block)
    *   **DESCRIPTION**: Startup R17 uses `execSync('claude plugin marketplace add Emasoft/ai-maestro-plugins')`, a direct shell mutation lacking AIO gates. Route through a new AIO function like `RegisterMarketplace` with pre-gates for existence/idempotency and post-gates for verification/registry update.
*   **Startup `tmux kill-session` without AIO**
    *   `~/ai-maestro/server.mjs`: `startServer` (startup block)
    *   **DESCRIPTION**: Startup `tmux kill-session` via `execFileAsync` performs direct process mutation without AIO, risking orphan races/orphaned PTYs if it fails silently. Consolidate into `KillOrphanSession` AIO with G00 validate name, EXE tmux kill, PG01 verify gone via `sessionExistsSync`.
*   **Direct `tmux send-keys` without AIO**
    *   `~/ai-maestro/server.mjs`: `startAutoContinueTimer`
    *   **DESCRIPTION**: Executing `tmux send-keys` via `execSync` directly instead of delegating to a dedicated session control AIO function violates the principle that all external service calls must pass through a single gated pipeline. Create a `SendTerminalInput` AIO function and route all tmux commands through it.

## Error Handling

### HIGH

*   **Silent `fetch` Errors**
    *   `~/ai-maestro/hooks/useTTS.ts`: `newProvider.getVoices()`, `provider.speak()`
    *   `~/ai-maestro/hooks/useTranscriptExport.ts`: `startPolling`
    *   `~/ai-maestro/hooks/useMeetingMessages.ts`: `sendToAgent`, `broadcastToAll`
    *   **DESCRIPTION**: Fetch calls lack `.catch()` handlers, leading to unhandled promise rejections and silent failures. Attach `.catch()` blocks to log errors and gracefully reset state.
*   **Silent `TerminalOutputBuffer.write` Listener Exceptions**
    *   `~/ai-maestro/lib/cerebellum/session-bridge.mjs`: `TerminalOutputBuffer.write`
    *   **DESCRIPTION**: `TerminalOutputBuffer.write` silently swallows all listener exceptions with an empty `catch` block, making it impossible to diagnose faulty subscribers or track downstream failures. Replace with a structured error handler that logs the exception with the session context and a specific error code.
*   **Unhandled Promise Rejection in `syncAgentDatabases`**
    *   `~/ai-maestro/lib/agent-db-sync.mjs`: `syncAgentDatabases`
    *   **DESCRIPTION**: `agentHasDatabase` and `initializeAgentDatabase` throw on invalid `agentId`, but the `for...of` loop lacks a `try...catch` wrapper. A single malformed agent ID in the registry will crash the entire synchronization process. Fix by wrapping the loop body in a `try...catch` block to log the error and continue processing remaining agents.
*   **Silent `removeAgentFromTeam` PATCH Failure**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `removeAgentFromTeam`
    *   **DESCRIPTION**: `await fetch('/api/agents/${targetAgentId}', { method: 'PATCH', ... })` does not assign response to variable or check `res.ok`, causing silent failure if role/governanceTitle update fails. Capture `const patchRes = await fetch(...)`, add `if (!patchRes.ok) throw new Error(await patchRes.text())` or return error.
*   **Unhandled `ws.send()` Exceptions**
    *   `~/ai-maestro/services/shared-state-bridge.mjs`: `broadcastStatusUpdate`, `broadcastGovernanceUpdate`
    *   **DESCRIPTION**: Unhandled `ws.send()` exceptions will crash the broadcast loop and potentially terminate the Node.js process if a socket buffer overflows or abruptly closes. Wrap each `ws.send(message)` call in a `try/catch` block to isolate transmission failures and prevent cascading server crashes.
*   **Optimistic Update Revert Failures**
    *   `~/ai-maestro/hooks/useTasks.ts`: `createTask`, `updateTask`, `deleteTask`
    *   **DESCRIPTION**: `createTask`, `updateTask`, and `deleteTask` lack `try/catch` blocks around their `fetch` calls, so network failures will throw and permanently leave optimistic UI updates unreverted. Wrap the `fetch` and response parsing logic in `try/catch` and call `fetchTasks()` in the `catch` block to guarantee state consistency on network errors.
*   **`updateTeam` Revert Error Masking**
    *   `~/ai-maestro/hooks/useTeam.ts`: `updateTeam`
    *   **DESCRIPTION**: The `await fetchTeam()` call inside the `updateTeam` catch block can throw its own network error, which masks the original update failure and prevents `throw err` from executing. Wrap the revert call in a try/catch or append `.catch(() => {})` to guarantee the original error propagates to the caller.

## Functionality Bugs

### CRITICAL

*   **`messages` State Never Populated**
    *   `~/ai-maestro/hooks/useAgentPlayback.ts`: `loadPlaybackState`
    *   **DESCRIPTION**: The `messages` state is initialized but never populated by `loadPlaybackState` or `updatePlaybackState`, causing `getCurrentMessage()` and `getMessageRange()` to permanently return `null` and `[]`. Extract the message array from the API response payload and call `setMessages()` alongside `setState()` to restore transcript functionality.
*   **Incorrect `initializeAgentDatabase` Fallback Chain**
    *   `~/ai-maestro/lib/agent-db-sync.mjs`: `initializeAgentDatabase`
    *   **DESCRIPTION**: The dynamic import fallback chain is logically broken because the resolved `cozoDbModule` is never used, and the actual database creation logic only executes if both imports fail. If either import succeeds, the function returns `true` without creating the database or tables. Fix by removing the unused import chain and directly importing `cozo-node` or invoking the module's exported initialization function.
*   **Incorrect `workerWsUrl` Construction for HTTPS**
    *   `~/ai-maestro/lib/websocket-proxy.mjs`: `createRemoteProxy`
    *   **DESCRIPTION**: `workerWsUrl` construction via `host.url.replace(/^http/, 'ws')` fails for HTTPS hosts (remains 'https://...' instead of 'wss://'), preventing connections to secure remote workers. Use a regex replace like `host.url.replace(/^http(s)?/, 'ws$1')` to correctly map http->ws and https->wss.
*   **`detectTouch` `TypeError` on `window.matchMedia`**
    *   `~/ai-maestro/hooks/useDeviceType.ts`: `detectTouch`
    *   **DESCRIPTION**: `detectTouch` throws a runtime `TypeError` when `window.matchMedia` is unavailable. The expression `window.matchMedia?.('(pointer: coarse)').matches` evaluates to `undefined.matches` because optional chaining stops after the function call. Fix by chaining the property access: `window.matchMedia?.('(pointer: coarse)')?.matches`.
*   **`refresh` Omits `agentId` Query Parameter**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `refresh`
    *   **DESCRIPTION**: `fetch('/api/governance')` omits `?agentId=${agentId}` query parameter, causing governance state to load for session/default agent instead of selected `agentId`. Append `?agentId=${encodeURIComponent(agentId || '')}` to the URL and add `agentId` to fetch if `!agentId` early-return.
*   **Incorrect Paste Handling in Terminal**
    *   `~/ai-maestro/hooks/useTerminal.ts`: `initializeTerminal` (`attachCustomKeyEventHandler`)
    *   **DESCRIPTION**: Paste handler incorrectly normalizes all line endings to single `\r` (e.g., `\r\n -> \r`, `\n -> \r`, `\r -> \r`) via chained replaces, but Unix PTY expects `\n` for newlines causing multi-line pastes to overlay text instead of inserting lines. Fix by changing to `const normalized = text.replace(/(\r\n|\r)/g, '\n')` to canonicalize to Unix `\n`.
*   **`startPolling` Incorrectly Clears `activeJobId`**
    *   `~/ai-maestro/hooks/useTranscriptExport.ts`: `startPolling`
    *   **DESCRIPTION**: Unconditionally calls `setActiveJobId(null)` when any job completes or fails, incorrectly clearing the active job ID even if it belongs to a different ongoing job. Fix by adding check `if (activeJobId === jobId)` before setting null, and use `useRef` for `activeJobId` to avoid stale closure.

### HIGH

*   **`prevJsonRef` Not Reset on `agentId` Change**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `useEffect`
    *   **DESCRIPTION**: `prevJsonRef.current` not reset when `agentId` changes to new value (only when null), causing skipped config updates if new agent's data JSON matches previous agent's exactly. Move `prevJsonRef.current = ''` before `setLoading(true)` in `if(agentId)` block.
*   **`setLoading` Inaccurate for Refetch/Polling**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `useEffect`
    *   **DESCRIPTION**: `setLoading(true/false)` only on initial fetch, leaving loading stuck true if `agentId` nullified mid-fetch, and inaccurate for refetch/polling. Tie loading to `AbortController` state or use separate pending counter ref incremented/decremented in `fetchConfig`.
*   **`agentTitle` `useMemo` Logic Error**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `agentTitle` `useMemo`
    *   **DESCRIPTION**: Incorrect logic `if (managerId === agentId) return 'manager'` checks if agent manages itself (impossible) instead of detecting if `agentId` is manager of others. Refactor to fetch/compute agents where this `agentId` is `managerId` or derive from global data.
*   **Brittle Plugin Uninstall Logic**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `removeAgentFromTeam`
    *   **DESCRIPTION**: Brittle regex `programArgs?.match(/--agent\s+(\S+)/)?.[1]?.replace(/-main-agent$/, '')` assumes exact format and fails silently (skips uninstall if no match). Replace with server-side handling in team PUT endpoint or parse reliably from `agent.plugins` array.
*   **Hardcoded Plugin Install**
    *   `~/ai-maestro/scripts/register-agent-from-session.mjs`: `registerSession`
    *   **DESCRIPTION**: Hardcoded `claude plugin install` ignores `agentData.program` (e.g., aider/cursor); fails for non-Claude agents. Detect program and use variant-specific gates; skip or flag for unsupported.
*   **Incremental Updates Strip All Optimistic Messages**
    *   `~/ai-maestro/hooks/useMeetingMessages.ts`: `fetchMessages`
    *   **DESCRIPTION**: Incremental updates strip *all* optimistic messages (via `withoutOptimistic` filter) whenever any new real messages arrive, causing unrelated optimistic sends to vanish prematurely. Fix by only removing optimistic messages whose IDs match incoming real message IDs.
*   **`ws.onclose` Reconnection Logic**
    *   `~/ai-maestro/hooks/useCompanionWebSocket.ts`: `ws.onclose` handler
    *   **DESCRIPTION**: The reconnection logic triggers regardless of the WebSocket close code, causing unnecessary retries after graceful server disconnects. Check `event.code` and only schedule a retry when the closure is abnormal (`event.code !== 1000 && event.code !== 1001`).

## State Management Bugs

### CRITICAL

*   **State Updates After Unmount**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `fetchConfig`
    *   `~/ai-maestro/hooks/useDocuments.ts`: `fetchDocuments`
    *   **DESCRIPTION**: State updates (`setConfig`/`setError`) can occur after unmount or `agentId` nullify if fetch pending, causing React warnings and stale state. Add `isMounted` ref, check before `setState`, or use `AbortController` to prevent callbacks.
*   **`setTerminalInstance` After Unmount**
    *   `~/ai-maestro/hooks/useTerminal.ts`: `initializeTerminal`
    *   **DESCRIPTION**: `setTerminalInstance` executes after multiple `await` statements in `initializeTerminal`, risking state updates on an unmounted component if navigation occurs during dynamic imports. Guard all state updates with a `useRef<boolean>` tracking mount status, or integrate the generation counter to bail out early.
*   **`setTimeout` in `ws.onclose` After Unmount**
    *   `~/ai-maestro/hooks/useWebSocket.ts`: `ws.onclose` handler
    *   `~/ai-maestro/hooks/useCompanionWebSocket.ts`: `useEffect` (cleanup)
    *   **DESCRIPTION**: The `setTimeout` scheduled in the `ws.onclose` handler is never cleared in the `useEffect` cleanup function. If the component unmounts or `agentId` changes during a retry delay, the timeout will still fire and attempt to open a new WebSocket, causing memory leaks and potential state updates on unmounted components. Store the timeout ID in a `useRef` and call `clearTimeout` in the cleanup function.

### HIGH

*   **`loading` State Not Set by `refetch`**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `useEffect`
    *   **DESCRIPTION**: The `loading` state is managed exclusively inside `useEffect`, so calling the exposed `refetch` function will not set `loading` to `true`, causing UI spinners to remain hidden during manual refreshes. Move `setLoading(true)` and `setLoading(false)` directly into `fetchConfig` and remove them from `useEffect` to ensure consistent loading state across all invocation paths.
*   **Stale State After Control Actions**
    *   `~/ai-maestro/hooks/useAgentPlayback.ts`: `updatePlaybackState`
    *   **DESCRIPTION**: If response has `data.success` true but no `data.playbackState`, or `!data.success`, local state remains stale after control actions like play/pause/seek as `setState` is skipped. Update to `setState(data.playbackState ?? state)` if present, or implement optimistic updates before fetch and rollback on error.
*   **State Updates After Unmount in `useRestartQueue`**
    *   `~/ai-maestro/hooks/useRestartQueue.ts`: `fetch .finally` block
    *   **DESCRIPTION**: State updates via `setQueue` occur after unmount if fetch resolves post-unmount, triggering React warnings and potential ignored updates. Add `isMountedRef` (useRef(true), reset in top-level `useEffect` cleanup) and guard `setQueue` with `if (isMountedRef.current)`.
*   **`startPollingRef.current` and `stopPollingRef.current` Assignments**
    *   `~/ai-maestro/hooks/useSessionActivity.ts`: `startPollingRef.current`, `stopPollingRef.current`
    *   **DESCRIPTION**: The `startPollingRef.current` and `stopPollingRef.current` assignments are outside of `useEffect` or `useCallback`, meaning they run on every render. This can lead to `setInterval` being called multiple times or `clearInterval` being called unnecessarily. Wrap the assignments within a `useRef` initialization or a `useEffect` hook.
*   **`toggleMute` Imperative Side Effects in Updater**
    *   `~/ai-maestro/hooks/useTTS.ts`: `toggleMute`
    *   **DESCRIPTION**: `toggleMute` executes imperative side effects (`providerRef.current?.stop()`, `setIsSpeaking`) inside the `setConfigState` updater function, violating React's purity requirements for state updates. Move the `stop()` and `setIsSpeaking(false)` calls outside the updater, triggering them after state settles or via a dedicated `useEffect`.
*   **Optimistic Update Overwrites with `undefined`**
    *   `~/ai-maestro/hooks/useTasks.ts`: `updateTask`
    *   **DESCRIPTION**: `updateTask` spreads the `updates` object directly into the optimistic state merge, which overwrites existing task fields with `undefined` when optional parameters are omitted by the caller. Filter out `undefined` values before merging.
*   **`refreshTeam` `setLoading` Without Mounted Check**
    *   `~/ai-maestro/hooks/useTeam.ts`: `refreshTeam`
    *   **DESCRIPTION**: `refreshTeam` sets loading state in `try/finally` without mounted check or `AbortSignal`; if unmounted during `fetchTeam`, `setLoading(false)` triggers "Can't perform state update on unmounted component" warnings. Add `AbortController`.
*   **`updateTeam` Catch Calls `fetchTeam()` Without `AbortSignal`**
    *   `~/ai-maestro/hooks/useTeam.ts`: `updateTeam` catch block
    *   **DESCRIPTION**: `updateTeam` catch calls `await fetchTeam()` without `AbortSignal`; if unmounted during revert fetch, `setTeam`/`setError` in `fetchTeam` update state post-unmount causing warnings. Pass `AbortSignal` from a controller created in `updateTeam`.
*   **`cancelJob` Stale `activeJobId` Closure**
    *   `~/ai-maestro/hooks/useTranscriptExport.ts`: `cancelJob`
    *   **DESCRIPTION**: Closure captures `activeJobId` at `useCallback` creation time, leading to stale value during async `fetch` if state changes meanwhile. Fix by using `activeJobIdRef.current === jobId` with `useRef` mirroring state, or functional update `setActiveJobId(prev => prev === jobId ? null : prev)`.
*   **`isMountedRef` Ineffective in `useAgentSearch`**
    *   `~/ai-maestro/hooks/useAgentSearch.ts`: `useAgentSearch` hook
    *   **DESCRIPTION**: `isMountedRef` is initialized to `true` but never set to `false` on unmount, making the `if (!isMountedRef.current) return;` guards in `performSearch` ineffective. Add `useEffect(() => { isMountedRef.current = true; return () => { isMountedRef.current = false; }; }, []);` to properly track mount status.
*   **`loadAgents` Never Sets `loading` to `true`**
    *   `~/ai-maestro/hooks/useAgents.ts`: `loadAgents`
    *   **DESCRIPTION**: `loadAgents` never sets `loading` to `true`, causing subsequent refreshes via `refreshAgents` or the auto-refresh interval to skip loading indicators entirely. Add `setLoading(true)` at the function's start.
*   **`useEffect` for `useHosts` Lacks Mounted Check**
    *   `~/ai-maestro/hooks/useHosts.ts`: `useEffect`
    *   **DESCRIPTION**: The async `fetchHosts` executes state updates (`setHosts`, `setError`, `setLoading`) without checking if the component is still mounted, leading to React warnings and potential bugs if unmounted during fetch. Add a mounted ref and guard all `setState` calls.
*   **WebSocket Handlers Update State After Unmount**
    *   `~/ai-maestro/hooks/useWebSocket.ts`: `onopen`, `onmessage`, `onerror`, `onclose`
    *   **DESCRIPTION**: WebSocket handlers (`onopen`, `onmessage`, `onerror`, `onclose`) and the reconnect `setTimeout` in `connect()` can trigger state updates after unmount if events fire asynchronously post-`ws.close()`. Add `isMountedRef` and prefix every `setState` call with `if (isMountedRef.current)` check.
*   **`memberTeam` `useMemo` Throws `TypeError`**
    *   `~/ai-maestro/hooks/useGovernance.ts`: `memberTeam` `useMemo`
    *   **DESCRIPTION**: `memberTeam` `useMemo` throws a `TypeError` if `t.agentIds` is undefined because it calls `.includes()` without optional chaining. Change to `t.agentIds?.includes(agentId) ?? false` to prevent crashes on incomplete API payloads.
*   **Optimistic Messages Not Rolled Back on Failure**
    *   `~/ai-maestro/hooks/useMeetingMessages.ts`: `sendToAgent`, `broadcastToAll`
    *   **DESCRIPTION**: Both functions leave optimistic messages in state permanently if the API call fails, creating a false UI state where sent messages appear delivered. Catch the fetch error in these functions and filter out the corresponding optimistic message from `messages` on failure.

## Missing Validation

### HIGH

*   **Unvalidated `res.json()` in `useAgentLocalConfig`**
    *   `~/ai-maestro/hooks/useAgentLocalConfig.ts`: `fetchConfig`
    *   **DESCRIPTION**: Unvalidated `res.json()` directly typed and set to state, potential prototype pollution or malformed data. Add runtime validation (e.g., zod parse) before `setConfig`.
*   **No Validation on `ws.onmessage` Data**
    *   `~/ai-maestro/hooks/useSessionActivity.ts`: `connect` function (`ws.onmessage` handler)
    *   **DESCRIPTION**: No validation on parsed `data` object before state updates; `data.sessionName` could be undefined/malicious leading to invalid keys like `[undefined]` or prototype pollution. Add checks like `if (data.type === 'status_update' && data.sessionName && typeof data.status === 'string') { ... }` and validate `data.activity` structure/shape.

## Summary Table

| Category                 | Count | Most Critical File                               |
| :----------------------- | :---- | :----------------------------------------------- |
| Security                 | 10    | `~/ai-maestro/server.mjs`   |
| Race Conditions & Concurrency | 15    | `~/ai-maestro/hooks/useTerminal.ts` |
| AIO Violations           | 10    | `~/ai-maestro/lib/agent-db-sync.mjs` |
| Error Handling           | 8     | `~/ai-maestro/hooks/useTTS.ts` |
| Functionality Bugs       | 10    | `~/ai-maestro/hooks/useAgentPlayback.ts` |
| State Management Bugs    | 15    | `~/ai-maestro/hooks/useAgentLocalConfig.ts` |
| Missing Validation       | 2     | `~/ai-maestro/hooks/useAgentLocalConfig.ts` |

---

## Model: x-ai/grok-4.1-fast

# Security

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/lib/agent-db-sync.mjs:initializeAgentDatabase`, **DESCRIPTION:** SQL injection via direct `agentId` interpolation in `db.run` queries without parameterization. **SUGGESTED FIX:** Use CozoDB parameterized queries (e.g., `db.run('INSERT ... VALUES (?, ?)', [agentId, now])`).
- **SEVERITY: CRITICAL**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/scripts/register-agent-from-session.mjs:renameSessionToStructured,getSessionWorkingDir,registerSession`, `~/ai-maestro/scripts/setup-agent-amp.mjs:main`, `~/ai-maestro/server.mjs:startAutoContinueTimer,wss.on('connection')`, **DESCRIPTION:** Command injection in `execSync` via unsanitized `sessionName`/`tmuxSession`/`agentId` interpolated into shell commands. **SUGGESTED FIX:** Validate inputs with `/^[a-zA-Z0-9_@-]+$/`; use `child_process.spawn` with args array (e.g., `spawn('tmux', ['set-environment', '-t', tmuxSession, 'VAR', value])`).
- **SEVERITY: CRITICAL**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/lib/websocket-proxy.mjs:createRemoteProxy`, `~/ai-maestro/server.mjs:isAllowedSource,wss.on('connection')`, **DESCRIPTION:** Missing authz on proxy/PTY spawn; arbitrary `hostId`/`sessionName` access without ownership check. **SUGGESTED FIX:** Add pre-gate validating caller vs target via session registry/AIO auth function before connect/spawn.

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/hooks/useTTS.ts:saveConfig,loadConfig`, **DESCRIPTION:** API keys (`openaiApiKey`,`elevenLabsApiKey`) persisted to localStorage, exposed to XSS/devtools. **SUGGESTED FIX:** Exclude keys from storage; proxy TTS via server.
- **SEVERITY: HIGH**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/hooks/useAgentSearch.ts:highlightResults`, **DESCRIPTION:** Raw `<mark>` injection from unescaped `result.text` enables XSS. **SUGGESTED FIX:** Sanitize with DOMPurify or return text/mark segments for safe rendering.
- **SEVERITY: HIGH**, **CATEGORY: Security**, **FILES:** `~/ai-maestro/scripts/setup-agent-amp.mjs:main (keys copy)`, **DESCRIPTION:** Shared `private.pem`/`public.pem` copied to all agents, breaking isolation. **SUGGESTED FIX:** Generate unique per-agent keys; validate in AIO gate.

# Race Conditions

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: Race Conditions**, **FILES:** `~/ai-maestro/hooks/useAgentPlayback.ts:loadPlaybackState,updatePlaybackState`, `~/ai-maestro/hooks/useTerminal.ts:initializeTerminal`, `~/ai-maestro/server.mjs:wss.on('connection')`, **DESCRIPTION:** Concurrent calls spawn overlapping async ops (fetch/PTY init) overwriting state/objects out-of-order. **SUGGESTED FIX:** Use generation ref or AbortController ref; abort prior on new call, ignore stale resolutions.
- **SEVERITY: CRITICAL**, **CATEGORY: Race Conditions**, **FILES:** `~/ai-maestro/lib/hosts-config-server.mjs:setOrganization,adoptOrganization`, **DESCRIPTION:** Synchronous read-modify-write on `hosts.json` enables TOCTOU overwrites. **SUGGESTED FIX:** Atomic write via temp file+rename or `proper-lockfile`.

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: Race Conditions**, **FILES:** `~/ai-maestro/hooks/useAgentLocalConfig.ts:fetchConfig`, `~/ai-maestro/hooks/useAgentPlayback.ts:loadPlaybackState,updatePlaybackState`, `~/ai-maestro/hooks/useRestartQueue.ts:checkQueue`, `~/ai-maestro/hooks/useSessionActivity.ts:connect`, `~/ai-maestro/hooks/useTasks.ts:createTask,updateTask,deleteTask`, `~/ai-maestro/hooks/useTranscriptExport.ts:exportTranscript,startPolling,cancelJob`, `~/ai-maestro/hooks/useWebSocket.ts:connect`, `~/ai-maestro/hooks/useAgentSearch.ts:performSearch`, `~/ai-maestro/hooks/useAgents.ts:loadAgents`, `~/ai-maestro/hooks/useDocuments.ts:fetchDocuments (mutations)`, `~/ai-maestro/hooks/useMeetingMessages.ts:fetchMessages`, **DESCRIPTION:** Fetch lacks AbortController; concurrent/rapid calls resolve out-of-order post-unmount, overwriting state. **SUGGESTED FIX:** AbortController ref; abort in cleanup/new call, pass signal to fetch.

# AIO Violations

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: AIO Violations**, **FILES:** `~/ai-maestro/lib/agent-db-sync.mjs:syncAgentDatabases,initializeAgentDatabase`, `~/ai-maestro/scripts/register-agent-from-session.mjs:registerSession`, `~/ai-maestro/scripts/setup-agent-amp.mjs:main,migrateSharedAMPInbox,migrateOldMessages`, `~/ai-maestro/server.mjs:startServer (R17),gracefulShutdown`, `~/ai-maestro/services/shared-state-bridge.mjs:exports (direct Maps)`, **DESCRIPTION:** Direct fs mutations/execSync/DB ops bypass AIO gates (validation/idempotency/auth/PG verify). **SUGGESTED FIX:** Route via dedicated AIO (e.g., `InitializeAgentDB(agentId)` with G00 validate, EXE ops, PG01 verify).
- **SEVERITY: CRITICAL**, **CATEGORY: AIO Violations**, **FILES:** `~/ai-maestro/lib/hosts-config-server.mjs:setOrganization,adoptOrganization`, **DESCRIPTION:** Duplicate org mutation paths without single AIO pipeline. **SUGGESTED FIX:** Consolidate to `SetOrganization(name, isAdopt)` AIO with variant gates.

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: AIO Violations**, **FILES:** `~/ai-maestro/lib/cerebellum/session-bridge.mjs:removeBuffer`, `~/ai-maestro/server.mjs:startAutoContinueTimer`, **DESCRIPTION:** Direct global mutations/tmux exec bypass session AIO. **SUGGESTED FIX:** Delegate to `TerminateSessionAIO` or `SendTerminalInputAIO`.

# Error Handling

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: Error Handling**, **FILES:** `~/ai-maestro/hooks/useAgentPlayback.ts:loadPlaybackState (messages unset)`, `~/ai-maestro/hooks/useGovernance.ts:refresh,removeAgentFromTeam`, **DESCRIPTION:** Missing state updates (setMessages) or unhandled `res.json()` in !ok crash on malformed JSON. **SUGGESTED FIX:** Extract/call setMessages(data.messages); wrap json() in try/{setError}.

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: Error Handling**, **FILES:** `~/ai-maestro/hooks/useTTS.ts:useEffect (getVoices),speak`, `~/ai-maestro/hooks/useTasks.ts:createTask,updateTask,deleteTask`, **DESCRIPTION:** Unhandled promise rejections in `.then` without `.catch`. **SUGGESTED FIX:** Chain `.catch(err => { reset state; console.error })`.

# Functionality Bugs

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: Functionality Bugs**, **FILES:** `~/ai-maestro/hooks/useAgentPlayback.ts:loadPlaybackState`, `~/ai-maestro/hooks/useTerminal.ts:attachCustomKeyEventHandler`, **DESCRIPTION:** `messages` never set (empty forever); paste normalizes to `\r` breaking Unix PTY newlines. **SUGGESTED FIX:** `setMessages(data.messages)`; replace `(\r\n|\r|\n)` with `(\r\n|\r)/g, '\n'`.

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: Functionality Bugs**, **FILES:** `~/ai-maestro/hooks/useAgentLocalConfig.ts:useEffect (prevJsonRef)`, `~/ai-maestro/hooks/useGovernance.ts:refresh`, `~/ai-maestro/hooks/useTranscriptExport.ts:startPolling`, **DESCRIPTION:** Stale refs skip updates (config/queue/job clear); missing `?agentId=` query. **SUGGESTED FIX:** Reset ref before fetch; append query param.

# Missing Validation

## CRITICAL
- **SEVERITY: CRITICAL**, **CATEGORY: Missing Validation**, **FILES:** `~/ai-maestro/hooks/useSessionActivity.ts:connect (ws.onmessage)`, **DESCRIPTION:** Unvalidated `data` spread causes prototype pollution/keys crash. **SUGGESTED FIX:** Type guards (e.g., `if (data.type === 'status_update' && data.sessionName)`).

## HIGH
- **SEVERITY: HIGH**, **CATEGORY: Missing Validation**, **FILES:** `~/ai-maestro/hooks/useTasks.ts:updateTask (optimistic merge)`, **DESCRIPTION:** Spread `updates` overwrites with `undefined`. **SUGGESTED FIX:** Filter `Object.fromEntries(Object.entries(updates).filter(([,v]) => v !== undefined))`.

| Category          | Count | Most Critical File                          |
|-------------------|-------|---------------------------------------------|
| Security          | 6     | ~/ai-maestro/lib/agent-db-sync.mjs |
| Race Conditions   | 5     | ~/ai-maestro/hooks/useAgentPlayback.ts |
| AIO Violations    | 5     | ~/ai-maestro/lib/agent-db-sync.mjs |
| Error Handling    | 2     | ~/ai-maestro/hooks/useAgentPlayback.ts |
| Functionality Bugs| 3     | ~/ai-maestro/hooks/useAgentPlayback.ts |
| Missing Validation| 2     | ~/ai-maestro/hooks/useSessionActivity.ts |

---

## Model: qwen/qwen3.6-plus

# Consolidated Audit Report

## Security
- **CRITICAL**: `useTTS.ts` stores plaintext API keys in `localStorage`, exposing secrets to XSS and local inspection. Remove keys from persisted config and route TTS calls through a server-side proxy.
- **CRITICAL**: `register-agent-from-session.mjs` and `setup-agent-amp.mjs` interpolate unsanitized `sessionName`/`tmuxSession` into `execSync` shell commands, enabling arbitrary command injection. Replace with `execFileSync` using strict argument arrays or validate inputs against `/^[a-zA-Z0-9_-]+$/` before execution.
- **CRITICAL**: `websocket-proxy.mjs` lacks authentication/authorization checks in `createRemoteProxy`, allowing unauthenticated clients to proxy to arbitrary remote hosts/sessions. Implement a pre-execution authorization gate validating caller identity and target permissions before initiating connections.
- **CRITICAL**: `server.mjs` startup R17 block uses `writeFileSync` and `execSync` to mutate plugin configs, bypassing the `InstallElement` AIO pipeline and skipping authorization/invariant gates. Replace raw file/CLI mutations with calls to `InstallElement` or a dedicated startup AIO function.
- **CRITICAL**: `shared-state-bridge.mjs` exposes raw `Map`/`Set` instances via `globalThis._sharedState`, allowing any module to directly mutate terminal sessions or inject unauthorized subscribers. Encapsulate state behind a module-scoped proxy and enforce mutations exclusively through authenticated AIO functions.
- **HIGH**: `useAgentSearch.ts` `highlightResults` injects raw `<mark>` HTML tags without sanitizing `result.text`, creating a direct XSS vulnerability from untrusted API responses. Sanitize input strings or return structured text/mark arrays for safe UI rendering.
- **HIGH**: `agent-db-sync.mjs` `initializeAgentDatabase` interpolates `agentId` directly into SQL query strings instead of using parameterized queries, risking SQL injection. Use CozoDB's parameterized query syntax for all dynamic values.
- **HIGH**: `websocket-proxy.mjs` constructs `workerWsUrl` from unvalidated `host.url` without protocol/hostname allowlisting, enabling SSRF. Validate URLs against a strict allowlist and enforce `http`/`https` protocols before swapping to `ws`/`wss`.
- **HIGH**: `register-agent-from-session.mjs` omits `Authorization` headers on all `fetch` calls to `/api/agents`, bypassing identity verification. Inject a secure bearer token from environment variables into every request header.
- **HIGH**: `setup-agent-amp.mjs` copies identical machine-level `private.pem`/`public.pem` to every agent's directory, breaking cryptographic isolation. Generate or symlink unique keypairs per agent during setup.
- **HIGH**: `server.mjs` `isAllowedSource` IP filter only activates when Tailscale is detected, leaving the server fully exposed if `HOSTNAME=0.0.0.0` is set without Tailscale. Always enable the IP filter when binding to wildcard addresses regardless of Tailscale status.

## Race Conditions & Concurrency
- **CRITICAL**: `useTerminal.ts` `initializeTerminal` allows stale async operations to overwrite `terminalRef.current` during rapid successive calls. Implement a generation counter or `AbortController` to track the latest initialization and ignore stale promise resolutions.
- **CRITICAL**: `useWebSocket.ts` `ws.onclose` schedules a `setTimeout` calling `connect()` without verifying component mount status, causing unrecoverable memory leaks and duplicate WebSocket instantiation post-unmount. Guard `connect()` and all state setters with an `isMountedRef`, or explicitly nullify `ws.onclose` in effect cleanup.
- **CRITICAL**: `useTranscriptExport.ts` `startPolling` unconditionally calls `setActiveJobId(null)` when any job completes, incorrectly clearing the active job ID for concurrent exports. Add a check `if (activeJobId === jobId)` and use a `useRef` for `activeJobId` to avoid stale closures.
- **CRITICAL**: `useMeetingMessages.ts` `fetchMessages` uses stale `stableParticipantIds.current` when `participantKey` changes synchronously during render, sending requests with outdated participant lists. Compute `participantIds` directly inside `fetchMessages` or use `useLayoutEffect` to stabilize the ref before fetching.
- **CRITICAL**: `useCompanionWebSocket.ts` `setTimeout` in `ws.onclose` is never cleared in the `useEffect` cleanup, firing after unmount and triggering state updates on destroyed components. Store the timeout ID in a `useRef` and call `clearTimeout` in the cleanup function.
- **HIGH**: Multiple hooks (`useAgentLocalConfig.ts`, `useAgentPlayback.ts`, `useRestartQueue.ts`, `useSessionActivity.ts`, `useTasks.ts`, `useTeam.ts`, `useTranscriptExport.ts`, `useAgentSearch.ts`, `useAgents.ts`, `useDocuments.ts`, `useHosts.ts`, `useMeetingMessages.ts`) lack `AbortController` on `fetch` calls, allowing concurrent requests to resolve out-of-order and trigger state updates post-unmount. Instantiate an `AbortController` ref, pass its `signal` to `fetch`, and abort pending requests in effect cleanup or before new invocations.
- **HIGH**: `useWebSocket.ts` calling `connect()` while a previous socket is `CONNECTING` leaves the old `onclose` handler attached, triggering duplicate reconnection logic. Assign `ws.onclose = null` before invoking `ws.close()` or implement a `connectionIdRef` to ignore stale close events.
- **HIGH**: `useSessionActivity.ts` synchronously closing `wsRef.current` triggers async `onclose` which schedules a redundant reconnect timeout while a new connection is already establishing. Clear `reconnectTimeoutRef.current` before calling `wsRef.current.close()` and add an `isReconnectingRef` guard.
- **HIGH**: `useAgents.ts` concurrent `loadAgents` calls race to update state, overwriting fresh data with stale responses. Implement a monotonically increasing request ID stored in a ref and ignore state updates if the completion ID doesn't match the latest call.
- **HIGH**: `server.mjs` `wss.on('connection')` allows concurrent clients to pass the `!sessionState` check simultaneously, spawning duplicate orphaned PTY processes. Implement an atomic `setIfAbsent` pattern or mutex on `terminalSessions` to ensure only one PTY spawn proceeds per session.
- **HIGH**: `hosts-config-server.mjs` `setOrganization` and `adoptOrganization` use synchronous read-modify-write on shared config files without locking, enabling TOCTOU races during concurrent calls. Implement atomic writes using `fs.promises.writeFile` with a file-locking library or temp-file rename strategy.
- **HIGH**: `shared-state-bridge.mjs` `globalThis._sharedState` initialization uses a non-atomic `if` check, risking partial initialization or overwrites during concurrent server startup imports. Replace with a Promise-based lazy singleton or `Atomics` for thread-safe initialization.

## AIO Violations
- **CRITICAL**: `agent-db-sync.mjs` `initializeAgentDatabase` directly mutates the filesystem and creates databases without AIO pre/post gates, violating the single-pipeline architecture. Convert to a full AIO function with validation, idempotency, and post-execution verification gates.
- **CRITICAL**: `register-agent-from-session.mjs` and `setup-agent-amp.mjs` execute direct `execSync` and `fetch` mutations for agent registration and environment setup, completely bypassing the AIO pipeline. Consolidate these workflows into server-side AIO functions that guarantee atomic execution and invariant repair.
- **HIGH**: `session-bridge.mjs` `removeBuffer` directly mutates the global shared state map without routing through a centralized session lifecycle AIO function. Refactor session teardown to call a dedicated `TerminateSession()` AIO function that internally invokes buffer cleanup.
- **HIGH**: `hosts-config-server.mjs` `setOrganization` and `adoptOrganization` perform sensitive config mutations without AIO validation, authorization, or atomic write gates. Consolidate into a single `SetOrganization()` AIO pipeline with format validation, idempotency checks, and atomic file replacement.
- **HIGH**: `server.mjs` `startAutoContinueTimer` executes `tmux send-keys` via `execSync` instead of delegating to a session control AIO function. Create a `SendTerminalInput` AIO function and route all tmux commands through it to enforce authorization and state validation.
- **HIGH**: `shared-state-bridge.mjs` `broadcastStatusUpdate` and `broadcastGovernanceUpdate` directly mutate subscriber sets and trigger side effects without AIO gating. Restrict these functions to pure read-only broadcasting or delegate mutations to a dedicated AIO pipeline.

## Error Handling
- **CRITICAL**: `useDocuments.ts` mutations (`createDocument`, `updateDocument`, `deleteDocument`) invoke `fetchDocuments` without `AbortSignal`, causing `setDocuments`/`setError` to execute after component unmount during navigation. Pass an `AbortController` signal to `fetchDocuments` in each mutation and abort it upon completion or unmount.
- **HIGH**: `useTasks.ts` `createTask`, `updateTask`, and `deleteTask` lack `try/catch` blocks around `fetch` calls, leaving optimistic UI updates permanently unreverted on network failure. Wrap fetch logic in `try/catch` and call `fetchTasks()` in the `catch` block to guarantee state rollback.
- **HIGH**: `useMeetingMessages.ts` `sendToAgent` and `broadcastToAll` permanently leave optimistic messages in state if the API call fails, displaying ghost messages. Catch fetch errors and filter out the corresponding optimistic message from the `messages` array on failure.
- **HIGH**: `agent-db-sync.mjs` `syncAgentDatabases` loop lacks `try/catch` around `agentHasDatabase` and `initializeAgentDatabase`, causing a single malformed agent ID to crash the entire synchronization process. Wrap the loop body in `try/catch` to log errors and continue processing remaining agents.
- **HIGH**: `websocket-proxy.mjs` `new WebSocket(workerWsUrl)` lacks a `try/catch` block, causing unhandled synchronous exceptions that crash the Node.js process on invalid URLs. Wrap WebSocket creation in `try/catch`, log the error, and close `clientWs` with a descriptive reason.
- **HIGH**: `shared-state-bridge.mjs` unhandled `ws.send()` exceptions during broadcast loops will crash the Node.js process if a socket buffer overflows or closes abruptly. Wrap each `ws.send(message)` call in a `try/catch` block to isolate transmission failures.

## Functionality Bugs
- **CRITICAL**: `useAgentPlayback.ts` `messages` state is initialized but never populated by `loadPlaybackState`, causing `getCurrentMessage()` to permanently return `null` and breaking playback display. Extract the message array from the API response and call `setMessages()` alongside `setState()`.
- **CRITICAL**: `useTerminal.ts` paste handler incorrectly normalizes all line endings to `\r` instead of `\n`, causing multi-line pastes to overlay text in Unix PTYs. Change normalization to `text.replace(/(\r\n|\r)/g, '\n')` to canonicalize to Unix newlines.
- **CRITICAL**: `useDeviceType.ts` `detectTouch` throws a `TypeError` when `window.matchMedia` is unavailable due to incorrect optional chaining (`undefined.matches`). Fix by chaining property access: `window.matchMedia?.('(pointer: coarse)')?.matches`.
- **CRITICAL**: `useGovernance.ts` `refresh` fetch omits the `?agentId` query parameter, loading governance state for the wrong agent. Append `?agentId=${encodeURIComponent(agentId || '')}` to the URL and handle null `agentId` gracefully.
- **CRITICAL**: `useGovernance.ts` `refresh` `.finally` block returns early when `signal?.aborted` is true, permanently skipping `setLoading(false)` and trapping the UI in a loading state. Remove the abort guard from `.finally` or ensure `setLoading(false)` executes unconditionally.
- **HIGH**: `useAgents.ts` `loadAgents` never sets `loading` to `true`, causing subsequent refreshes to skip loading indicators entirely. Add `setLoading(true)` at the function's start to guarantee consistent UI feedback.
- **HIGH**: `host-hints-server.mjs` `broadcastAll` iterates `this.listeners` with a `for...of` loop, throwing a `TypeError` if any listener callback synchronously mutates the map during iteration. Convert the map to a static array (`[...this.listeners.entries()]`) before looping to isolate iteration from mutations.

## Missing Validation
- **HIGH**: `useGovernance.ts` `memberTeam` `useMemo` throws a `TypeError` if `t.agentIds` is undefined because it calls `.includes()` without optional chaining. Change to `t.agentIds?.includes(agentId) ?? false` to prevent crashes on incomplete API payloads.
- **HIGH**: `useTasks.ts` `updateTask` spreads the `updates` object directly into optimistic state, overwriting existing task fields with `undefined` when optional parameters are omitted. Filter out `undefined` values before merging using `Object.fromEntries(Object.entries(updates).filter(([_, v]) => v !== undefined))`.

## Summary
| Category | Count | Most Critical File |
|---|---|---|
| Security | 11 | `server.mjs` |
| Race Conditions & Concurrency | 12 | `useWebSocket.ts` |
| AIO Violations | 6 | `agent-db-sync.mjs` |
| Error Handling | 6 | `useDocuments.ts` |
| Functionality Bugs | 7 | `useAgentPlayback.ts` |
| Missing Validation | 2 | `useGovernance.ts` |