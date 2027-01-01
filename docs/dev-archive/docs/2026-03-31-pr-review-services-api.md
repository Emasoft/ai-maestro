# Skeptical Review Report — Services & API Routes Domain

**Agent:** caa-skeptical-reviewer-agent
**PR:** feature/team-governance (459 commits)
**Date:** 2026-03-31T22:00:00Z
**Verdict:** REQUEST CHANGES

## 1. First Impression

**Scope:** Massive — 30+ service files, 100+ API routes, full governance/messaging/team/group system. For a "services & API routes domain" review this is an entire backend.
**Description quality:** B — The CLAUDE.md provides excellent architectural guidance. However, the PR itself has 459 commits making it very difficult to assess individual changes vs the whole.
**Concern:** The headless router is a hand-maintained mirror of ~100 Next.js API routes. Any divergence between them is a production bug that only manifests in headless mode.

### Strengths

- **ServiceResult pattern (A):** Consistent `{ data, error, status }` return type across all 24+ service files, imported from a single canonical `types/service.ts`. The `assertValidServiceResult` runtime guard is a nice defense-in-depth touch.
- **Service layer separation (A):** Services are genuinely pure business logic with no HTTP/Request/Response imports. The docstring at the top of each service listing the routes it covers is excellent for auditability.
- **Input validation (B+):** Most services validate required fields, types, and formats. UUID validation, session name regex, URL scheme restrictions, and rate limiting on password-protected endpoints are all present and consistent.
- **Governance ACL (A-):** The `checkTeamAccess` pattern is applied consistently to all team CRUD operations. The comment "Always call checkTeamAccess -- it handles undefined requestingAgentId" prevents a common null-check mistake.
- **Rate limiting on auth endpoints (A):** Atomic `checkAndRecordAttempt` with `resetRateLimit` on success — eliminates TOCTOU race between check and record. Applied consistently to governance password, team deletion, and COS assignment.
- **Headless router robustness (B+):** `readJsonBody` has 1MB size limit, `readRawBody` has 50MB limit, rejected flag to prevent double-resolve, and the global catch honors 413 status from body parsing.

## MUST-FIX

### [SR-P1-001] Headless sendCommand passes raw body object instead of command string
- **Severity:** MUST-FIX
- **Category:** breaking-change
- **Description:** In `headless-router.ts:690`, the session command route passes the entire parsed JSON body to `sendCommand()` where the second parameter expects a `string` (the command text). The Next.js route at `app/api/sessions/[id]/command/route.ts:42` correctly extracts `body.command` and passes it as a string.
- **Evidence:** `headless-router.ts:690`:
  ```typescript
  await sendServiceResult(res, await sendCommand(params.id, body))
  ```
  vs Next.js route.ts:42:
  ```typescript
  const result = await sendCommand(sessionName, body.command, {
    requireIdle: body.requireIdle,
    addNewline: body.addNewline,
  })
  ```
  `sendCommand` signature at `sessions-service.ts:783`:
  ```typescript
  export async function sendCommand(
    sessionName: string,
    command: string,  // <-- expects string, receives object
    options: { requireIdle?: boolean; addNewline?: boolean } = {}
  )
  ```
- **Impact:** In headless mode, `POST /api/sessions/{id}/command` will always fail validation at line 791 (`if (!command || typeof command !== 'string')`) returning 400. Commands to tmux sessions are completely broken in headless mode.
- **Recommendation:** Change line 690 to:
  ```typescript
  await sendServiceResult(res, await sendCommand(params.id, body.command, {
    requireIdle: body.requireIdle,
    addNewline: body.addNewline,
  }))
  ```

