---
scenario: SCEN-015 AMP End-to-End Messaging
based_on_report: reports/scenarios-runner/SCEN-015_2026-04-30T08-39-07Z.report.md
batch_id: scen015-2026-04-30
authored_at: 2026-04-30T08:55:00Z
proposals_total: 8
priority_breakdown: {P0: 1, P1: 3, P2: 3, P3: 1}
---

# 11th-HOUR Proposals — SCEN-015 AMP End-to-End Messaging

After running SCEN-015 to completion (PASS), this report proposes
8 concrete improvements. The scenario verified that the core AMP
messaging path is sound, so the proposals focus on developer ergonomics,
documentation, audit trail, and authoring quality. **No proposal here
should be auto-implemented** — they are queued for user approval per
Rule 13 Phase 2.

---

## P0 — Highest priority

### P0-PROP-001: Add hard-delete tombstone to Cemetery (6th confirmation of pattern)

- [ ] **Approve**
- **Source:** SCEN-015 ISSUE-002 (consolidation of SCEN-009/10/11/12/13 P1)
- **Problem:** When the user clicks "Delete Forever" with "Also delete agent folder" checked, **NO** cemetery entry is created. The agent vanishes from registry, the workdir is gone, the AMP UUID dir is gone, the AMP `.index.json` entry is gone. There is no audit trail. Forensics is impossible — only `git log` of `~/.aimaestro/agents/registry.json` reveals the deletion (and that file is gitignored).
- **Root cause:** `lib/agent-registry.ts::deleteAgent` writes a backup to `~/.aimaestro/agents/cemetery/<uuid>/` ONLY when `alsoDeleteFolder=false` (soft-delete branch). Hard-delete skips the cemetery branch entirely.
- **Proposed fix:** Always write a minimal tombstone (no folder backup, just metadata) to cemetery on hard-delete. Schema:
  ```json
  {
    "id": "<uuid>",
    "name": "<name>",
    "tombstone": true,
    "deletedAt": "<iso>",
    "alsoDeletedFolder": true,
    "ampHomeRemoved": true,
    "deletedBy": "<userId or 'manager-aid'>",
    "reason": "user requested hard delete via dashboard"
  }
  ```
  - File: `lib/agent-registry.ts` lines ~770-820 (deleteAgent function, before the rmSync call on the workdir).
  - Cemetery UI (`SettingsPage.tsx` Cemetery tab) needs a tombstone-vs-archive distinction (e.g. tombstones get a "tombstone" badge instead of a "Revive" button).
  - The `Purge` button on tombstones does the same thing as today's purge (just removes the metadata file).
- **Verification command:**
  ```bash
  # Create + hard-delete an agent via UI
  # Then:
  ls ~/.aimaestro/agents/cemetery/<uuid>/
  # Expected: tombstone.json present, no AMP backup, no workdir backup
  ```
- **Estimated risk:** LOW — no behavior change for soft-delete; new write is to an existing directory pattern.
- **Dependencies:** None.

---

## P1 — High priority

### P1-PROP-001: AMP CLI should accept `--name <agent-name>` flag

- [ ] **Approve**
- **Source:** SCEN-015 ISSUE-001
- **Problem:** AMP CLI requires `--id <UUID>` when multiple agents are registered (the steady state). UUIDs are non-memorizable; humans want to type `--name scen015-alice`. Currently the only friendly option is to set `CLAUDE_AGENT_NAME` env, which has the same surface as `--name` but is invisible.
- **Root cause:** `amp-helper.sh` lines 125-160 supports `CLAUDE_AGENT_NAME` env (priority 3) but the per-script argv parsers (`amp-send.sh`, `amp-inbox.sh`, `amp-read.sh`, `amp-reply.sh`, `amp-download.sh`, `amp-delete.sh`) only define `--id` and `--help`. There's no equivalent argv flag for name.
- **Proposed fix:** Add `--name <agent-name>` flag to all 7 AMP CLI scripts. Implementation: in each script's pre-source argv loop, if `--name foo` is passed, set `CLAUDE_AGENT_NAME=foo` before sourcing `amp-helper.sh`. Existing priority-3 logic in helper takes over.
  - Files: `~/.local/bin/amp-{send,inbox,read,reply,download,delete,init}.sh`. Source repos: `Emasoft/ai-maestro/scripts/amp-*.sh`.
  - Help text update: each script's `--help` block.
