# SCEN-015 AMP End-to-End Messaging — Proposed Improvements

**Scenario run:** SCEN-015 AMP End-to-End Messaging, 2026-04-21T10:35:10Z run
**Source report:** `reports/scenarios-runner/SCEN-015_2026-04-21T10-36-40Z.report.md`
**Branch:** `feature/team-governance` (HEAD `6dc01687` → `c603d077` after 1 fix commit)
**Verdict:** PASS after 1 P0 bug fix

This document proposes improvements discovered during the SCEN-015 run. BUG-001 is already FIXED in commit `c603d077`. Everything else below is an open proposal awaiting user approval before implementation (Phase 2 of the two-phase protocol in Rule 13).

Priority legend:
- **P0** — Blocks a scenario from passing, represents active incorrect behavior in production, or is a security issue.
- **P1** — High-impact correctness / UX issue; no immediate breakage but high risk.
- **P2** — Moderate-impact; code quality / maintainability / design cleanup.
- **P3** — Nice-to-have; test infrastructure, ergonomics, observability.

---

## P0-FIXED-001: AMP filesystem-delivery loses attachment blobs (FIXED in `c603d077`)

**Status:** FIXED in-place on `feature/team-governance` branch as Rule 4 FIX-AS-YOU-GO. Listed here for audit completeness.

**Problem:** When AMP delivers a message with attachments via local filesystem (no provider API / no auto-registration), `scripts/amp-send.sh` only copied the attachment blob into the SENDER's `attachments/<att_id>/` directory. The recipient's `amp-download` then failed with `Error: No download URL or API credentials available` because `download_attachment()` in `scripts/amp-helper.sh:1760-1820` looks for local blobs only under the CALLER's `$AMP_ATTACHMENTS_DIR`.

**Root cause:** Both local filesystem delivery branches in `scripts/amp-send.sh` (lines 470-522 "LOCAL_PROVIDER_REG" branch and lines 652-716 "auto-registration failed" branch) wrote the message envelope to the recipient's inbox but never mirrored the attachment blob into the recipient's attachments directory.

**Fix applied:** After writing the envelope, iterate `ATTACHMENTS_JSON` and `cp` each blob from sender's `attachments/<att_id>/` to recipient's `attachments/<att_id>/`. Preserves envelope `.id` and `.digest` unchanged so integrity verification works exactly the same way as an API-delivered attachment. Both code paths patched in one commit.

**Files:**
- `scripts/amp-send.sh` (+50 -0)
- Deployed to `~/.local/bin/amp-send.sh` (install-messaging.sh pattern)

**Verified:** SCEN-015 run 20260421T103510Z — 1024-byte random binary sent via `amp-send --attach`, downloaded via `amp-download --all`, SHA-256 checksum match byte-for-byte.

**Derived task:** The author of `amp-send.sh` should audit other `amp-*` scripts (`amp-reply.sh`, `amp-forward.sh` if present) for the same pattern. Any path that writes a message to a recipient's inbox with attachments MUST also mirror the attachment blobs.

---

## P1-PROP-001: AMP has no working agent-to-server auth, making the documented API-verification path impossible

**Problem:** SCEN-015 step S013 as authored says "verify Bob's inbox via API" with `curl /api/v1/messages/pending -H "Authorization: Bearer $apiKey"` where `apiKey` is read from `~/.agent-messaging/agents/<bob>/config.json`. This is impossible today:

1. Filesystem-delivery-only agents (which is every agent created by the wizard in local mode) NEVER call `amp-init.sh --auto` → provider, so `config.json` has NO `apiKey` field.
2. Even for registered agents, the current scheme uses Ed25519-signed envelopes, not Bearer tokens, on `/api/v1/messages/pending`.
3. The "apiKey Bearer auth" idea is a leftover from a pre-2026-03 provider design.

**Root cause:** Two independent issues:

1. `amp-register.sh` is not called automatically when a wizard creates a Claude-Code AUTONOMOUS agent. There's no bridge between "AI Maestro CreateAgent G12 initializes AMP identity" and "that AMP identity is registered with the provider for API-level routing".
2. No Ed25519-signed session-token exchange endpoint exists on the provider, so even if an agent has keys, there's no short-lived session token they can trade them for.

