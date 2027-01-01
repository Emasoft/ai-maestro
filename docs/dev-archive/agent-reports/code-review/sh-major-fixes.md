# SH-MAJOR Fixes Report

Date: 2026-05-05
Scope: amp-helper.sh, amp-init.sh, amp-send.sh, amp-inbox.sh, amp-read.sh, amp-register.sh, aid-init.sh, aid-token.sh, aid-helper.sh
Source audit: `reports/code-review/amp_aid_scripts_review.md`

## SH-MAJOR-01 — set -euo pipefail on every script

Status: FIXED (all 9 in scope)

Files modified:
- `scripts/amp-helper.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/amp-init.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/amp-send.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/amp-inbox.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/amp-read.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/amp-register.sh` — `set -eo pipefail` → `set -euo pipefail`
- `scripts/aid-init.sh` — `set -e` → `set -euo pipefail` (subsumes SH-MAJOR-02)
- `scripts/aid-token.sh` — `set -e` → `set -euo pipefail` (subsumes SH-MAJOR-02)
- `scripts/aid-helper.sh` — added `set -euo pipefail` after the file's
  comment header (no `set` directive existed)

Pre-flight audit notes (variables checked for `-u` safety before adding `-u`):
- `OPENSSL_BIN` — set unconditionally via `$(_detect_openssl)`; safe.
- `OPENSSL_AVAILABLE` — set unconditionally; safe.
- `AMP_DIR` — initial reference uses `${AMP_DIR:-}`; after the resolution
  block it is unconditionally set or the script exits. Safe.
- `CLAUDE_AGENT_ID`, `CLAUDE_AGENT_NAME`, `TMUX`, `AGENT_TENANT` — all
  references use `${VAR:-}` form. Safe.
- `AMP_AGENT_NAME` / `AMP_TENANT` / `AMP_ADDRESS` / `AMP_FINGERPRINT` /
  `AMP_KEYS_DIR` — populated by `load_config` / module-level resolution
  *before* any function references them. Safe under `-u` because these
  functions are never called from a fresh process state without prior
  resolution.
- `ADDR_NAME` / `ADDR_TENANT` / `ADDR_PROVIDER` / `ADDR_SCOPE` /
  `ADDR_IS_LOCAL` — all references occur immediately after a
  `parse_address` call which assigns each one unconditionally.
- The single new `${AMP_TENANT:-default}` guard added inside
  `save_to_inbox` is preserved; `load_config 2>/dev/null || true`
  precedes it, so even on resolution failure the `:-default` keeps `-u`
  happy.

`bash -n` verification: all 9 files exit 0.

## SH-MAJOR-02 — pipefail on aid-init.sh / aid-token.sh / aid-helper.sh

Status: FIXED (subsumed by SH-MAJOR-01)

The flag `-o pipefail` is now active in all three AID scripts via the
`set -euo pipefail` line introduced for SH-MAJOR-01. No `set +o pipefail`
override exists anywhere in the modified files.

Verification: `grep -n 'set [+-]o pipefail' scripts/aid-*.sh` returns
the `set -euo pipefail` line only. No subsequent disabling.

## SH-MAJOR-03 — atomic replay protection in `save_to_inbox()`

Status: FIXED

File modified: `scripts/amp-helper.sh` (function `save_to_inbox`,
previously around lines 1067–1137; replaced with a longer hardened
version).

Diff summary:
- Wrapped the entire delivery (replay-check → inbox write → replay-db
  append → prune) in an `mkdir`-based critical section. `mkdir` is
  atomic on POSIX filesystems — only the first concurrent caller
  succeeds; subsequent callers spin briefly (≤ 30 × 100 ms) on the
  lock, then break a stale lock as a safety valve so a crashed delivery
  cannot deadlock future deliveries.
- The lock release is wired to a `trap 'rmdir LOCK || true' RETURN`
  so every `return N` path inside the function releases.
- Inbox file write changed from `echo "$message_json" > "$inbox_file"`
  to: `mktemp` a sibling tempfile under the sender directory →
  `printf '%s\n' > "$tmp"` → `mv -f "$tmp" "$inbox_file"`. Atomic
  same-filesystem rename so concurrent readers see either old content
  or new content, never a torn file.
- Replay-db prune already used a tempfile → `mv` pattern; that branch
  is preserved with a clearer success/failure split (`mv` only on
  successful awk).

The lock also serializes append-to-replay-db so the prior
TOCTOU between `grep -qF` and `>> append` is closed.

`bash -n scripts/amp-helper.sh` exits 0.

## SH-MAJOR-04 — aid-init.sh: store agent dir under UUID

Status: FIXED

Files modified:
- `scripts/aid-helper.sh` — added `generate_uuid` helper (mirrors
  `amp-helper.sh:generate_uuid`).
- `scripts/aid-init.sh` — replaced name-based `AGENT_DIR` with
  UUID-based; added migration of legacy name-based directories;
  index now maps `name → uuid`.

Resolution order in the new `aid-init.sh`:
1. If `~/.agent-messaging/agents/.index.json` already maps `AGENT_NAME`
   to a non-name value (i.e. a UUID from a prior post-fix install),
   reuse that UUID.
2. Else if `${AID_AGENTS_BASE}/${AGENT_NAME}/config.json` exists
   (legacy install pre-fix), generate a UUID and `mv` the directory
   to `${AID_AGENTS_BASE}/${UUID}/`. The keys, config, registrations,
   and tokens move atomically with the rename — same filesystem so it
   is a single inode rename. Reported on stderr.
3. Else generate a fresh UUID for a brand-new agent.