- **Verification command:**
  ```bash
  amp-inbox.sh --name scen015-alice
  # Should resolve to ~/.agent-messaging/agents/<aliceId>/ via index lookup
  ```
- **Estimated risk:** LOW — additive change, no breaking semantics.
- **Dependencies:** None.

### P1-PROP-002: SCEN-015 wizard plugin step needs N/A or "no plugin" branch documented

- [ ] **Approve**
- **Source:** SCEN-015 S008 — the scenario said `Step 5: role-plugin none` but R9.13 mandates `ai-maestro-autonomous-agent` for AUTONOMOUS title. The runner had to deviate from the scenario text and pick the plugin.
- **Problem:** The phrase "role-plugin none" is ambiguous in the post-R9.13 wizard. AUTONOMOUS agents always get the autonomous-agent plugin. For non-AUTONOMOUS, "no plugin" really means cancel-and-skip.
- **Proposed fix:**
  - Update SCEN-015 S008 to explicitly say "Step 6: choose `ai-maestro-autonomous-agent` (auto-selected by R9.13 for AUTONOMOUS)".
  - Add a frontmatter field `wizard_plugin_choice: ai-maestro-autonomous-agent` so future scenarios are explicit.
- **Verification command:**
  ```bash
  grep -A1 'role-plugin none' tests/scenarios/SCEN-*.scen.md
  # Should return zero or only well-formed AUTONOMOUS plugin choices
  ```
- **Estimated risk:** ZERO (doc-only).
- **Dependencies:** None.

### P1-PROP-003: scenario-setup.sh should reject rewipe-list entries that include registry.json or teams.json

- [ ] **Approve**
- **Source:** SCEN-015 AUTHORING-BUG-006 (and SCEN-013 prior memory)
- **Problem:** When a scenario writes `registry.json` and `teams.json` into rewipe-list, the post-test STATE-WIPE restore can resurrect orphan entries (agent that was test-created BUT not properly UI-deleted). Even on PASS this is unnecessary because UI cleanup already removed them.
- **Proposed fix:** Add a setup-time check to `tests/scenarios/scripts/scenario-setup.sh` that warns (not fails — backward compatible) when rewipe-list contains either registry.json or teams.json:
  ```bash
  if grep -qE 'registry\.json|teams\.json' <<<"$REWIPE_LIST"; then
    echo "WARN: scenario rewipe-list contains registry.json or teams.json — these are typically cleaned via the UI Delete cascade. Including them here can resurrect orphans on partial runs. Consider removing them and relying on UI cleanup. This warning is advisory, not fatal."
  fi
  ```
  - File: `tests/scenarios/scripts/scenario-setup.sh`.
  - Pair with one-time grep across `tests/scenarios/SCEN-*.scen.md` to find all scenarios with this issue and edit them in a separate PR.
- **Verification command:**
  ```bash
  bash tests/scenarios/scripts/scenario-setup.sh 015 2>&1 | grep WARN
  # After edit removing registry.json/teams.json, no WARN
  ```
- **Estimated risk:** LOW — advisory warning only.
- **Dependencies:** None.

---

## P2 — Medium priority

### P2-PROP-001: Document AMP_DIR vs --id vs CLAUDE_AGENT_ID resolution order

- [ ] **Approve**
- **Source:** SCEN-015 AUTHORING-BUG-002, ISSUE-001
- **Problem:** The scenario runner spent ~5 min figuring out that `AMP_DIR=path/to/name` doesn't work for UUID-keyed dirs because the helper's resolution order is `AMP_DIR → CLAUDE_AGENT_ID → CLAUDE_AGENT_NAME → fallback`. The doc that explains this lives only in the `amp-helper.sh` comment block (lines 89-99) — not in CLAUDE.md, not in skill files, not in scenario authoring docs.
- **Proposed fix:** Add a short `AMP CLI Authentication & Identity` section to CLAUDE.md right after the AMP overview. Cover:
  - The AMP_DIR / --id / CLAUDE_AGENT_ID / CLAUDE_AGENT_NAME priority ladder.
  - The UUID-keyed directory layout + `.index.json` mapping.
  - Why AMP_DIR=<name-path> fails post-2026-03 migration.
  - Recommendation: prefer `--id <UUID>` for scripted use; prefer `--name` (after P1-PROP-001) for human use.