**Impact:**
- Scenarios can't verify AMP state via API without first doing a manual `amp-register.sh` step (which SCEN-015 doesn't include).
- Human operators debugging AMP can't write a one-liner to check a given agent's inbox from outside the agent session.
- AMP CLI scripts that COULD use the API (like `amp-fetch.sh`) fall through to "No AMP registration found" paths.

**Proposed fix:** Add a server-side Ed25519 challenge-response endpoint and a CLI helper:

1. **Server:** `POST /api/v1/auth/challenge` issues a 32-byte random challenge and a 60-second TTL. Agent signs the challenge with its private key, posts to `POST /api/v1/auth/verify` with `{challenge, signature, fingerprint}`. Server verifies against the registered public key and returns a short-lived Bearer token.
2. **CLI:** New `amp-auth.sh` helper that encapsulates the above flow and caches the resulting Bearer token in-memory (or for a TTL-bounded window in `~/.agent-messaging/agents/<uuid>/.token`).
3. **Integration:** `amp-inbox.sh` / `amp-read.sh` / `amp-download.sh` / `amp-fetch.sh` all try the Bearer path first (via `amp-auth.sh`) and fall back to filesystem if auth fails.

**Verification command:** After the change, SCEN-015 step S013 should execute verbatim without modification and return `{ "pending": [ {envelope, payload, ...} ] }`.

**Priority rationale:** Breaks API-level observability of AMP from outside an agent's session. Not a correctness issue (filesystem delivery still works), but a significant UX gap for operators. Medium effort (~1-2 days).

---

## P1-PROP-002: AMP index leaks stale UUID entries when agents are deleted and re-created with the same name

**Problem:** When a SCEN-015-style scenario creates and deletes `scen015-bob` across multiple runs, the `.agent-messaging/agents/.index.json` file's `scen015-bob` key gets OVERWRITTEN with a new UUID on each creation. But the OLD UUID directory stays on disk with valid `config.json`, keys, attachments, etc. Over time this accumulates.

Concretely in this run:
- Pre-test state included `scen015-bob → a041b4c1-5aea-470c-b41e-f96092b1a949` (from April 14 run).
- Wizard created new `scen015-bob` → UUID `78554327-...`; index overwritten.
- UI delete of new `scen015-bob` removed `78554327-...` dir and index entry.
- The `a041b4c1-...` dir REMAINS on disk, orphaned, never referenced.

**Root cause:**
1. `CreateAgent G12` (the AMP auto-init step) does not detect and purge a prior index entry for the same name with a different UUID.
2. `DeleteAgent` removes only the UUID-keyed dir and the index entry, not prior stale UUID dirs that are no longer pointed to.

**Impact:** Slow disk growth. Each stale UUID dir is ~4KB (keys + config + IDENTITY.md). At scale (e.g. a nightly scenario batch) this accumulates. No correctness failure (routing uses the current index), but operator confusion when they `ls ~/.agent-messaging/agents/` and see many UUIDs with no clear owner.

**Proposed fix:**
1. In CreateAgent G12, before writing the new agent's `config.json`, check if `.index.json` has a prior `<name>` entry with a different UUID. If yes, refuse the CreateAgent with a clear error message AND a "force cleanup" escape hatch. (Refusing is safer than silently overwriting — the operator needs to acknowledge the orphan.)
2. Add an `amp-gc.sh` script that scans `~/.agent-messaging/agents/` for UUID dirs that are NOT referenced in `.index.json` and reports them (with an `--rm` flag to actually remove).

**Verification command:**
```bash
# Before fix: shows orphan directories
comm -23 <(ls ~/.agent-messaging/agents/ | grep -E '^[0-9a-f]{8}-' | sort) \
         <(jq -r '.[]' ~/.agent-messaging/agents/.index.json | sort)

# After fix + amp-gc.sh --rm: empty
```

**Priority rationale:** Correctness is preserved, but operator clarity and long-run disk footprint matter. Medium effort.

---

## P1-PROP-003: AMP `config.json` stores an `apiKey` field for some agents but not others, with no clear invariant