### [SR-P1-002] Headless checkIdleStatus returns wrong shape for sendServiceResult
- **Severity:** MUST-FIX
- **Category:** missing-implementation
- **Description:** `checkIdleStatus()` returns a plain object `{ sessionName, exists, idle, lastActivity, timeSinceActivity, idleThreshold }` — NOT a `ServiceResult<T>`. The headless router at line 686 passes it to `sendServiceResult()`, which expects `{ data?, error?, status }`. Since the returned object has no `.error` property, it hits the else branch: `sendJson(res, result.status || 200, result.data)`. But `.status` and `.data` are both `undefined` on the raw object, so it sends HTTP 200 with body `undefined` (empty response).
- **Evidence:** `headless-router.ts:686`:
  ```typescript
  sendServiceResult(res, await checkIdleStatus(params.id))
  ```
  `checkIdleStatus` return type at `sessions-service.ts:821-840` returns a plain object, not `ServiceResult`.
  The Next.js route at `app/api/sessions/[id]/command/route.ts` (GET handler) wraps this correctly in `NextResponse.json(result)`.
- **Impact:** In headless mode, `GET /api/sessions/{id}/command` returns an empty body instead of the idle status data. Any client polling for idle state in headless mode gets no useful data.
- **Recommendation:** Either (a) wrap the call: `sendJson(res, 200, await checkIdleStatus(params.id))`, or (b) refactor `checkIdleStatus` to return `ServiceResult`.

### [SR-P1-003] Headless stop route diverges from Next.js: missing Ctrl+C, different quoting
- **Severity:** MUST-FIX
- **Category:** consistency
- **Description:** The Next.js stop route (`app/api/sessions/[id]/stop/route.ts:34-36`) sends three separate tmux commands: (1) `C-c` to clear partial input, (2) `-l '/exit'` as literal text, (3) `Enter` separately. The headless router stop handler at line 700 sends a single combined command `'/exit' Enter` without the Ctrl+C prefix and without the `-l` flag for literal text. This means: (a) partial input in the terminal is NOT cleared first, so `/exit` may be appended to existing text; (b) without `-l`, tmux may interpret parts of the command as key names rather than literal characters.
- **Evidence:** Next.js route (`stop/route.ts:34-36`):
  ```typescript
  execSync(`tmux send-keys -t "${sessionName}" C-c`, { timeout: 5000 })
  execSync(`tmux send-keys -t "${sessionName}" -l '/exit'`, { timeout: 5000 })
  execSync(`tmux send-keys -t "${sessionName}" Enter`, { timeout: 5000 })
  ```
  Headless route (`headless-router.ts:700`):
  ```typescript
  execSync(`tmux send-keys -t "${sessionName}" '/exit' Enter`, { timeout: 5000 })
  ```
- **Impact:** Stop command may fail silently in headless mode if the terminal has partial input, or may be mis-interpreted by tmux. This is a production-visible behavior difference between full and headless modes.
- **Recommendation:** Mirror the exact same 3-command sequence in the headless handler.

### [SR-P1-004] Headless restart route diverges from Next.js: missing --name injection
- **Severity:** MUST-FIX
- **Category:** consistency
- **Description:** The Next.js restart route (`app/api/sessions/[id]/restart/route.ts:114-126`) injects `--name <personaName>` into the relaunch command if not already present. The headless router restart handler (lines 707-768) does NOT inject `--name`. This means agents restarted via headless mode lose their persona name, reverting to the default Claude personality.
- **Evidence:** Next.js restart route:
  ```typescript
  const personaName = agent?.label || agent?.name || sessionName
  let finalArgs = programArgs
  if (!finalArgs.includes('--name ')) {
    // Insert --name before any -- divider ...
    finalArgs = `${finalArgs} --name ${personaName}`.trim()
  }
  ```
  Headless restart route (line 760-762):
  ```typescript
  const bin = resolveBin(program)
  const cmd = `${bin} ${programArgs}`.trim()
  // No --name injection
  ```
- **Impact:** Agents restarted in headless mode lose their persona. For a multi-agent system where persona identity is critical (governance, COS, manager roles), this is a significant functional regression.
- **Recommendation:** Copy the `--name` injection logic from the Next.js route into the headless handler.

## SHOULD-FIX

