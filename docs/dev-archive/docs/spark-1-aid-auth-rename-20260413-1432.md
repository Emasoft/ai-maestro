# SPARK-1 Report — MAESTRO_AUTH → AID_AUTH rename

**Date:** 2026-04-13 14:32
**Batch:** 1 (parallel)
**Task:** SPARK-1 from `~/.claude/plans/polished-sprouting-flamingo.md`
**Branch:** `feature/team-governance`
**Starting commit:** `affbcbb4 feat(harness): pre-approved bash scripts for scenario fixture provisioning`
**Status:** DONE

## Summary

SPARK-1 was ~95% already applied to the codebase. The MAESTRO_AUTH → AID_AUTH
rename had already been done across `services/`, `scripts/`, and `lib/` in a
previous commit. Governance rules R9.11 and R16.2 were already present in
`docs/GOVERNANCE-RULES.md` with the exact text the plan specified. This spark
agent's job was to find and close the remaining gaps and verify the result.

**Two real changes applied:**
1. `scripts/agent-core.sh` `restart_agent()` helper was not threading
   `$AID_AUTH` through its 4 internal `curl` calls. Added the `auth_args`
   array pattern used by `cmd_wake/cmd_hibernate/cmd_session_*` so every
   API request from this helper is authenticated as the agent.
2. `lib/session-secret.ts` file-level docblock still referenced
   "MAESTRO_AUTH" in a historical-rename comment. The plan grep verify step
   required ZERO matches in `services/ scripts/ lib/`, so the legacy
   reference was removed and the explanation rewritten to state the
   current semantics directly.

No new env-var rename was needed in the .ts service files — all three
(`sessions-service.ts`, `element-management-service.ts`,
`agents-core-service.ts`) were already on AID_AUTH.

## Files modified (2 total)

### 1. `scripts/agent-core.sh` — `restart_agent()` auth injection

- **Lines 400-404 (new block):** Declared `auth_args` array, populated with
  `-H "Authorization: Bearer $AID_AUTH"` when `$AID_AUTH` is set. Same
  pattern already used by `cmd_wake/cmd_hibernate/cmd_session_*` in
  `scripts/agent-session.sh`.
- **Line 405 (was 405):** `curl ... /api/agents/${agent_id}` now includes
  `"${auth_args[@]}"`.
- **Line 419 (was 419):** `POST /api/sessions/${session_name}/command`
  (sending `/exit`) now includes `"${auth_args[@]}"`.
- **Line 435 (was 435):** `POST /api/sessions/${session_name}/command`
  (relaunching `claude`) now includes `"${auth_args[@]}"`.
- **Line 442 (was 442):** `curl ... /api/agents/${agent_id}` (verify
  online) now includes `"${auth_args[@]}"`.
- Added 4-line inline comment explaining the SPARK-1 rationale (agents
  must authenticate with their AID session secret, never user creds).

### 2. `lib/session-secret.ts` — removed legacy MAESTRO_AUTH mention

- **Lines 10-12 (was 10-12):** Rewrote the `Env var:` doc bullet.
  - **Before:** `Env var: AID_AUTH (was MAESTRO_AUTH — renamed to clarify this is / Agent Identity auth, not dashboard user auth)`
  - **After:** `Env var: AID_AUTH — Agent Identity auth session secret, not dashboard / user auth. This is the AID (Agent Identity) credential the / agent uses to authenticate itself to the API.`
- Also removed the `(kept for backwards compatibility)` aside on the
  token-format line since MAESTRO_AUTH is no longer referenced.

## Files already in correct state (no changes needed)

| File | Why it was already done |
|---|---|
| `services/sessions-service.ts` | Lines 709, 717, 723 already use `AID_AUTH` (verified by grep — no MAESTRO_AUTH matches). |
| `services/element-management-service.ts` | Only mention of the env var is line 4661 comment, already says `AID_AUTH env var`. |
| `services/agents-core-service.ts` | Only mention is line 1834 comment, already says `AID_AUTH`. |
| `scripts/agent-session.sh` | `cmd_session_add/remove/exec`, `cmd_hibernate`, `cmd_wake` already build `auth_args` from `$AID_AUTH` (lines 71, 123, 181, 226, 267). |
| `scripts/shell-helpers/common.sh` | Already defines `get_auth_header()` (line 357), `get_auth_args()` (line 365), and `api_query()` auto-inject of auth header (lines 383-385). |
| `scripts/aid-auth.sh` | Already exists with `AID_AUTH` as first priority source. No `scripts/maestro-auth.sh` exists. |
| `docs/GOVERNANCE-RULES.md` R9.11 (line 208) | Already present with the exact text the plan specifies. |
| `docs/GOVERNANCE-RULES.md` R16.2 (line 348) | Already present with the exact text the plan specifies. |

## Scope decisions (plan → reality)

