# API routes review — COMPLETE
Status: complete

Audited files (8 of 10 exist):
- `app/api/agents/[id]/route.ts` ✓
- `app/api/agents/[id]/title/route.ts` — DOES NOT EXIST
- `app/api/teams/[id]/route.ts` ✓
- `app/api/teams/[id]/members/route.ts` — DOES NOT EXIST
- `app/api/governance/password/route.ts` ✓
- `app/api/auth/setup-init/route.ts` ✓
- `app/api/auth/setup-verify/route.ts` ✓
- `app/api/auth/sudo-password/route.ts` ✓ (listed as `sudo/route.ts` in brief; actual path differs)
- `app/api/v1/route/route.ts` ✓
- `app/api/sessions/[id]/restart/route.ts` ✓
- `app/api/sessions/[id]/stop/route.ts` ✓ (bonus: included alongside restart)

Checklist coverage:
1. authContext propagation — checked for all routes
2. sudo-token validation — checked for all routes
3. Input validation / Zod schemas — checked for all routes
4. HTTP status codes — checked for all routes
5. Error response shape / stack trace leaks — checked for all routes
6. R6 v3 enforcement (`validateMessageRoute`) at `/api/v1/route` — verified in `amp-service.ts`
7. Race conditions — checked where applicable

---

## Critical findings
(none)

---

## Major findings

### API-MAJ-01: `PUT /api/teams/[id]` — no sudo token for governance-triggering membership changes

**File:** `app/api/teams/[id]/route.ts` lines 72–158  
**Checklist item:** (2) sudo-token validation

The PUT handler updates team membership (`agentIds`). Each added or removed agent triggers `ChangeTeam()`, which in turn calls `ChangeTitle` pipelines — governance-level operations. DELETE on the same route correctly calls `requireSudoToken` first. PUT does not call `requireSudoToken` at all.

An authenticated agent (or a CSRF-like forged request) can swap team membership — and therefore the governance titles of every affected agent — without the human user re-entering the governance password. This bypasses the intent of sudo-mode for destructive governance operations.

**Expected behaviour:** PUT requests that include `agentIds` in the body should pass through `requireSudoToken(request, 'PUT', '/api/teams/[id]')` before reaching the Zod parse.

**Severity rationale:** membership changes trigger `ChangeTitle` which gates access to agent capabilities, messaging graph, and team-level permissions.

---

### API-MAJ-02: `POST /api/auth/setup-init` — no rate limiting before `startSetupFlow()`

**File:** `app/api/auth/setup-init/route.ts` lines 1–55  
**Checklist item:** (2) sudo-token validation / auth surface hardening

The setup-init route is whitelisted in middleware (correctly — it must work before bootstrap). However, there is no per-IP or per-session rate limit before calling `startSetupFlow()`. Every call overwrites the pending setup code and dispatches an OS notification or writes a file. An attacker on the local network (Tailscale peer) can spam this endpoint repeatedly, flooding OS notifications and overwriting setup codes, effectively preventing legitimate bootstrap from completing.

`verifySetupCode()` has a 5-attempt limit internally, but `startSetupFlow()` has no rate limit — so the attacker resets the code every request.

**Expected behaviour:** `setup-init` should allow at most N calls (e.g. 3) per minute per source IP. After that, return 429. Alternatively, once a code has been issued and not yet expired, subsequent calls should return 409 (code already pending).

**Severity rationale:** denial-of-service on the first-run setup flow; prevents legitimate admin from bootstrapping the application on a shared Tailscale network.

---

### API-MAJ-03: `POST /api/sessions/[id]/restart` — `personaName` interpolated into CLI args without double-quote sanitization

**File:** `app/api/sessions/[id]/restart/route.ts` lines ~177–188  
**Checklist item:** (3) input validation

`programArgs` is validated against an allowlist regex (good). However, `personaName` is assembled from `agent?.label || agent?.name || sessionName` and then directly interpolated into the CLI argument string:

```
finalArgs = finalArgs.slice(0, dividerIdx) + ` --name "${personaName}"` + ...
```

The registry-stored `label` and `name` fields are set when an agent is created or renamed. If a `label` value contains an embedded `"` (double-quote), the quoting in the assembled string is broken — e.g. `personaName = 'foo" --dangerously-skip-permissions #'` would produce:

```
--name "foo" --dangerously-skip-permissions #"
```