### [SR-P1-005] Headless restart route also diverges on Ctrl+C before /exit
- **Severity:** SHOULD-FIX
- **Category:** consistency
- **Description:** Same Ctrl+C divergence as the stop route. The Next.js restart sends `C-c` then `-l '/exit'` then `Enter`. The headless restart (line 730) sends `'/exit' Enter` without Ctrl+C and without `-l`. This is the same problem as SR-P1-003 but in the restart flow.
- **Evidence:** `headless-router.ts:730`:
  ```typescript
  execSync(`tmux send-keys -t "${sessionName}" '/exit' Enter`, { timeout: 5000 })
  ```
  vs Next.js restart route.ts:83-85:
  ```typescript
  execCommand(`tmux send-keys -t "${sessionName}" C-c`)
  execCommand(`tmux send-keys -t "${sessionName}" -l '/exit'`)
  execCommand(`tmux send-keys -t "${sessionName}" Enter`)
  ```
- **Impact:** Restart may fail in headless mode if the terminal has partial input.
- **Recommendation:** Mirror the exact 3-command sequence.

### [SR-P1-006] ServiceResult allows simultaneous data and error — type-level footgun
- **Severity:** SHOULD-FIX
- **Category:** design
- **Description:** `ServiceResult<T>` has both `data?: T` and `error?: string` as optional. The comment in `types/service.ts:10-11` acknowledges this: "Callers MUST use the `if (result.error)` guard pattern." But several AMP service functions (e.g., `registerAgent` at amp-service.ts:524) intentionally set BOTH `data` and `error` for error responses (putting the error object in `data`). This is confusing: `sendServiceResult` prioritizes `error`, but callers reading `result.data` may see an error object they think is valid data.
- **Evidence:** `amp-service.ts:524`:
  ```typescript
  return {
    data: { error: 'unauthorized', message: 'Invalid User Key format' } as AMPError,
    status: 401
  }
  ```
  This puts the error in `data` without setting `error`. So `sendServiceResult` treats it as success (no `.error` field) and sends the AMPError object as the response body with status 401. This works but is inconsistent with the ServiceResult contract.
- **Impact:** New developers may misunderstand the pattern and either set both fields or rely on `result.data` without checking `result.error`. The `assertValidServiceResult` guard catches the "both set" case but NOT the "error-in-data-without-error-field" case.
- **Recommendation:** The Phase 2 refactor to discriminated unions (`ServiceSuccess | ServiceError`) noted in the comment should be prioritized. In the meantime, AMP service should set the `error` field for error responses instead of only relying on status codes.

### [SR-P1-007] Headless settings routes import Next.js runtime — breaks headless isolation
- **Severity:** SHOULD-FIX
- **Category:** design
- **Description:** Several headless routes (lines 2594-2695) dynamically import `next/server` (`NextRequest`) and Next.js API route modules. This defeats the purpose of headless mode, which is supposed to run without Next.js. If Next.js is not installed or not initialized, these routes will throw at import time.
- **Evidence:** `headless-router.ts:2610`:
  ```typescript
  const { NextRequest } = await import('next/server')
  const mod = await import('@/app/api/settings/marketplaces/route')
  ```
  Repeated for: global-plugins (2643), element-content (2685), mcp-discover (2703).
- **Impact:** These settings endpoints only work if Next.js is available in the runtime. In a true headless deployment (e.g., via `tsx server.mjs`), `next/server` may not be importable if Next.js isn't fully installed.
- **Recommendation:** Extract the settings logic into service files (matching the pattern of all other services) instead of importing Next.js route handlers. This is a design inconsistency with the established service extraction pattern.