**Problem:** The agents created by wizard via G12 have NO `apiKey` in their config.json. Agents that later run `amp-register.sh --auto` gain an `apiKey`. Scripts that rely on `apiKey` presence (`amp-download.sh`, `amp-fetch.sh`) conditionally branch on `[ -n "$DL_API_KEY" ]` and gracefully fall through — but the expected CONTRACT for each `amp-*` script is unclear to an operator reading the code cold. Some scripts emit "Error: No download URL or API credentials available" when the absence is perfectly normal for local-filesystem agents.

**Root cause:** Semantic overload: `apiKey` is used as BOTH "auth for the cross-host provider API" AND "signal that this agent can fetch attachments via URL". These are different concepts but conflated.

**Proposed fix:** Split the `config.json` schema:
- `config.json.agent.{name, tenant, address, fingerprint, createdAt, id}` — identity (always present).
- `config.json.provider.{domain, maestro_url}` — where the agent thinks the provider lives (always present).
- `config.json.registration.{apiKey, apiUrl, routeUrl, registeredAt}` — optional block, present only if `amp-register.sh` has been called AND succeeded. Missing block = local-filesystem-only.

Update `amp-*.sh` scripts to check `if .registration` before attempting API calls, and emit friendlier messages like "Agent is in local-filesystem-only mode; skipping cross-host API check" when the block is absent.

**Priority rationale:** Better UX, clearer invariants. Makes Rule 5 (TRACK-AND-REPORT) easier because scenarios can assert `.registration` presence/absence deterministically.

---

## P2-PROP-001: Refactor `amp-send.sh` duplicate local-delivery code paths

**Problem:** `scripts/amp-send.sh` has two near-identical local-filesystem-delivery branches (lines 470-522 and 652-716). Both had the same BUG-001 and I had to patch both in BUG-001-FIXED-001. Any future change to local delivery logic (e.g., adding a retry, changing the inbox subdirectory layout, adding signature re-verification on write) must be mirrored across both paths.

**Root cause:** Copy-paste. The second branch was added for "auto-registration failed, fall back to filesystem", but the body is ~95% identical to the first branch.

**Proposed fix:** Extract a shared helper in `scripts/amp-helper.sh`:

```bash
# deliver_local <message_json> <recipient_amp_dir> <attachments_json>
# Writes message envelope to recipient's inbox, mirrors attachment blobs.
# Returns 0 on success; prints the delivery summary to stdout.
deliver_local() {
  local message_json="$1"
  local recipient_amp_dir="$2"
  local attachments_json="$3"
  ...
}
```

Replace both branches in `amp-send.sh` with a single call to this helper. Then add a unit test at `tests/amp-helper.test.sh` that exercises the helper directly (mock recipient dir, assert envelope written, assert attachments mirrored).

**Priority rationale:** Moderate maintenance burden today, but the "two paths that must stay in sync" pattern will inevitably cause a regression. Refactor cost: ~2-3 hours.

---

## P2-PROP-002: Harden CreateAgent G12 against the wizard-vs-legacy-folder race

**Problem:** When SCEN-015 S010 runs (creates `scen015-bob`) while a stale AMP UUID directory from a prior run still exists on disk at `~/.agent-messaging/agents/<some_other_uuid>/` with a valid `config.json` that claims `name: scen015-bob`, the wizard's G12 generates a NEW UUID and writes a FRESH config. But the old directory remains. This is mostly hidden by the `.index.json` pointer updating, but:

1. If an operator does `amp-send.sh --id <old_uuid> ...`, they'll talk to the stale identity.
2. The stale keys are still valid — an attacker who somehow got them could forge messages claiming to be scen015-bob.

**Root cause:** G12 doesn't scan for pre-existing AMP homes when creating a new agent.

**Proposed fix:** In CreateAgent G12 (the AMP-identity-init gate), walk `~/.agent-messaging/agents/` and check if any `config.json` has `.agent.name === newAgentName`. If yes, refuse creation with an error `AMP_IDENTITY_CONFLICT: stale config at <path>` and require the operator to explicitly `amp-delete-identity.sh <uuid>` before retrying.

**Priority rationale:** Security-adjacent. The practical exploit surface is small (requires local disk access), but the principle of "keys outlive the agent" is concerning. Medium effort.

