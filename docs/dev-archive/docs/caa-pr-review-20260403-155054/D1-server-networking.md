# Code Correctness Report: Server, Networking, and Security

**Agent:** caa-code-correctness-agent
**Domain:** server-networking-security
**Files audited:** 8
**Date:** 2026-04-03T15:55:00Z

---

## MUST-FIX

### [CC-D1-001] Dead-code log message: Tailscale VPN access URL never printed
- **File:** server.mjs:1328
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** When Tailscale is detected, line 1315 sets `bindAddress = '::'` (dual-stack IPv6). However, line 1328 checks `bindAddress === '0.0.0.0'` which will never be true since the value is `'::'`. The Tailscale VPN access URL is therefore never logged to the console, making it invisible to the operator that remote access is available.
- **Evidence:**
```javascript
// Line 1315
const bindAddress = (tailscaleIp && hostname === '127.0.0.1') ? '::' : hostname

// Line 1326-1330
server.listen(port, bindAddress, async () => {
  console.log(`> Ready on http://${hostname}:${port}`)
  if (bindAddress === '0.0.0.0' && tailscaleIp) {  // <-- ALWAYS FALSE when tailscale detected
    console.log(`> Tailscale VPN access on http://${tailscaleIp}:${port}`)
  }
```
- **Fix:** Change condition to `bindAddress === '::' && tailscaleIp`:
```javascript
if (bindAddress === '::' && tailscaleIp) {
  console.log(`> Tailscale VPN access on http://${tailscaleIp}:${port}`)
}
```

### [CC-D1-002] IP filter bypass via HOSTNAME environment variable
- **File:** server.mjs:85-86, 1315, 1318
- **Severity:** MUST-FIX
- **Category:** security
- **Confidence:** CONFIRMED
- **Description:** The `hostname` variable reads from the `HOSTNAME` environment variable (line 86). If `HOSTNAME` is set to `'0.0.0.0'` or `'::'`, the bind address logic on line 1315 changes:
  - `HOSTNAME='0.0.0.0'`: `hostname !== '127.0.0.1'` so `bindAddress = '0.0.0.0'`. The IP filter on line 1318 only activates when `bindAddress === '::'`, so **no IP filter is installed**. The server is exposed to LAN and internet without protection.
  - `HOSTNAME='::'` without Tailscale: `tailscaleIp` is null, so `bindAddress = '::'`. Again, line 1318 requires both `bindAddress === '::'` **and** `tailscaleIp`, so the filter is **not installed**. The server binds to all interfaces unfiltered.
- **Evidence:**
```javascript
const hostname = process.env.HOSTNAME || '127.0.0.1'
// ...
const bindAddress = (tailscaleIp && hostname === '127.0.0.1') ? '::' : hostname
// ...
if (bindAddress === '::' && tailscaleIp) {  // Filter only installed in this case
  server.on('connection', (socket) => {
    if (!isAllowedSource(socket.remoteAddress)) {
      socket.destroy()
    }
  })
}
```
- **Fix:** Install the IP filter whenever the server binds to a non-localhost address, regardless of how it got there:
```javascript
if (bindAddress !== '127.0.0.1' && bindAddress !== 'localhost') {
  server.on('connection', (socket) => {
    if (!isAllowedSource(socket.remoteAddress)) {
      socket.destroy()
    }
  })
}
```

### [CC-D1-003] CORS `Access-Control-Allow-Origin: *` exposes local API to any website
- **File:** next.config.js:40
- **Severity:** MUST-FIX
- **Category:** security
- **Confidence:** CONFIRMED
- **Description:** The CORS header `Access-Control-Allow-Origin: *` on all `/api/*` routes allows **any website** the user visits in their browser to make cross-origin requests to the AI Maestro API at `localhost:23000`. Since Phase 1 has no authentication, a malicious webpage could:
  1. Read all agent data (`GET /api/sessions`, `/api/agents`)
  2. Send AMP messages on behalf of agents (`POST /v1/route`)
  3. Execute host tool install scripts (`POST /api/settings/host-tools`)
  4. Modify governance settings (`POST /api/governance/*`)
  The Tailscale IP filter only protects TCP connections from non-allowed source IPs. A browser on the same machine (or Tailscale peer) will pass the filter, and the wildcard CORS then permits requests from any origin.
- **Evidence:**
```javascript
{
  source: '/api/:path*',
  headers: [
    { key: 'Access-Control-Allow-Origin', value: '*' },
    // ...
  ],
},
```
- **Fix:** Restrict CORS to known origins. In Phase 1 (localhost only), the safest option is to omit CORS headers entirely (same-origin requests don't need them) or use a dynamic origin check:
```javascript
{ key: 'Access-Control-Allow-Origin', value: 'http://localhost:23000' },
```
For multi-host (Tailscale), use a middleware that checks `req.headers.origin` against a list of allowed Tailscale IPs/hostnames.

---

## SHOULD-FIX

### [CC-D1-004] install-hooks.sh does not verify `node` is available before using it
- **File:** scripts/claude-hooks/install-hooks.sh:160, 216
- **Severity:** SHOULD-FIX
- **Category:** shell
- **Confidence:** CONFIRMED
- **Description:** The script uses `node -e` for JSON merging (line 160) and JSON validation (line 216) but never checks that `node` is on PATH. If node is not installed, the script will fail with a confusing error message. Since this script is part of the onboarding flow, users may not have node installed yet.
- **Evidence:**
```bash
# Line 160 - No `command -v node` check
MERGED_SETTINGS=$(node -e "
const existing = JSON.parse(process.argv[1]);
# ...
```
- **Fix:** Add a check at the top of the script:
```bash
if ! command -v node &>/dev/null; then
  echo "ERROR: 'node' is required but not found. Install Node.js 20+ first."
  exit 1
fi
```

### [CC-D1-005] communication-graph.ts: `canSendMessage` called before `isValidRole` for null recipientRole case
- **File:** lib/communication-graph.ts:122-127
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** LIKELY
- **Description:** When `recipientRole` is null/undefined, line 125 calls `canSendMessage(senderRole as AgentRole, 'member')` where `senderRole` has only passed the falsy check (line 119) but NOT the `isValidRole` check (line 130). If `senderRole` is a non-empty string that is not a valid `AgentRole`, `canSendMessage` will return `false` (safe due to optional chaining in `COMMUNICATION_GRAPH[senderRole]?.has()`), but the returned error message at line 127 uses `senderRole` as-is in the message string. This is functionally safe but represents an ordering concern: the role should be validated before being used in logic and messages.
- **Evidence:**
```typescript
if (!senderRole) {
  return { allowed: false, reason: 'Sender has no governance title...' }
}
if (!recipientRole) {
  // senderRole has NOT been validated by isValidRole yet
  return canSendMessage(senderRole as AgentRole, 'member')
    ? { allowed: true }
    : { allowed: false, reason: `${senderRole} cannot send messages...` }
}
// isValidRole check happens here (line 130), AFTER the null recipientRole branch
if (!isValidRole(senderRole)) { ... }
```
- **Fix:** Move the `isValidRole(senderRole)` check before the `!recipientRole` branch:
```typescript
if (!senderRole) { ... }
if (!isValidRole(senderRole)) {
  return { allowed: false, reason: `Unknown sender role: ${senderRole}` }
}
if (!recipientRole) { ... }
```

### [CC-D1-006] test-tailscale-access.sh: `ping -t 3` sets TTL, not timeout on macOS
- **File:** scripts/test-tailscale-access.sh:227
- **Severity:** SHOULD-FIX
- **Category:** shell
- **Confidence:** CONFIRMED
- **Description:** On macOS, `ping -t 3` sets the IP Time-To-Live to 3 hops, not a 3-second timeout. For Tailscale peers (1 WireGuard hop), TTL=3 is sufficient, so pings will generally work. However, this is semantically wrong and could confuse maintainers. The macOS timeout flag is `-W` (in milliseconds, not seconds). On Linux, `-t` is TTL and `-W` is timeout in seconds. The script uses `||` to try both, but neither branch correctly sets a timeout on macOS.
- **Evidence:**
```bash
if ping -c 1 -t 3 "$PEER_IP" &>/dev/null 2>&1 || ping -c 1 -W 3 "$PEER_IP" &>/dev/null 2>&1; then
```
- **Fix:** Use platform-specific timeout flags:
```bash
case "$(uname)" in
  Darwin) PING_TIMEOUT="-W 3000" ;;   # macOS: milliseconds
  *)      PING_TIMEOUT="-W 3" ;;       # Linux: seconds
esac
if ping -c 1 $PING_TIMEOUT "$PEER_IP" &>/dev/null; then
```

### [CC-D1-007] amp-service.ts: Remote pre-check passes when sender has no title
- **File:** services/amp-service.ts:1022-1031
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The remote pre-check at line 1022 only runs `if (senderAgent?.governanceTitle)`. If the sender agent has no governance title (null/undefined), the check is silently skipped and the message proceeds to remote delivery without any title validation. The full graph check on the receiving host will catch this (since `senderRole` will be null, which is fail-closed in `validateMessageRoute`), but this means invalid messages are sent across the mesh only to be rejected on the remote host, wasting bandwidth and creating confusing error trails.
- **Evidence:**
```typescript
// Line 1022-1031
if (senderAgent?.governanceTitle) {
  const senderAllowed = getAllowedRecipients(senderAgent.governanceTitle)
  if (senderAllowed.length === 0) {
    return { data: { error: 'title_communication_forbidden', ... }, status: 403 }
  }
}
// If no governanceTitle -> silently proceeds to remote delivery
```
- **Fix:** Add an else branch to block senders without a title:
```typescript
if (senderAgent?.governanceTitle) {
  const senderAllowed = getAllowedRecipients(senderAgent.governanceTitle)
  if (senderAllowed.length === 0) { ... }
} else if (senderAgent && !isMeshForwarded) {
  return {
    data: { error: 'title_communication_forbidden', message: 'Sender has no governance title' } as AMPError,
    status: 403, headers: rateLimitHeaders
  }
}
```

---

## NIT

### [CC-D1-008] next.config.js: Missing X-XSS-Protection and Content-Security-Policy headers
- **File:** next.config.js:30-34
- **Severity:** NIT
- **Category:** security
- **Confidence:** CONFIRMED
- **Description:** The security headers include `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`, but omit `X-XSS-Protection: 0` (to disable the buggy browser XSS filter in favor of CSP) and `Content-Security-Policy`. While CSP is complex and may not be needed in Phase 1, adding `X-XSS-Protection: 0` is a one-liner best practice.
- **Evidence:**
```javascript
headers: [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Missing: X-XSS-Protection, Content-Security-Policy
],
```
- **Fix:** Add `{ key: 'X-XSS-Protection', value: '0' }` to disable the legacy XSS auditor.

### [CC-D1-009] test-tailscale-access.sh: `lsof` used without checking availability
- **File:** scripts/test-tailscale-access.sh:104
- **Severity:** NIT
- **Category:** shell
- **Confidence:** CONFIRMED
- **Description:** Line 104 uses `lsof -i ":$PORT"` which requires `lsof` to be installed. On minimal Linux installations (Docker containers, Ubuntu server), `lsof` may not be present. The `2>/dev/null` suppresses the error, but the test silently fails rather than reporting the tool is missing.
- **Evidence:**
```bash
if lsof -i ":$PORT" -P 2>/dev/null | grep -q LISTEN; then
```
- **Fix:** Add a fallback to `ss -tlnp` (always available on Linux) or note the dependency:
```bash
if command -v lsof &>/dev/null; then
  # ... lsof-based check
elif command -v ss &>/dev/null; then
  # ... ss-based check
else
  skip "Neither lsof nor ss available"
fi
```

### [CC-D1-010] install-hooks.sh: Heredoc uses unquoted EOF, allowing unintended variable expansion
- **File:** scripts/claude-hooks/install-hooks.sh:51
- **Severity:** NIT
- **Category:** shell
- **Confidence:** LIKELY
- **Description:** The heredoc on line 51 uses `<< EOF` (unquoted), which means the shell will expand `$HOOK_SCRIPT_JSON` inside the heredoc. This is intentional here (the variable needs to be interpolated into the JSON), but if the hook script path contained backticks or `$(...)` sequences, they would be executed as shell commands. The `HOOK_SCRIPT_JSON` variable is sanitized by `sed` on line 27 to escape quotes and backslashes, but not backticks or `$`. In practice, paths containing these characters are extremely rare.
- **Evidence:**
```bash
HOOKS_CONFIG=$(cat << EOF
{
  "hooks": {
    "Notification": [
      {
        "matcher": "idle_prompt|permission_prompt|elicitation_dialog",
        "hooks": [
          {
            "type": "command",
            "command": "node $HOOK_SCRIPT_JSON",
```
- **Fix:** Use a single-quoted heredoc (`<<'HOOKEOF'`) and concatenate the variable separately, or add backtick/`$` escaping to the `sed` command on line 27.

---

## CLEAN

Files with no issues found:
- `lib/types/amp.ts` -- No issues. The `title_communication_forbidden` error code is correctly defined in the `AMPErrorCode` union type (line 458). Type definitions are well-structured with proper optional fields, correct enum values, and consistent naming.
- `lib/communication-graph.ts` -- Minor ordering concern noted (CC-D1-005), but the graph data itself is complete and correct: all 7 `AgentRole` values are present as both keys and values, routing suggestions cover all forbidden pairs, and the `validateMessageRoute` function is fail-closed for null/unknown roles.

---

## Self-Verification

- [x] I read every file in my domain COMPLETELY (all lines, not skimmed, not grep-only)
- [x] For each finding, I included the exact file:line reference
- [x] For each finding, I included the actual code snippet as evidence
- [x] I verified each finding by tracing the code flow (not just pattern matching)
- [x] I categorized findings correctly:
      MUST-FIX = crashes, security holes, data loss, wrong results
      SHOULD-FIX = bugs that don't crash but produce incorrect behavior
      NIT = style, convention, minor improvement
- [x] My finding IDs use the assigned prefix: CC-D1-001, -002, ...
- [x] My report file uses the correct filename: D1-server-networking.md
- [x] I did NOT report issues outside my assigned domain files
- [x] I noted code paths that appear to lack test coverage (no test files found for any of these files)
- [x] My report has all required sections: MUST-FIX, SHOULD-FIX, NIT, CLEAN
- [x] I listed CLEAN files explicitly (files with no issues)
- [x] Total finding count in my return message matches the actual count in the report (10 findings)
- [x] My return message to the orchestrator is exactly 1-2 lines