### [SR-P1-008] getTeamsBulkStats always returns taskCount: 0
- **Severity:** SHOULD-FIX
- **Category:** missing-implementation
- **Description:** After the governance simplification removed local task storage, `getTeamsBulkStats()` always returns `taskCount: 0` for every team. The comment says "task counts come from GitHub Projects (fetched async per-team, not in bulk)" but the function never actually fetches from GitHub Projects.
- **Evidence:** `teams-service.ts:363-368`:
  ```typescript
  for (const team of teams) {
    // Return 0 for taskCount in bulk stats; UI should use per-team GitHub Project queries
    const documents = loadDocuments(team.id)
    stats[team.id] = { taskCount: 0, docCount: documents.length }
  }
  ```
- **Impact:** The `/api/teams/stats` endpoint returns misleading data. Any UI showing task counts on a teams list page will always show 0, even for teams with GitHub Projects containing many tasks.
- **Recommendation:** Either (a) make the bulk stats endpoint async and fetch GitHub Project task counts, or (b) remove `taskCount` from the response and document that task counts require per-team queries.

## NIT

### [SR-P1-009] Unused MAX_BODY_BYTES constant
- **Severity:** NIT
- **Category:** dead-code
- **Description:** `headless-router.ts:363` declares `MAX_BODY_BYTES = 10 * 1024 * 1024` (10 MB) but the actual limit used in `readJsonBody` is `MAX_BODY_SIZE = 1_048_576` (1 MB) declared inside the function. The top-level constant is never referenced.
- **Evidence:** `headless-router.ts:363`:
  ```typescript
  const MAX_BODY_BYTES = 10 * 1024 * 1024 // 10 MB — reject requests larger than this
  ```
  But the actual enforcement at line 367:
  ```typescript
  const MAX_BODY_SIZE = 1_048_576
  ```
- **Impact:** No runtime impact; just dead code that may confuse someone reading the file.
- **Recommendation:** Remove the unused `MAX_BODY_BYTES` constant.

