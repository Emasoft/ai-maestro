# Verification — #45 frozen CLI verbs (teams tasks/reassign-cos + agent presence)

**Fix:** #45 — three additive FROZEN skill-facing CLI verbs (decoupling invariant)
**Commits:** `41697ca5` (teams `tasks` + `reassign-cos`), `32816842` (agent `presence`)
**TRDD:** `design/tasks/TRDD-20260621_004805+0200-fb75c4d1-amteams-tasks-reassigncos-verbs.md`
**Files:** `scripts/aimaestro-teams.sh`, `scripts/agent-commands.sh`, `scripts/aimaestro-agent.sh`

## VERDICT: CONFIRMED
## Worst severity: NONE

---

## Findings

None. Every claim in the TRDD and both commit messages was traced to source and
verified live; the only risk surface (a bash portability gotcha and a `set -e`
precedence idiom) was tested empirically and is sound.

### Notes (non-defects, NIT-level observations — no action required)

- **NIT — host bash 3.2 + empty-array under `set -u`** (`scripts/agent-commands.sh:203`).
  `cmd_presence` expands `"${auth_args[@]}"` when `_build_auth_args`
  (`scripts/agent-helper.sh:181`) leaves the array empty (no `AID_AUTH`). Under
  `set -euo pipefail` (`aimaestro-agent.sh:27`) this errors on bash **3.2**
  (`/bin/bash`), but the scripts' `#!/usr/bin/env bash` resolves to bash **5.3**
  on this host, where it is safe. Decisively NOT a regression: `cmd_show` —
  the proven shipped function this verb mirrors — already uses the identical
  `_build_auth_args` + `"${auth_args[@]}"` expansion in the same file. If 3.2
  were a target, every existing `cmd_*` here would already break. Out of scope
  for #45. (Tested: 5.3/env `[]after-ENV-ok`; 3.2 `a[@]: unbound variable`.)
- **NIT — `reassign-cos` cannot UNassign a COS** (`scripts/aimaestro-teams.sh:347`).
  Body is built with `jq --arg a` (always a JSON string), so the route's
  `agentId: null` unassign path is unreachable from this verb. Intentional and
  correct for a verb named "reassign-cos"; the chief-of-staff route still
  validates `isValidUuid` → 400 and `getAgent` → 404 for a bad/unknown UUID, so
  no silent failure or false confidence.

---

## What I checked (and how)

**(1) Correctness.** Traced all three verbs vs the TRDD claim.
- `tasks <teamId>` → `_api GET /api/teams/<id>/tasks`; route `GET` exists
  (`app/api/teams/[id]/tasks/route.ts:43`). Mirrors `cmd_show` exactly.
- `reassign-cos <teamId> <agentUUID> --password P` → `_api POST
  /api/teams/<id>/chief-of-staff {agentId,password}`. Body shape verified
  byte-for-byte against the route's Zod `AssignCosSchema`
  (`chief-of-staff/route.ts:12` — `{agentId: uuid().nullable(), password:
  [REDACTED]; CLI sends `jq -nc --arg a --arg p '{agentId:$a,
  password:$p}'`. The "POST chief-of-staff, NOT a `--cos` flag on `update`"
  design decision is correct (`update` PUTs team fields; the COS slot is moved
  only by the dedicated route).
- `presence` → `cmd_presence` (`agent-commands.sh:189`) reproduces `cmd_show`'s
  `get_api_base` + `_build_auth_args` + `curl -s --max-time 30 "${auth_args[@]}"`
  + `print_error` convention identically; route `GET /api/users/me/presence`
  exists and is auth-gated (`authenticateFromRequest` → 401).

**(2) Completeness.** All three #45 verbs present, dispatched, and help-listed.
`teams help` shows both new verbs; `teams --version` → `v1.2.0` (bumped
v1.1.0→v1.2.0); `aimaestro-agent.sh` dispatch + `cmd_help` header + comment all
updated for `presence`. No version bump on `aimaestro-agent.sh` is correct (it
syncs with `bump-version.sh`).

**(3) Edge cases.** Live-ran every arg path: `tasks` (no id) → "teamId required";
`reassign-cos` no-args / missing agent → "teamId and the new COS agentUUID are
required"; `reassign-cos` valid pair, no `--password` → "requires --password";
unknown flag → rejected. The `reassign-cos` compound guard
`[ -z "$id" ] || [ -z "$agent" ] && { …; return 1; }` was the one real risk
(operator precedence under `set -e`); a 5-case harness under `set -eo pipefail`
confirmed it fires on all invalid inputs AND, critically, does NOT kill the
function on the all-valid branch (`set -e` exempts AND-OR list members). The
no-arg `presence` path falls through `case "${1:-}"` cleanly under `set -u`.

**(4) Security.** Both endpoints already existed; the fix adds no new surface,
only frozen CLI wrappers. The decoupling invariant is upheld — all three route
through the `aimaestro-*.sh` intermediary's `_api`/`curl` helpers; no plugin
element gains a direct `/api` call. reassign-cos requires the governance password
(passed in the body, verified server-side via `verifyPassword`, rate-limited).
Bad UUIDs 400/404 at the route — no false confidence.

**(5) Consistency.** `cmd_tasks` is a verbatim shape-match to `cmd_show`;
`cmd_reassign_cos` matches `cmd_add_agent`/`cmd_remove_agent`'s
`local id/agent; shift 2 2>/dev/null || true` membership idiom; `cmd_presence`
matches `cmd_show`'s curl convention. Skills (`amama-status-reporting`) still
reference the endpoints only descriptively — expected per the TRDD (verbs added
first; skill-rewire is the follow-up). The `~/.local/bin` deploy
(install-messaging.sh) and "Not pushed" are honestly flagged as out-of-project.

**(6) Regressions.** Purely additive — existing verbs, dispatch entries, and the
`_api` helper are untouched in both files. `bash -n` clean on all three files at
HEAD. No collision between `presence` and any existing `aimaestro-agent.sh` verb.

**(7) Tests.** `test-requirements: [lint]`; `bash -n` passes. I independently
exercised the real verbs against the live server (got genuine `auth_required` /
`HTTP 401` from the actual endpoints, not "unknown command"), proving the wiring
end-to-end rather than mocking it. The 200-with-data round-trip is agent-only
(needs `AID_AUTH`), correctly deferred to a fleet agent per the TRDD.

## Summary

A clean, faithful, strictly-additive fix. Three new FROZEN CLI verbs wrap three
pre-existing, auth-gated endpoints, each mirroring an established sibling pattern
in its own file, each routed through the immutable `aimaestro-*.sh` intermediary
so the decoupling invariant holds and no plugin element calls `/api` directly.
The two notable risk surfaces — the `set -e`/precedence compound guard in
`reassign-cos` and the empty-array-under-`set -u` curl expansion in
`cmd_presence` — were both tested empirically: the guard behaves correctly in
all five argument permutations, and the array expansion is safe on the bash 5.3
that the shebang resolves to (and is identical to the already-shipped `cmd_show`
pattern, so it is not a new risk). Body shapes match the routes' Zod schemas;
malformed input fails cleanly with 400/404. No real flaw found.