- **Verification command:** `grep -A20 'AMP CLI Authentication' CLAUDE.md`.
- **Estimated risk:** ZERO (doc).
- **Dependencies:** Optionally references P1-PROP-001 if approved.

### P2-PROP-002: Improve subagent-write-guard hook error message

- [ ] **Approve**
- **Source:** SCEN-015 ISSUE-005
- **Problem:** When a Bash command references both an allowed path (project root) and a forbidden path (e.g. /dev/urandom or `~/tmp/`), the hook reports the project root as forbidden — confusing the user/runner into thinking the project tree is blocked when actually a different path triggered the rule.
- **Proposed fix:** Edit `.claude/scripts/subagent-write-guard.sh` to:
  - Always report the EXACT triggering path in the error message.
  - Format: `BLOCKED: write op on '/dev/urandom' (matches forbidden-roots pattern X)`.
  - Don't mention any allowed paths in the BLOCKED message.
- **Verification command:**
  ```bash
  echo "head -c 1024 /dev/urandom > /tmp/test.bin" | bash
  # Hook should report /dev/urandom, not the project root
  ```
- **Estimated risk:** LOW — error-message-only change.
- **Dependencies:** None.

### P2-PROP-003: AMP CLI should produce a clearer registration-vs-local-delivery message

- [ ] **Approve**
- **Source:** SCEN-015 ISSUE-003
- **Problem:** First send for any agent prints `No AMP registration found. Auto-registering...` which sounds like a network operation just happened. For local addresses (`@default.aimaestro.local`), no network call is made — the message goes straight to filesystem. Misleading UX.
- **Proposed fix:** In `amp-send.sh` (and amp-reply, amp-init), branch the message by recipient address scope:
  - Local (`@default.aimaestro.local` or unspecified): `Using local filesystem delivery (no external provider needed).`
  - External (`@<other>.local` or remote): `No AMP registration found. Registering with provider...`
- **Verification command:**
  ```bash
  amp-send.sh --id <id> alice "Test" "Body"
  # Should NOT say "No AMP registration found" if alice is local
  ```
- **Estimated risk:** LOW — text-only.
- **Dependencies:** None.

---

## P3 — Low priority

### P3-PROP-001: Add SCEN-015b for cross-host AMP messaging (Tailscale mesh)

- [ ] **Approve**
- **Source:** SCEN-015 frontmatter `interhosts: false`
- **Problem:** SCEN-015 only verifies same-host AMP delivery. The `/api/v1/route` server-relay path (which IS used cross-host) is untested. P004 host-guarantor fallback path is also untested.
- **Proposed fix:** Author a new scenario `SCEN-015b_amp-cross-host-messaging.scen.md` with `interhosts: true` that:
  - Creates Alice on host A and Bob on host B (both joined via Tailscale).
  - Verifies route via `/api/v1/route` (real HTTP, not filesystem).
  - Tests the host-guarantor fallback by intentionally making Alice's signature invalid for one round.
  - Verifies cross-host attachment delivery.
- **Verification command:** Run the new scenario via `/run-scenario-test 15b`.
- **Estimated risk:** ZERO (new scenario, not modifying existing code).
- **Dependencies:** Two-host setup with Tailscale (requires user to provide a second host or mock one).

---

## Implementation phase notes

These proposals are queued for **Phase 2 user review**. The user marks
`[x]` against approved proposals, saves this file, then runs:

```bash
/run-scenarios-batch --improve scen015-2026-04-30
```

That triggers the `scenario-improvement-implementer` agent for each
approved proposal in worktree-isolated mode. The Phase 1 codebase
(this run) committed no application changes — only the scenario file
itself was edited per Rule 4 — so Phase 3 starts from a known-clean
base.

## Cross-references

- SCEN-013 prior P1-PROP-002 (cemetery tombstone) is the same as P0-PROP-001 here. **Consolidate** into a single TRDD before Phase 3.
- SCEN-013 prior P0-PROP-001 (rewipe-list audit across all scenarios) is the same as P1-PROP-003 here. **Consolidate**.
- Memory entry for SCEN-013 already documents both. Update on next memory rotation.