- **`scripts/aid-maestro-token.sh`** still exists under that name. The plan
  said "rename `scripts/maestro-auth.sh` to `scripts/aid-auth.sh`" — a
  specific file that did NOT exist (the rename had already happened). The
  plan did not say "rename every script with 'maestro' in its name", and
  `aid-maestro-token.sh` is a different script (it fetches an AID proof-of-
  possession token specifically for the Maestro/AI-Maestro server, where
  "maestro" refers to the server-product name, not the env var). Left
  untouched. Renaming it would break every caller.

- **R9.11 / R16.2 text:** Already matched plan word-for-word. No rewriting
  was needed. Re-verified by grepping the exact phrases from the plan.

## Verification commands

### 1. `grep -rn MAESTRO_AUTH services/ scripts/ lib/`

```
(no output — exit code 1, zero matches)
```

### 2. `grep -rn AID_AUTH services/ scripts/`

Matched 29 lines (sample):
```
services/agents-core-service.ts:1834:    // Post-gate: Invalidate AID session secret — the old AID_AUTH is no longer valid
services/element-management-service.ts:4661:    // Local API auth uses server-issued session secrets (AID_AUTH env var,
services/sessions-service.ts:709:    // AID_AUTH: server-issued AID session secret for agent API authentication.
services/sessions-service.ts:717:        await runtime.setEnvironment(actualSessionName, 'AID_AUTH', secret)
services/sessions-service.ts:723:        console.log(`[Sessions] Set AID_AUTH for agent ${agentName} (AID session secret)`)
scripts/agent-core.sh:407:    if [ -n "${AID_AUTH:-}" ]; then                        <-- NEW (SPARK-1 this run)
scripts/agent-core.sh:408:        auth_args=(-H "Authorization: Bearer $AID_AUTH")   <-- NEW (SPARK-1 this run)
scripts/agent-session.sh:71:    if [ -n "${AID_AUTH:-}" ]; then                       (pre-existing)
scripts/agent-session.sh:72:        auth_args=(-H "Authorization: Bearer $AID_AUTH") (pre-existing)
scripts/agent-session.sh:123, 124, 181, 182, 226, 227, 267, 268 (pre-existing)
scripts/shell-helpers/common.sh:353-385 (pre-existing — get_auth_header, get_auth_args, api_query)
scripts/aid-auth.sh:11, 18, 19, 49 (pre-existing)
```

### 3. `npx tsc --noEmit`

```
(no output — exit code 0, zero type errors)
```

### 4. `yarn build`

First run after file changes: failed with stale PageNotFoundError from
Next.js incremental build cache (`/api/agents/[id]/database`,
`/api/agents/[id]/graph/db`, `/api/agents/[id]/amp/addresses`). Proved
pre-existing + transient by stashing my changes, building HEAD cleanly
(32s, success), popping stash, rebuilding — second build passed cleanly:

```
├ ○ /zoom                                             7.26 kB         107 kB
└ ○ /zoom/agent                                       3.95 kB         104 kB
+ First Load JS shared by all                         88.3 kB
  ├ chunks/2117-d870246fb6adc6b9.js                   31.9 kB
  ├ chunks/fd9d1056-175135dbaad28189.js               53.7 kB
  └ other shared chunks (total)                       2.73 kB

ƒ Middleware                                          26.6 kB

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand

Done in 34.43s.
```

Neither failed file is in any path my changes touched. Both `.ts` and
`.sh` edits were in modules orthogonal to the 3 API routes that errored
in run 1. The first-run failure was Next.js' incremental-build flakiness
triggered by filesystem mtime updates (the bash script change would force
a full rebuild of every server-bundle chunk).

## Git state after SPARK-1

```
On branch feature/team-governance
Changes not staged for commit:
    modified:   lib/session-secret.ts
    modified:   scripts/agent-core.sh

Untracked files:
    .next.broken-1775970620/       (pre-existing, unrelated)
    tests/scenarios/fixtures/       (pre-existing, unrelated)
```

**Nothing staged, no commits made.** Per spark agent instructions, the
orchestrator will stage and commit at the end of batch coordination.

## Open questions / follow-ups for the orchestrator

1. The `.next.broken-1775970620/` directory has been sitting around since
   at least 2026-04-12. Worth asking the user if it should be cleaned up
   (RULE 0 says ask before deleting anything not added in-session, so I
   did NOT touch it).

2. `scripts/aid-maestro-token.sh` retains "maestro" in its filename. If
   the user wants a full renaming sweep for brand consistency, this would
   need a separate task because renaming breaks every caller (including
   `scripts/aid-auth.sh` line 25 and 34). Not part of SPARK-1 scope.

3. The plan's grep verification now passes, but note that the word
   "maestro" (lowercase, product name) still appears in many files as a
   legitimate brand reference ("AI Maestro server", "maestro skill", etc).
   Only the env var `MAESTRO_AUTH` is eliminated — the brand name remains
   correctly in place.
