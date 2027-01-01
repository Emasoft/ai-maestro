# PR Review Consolidated Report — feature/team-governance (v0.27.1)

**Date:** 2026-03-31
**Branch:** feature/team-governance (459 commits, 450+ source files)
**Reviewers:** 5 domain-specific CAA skeptical reviewers

---

## Overall Verdicts

| Domain | Verdict | MUST-FIX | SHOULD-FIX | NIT |
|--------|---------|----------|------------|-----|
| Governance & Security | APPROVE WITH NITS | 1 (docs) | 5 | 4 |
| Services & API Routes | **REQUEST CHANGES** | **4** | 3 | 3 |
| React Components & Hooks | APPROVE WITH NITS | 0 | 4 | 4 |
| Shell Scripts & server.mjs | APPROVE WITH NITS | 1 | 5 | 4 |
| Lib, Types & Tests | APPROVE WITH NITS | 2 | 4 | 4 |
| **TOTAL** | | **8** | **21** | **19** |

---

## MUST-FIX Issues (8 total)

### Services/API (4 — all headless-router parity bugs)

| ID | File | Issue | Fix |
|----|------|-------|-----|
| SR-P1-001 | `headless-router.ts:690` | `sendCommand()` receives full body object instead of `body.command` string | Extract `body.command` and pass options |
| SR-P1-002 | `headless-router.ts:686` | `checkIdleStatus()` returns plain object, not ServiceResult — empty response | Wrap with `sendJson(res, 200, ...)` |
| SR-P1-003 | `headless-router.ts:700` | Stop route missing Ctrl+C prefix and `-l` flag (diverges from Next.js) | Mirror the 3-command sequence |
| SR-P1-004 | `headless-router.ts:707-768` | Restart route missing `--name` persona injection (diverges from Next.js) | Copy `--name` injection logic |

### Shell Scripts (1)

| ID | File | Issue | Fix |
|----|------|-------|-----|
| SR-P1-001 | `server.mjs:427,433` | `execSync` in auto-continue timer uses session name without re-validation | Add inline regex check or use `execFile` |

### Lib/Types/Tests (2)

| ID | File | Issue | Fix |
|----|------|-------|-----|
| SR-P1-001 | `types/service-result.ts` | Dead duplicate of ServiceResult (never imported) | Delete file |
| SR-P1-002 | `teams-service.ts` | `deleteTeamById()` missing requestingAgentId check — bypasses governance | Add auth check for closed teams with COS |

### Governance (1 — documentation only)

| ID | File | Issue | Fix |
|----|------|-------|-----|
| SR-P1-001 | scattered | Phase 1 auth bypass documented in 3+ locations but no single security doc | Create `docs/SECURITY-MODEL.md` |

---

## Key Strengths Noted Across All Domains

- **ServiceResult pattern** — Consistent `{ data, error, status }` across 24+ services (A grade)
- **Atomic file writes** — temp+rename pattern in all registries except meeting-registry (A grade)
- **Stale closure prevention** — Hooks use refs correctly with documented WHY (A grade)
- **Ed25519 cross-host trust** — Signed attestations, timestamp freshness, recipient binding (A- grade)
- **Rate limiting** — Atomic check-and-record on all auth endpoints (A grade)
- **Shell security** — `shellSafe()`, path traversal prevention, injection scanning (A- grade)
- **Terminal lifecycle** — Tab-based visibility:hidden architecture correctly implemented (A grade)
- **Ecosystem constants** — TS and shell in perfect sync (A grade)
- **Test suite** — 893 tests, 99.9% pass rate (B+ grade)

---

## Notable SHOULD-FIX Items (summary of 21)

**Headless mode:**
- Restart route also missing Ctrl+C before /exit (same as MUST-FIX pattern)
- Settings routes import `next/server` — breaks headless isolation
- `getTeamsBulkStats()` always returns `taskCount: 0`

**React:**
- `useSessionActivity` WebSocket reconnect has no backoff or max retry
- Auto-copy on text selection overrides clipboard without consent
- `useRestartQueue` Map in useState causes unnecessary re-renders
- Multiple independent `useSessionActivity()` calls — 5 parallel WebSockets

**Shell:**
- Inconsistent shebangs (`#!/bin/bash` vs `#!/usr/bin/env bash`)
- AMP scripts missing `set -o pipefail`
- `bump-version.sh` recommends `git add -A` (violates project rules)
- `restart_agent()` uses sleep instead of polling

**Governance:**
- Manager route duplicates service logic instead of delegating
- Governance request execution failures silently swallowed (no `'failed'` status)
- SHA-256 without salt for API key hashing (low practical risk)

**Lib:**
- `meeting-registry.ts` lacks file lock AND atomic write (only registry without both)
- `system-settings.ts` lacks atomic write
- No test coverage for `group-registry.ts` (includes migration logic)

---

## Recommendations

1. **Fix all 4 headless-router parity bugs immediately** — these are copy-paste fixes from the Next.js routes
2. **Fix `deleteTeamById` auth check** — governance security gap
3. **Delete `types/service-result.ts`** — dead code
4. **Add `execFile` or inline validation in server.mjs auto-continue** — defense in depth
5. **Create `docs/SECURITY-MODEL.md`** — consolidate Phase 1 auth bypass documentation
6. Consider the SHOULD-FIX items as fast follow-ups after merge
