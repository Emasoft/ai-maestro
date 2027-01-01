# AMP + AID scripts review — IN PROGRESS
Status: complete

## Critical findings

### SH-CRIT-01: `amp-reply.sh` has no error-handling flags whatsoever

**File:** `scripts/amp-reply.sh`, line 1–15  
**Description:** The script has no `set -e`, `set -u`, or `set -o pipefail`. A comment at line 14 reads `# set -e is inherited from amp-helper.sh` — this belief is incorrect. When a file is sourced via `source` (or `.`), its `set` options affect the current shell session at the point of sourcing, but subsequent commands in the calling script after the source line run in whatever mode was in effect before sourcing. Additionally, `set -e` in `amp-helper.sh` is NOT present — `amp-helper.sh` itself uses `set -eo pipefail` (missing `-u`). The net result is that `amp-reply.sh` runs with no safety flags: unset variables expand silently to empty string, pipeline failures are ignored, and individual command failures do not abort the script.  
**Impact:** A failed `sign_message` call, a missing `MESSAGE_ID`, or a mid-pipeline error will be silently swallowed and the script will continue into subsequent commands operating on empty or corrupt values. A reply may appear to succeed while sending nothing or writing corrupt data to the inbox.  
**Recommendation:** Add `set -euo pipefail` as the very first line after the shebang (before the `source` of `amp-helper.sh`). Remove the incorrect comment about inheritance.

## Major findings

### SH-MAJOR-01: All AMP/AID scripts missing `-u` (nounset) — unset variable references silently expand to empty

**Files:** `scripts/amp-helper.sh:16`, `scripts/amp-init.sh:16`, `scripts/amp-send.sh:18`, `scripts/amp-inbox.sh:15`, `scripts/amp-read.sh:14`, `scripts/amp-register.sh:18`, `scripts/aid-init.sh:18`, `scripts/aid-token.sh:21`, `scripts/aid-helper.sh` (no set line)  
**Description:** Every script uses `set -eo pipefail` (or just `set -e`). None uses `set -euo pipefail`. Without `-u`, referencing an unset variable (e.g., `$MESSAGE_ID`, `$AMP_DIR`, `$AGENT_NAME`) expands silently to an empty string. This is especially dangerous where variables are used in constructing filesystem paths or JSON payloads: `"${AMP_DIR}/messages/inbox/${MESSAGE_ID}.json"` becomes `"/messages/inbox/.json"` if `AMP_DIR` is unset.  
**Impact:** Silent misbehaviour rather than an early abort. Can produce empty-string injections into paths, JSON fields, or curl arguments that are difficult to trace.  
**Recommendation:** Change every `set -eo pipefail` to `set -euo pipefail`. For `aid-helper.sh` and `aid-init.sh` (which use bare `set -e`), add `-uo pipefail` as well. Guard optional variables with `${VAR:-}` or `${VAR:-default}` where intentional empty values are expected.

### SH-MAJOR-02: `aid-init.sh` and `aid-token.sh` use `set -e` without `-o pipefail` — pipeline failures ignored

**Files:** `scripts/aid-init.sh:18`, `scripts/aid-token.sh:21`  
**Description:** Both AID scripts use only `set -e`, missing both `-u` and `-o pipefail`. Without `-o pipefail`, a failed command in a pipeline (e.g., `openssl ... | base64`) does not trigger exit-on-error. The pipeline's exit status is the exit status of the last command only. In `aid-init.sh`, the keypair generation pipeline `$OPENSSL_BIN genpkey ... | chmod 600` would not fail even if `genpkey` fails and produces no key material.  
**Impact:** Silent key generation failure could result in an empty or zero-byte private key file that passes the `[ -f "$PRIVATE_KEY" ]` existence check but contains no valid key material, leading to signing failures later at token exchange time.  
**Recommendation:** Add `-uo pipefail` to both scripts. `aid-helper.sh` (sourced by both) also lacks these flags, so add them there too.

### SH-MAJOR-03: Race condition in replay protection — grep+append is not atomic

**File:** `scripts/amp-helper.sh`, `save_to_inbox()` function (approx. line 1067–1130)  
**Description:** Replay protection is implemented as: (1) `grep -qF "${id}" "$replay_db"` and (2) `echo "${id}|..." >> "$replay_db"`. Between step 1 and step 2 there is a window where two concurrent deliveries of the same message ID can both pass the grep check before either has appended to the replay db. Both deliveries then proceed to write the message to the inbox and both append to `replay_db`. The inbox write itself (`echo "$message_json" > "$inbox_file"`) is also unguarded — two concurrent writes to the same file path produce undefined interleaved content.  
**Impact:** Duplicate message delivery in high-concurrency scenarios (multiple agents routing simultaneously). Less likely in typical single-host setups but exploitable if an attacker can trigger rapid retransmission.  
**Recommendation:** Replace the grep+append pattern with an atomic `mkdir`-based lock: `if mkdir "${replay_db}.lock" 2>/dev/null; then trap 'rmdir "${replay_db}.lock"' RETURN; ... check+append ...; fi`. Alternatively, use a per-message lock file using `(set -C; echo $$ > "${inbox_file}.lock") 2>/dev/null` which relies on `O_EXCL` semantics. The inbox file write should be done to a temp file and `mv`-renamed atomically.

### SH-MAJOR-04: `aid-init.sh` stores agent directory by name, not UUID — susceptible to name collision after rename

