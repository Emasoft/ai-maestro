---
scenario: SCEN-022_manager-autonomous-config-ops
run_id: 20260422T032629Z
report: reports/scenarios-runner/SCEN-022_2026-04-22T03-26-44Z.report.md
generated_at: 2026-04-22T04:00:00Z
proposals_total: 8
p0: 2
p1: 3
p2: 2
p3: 1
---

# SCEN-022 11th-HOUR proposals

## P0-PROP-001: Fix yq backtick parse failure in `scripts/scenario-setup.sh`

**Problem.** SCEN-022's setup ran to `SETUP_OK` but produced an EMPTY `MANIFEST.sha256` — meaning the subsequent `cleanup-SCEN-022.sh` restore would have had NOTHING to restore. The same silent-failure was documented in SCEN-019's MEMORY.md four days ago and is still unfixed. Multiple scenarios authored since (SCEN-019, SCEN-021, SCEN-022) contain backticks in prose-style frontmatter fields that blow up yq.

**Root cause.** `tests/scenarios/scripts/scenario-setup.sh:28-30`:

```bash
REWIPE=$(echo "$FM"  | yq e '.["rewipe-list"][]?  // ""' - 2>/dev/null || true)
GITFIX=$(echo "$FM"  | yq e '.["git-fixtures"][]? // ""' - 2>/dev/null || true)
FOLDFIX=$(echo "$FM" | yq e '.["dir-fixtures"][]? // ""' - 2>/dev/null || true)
```

Every line swallows yq failures with `2>/dev/null || true`. When yq errors on `yaml: line 58: found character that cannot start any token` (the backticks in line 59 of SCEN-022 `prerequisites` — yq reads ALL frontmatter keys, not just the one you ask for), the variable becomes empty and the setup silently backs up NOTHING.

**Fix.** Remove the error-swallowing AND validate each parse:

```bash
parse_list() {
  local key="$1"
  local out
  if ! out=$(echo "$FM" | yq e ".[\"$key\"][]? // \"\"" - 2>&1); then
    echo "SETUP_FAIL yq parse failure for '$key': $out" >&2
    echo "SETUP_FAIL check frontmatter for unescaped backticks, colons, or tabs" >&2
    exit 1
  fi
  echo "$out"
}
REWIPE=$(parse_list "rewipe-list")
GITFIX=$(parse_list "git-fixtures")
FOLDFIX=$(parse_list "dir-fixtures")
```

Then as a belt-and-braces, validate after the backup loop:

```bash
# Require at least 1 file backed up if REWIPE is non-empty
rewipe_count=$(grep -c . <<<"$REWIPE" || true)
manifest_count=$(wc -l < "$MANIFEST" || echo 0)
if [ "$rewipe_count" -gt 0 ] && [ "$manifest_count" -eq 0 ]; then
  echo "SETUP_FAIL rewipe-list has $rewipe_count entries but MANIFEST is empty — parse failed silently" >&2
  exit 1
fi
```

**Files.** `tests/scenarios/scripts/scenario-setup.sh:28-30`. ~20 lines changed.

**Verification.** Re-run `bash tests/scenarios/scripts/setup-SCEN-022.sh` and confirm it either (a) completes with a populated MANIFEST.sha256 (if the author cleaned the frontmatter), or (b) aborts with a clear `SETUP_FAIL yq parse failure ...` message pointing to the frontmatter line. Then verify restore works end-to-end: `bash tests/scenarios/scripts/cleanup-SCEN-022.sh` reports `RESTORE_OK SCEN-022 (4 files restored)`.

**Priority rationale.** This is a P0 because:
1. The 4-day-old bug affects EVERY scenario with prose-style frontmatter.
2. It silently defeats Rule 3 STATE-WIPE — a destructive scenario could CORRUPT user state if it blew up mid-run with no backup to restore from.
3. Fix is ~20 lines; no architectural changes.

---

## P0-PROP-002: Sanitize all scenario frontmatter of raw backticks

**Problem.** Even after P0-PROP-001 makes setup fail-fast, 3+ existing scenarios (SCEN-019, SCEN-021, SCEN-022) have unquoted backticks in `prerequisites` list items that would still break setup. Authoring checklist needs enforcement.

**Root cause.** Scenario authors naturally write Markdown-style prose in prerequisite strings without remembering YAML flow-scalar quoting rules.

**Fix.**