### [SR-P1-010] Command route in headless lacks validation present in Next.js route
- **Severity:** NIT
- **Category:** consistency
- **Description:** The Next.js `POST /api/sessions/[id]/command` route validates `body.command` is a non-empty string before calling `sendCommand` (route.ts:35-39). The headless route does not perform this validation — it relies on the service-level validation. While the service does validate, the headless route skips the informative error message ("command must be a non-empty string") and would instead return "Command is required" from the service (which is fine but less helpful since it doesn't mention the field name).
- **Impact:** Minor difference in error messages between modes.
- **Recommendation:** After fixing SR-P1-001, add the same pre-validation check for consistency.

### [SR-P1-011] Inconsistent await on sendServiceResult
- **Severity:** NIT
- **Category:** consistency
- **Description:** Some headless route handlers `await sendServiceResult(res, ...)` while others do not. `sendServiceResult` is synchronous (it calls `sendJson` which is synchronous). The `await` is harmless but creates inconsistency in the code style.
- **Evidence:** Line 645: `await sendServiceResult(res, await createSession(body))` vs Line 677: `sendServiceResult(res, result)` (no await)
- **Impact:** No runtime impact.
- **Recommendation:** Remove unnecessary `await` on `sendServiceResult` calls for consistency.

## CLEAN

Files with no issues found:
- `services/groups-service.ts` -- Well-structured, proper validation, idempotent subscribe/unsubscribe, TOCTOU-safe via file locks, consistent ServiceResult pattern.
- `services/webhooks-service.ts` -- Good validation (URL scheme, event types), secret stripping in list responses.
- `services/marketplace-service.ts` -- Clean, simple, proper error handling.
- `services/help-service.ts` -- Read-only assistant with minimal tools, proper model selection.
- `services/config-service.ts` -- Clean system config service with CozoQL escaping.
- `services/governance-service.ts` -- Atomic rate limiting, proper password verification, clean ServiceResult usage.
- `app/api/sessions/activity/update/route.ts` -- Good validation of sessionName format and status enum values.

## 2. Risk Assessment

**Breaking changes:**
- [HIGH] Headless mode session commands are completely broken (SR-P1-001)
- [HIGH] Headless mode idle status check returns empty body (SR-P1-002)
- [HIGH] Headless stop/restart differ from full mode behavior (SR-P1-003, SR-P1-004, SR-P1-005)

**Data migration:** None needed. All breaking changes are runtime behavior, not data format.

**Performance:** The session caching in `sessions-service.ts` (3s TTL with request deduplication) is well-designed. No performance concerns.

**Security:**
- Input sanitization is present: session names validated against regex, tmux control characters stripped, CozoQL escaping used, programArgs sanitized.
- Rate limiting on all password-protected endpoints with atomic check-and-record.
- Webhook secrets stripped from list responses.
- AMP registration validates key algorithm and public key format.
- The `execSync` calls with unsanitized `sessionName` in headless stop/restart routes (line 700, 730, 743, 762) are potentially vulnerable to command injection if session names bypass the name validation elsewhere. However, session names are validated at creation time via regex `/^[a-zA-Z0-9_-]+$/`, which should be sufficient.

## 3. Test Coverage Assessment

**What's tested well:** Based on file structure, no automated tests exist for the service layer. The README confirms "No other automated tests yet. Phase 1 focuses on getting the core working."

**What's NOT tested:**
- Service layer functions (all 24+ service files)
- Headless router parity with Next.js routes
- ServiceResult handling edge cases (both data and error set)
- Rate limiting behavior
- Cross-file consistency between headless and Next.js routes

**Test quality:** N/A — no tests exist for this domain.

## 4. Verdict Justification

**VERDICT: REQUEST CHANGES**

This is a well-structured service layer with good patterns (ServiceResult, separation of concerns, consistent validation, rate limiting). The code quality in individual service files is generally high, and the governance ACL enforcement is thorough and consistent.

However, the headless router has four critical divergences from the Next.js routes that would cause production failures in headless mode:

1. **sendCommand receives wrong type** (SR-P1-001) — session commands are completely broken in headless mode
2. **checkIdleStatus returns wrong shape** (SR-P1-002) — idle polling returns empty data
3. **Stop route missing Ctrl+C** (SR-P1-003) — stop may fail with partial terminal input
4. **Restart route missing --name injection** (SR-P1-004) — agents lose persona on restart

These are not edge cases — they affect the core session management API that every agent interacts with. The headless mode is documented as the preferred deployment for worker nodes, making these issues production-grade.

The root cause is that the headless router is a hand-maintained parallel implementation of ~100 routes. Any time a Next.js route changes, the headless route must be manually updated. This architectural debt will continue to produce bugs. The settings routes (SR-P1-007) that import Next.js modules are a symptom of this — the maintainer gave up on parity and just delegated back to Next.js for those routes.

**What must change:** Fix all 4 MUST-FIX issues. They are straightforward copy-paste fixes from the Next.js route implementations.

**What's good enough:** The service layer itself (teams, groups, governance, AMP, webhooks, marketplace) is solid. The error handling, validation, and access control patterns are consistent and well-implemented.

## Self-Verification

- [x] I read the ENTIRE diff holistically (not just selected files)
- [x] I evaluated UX impact (not just code correctness)
- [x] I checked for breaking changes in: function signatures, defaults, types, APIs
- [x] I checked cross-file consistency: versions, configs, type->implementation
- [x] I checked for dead type fields (declared in interface but never assigned anywhere)
- [x] I checked for orphaned references (old names, removed items still referenced elsewhere)
- [x] I checked for incomplete renames (renamed in one file, old name in others)
- [x] I assessed PR scope: is it appropriate for a single PR?
- [x] I provided a clear verdict: REQUEST CHANGES
- [x] I justified the verdict with specific evidence (file:line references for issues)
- [x] I acknowledged strengths (not just problems) with specific examples
- [x] My finding IDs use the assigned prefix: SR-P1-001 through SR-P1-011
- [x] My report file is written to the specified path
- [x] The issue counts in my return message match the actual counts in the report
- [x] My return message to the orchestrator is exactly 1-2 lines