**File:** `scripts/aid-init.sh`, lines 109, 161–165  
**Description:** `AGENT_DIR="${AID_AGENTS_BASE}/${AGENT_NAME}"` uses the mutable human-readable name as the directory. The `.index.json` update at lines 161–165 stores a name→name mapping rather than name→UUID. In contrast, `amp-init.sh` generates a UUID for `AMP_DIR`. If an agent is renamed, the old directory persists under the old name, the index entry is orphaned, and `aid-helper.sh`'s `_resolve_agent_dir()` falls back to creating a new directory under the new name — effectively losing the original identity including private keys.  
**Impact:** After a rename, the agent loses its Ed25519 identity. Any tokens or registrations issued against the old fingerprint become orphaned. An attacker who knows the old directory name can still access it.  
**Recommendation:** Generate a UUID at `aid-init.sh` creation time (same pattern as `amp-init.sh`) and store `AGENT_DIR="${AID_AGENTS_BASE}/${UUID}"`. Store the name→UUID mapping in the index. `aid-helper.sh`'s `_resolve_agent_dir()` already supports UUID-based resolution via `CLAUDE_AGENT_ID`; making AID use UUIDs by default aligns it with the AMP pattern.

### SH-MAJOR-05: External message signature verification is skipped — messages delivered without cryptographic validation

**File:** `scripts/amp-helper.sh`, `save_to_inbox()` function (approx. line 1100–1115)  
**Description:** A TODO comment and `sig_valid="false"` guard indicate that signature verification for externally-originated messages is deferred. Messages with `source: external` are delivered to the inbox with `signature_valid: false` in their local metadata. The `apply_content_security()` wrapper checks for injection patterns but does not verify the Ed25519 signature.  
**Impact:** Any process with write access to the message routing path can inject arbitrary unsigned messages into agent inboxes. The receiving agent will see `signature_valid: false` in metadata but the message body is fully delivered and readable. If any agent automation acts on inbox messages without checking `signature_valid`, it is processing unauthenticated instructions.  
**Recommendation:** Implement signature verification using the sender's registered public key (already stored at `${AID_AGENTS_BASE}/${sender_id}/keys/public.pem` for local agents). Until the feature is complete, add a prominent warning in the displayed message header and consider rejecting (not just flagging) messages where verification fails for known registered senders.

## Minor findings

### SH-MINOR-01: `aid-init.sh` and `aid-helper.sh` use `#!/bin/bash` instead of `#!/usr/bin/env bash`

**Files:** `scripts/aid-init.sh:1`, `scripts/aid-helper.sh:1`  
**Description:** Both AID scripts hardcode the interpreter as `/bin/bash`. On macOS with Homebrew the system bash is version 3.2 (due to GPLv3 concerns). All AMP scripts correctly use `#!/usr/bin/env bash` which resolves to whichever `bash` is on PATH (typically Homebrew bash 5.x). The inconsistency means AID scripts may run under an older bash that lacks features such as `[[ ... =~ ... ]]` with certain regex patterns or associative arrays if those are added later.  
**Recommendation:** Change the shebang on both scripts to `#!/usr/bin/env bash` for consistency with the rest of the suite.

### SH-MINOR-02: `mark_as_read()` read-modify-write on inbox file is not atomic

**File:** `scripts/amp-helper.sh`, `mark_as_read()` function  
**Description:** The function reads the message JSON, adds `"status": "read"` via `jq`, and writes back to the same file using `> "$inbox_file"`. This is a destructive in-place overwrite without an intermediate temp file + `mv`. If the process is killed or interrupted between the truncation of the file (`>` opens for write and truncates) and the completion of `jq` output, the message file is left empty.  
**Impact:** Message data loss on interruption. Low probability in practice but possible on a loaded system.  
**Recommendation:** Write to a temp file first, then `mv` atomically: `tmp=$(mktemp); jq '.local.status = "read"' "$inbox_file" > "$tmp" && mv "$tmp" "$inbox_file"`.

### SH-MINOR-03: `aid-token.sh` `save_cache()` embeds `$AUTH_URL` directly in `jq` expression — potential injection if URL contains single quotes

**File:** `scripts/aid-token.sh`, line 177  
**Description:** The function constructs: `jq --arg ea "$expires_at" '. + {expires_at: ($ea | tonumber), auth_server: "'"$AUTH_URL"'"}' > "$cache_file"`. The `$AUTH_URL` is interpolated directly into the jq filter string using shell string concatenation rather than being passed as a `--arg`. If `$AUTH_URL` contains a single quote (unlikely for a well-formed URL but possible with exotic server configurations), the jq filter string breaks.  
**Impact:** jq parse error causing the cache file not to be written. Functionally recoverable (next invocation re-fetches the token) but indicative of unsafe string interpolation practice.  
**Recommendation:** Pass `AUTH_URL` as a `--arg` parameter: `jq --arg ea "$expires_at" --arg au "$AUTH_URL" '. + {expires_at: ($ea | tonumber), auth_server: $au}'`

### SH-MINOR-04: `aid-token.sh` cross-platform date arithmetic uses BSD-specific `-v+6m` without reliable fallback

**File:** `scripts/aid-token.sh`, line 226  
**Description:** The `expires_at` field uses `date -u -v+6m +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '+6 months' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u +%Y-%m-%dT%H:%M:%SZ`. The final fallback (`date -u`) produces the current time, meaning if both BSD and GNU date variants fail, `expires_at` equals `issued_at`. An identity where `expires_at == issued_at` is immediately expired.  
**Impact:** On systems where neither date variant supports the date arithmetic (rare but possible on minimal Docker images), the signed identity will be rejected by the auth server as immediately expired.  
**Recommendation:** Use a portable arithmetic approach: `expires_at=$(date -u -d "@$(( $(date +%s) + 15552000 ))" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -r $(( $(date +%s) + 15552000 )) +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || ...)`. Or compute the epoch arithmetic in shell and format with `printf`.