1. One-time cleanup: rewrite affected prerequisite items to avoid backticks, e.g.
   - SCEN-022 line 59: `- "aimaestro-agent.sh installed at ~/.local/bin/"`  (quoted, backticks removed)
   - OR use block scalar style: `prerequisites: |` followed by each item as a line.

2. Add a YAML-lint pre-commit hook for `tests/scenarios/SCEN-*.scen.md` that parses the frontmatter with `yq` and fails on any parse error. This prevents re-introduction:

```bash
# .githooks/pre-commit:
for f in $(git diff --cached --name-only --diff-filter=ACM | grep 'tests/scenarios/SCEN-.*\.scen\.md$'); do
  awk '/^---$/{c++; if(c==2) exit; next} c==1' "$f" | yq e . - >/dev/null 2>&1 || {
    echo "ERROR: frontmatter parse failed for $f — likely unescaped backticks or colons" >&2
    exit 1
  }
done
```

**Files.** `tests/scenarios/SCEN-019_*.scen.md`, `tests/scenarios/SCEN-021_*.scen.md`, `tests/scenarios/SCEN-022_*.scen.md` prereq sections, plus new `.githooks/pre-commit` line.

**Verification.** `yq e . <frontmatter>` exits 0 for every scenario file.

**Priority rationale.** P0 because it keeps the fix for P0-PROP-001 honest — otherwise setup will fail-fast for the right reason but still block scenarios until authors go back and fix frontmatter.

---

## P1-PROP-003: Register a user@<host> AMP identity during first-run setup

**Problem.** MANAGER agents cannot deliver AMP messages to the user. The scenario S010 assumes the user has an inbox reachable via AMP; in reality there is no AMP identity for the user, so every `amp-send.sh default` call fails with `Cannot deliver message to '[REDACTED-BY-SECRET-SHIELD. Type: email. ID: abb390c7-5c8f-4e30-8903-1e893d72b329]'`. MANAGER fell back to sending to itself during this run — a silent workaround that leaves the user with no report notification.

**Root cause.** `install-messaging.sh` registers every agent that runs it with a per-agent AID, but never creates a `user@<host>.aimaestro.local` identity. `amp-send.sh` resolves recipient names against the local AMP registry, so "default" / "user" / "emasoft" all 404.

**Fix.**

**Option A (minimal):** add a reserved AMP address `user@<host>` during first-run AI Maestro setup (the same flow that creates governance.json). Store its private key in `~/.aimaestro/host-keys/user.pem`. When ANY agent sends `amp-send.sh user "..."`, the message lands in a new UI inbox at `/messages?tab=user-inbox`.

**Option B (better UX):** add a `amp-send-to-user` convenience wrapper that calls `POST /api/messages/user` (a new endpoint) which writes the message to a user-scoped inbox that shows up in the existing `MessageCenter` component. No AMP involvement — just an HTTP POST. Agent authentication via `$AID_AUTH` is already sufficient for "did the agent really want to send this".

Recommended: Option B. It sidesteps AMP's "everyone must have an Ed25519 keypair" assumption, keeps the user out of the agent network, and integrates with the existing MessageCenter.

**Files.** New `scripts/amp-send-to-user.sh`. New `app/api/messages/user/route.ts`. Update skill `agent-messaging` to document the new command. Update scenario SCEN-022 S010 to call `amp-send-to-user.sh` instead of `amp-send.sh default`.

**Verification.** Manual: MANAGER runs `amp-send-to-user.sh "subject" "body"` → message appears in dashboard MessageCenter.

**Priority rationale.** P1 — breaks a fundamental plugin-abstraction-layer promise (agents can report to user) but there's a working workaround (AMP-to-self) and this is UX-improvement territory rather than data-loss territory.

---

## P1-PROP-004: `aimaestro-agent.sh delete` gives clearer error message for agents

**Problem.** When an agent (with valid AID_AUTH but no sudo token) runs `aimaestro-agent.sh delete …`, the CLI returns:

```
Error: sudo_required
```

This is cryptic. The agent's root-cause analysis (visible in the terminal during S011) spent 90 seconds figuring out: "oh, agents can't earn sudo tokens, this is Rule 12 by design, I need to ask the user." Every future agent will repeat that 90-second detective-work.

**Root cause.** `scripts/agent-commands.sh:delete` forwards the raw 403 body from the API.

**Fix.** Intercept `sudo_required` in `agent-helper.sh` post-request handler:

```bash
# scripts/agent-helper.sh
if [ "$http_code" = "403" ] && echo "$body" | grep -q '"error":"sudo_required"'; then
  cat >&2 <<'EOF'
Error: DELETE requires user-driven sudo (Rule 12).

Agents cannot earn sudo tokens — only the human user can, via the governance
password modal in the dashboard UI. To complete this operation:

  1. Ask the user to delete the agent via:
     Dashboard → click agent → Profile → Advanced → Danger Zone → Delete Agent
  2. The user will be prompted for the governance password.

Optional: send a message to the user explaining why (e.g. via AMP).
EOF
  exit 10   # new exit code for "user action required"
fi
```

Also document "exit codes" in `aimaestro-agent.sh --help`:
- 0 = success
- 1 = generic error
- 10 = user action required (sudo-gated)
- 28 = timeout

**Files.** `scripts/agent-helper.sh`, `scripts/aimaestro-agent.sh` (help text), `.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.2/skills/ai-maestro-agents-management/SKILL.md` (add the exit-code reference).

**Verification.** Run `aimaestro-agent.sh delete <any-agent> --confirm` inside an agent terminal with only `$AID_AUTH` set — expect the new message + exit code 10.

**Priority rationale.** P1 — developer-experience and agent-training improvement. Doesn't change functionality but saves orchestrators context tokens and user confusion.

---

## P1-PROP-005: `aimaestro-agent.sh` needs a `--delete-folder` flag + pass `?deleteFolder=true`

**Problem.** During S011, MANAGER discovered that the CLI:
1. Documents `--keep-folder` (opt-out) but has no `--delete-folder` (opt-in) for symmetry.
2. In `agent-commands.sh:604`, the curl DELETE call omits `?deleteFolder=true` entirely. Default is `false`. So even if the CLI DELETE *succeeded*, the agent folder would survive.

This means the CLI's folder-delete behavior does NOT match what the scenario requested (and what the UI Delete dialog does when "Also delete agent folder" is checked).

**Root cause.** Scripts/agent-commands.sh was written before `alsoDeleteFolder` existed as a server param. Never updated.

**Fix.** In `scripts/agent-commands.sh`:

```bash
cmd_delete() {
  local agent="$1"; shift
  local confirm=""
  local delete_folder="false"   # match API default
  local keep_data=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --confirm) confirm=1 ;;
      --delete-folder) delete_folder="true" ;;
      --keep-folder) delete_folder="false" ;;   # explicit opposite
      --keep-data) keep_data="?keepData=true" ;;
      *) echo "unknown flag $1" >&2; exit 1 ;;
    esac
    shift
  done
  [ -n "$confirm" ] || { echo "Refusing to delete without --confirm" >&2; exit 1; }
  local agent_id=$(_resolve_agent_id "$agent")
  _build_auth_args
  curl -X DELETE "${AUTH_ARGS[@]}" \
    "${api_base}/api/agents/${agent_id}?deleteFolder=${delete_folder}${keep_data}" \
    ...
}
```

Update the help text to document both `--delete-folder` and `--keep-folder`.

**Files.** `scripts/agent-commands.sh`, `scripts/aimaestro-agent.sh` (help output).

**Verification.** `aimaestro-agent.sh delete <agent> --confirm --delete-folder` against a sudo-armed token → folder gone on disk.

**Priority rationale.** P1 — bug fix. Once Rule 12 is worked around (P1-PROP-004 or explicit sudo-token plumbing), the CLI is still broken at the folder-delete level.

---

## P2-PROP-006: Remove cemetery-purge steps from SCEN-022 (S014, S014c)

**Problem.** Steps S014 and S014c assume hard-delete creates cemetery entries; empirically, `alsoDeleteFolder=true` SKIPS cemetery. Reconfirmed across SCEN-016, SCEN-017, SCEN-022. Steps have nothing to purge and are confusing.

**Root cause.** Scenario authored before memory of "hard delete skips cemetery" was written down. Runner spent time hunting for entries that don't exist.

**Fix.** Edit `tests/scenarios/SCEN-022_manager-autonomous-config-ops.scen.md`:

- Replace S014 with: "Verify NO new cemetery entry was created by S013 (hard-delete-with-folder skips cemetery by design)."
- Replace S014c with: "Verify NO new cemetery entry was created by S014b."

Also add a Note block before Phase 6:

> **Note on cemetery:** Hard-delete with "Also delete agent folder" checked SKIPS cemetery. The scenario does NOT create cemetery entries. If this changes in a future release, update these steps accordingly.

**Files.** `tests/scenarios/SCEN-022_manager-autonomous-config-ops.scen.md` §Phase 6.

