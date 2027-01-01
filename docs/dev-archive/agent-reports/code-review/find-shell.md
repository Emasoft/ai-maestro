# Shell security review — amp-helper.sh + aid-maestro-token.sh

Scope: the two changed commits — 6ca7e738 (env-first AMP resolver, amp-helper.sh)
and 3e4ac28c (nonce-PoP, aid-maestro-token.sh). Angle: shell pitfalls, injection,
anti-spoof logic, token handling. Line numbers are from the CURRENT files.

## Candidates

1. **scripts/amp-helper.sh:154-156 — AIM_AGENT_ID trusted raw → path traversal.**
   `AMP_DIR="${AMP_AGENTS_BASE}/${AIM_AGENT_ID}"` with NO UUID-format guard (unlike
   the sibling AIM_AGENT_NAME branch at 157-164 which is filtered through
   `_index_lookup`, and unlike P3.5 which only accepts index-known names).
   Trigger: env with AMP_DIR + CLAUDE_AGENT_ID unset, `AIM_AGENT_ID='../../../../tmp/x' amp-inbox.sh`
   → AMP_DIR escapes the agents base; the auto-create block (`mkdir -p "${AMP_DIR}/keys"`,
   lines 285-291) then writes keys/config OUTSIDE `~/.agent-messaging/agents/`.
   → Impact: identity-dir confusion / arbitrary-location key+config write. The
   commit's whole theme is anti-spoofing, yet the raw-ID layer has no validation.
   (CLAUDE_AGENT_ID at P2 lines 140-143 shares the identical gap — pre-existing —
   but the NEW AIM_AGENT_ID inherits it; add a `[[ "$AIM_AGENT_ID" =~ ^[0-9a-f-]{36}$ ]]`
   check before use.)

2. **scripts/amp-helper.sh:216,222-227 — AGENT_WORK_DIR defeats the P3.5 CWD anti-spoof.**
   `_amp_cwd="${AGENT_WORK_DIR:-$PWD}"` is read unconditionally from the environment,
   and the anti-spoof cross-check (`[ -n "${AIM_AGENT_NAME:-}" ] && ...`) runs ONLY
   when AIM_AGENT_NAME is present. In the "fully-scrubbed env" case the comment says
   this layer targets, there is ZERO binding.
   Trigger: `AGENT_WORK_DIR="$HOME/agents/<victim>" amp-send.sh …` from ANY directory
   (no `cd`, victim dir need not be the real CWD) → `_amp_name=<victim>` → resolves
   victim's AMP_DIR → outbound messages are signed/sent AS victim.
   → Impact: the "anti-spoofing" label oversells the guard — the CWD it protects is
   itself an env var, so impersonation is a one-liner cheaper than the "cd into a
   name" the comment anticipates. (Same-OS-UID trust boundary, per the code's own
   note, so accepted-by-design — but the protection is weaker than advertised;
   reviewer should confirm AGENT_WORK_DIR is acceptable as an identity source, or
   require it to equal AIM_AGENT_NAME even when only AGENT_WORK_DIR is set.)

3. **scripts/aid-maestro-token.sh:161-164,119-120 — governance token written before chmod 600 (TOCTOU) + cache dir not locked down.**
   `save_cache`: `jq … > "$cache_file"` creates the file at the process umask (e.g.
   644) and only THEN `chmod 600`. `MAESTRO_CACHE_DIR` is `mkdir -p`'d (line 120)
   with no `chmod 700` (contrast the keys dir, which is 700).
   Trigger: multi-user host, umask 022 → the `aim_tk_*` bearer token file is
   group/world-readable for the window between write and chmod, inside a 755 dir.
   → Impact: local token theft → governance-scope privilege escalation. Fix:
   `umask 077` around the write (or `chmod 700` the dir on create + write to a
   temp then `chmod 600` before rename). Adjacent to the changed hunk, but is the
   file's principal token-leak and matches the requested token-handling angle.

4. **scripts/aid-maestro-token.sh:250-254,312-316 — request bodies passed via curl `-d "$…"` land in argv.**
   The new challenge call `-d "$CHALLENGE_BODY"` (fingerprint) and the adjacent
   token call `-d "$REQUEST_BODY"` (signed agent-identity + proof) are visible to
   any same-UID process via `ps -ef`/`ps aux` while the request is in flight.
   → Impact: LOW — the PROOF is now single-use nonce-bound (this commit's own
   improvement), so a captured/argv-leaked proof is already consumed; fingerprint +
   signed identity are low-secrecy. Mitigation for defense-in-depth: `--data @-`
   from stdin instead of `-d "$VAR"`.

## Verified SAFE (checked, NOT findings)

- **set -e / no-`~/agents` path (the audit-mandated concern):** the `[ -d "$HOME/agents" ]`
  precondition (line 215) skips the whole P3.5 block when `~/agents` is absent, so the
  failing `cd "$HOME/agents"` never runs and the P4 single-agent auto-select still
  resolves. `_agents_base="$(…)" || _agents_base=""` + the `[ -n "$_agents_base" ]`
  guard (line 219) also make an empty base a no-op (the `case` cannot fire, so no
  `/*/`-matches-any-path bug). All P3.5 cmd-subs are `|| true` / `|| echo`-guarded.
  Correctly implemented.
- **Injection:** `_index_lookup` uses `jq --arg` (no program interpolation);
  AIM_AGENT_NAME / CWD name flow only into quoted `jq --arg` and quoted `echo|tr`.
  No shell/jq injection. `case "$_cwd_real/" in "$_agents_base"/*/)` quotes the base
  (glob-literal) and `%%/*` correctly trims the first path component even though
  `case` `*` spans slashes.
- **NONCE proof:** length-based split (64-byte sig || nonce) is charset-robust;
  empty-sig / empty-nonce / non-200-challenge all guard-and-exit.