Although `tmux send-keys -l` sends the final concatenated string as literal text (no shell spawned by tmux itself), the receiving shell process (`bash` / `zsh` in the tmux pane) parses the argument string when the user hits Enter. The embedded `"` causes the shell to interpret the injected arguments.

`ChangeName` should already validate agent names, but `label` (display label, distinct from `name`) may not be subject to the same validation. The restart route does not re-validate the value it reads from the registry before interpolation.

**Expected behaviour:** before building `finalArgs`, sanitize `personaName` by stripping or escaping characters that cannot appear inside a double-quoted shell argument: at minimum `"`, `\`, and `$`. The safest approach is to use a character allowlist (`^[a-zA-Z0-9 _.-]+$`) matching whatever `ChangeName` enforces.

**Severity rationale:** if `label` validation is weaker than `name` validation, an agent with a crafted label can inject CLI flags (including `--dangerously-skip-permissions`) on the next restart triggered through the UI.

---

## Minor findings

### API-MIN-01: `DELETE /api/agents/[id]` — unrecognized errors mapped to 403

**File:** `app/api/agents/[id]/route.ts` lines 173–179  
**Checklist item:** (4) HTTP status codes

The error-to-status mapping for `DeleteAgent` failure is:

```typescript
const status = errStr.includes('not found') ? 404
  : errStr.includes('already deleted') ? 410
  : 403
```

Any error that is neither "not found" nor "already deleted" — including unexpected service exceptions, filesystem errors, or database failures — returns 403 Forbidden. This misrepresents the failure to the client: a 403 implies the caller lacks permission, which is not the case for internal errors. The correct fallback is 500.

**Expected behaviour:** default case should return 500 (Internal Server Error) not 403.

---

### API-MIN-02: `POST /api/auth/setup-verify` — manual field validation instead of Zod

**File:** `app/api/auth/setup-verify/route.ts` lines ~30–60  
**Checklist item:** (3) input validation

All other routes in the audit use Zod schemas with `.strict()` to validate request bodies and produce consistent 400 error shapes. `setup-verify` parses the body manually with `if (!code || typeof code !== 'string')` checks. This is functionally equivalent but inconsistent — it means schema changes to the endpoint body require remembering to update both validation and the docs, with no single-source-of-truth Zod type that other consumers can import.

**Expected behaviour:** define a `SetupVerifySchema = z.object({ code: z.string().min(1).max(256) }).strict()` and replace manual validation with `SetupVerifySchema.safeParse(raw)`.

---

### API-MIN-03: `POST /api/sessions/[id]/restart` and `POST /api/sessions/[id]/stop` — raw `error.message` returned to client

**Files:**  
- `app/api/sessions/[id]/restart/route.ts` line ~196  
- `app/api/sessions/[id]/stop/route.ts` lines 90–91

Both routes return `error.message` directly from `execFileSync` / `execCommandArgs` failures:

```typescript
const msg = error instanceof Error ? error.message : 'Unknown error'
return NextResponse.json({ error: msg }, { status: 500 })
```

`execFileSync` error messages from `tmux` or `sleep` may contain internal path information (e.g. the tmux socket path, the full command invocation, OS-specific error text). Returning these verbatim can leak internal filesystem structure and configuration details.

**Expected behaviour:** log the full `error.message` server-side, return a sanitized generic message to the client: `{ error: 'Session command failed' }`. The session name is already in the response for correlation purposes on `stop`; on `restart` the caller knows which session they requested.

---

### API-MIN-04: `POST /api/v1/route` — no rate limiting on AMP routing endpoint

**File:** `app/api/v1/route/route.ts`  
**Checklist item:** (2) auth surface / resource protection

The AMP route endpoint has no per-sender or per-IP rate limit. `routeMessage()` in `amp-service.ts` performs signature verification and comm-graph validation, but there is no throttle before those checks. A malicious or misbehaving agent can flood the endpoint, consuming server resources and queuing large volumes of messages for the target recipient.

The `sudo-password` route (`app/api/auth/sudo-password/route.ts`) has a well-implemented per-identifier rate limit (`checkAndRecordAttempt`). A similar mechanism applied to `/api/v1/route` keyed on the sender agent ID (from `X-AMP-Sender-Agent-Id` or the verified auth header) would bound abuse.

**Expected behaviour:** apply `checkAndRecordAttempt('amp-route:<senderAgentId>', N)` — or an equivalent sliding-window check — before calling `routeMessage()`. Return 429 on excess.
