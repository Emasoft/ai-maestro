# API2 Major Findings — Fix Report

**Date:** 2026-05-06
**Source:** `reports/code-review/round2-api-audit.md` (Major findings section)
**Scope:** API2-MAJ-01 through API2-MAJ-21 (21 findings)

## Status legend

- APPLIED — fix landed in this pass
- DEFERRED — fix postponed (reason given)
- N/A — finding moot or already fixed elsewhere
- IN PROGRESS

## Shared helper

Location: TBD (will create `lib/error-response.ts` exporting `internalError`)

## Per-finding status

### API2-MAJ-01: DELETE /api/agents/role-plugins — sudo gate
- Status: pending
- Files modified: pending

### API2-MAJ-02: DELETE /api/v1/agents/me hard-delete sudo
- Status: pending

### API2-MAJ-03: POST /api/sessions/[id]/kill sudo
- Status: pending

### API2-MAJ-04: DELETE /api/sessions/[id] (deprecated) sudo
- Status: pending

### API2-MAJ-05: /api/v1/auth/token rate-limit keying
- Status: pending

### API2-MAJ-06: /api/auth/login rate-limit keying
- Status: pending

### API2-MAJ-07: POST /api/agents/cemetery (revive) sudo
- Status: pending

### API2-MAJ-08: IBCT base64url + fingerprint check
- Status: pending

### API2-MAJ-09: mesh/chat sender impersonation
- Status: pending

### API2-MAJ-10: /api/messages system-owner body.from
- Status: pending

### API2-MAJ-11: /api/v1/register Zod + rate-limit
- Status: pending

### API2-MAJ-12: /api/help/agent missing handler-level auth
- Status: pending

### API2-MAJ-13: /api/webhooks SSRF allowlist
- Status: pending

### API2-MAJ-14: /api/conversations/parse path validation
- Status: pending

### API2-MAJ-15: /api/agents/[id]/export GET auth
- Status: pending

### API2-MAJ-16: /api/sessions/[id]/command length cap
- Status: pending

### API2-MAJ-17: /api/agents/import sudo
- Status: pending

### API2-MAJ-18: /api/agents/[id]/transfer sudo
- Status: pending

### API2-MAJ-19: /api/agents/role-plugins/install sudo
- Status: pending

### API2-MAJ-20: WebAuthn schemas .strict()
- Status: pending

### API2-MAJ-21: /api/v1/messages/pending body validation
- Status: pending

## Verification

- tsc: pending
- tests: pending
