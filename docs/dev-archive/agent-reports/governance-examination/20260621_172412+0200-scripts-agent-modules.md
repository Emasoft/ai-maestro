# Governance Examination — Slice: scripts-agent-modules

Generated: 2026-06-21 17:24:12 +0200
Branch: governance-rules
Agent: find-and-fix (scripts-agent-modules slice)

## Files owned / examined
- scripts/agent-core.sh
- scripts/agent-commands.sh
- scripts/agent-helper.sh
- scripts/agent-session.sh
- scripts/agent-plugin.sh
- scripts/agent-skill.sh

Read-only for context: scripts/aimaestro-agent.sh (dispatcher — EDITED, header comment only),
scripts/shell-helpers/common.sh (provides get_api_base / get_host_url / get_self_host_id / list_hosts).

Focus per brief: 4-parallel-api-idiom + 3-auth-helper drift; bash bugs; fail-fast;
help-vs-behavior accuracy. Prior coverage pass found script↔API alignment 100% clean
and NO missing verbs — so no new verbs added; correctness + frozen-CLI accuracy only.

---

## FIXED

### FIX-1 (HIGH — help-vs-behavior / FROZEN-CLI) — `resolve` and `restart` were dispatched but undocumented
- **Where:** `aimaestro-agent.sh` main() dispatches `resolve)` (cmd_resolve) and `restart)`
  (cmd_restart), but `cmd_help` (agent-commands.sh) and the dispatcher header comment listed
  NEITHER. The FROZEN-CLI invariant requires "help text MUST list exactly the dispatched verbs."
- **Fix:**
  - `agent-commands.sh` `cmd_help`: added `resolve <agent>|--cwd <path>` and `restart <agent>` lines.
  - `aimaestro-agent.sh` header comment: added `resolve` and `restart` lines.
- **Verification:** programmatic diff of `main()` dispatch arms vs `cmd_help` Commands block —
  dispatched set == helped set exactly (only intentional alias `help` differs in extraction).
  This ADDS missing documentation for existing verbs; it does not change any verb's name/args/output.

### FIX-2 (MEDIUM — security hardening, path traversal) — `cmd_create` directory validation silently failed on stock macOS
- **Where:** `agent-commands.sh` `cmd_create`, the `resolved_dir` / `resolved_home` block.
- **Bug:** guard used `command -v realpath` then `realpath -m`. On the documented platform
  (stock macOS) `command -v realpath` SUCCEEDS (BSD realpath exists) but `realpath -m` is
  UNSUPPORTED → silent `|| resolved_dir="$dir"` fallback left `$dir` UNRESOLVED (with `..`
  intact). A path like `"$HOME/agents/../../etc"` then still starts with `$HOME` and PASSES the
  containment check while actually escaping HOME. (This host has GNU coreutils on PATH so the
  bug is masked here; verified `realpath -m` works locally but the BSD path is the real risk.)
- **Fix:** feature-test `realpath -m` specifically (`realpath -m / >/dev/null 2>&1`), then
  python3 `os.path.normpath(join(getcwd, …))` (which DOES collapse `..`), then a manual `cd -P`
  parent-canonicalization fallback — the exact 3-tier pattern already used by
  `validate_cache_path` in agent-core.sh. Applied to BOTH `resolved_dir` and `resolved_home`.
- **Note:** this is defense-in-depth; the server CreateAgent pipeline (G03-ENFORCE) is the
  authoritative guard. Fix is internal-only (no verb interface change) and consistent with the
  established codebase fallback pattern. WHY-comment added at the change site.

### FIX-3 (MEDIUM — drift consolidation, single source of truth) — collapsed all inline AID-auth-header idioms onto `_build_auth_args`
- **Brief's "3-auth-helper drift":** `_build_auth_args` (agent-helper.sh) is the canonical
  AID-bearer-header builder, but 10 sites across the slice still used the inline
  `local -a auth_args=(); if [ -n "${AID_AUTH:-}" ]; then auth_args=(-H "Authorization: Bearer $AID_AUTH"); fi`
  idiom (agent-session.sh ×6, agent-core.sh ×1 in restart_agent, agent-helper.sh ×3 in
  _api_request/resolve_agent/check_api_running).
- **Fix:** every inline block now calls `_build_auth_args <array>`. After the change the ONLY
  `${AID_AUTH:-}` reference in the slice is the definition inside `_build_auth_args` itself.
- **Why it's safe / internal-only:** purely the construction of an auth header; no verb name,
  argument, or output changes. One construction site means a future change to the auth scheme
  (e.g. header name) touches one function, not 11. Sourcing order verified: `_build_auth_args`
  is defined in agent-helper.sh (sourced step 1); restart_agent (agent-core.sh step 2) and the
  helper.sh callers resolve it at CALL time (always after sourcing completes).
- **Verification:** runtime smoke test of the nameref helper with each distinct caller variable
  name (`auth_args`, `_resolve_auth_args`, `chk`) — 2-element array when token present, empty
  array when absent, no nameref collision (`_out_array` distinct from every caller name).
  `bash -n` passes on all edited files. WHY-comments added at each consolidated site.

---

## FLAGGED (not fixed — would risk a frozen interface or is an edge-case design choice)

### FLAG-1 (LOW) — `cmd_plugin_load` word-splits a space-joined path string
- **Where:** `agent-plugin.sh` `cmd_plugin_load`: paths accumulated as a space-joined string
  (`plugin_path="${plugin_path:+$plugin_path }$1"`) and iterated via unquoted `for p in $plugin_path`.
  Breaks for plugin paths containing spaces.
- **Why not fixed:** `cmd_plugin_load` only PRINTS a suggested `claude --plugin-dir …` command;
  it never executes the paths. A space-containing path yields a slightly-wrong printed
  suggestion, no security issue or data loss. A proper fix (array accumulation) would alter the
  printed-output shape of a verb — touching a frozen interface's observable output for a
  dev-only edge case. Flagged for a maintainer decision rather than risk a frozen-output change.

### FLAG-2 (NIT) — `cmd_session` help shows only the `command <session> -- <cmd>` form
- **Where:** `agent-session.sh` `cmd_session` help vs `cmd_session_command` which ALSO accepts
  the command tokens positionally after the session name (not just after `--`).
- **Why not fixed:** the documented `--` form is accurate and works; the help is incomplete, not
  wrong. Expanding it is a doc-surface change to a frozen verb; left as-is to avoid altering the
  frozen interface's documented surface without a maintainer call.

---

## Files changed
- scripts/agent-commands.sh (cmd_help verbs; cmd_create path-resolution hardening)
- scripts/aimaestro-agent.sh (header comment verb list)
- scripts/agent-session.sh (6 auth-idiom sites → _build_auth_args)
- scripts/agent-core.sh (restart_agent auth-idiom → _build_auth_args)
- scripts/agent-helper.sh (3 auth-idiom sites → _build_auth_args)

## Verification summary
- `bash -n` PASS on all 7 touched/related scripts.
- Auth audit: exactly ONE `${AID_AUTH:-}` reference remains (the `_build_auth_args` definition).
- Nameref helper runtime smoke test PASS (token present → 2 elems; absent → 0; no collision).
- Dispatched-verbs == cmd_help-verbs (exact set match).
- No verb name/argument/output changed (FROZEN-CLI honored). No security gate weakened; the one
  security touch (FIX-2) STRENGTHENS path-traversal defense and matches the existing codebase pattern.