---

## P3-PROP-001: Add `aim_react_click` helper to aim-helpers.sh for destructive buttons

**Problem:** Cleanup step S023 (cemetery Purge) showed that the red "Purge" button does not respond to a bare `btn.click()` — it requires a full `mouseover → mousedown → mouseup → click` mouse event sequence with explicit clientX/clientY. This is a dev-browser automation quirk discovered during cleanup, not a product bug, but it costs real time on every scenario that drives destructive buttons. (SCEN-011, SCEN-012, SCEN-013, SCEN-014 all encountered similar patterns and worked around it locally.)

**Root cause:** React's SyntheticEvent system ignores synthetic clicks on some components that use mousedown/mouseup/click separately (e.g. for distinguishing single-click from drag).

**Proposed fix:** Add a shared helper:

```bash
# Inside scripts/dev-browser-helpers/aim-helpers.sh
aim_react_click() {
  local selector="$1"  # CSS selector or XPath
  # ... emits the full mouse sequence via page.evaluate
}
```

Document in the aim-helpers.sh header that any button with class `bg-red-*` or `text-red-*` should use `aim_react_click` instead of `.click()`.

**Priority rationale:** Infrastructure, not correctness. Low effort (~30 min), reusable across scenarios.

---

## P3-PROP-002: Update SCEN-015 author notes to reflect today's AMP auth model

**Problem:** SCEN-015 step S013 as authored expects "Bearer apiKey" auth on `/api/v1/messages/pending` which is impossible in today's AMP. I adapted S013 to filesystem inspection (which verifies the same information). The scenario .md file should be updated so the next runner doesn't rediscover the same mismatch.

**Proposed fix:** Edit `tests/scenarios/SCEN-015_amp-end-to-end-messaging.scen.md` step S013:

```markdown
#### S013: Verify Bob's inbox via filesystem
- **Action:** `ls -la ~/.agent-messaging/agents/<bob_uuid>/messages/inbox/scen015-alice_default_aimaestro_local/` and read the JSON file
- **Goal:** Filesystem view matches what CLI will show in S014
- **Verify:** Exactly 1 file; envelope.from=[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 0abbcf02-ef8a-44a5-b0a8-0c86c11c7802]; subject="Hello Bob"; signature field present and non-null (Ed25519); metadata.status=unread
- **Note:** The "API-based verification via Bearer apiKey" described in pre-2026-04 AMP design is not implemented today. Once PROP-P1-001 ships, this step will be re-written to use the API path.
```

**Priority rationale:** Scenario hygiene. Low effort. Prevents the next runner from misdiagnosing "scenario expects API but API isn't working" as a fault in the scenario rather than a fault in the spec.

---

## P3-PROP-003: Periodic cleanup of `.next.stale-*` directories in `~/ai-maestro/`

**Problem:** Four `.next.stale-*` directories accumulated at the project root from previous scenario runs (SCEN-009 03:22, SCEN-011 04:36, plus two unnamed 20260420). Each was left behind by a previous scenario's Rule 4 fix workflow that moved the stale Next.js cache aside.

**Root cause:** Scenarios that rebuild under Rule 4 leave `.next.stale-<tag>` behind as a safety snapshot, but there's no janitor to remove old snapshots once the subsequent runs have verified their builds.

**Proposed fix:** The ai-maestro-janitor plugin's audit could include a "remove `.next.stale-*` older than 7 days" step. Or `scenario-setup.sh` could garbage-collect stale dirs at startup (safer since we only touch dirs that match a known pattern).

**Priority rationale:** Disk hygiene. Low effort. Already identified in SCEN-011 run memory as PROP-P3-003 — this is a re-occurrence.

---

## Summary

| Priority | Count |
|----------|------:|
| P0 (already FIXED) | 1 |
| P1 (pending) | 3 |
| P2 (pending) | 2 |
| P3 (pending) | 3 |

**Next action for user:** Review P1-PROP-001, 002, 003 first — these are the highest-leverage AMP improvements. P2-PROP-001 is a code-quality cleanup that pairs well with any future AMP work. P3 items are infrastructure.