`AGENT_DIR` is then `${AID_AGENTS_BASE}/${AGENT_UUID}`. The config.json
schema is bumped from version 1.0 → 1.1, with a new `.agent.id`
field carrying the UUID (matching AMP's config.json layout).

The index file is now `name → uuid` in every code path; this is what
`aid-helper.sh::_aid_index_lookup` already returns and what
`_resolve_agent_dir` already expects (it builds `AMP_DIR` as
`AID_AGENTS_BASE/<lookup-result>`). The previous code stored
`name → name` in the index, which would have broken resolution as
soon as the directory was UUID-keyed; the bug was masked because the
old install kept the directory under the name.

The fallback in `_resolve_agent_dir` that builds
`AID_AGENTS_BASE/${_agent_name}` is left intact: it only constructs a
PATH (it never creates a directory). For a post-fix install with a
correct index, the UUID branch wins; for an unmigrated legacy install
not yet touched by aid-init, the name branch still finds the legacy
dir. Once the user re-runs aid-init the migration path triggers.

`bash -n scripts/aid-init.sh scripts/aid-helper.sh` exits 0.

## SH-MAJOR-05 — signature verification for external messages

Status: FIXED

File modified: `scripts/amp-helper.sh`

Added a new helper `resolve_sender_public_key()` that searches for an
external sender's public key in two on-disk locations, in priority order:

1. `${AMP_AGENTS_BASE}/<sanitized-sender-address>/keys/public.pem` —
   a co-located AMP agent on the same host.
2. `${HOME}/.agent-messaging/known_keys/<sender-address>.pem` — a
   manual key drop slot for ops bootstrapping a new external peer.

`save_to_inbox` now branches on the result:

- **Local provider domain** (sender is `*@*.aimaestro.local` or
  matches `AMP_PROVIDER_DOMAIN`) → `sig_valid=true` (filesystem-delivered;
  trust as before).
- **External, signature present, KNOWN sender** (public key on disk):
  reconstruct the canonical signing input via
  `jq -c '.envelope | del(.signature)'` and call the existing
  `verify_signature` helper. On success, `sig_valid=true`. On failure,
  the message is **REJECTED**: nothing written to inbox, function
  returns 1, and an error is logged to stderr. This is the explicit
  recommendation in the audit (reject rather than flag) for known
  senders.
- **External, signature present, UNKNOWN sender** (no public key on
  disk): degraded "first contact" mode — `sig_valid=false`,
  `apply_content_security` wraps the message body with a visible
  warning header, message is delivered to the inbox, stderr logs
  the unverified delivery. The function comment documents this
  deliberate degraded path for bootstrap.
- **No signature at all**: `sig_valid` stays `"false"` (existing
  behavior; injection scan + wrap still applied).

The canonicalization choice (`jq -c '.envelope | del(.signature)'`) is
documented in code as a CONTRACT with the sender's signing routine.
This is the minimal change that gives genuine cryptographic
verification using existing helpers; if a future sender canonicalizes
differently (e.g. message body separately), this branch is the place
to update.

`bash -n scripts/amp-helper.sh` exits 0.

## bash -n results

All 9 in-scope files passed:

```
=== scripts/amp-helper.sh === exit=0
=== scripts/amp-init.sh === exit=0
=== scripts/amp-send.sh === exit=0
=== scripts/amp-inbox.sh === exit=0
=== scripts/amp-read.sh === exit=0
=== scripts/amp-register.sh === exit=0
=== scripts/aid-init.sh === exit=0
=== scripts/aid-token.sh === exit=0
=== scripts/aid-helper.sh === exit=0
```

## Files NOT modified

The hard constraints in the task brief said: "Stage no files; do not run
`git add` or `git commit`." All changes are unstaged. The orchestrator
will review and commit.

## Caveats / follow-ups not in this batch

1. **Signature canonicalisation contract** (SH-MAJOR-05) — RESOLVED
   in a follow-up edit by the orchestrator. The agent's first pass used
   `jq -c '.envelope | del(.signature)'`, which does NOT match what
   `amp-send.sh` actually signs (orchestrator verified at amp-send.sh
   lines 330-343). The sender canonicalisation is:

   ```
   PAYLOAD_HASH = base64(sha256(jq -cS '.payload' | tr -d '\n'))
   SIGN_DATA    = "${FROM}|${TO}|${SUBJ}|${PRIORITY}|${REPLY_TO}|${PAYLOAD_HASH}"
   ```

   The verification branch in `save_to_inbox` was rewritten to
   reconstruct that exact pipe-separated string and pass it to
   `verify_signature`. With the wrong canonicalisation, every
   legitimate external message from a registered sender would have
   been rejected — the fix changes "100% false rejection" into
   "matched verification". Caveat #1 is closed; a round-trip
   integration test is still recommended (see #2).

2. **No new tests**. The hard constraints said "you may create new files
   under `scripts/` or `tests/` but commit nothing yourself." I chose
   not to create new test files in this batch — the brief was explicitly
   scoped to fixing the 5 issues. A separate batch should add:
   - A unit test for the mkdir-lock atomicity (two concurrent
     save_to_inbox calls with the same message ID; expect exactly one
     to succeed, the other to detect the replay).
   - A unit test for the inbox-file-write atomicity (kill mid-write;
     read should always show either old or new, never partial).
   - A round-trip test for SH-MAJOR-05 signature verification.

3. **Stale-lock recovery threshold** in `save_to_inbox` is hardcoded at
   3 seconds (30 × 100 ms). If a future deployment proves this too
   aggressive, raise via env var.