**Verification.** Re-run the scenario; S014/S014c become quick verify-no-cemetery-entry steps instead of purge steps.

**Priority rationale.** P2 — clean-up / authoring accuracy. Doesn't break the scenario; just removes dead steps.

---

## P2-PROP-007: SAFE-SETUP wrapper should restart tmux if manager test agent was hibernated

**Problem.** The scenario's S003 says "Wake the test MANAGER if hibernated." In my run, the Wizard auto-launched a fresh tmux session so S003 was a no-op. But on a reused test MANAGER (if a future scenario reused the same agent name), S003 would need to explicitly wake. The helper `aim_navigate_agent` only clicks the sidebar card; it doesn't invoke the Wake button.

**Root cause.** `aim-helpers.sh` has no `aim_wake_agent` helper. Scenarios that need to wake a hibernated agent must hand-code the Wake click.

**Fix.** Add to `aim-helpers.sh`:

```bash
aim_wake_agent() {
  local name="${1:?aim_wake_agent: missing agent_name}"
  dev-browser --browser "${AIM_BROWSER}" --headless --timeout 60 <<EOF
const page = await browser.getPage("dashboard");
// Ensure agent selected
const selected = await page.evaluate((agentName) => {
  const sidebar = document.querySelector('aside');
  // ... click logic from aim_navigate_agent ...
}, "${name}");
// Look for Wake button in header/profile
const clicked = await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('button'));
  const wake = btns.find(b => (b.textContent || '').trim() === 'Wake' || (b.getAttribute('aria-label')||'').includes('Wake'));
  if (!wake) return { err: 'not hibernated or no Wake button' };
  wake.click();
  return { clicked: true };
});
// Wait for tmux to come up
await new Promise(r => setTimeout(r, 10000));
console.log(JSON.stringify({ ok: true, ...clicked }));
EOF
}
```

**Files.** `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`.

**Verification.** Write a tiny test that hibernates an agent (via tmux kill-session on the scen022 session) then calls `aim_wake_agent scen022-test` — expect a fresh tmux session within 15s.

**Priority rationale.** P2 — missing helper function; not blocking the current scenario but will save every future scenario a bespoke implementation.

---

## P3-PROP-008: teams.json `updatedAt` timestamps change on MANAGER lifecycle — consider last-content-change-only

**Problem.** On MANAGER demotion (S014a), `services/element-management-service.ts` re-writes `teams.json` just to update `updatedAt` timestamps on every team, even though the team data itself is unchanged (those teams had no MANAGER — they just get their "blocked: false" re-evaluated and re-serialized). This caused SCEN-022 STATE-WIPE verification to show drift in teams.json despite no semantic change.

**Root cause.** `teamRegistry.write()` probably uses a naive "always update updatedAt on any write" pattern. When blocking cascade re-evaluates every team, every team gets a new timestamp.

**Fix.** Only update `updatedAt` when the serialized content (minus `updatedAt`) differs from the previous value. Pseudo-TypeScript:

```ts
function writeTeam(team: Team) {
  const prev = readTeam(team.id);
  const { updatedAt: _pa, ...prevContent } = prev ?? {};
  const { updatedAt: _cb, ...newContent } = team;
  if (JSON.stringify(prevContent) !== JSON.stringify(newContent)) {
    team.updatedAt = new Date().toISOString();
  } else {
    team.updatedAt = prev.updatedAt;  // preserve
  }
  return persist(team);
}
```

**Files.** `lib/team-registry.ts` (the write / update functions).

**Verification.** Delete a MANAGER when teams already have `blocked: false` → `teams.json` unchanged. Conversely, create a MANAGER when teams were blocked → `updatedAt` bumps because `blocked` flipped.

**Priority rationale.** P3 — tiny polish. Not a bug per se; just noise that makes STATE-WIPE verification occasionally nontrivial.

---

## Summary of priorities

| Priority | Count | Theme |
|----------|-------|-------|
| P0 | 2 | Setup-infrastructure reliability (yq parse + frontmatter sanitization) |
| P1 | 3 | User-agent messaging bridge + CLI clarity/correctness |
| P2 | 2 | Scenario authoring fixes + missing helper |
| P3 | 1 | State-drift noise |

The P0 pair is the most impactful fix: a broken setup with `SETUP_OK=true` masquerade has been sitting for 4 days across 3+ scenarios and could cause actual data loss if paired with a destructive scenario that crashes after setup but before cleanup. Everything else is UX/polish.
