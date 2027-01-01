# Batch 04 — Bug recovery scan

Scanned: 12 commits. Scan date: 2026-05-05.

---

## 83ca6f03 — BUG-FIX — applied: yes

**Title:** fix(scen): align prerequisite docs with R17.17 (ai-maestro-plugin must be LOCAL-only)
**Bug:** SCEN-017 and SCEN-020 prerequisite lines documented "ai-maestro-plugin installed at user scope", directly contradicting R17.17 (plugin MUST be local-scope only). Misleads scenario runners into installing at user scope, which pollutes other projects with hooks.
**Fix:** Changed SCEN-017 prerequisites (lines 57–58) to distinguish marketplace URL registration (user-scope) from plugin install (must be LOCAL scope per R17.17). Changed SCEN-020 prerequisite to say "local scope in each agent's workdir (core, per R17.17 — never user scope)".
**Files:** `tests/scenarios/SCEN-017_r17-ui-disable-protection.scen.md`, `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md`
**Spark task:** ALREADY APPLIED — HEAD already carries correct local-scope prereq language in both files (SCEN-017 line 50–51 has more complete wording than this commit introduced; SCEN-020 line 44 matches the fix). Skip.

---

## 83f29eca — DOCS — applied: yes

**Title:** docs: audit R17 UI surfaces + MANAGER escalation guidance (SCEN-017 P0-003 + SCEN-009 P0-004)
**Files:** `docs_dev/audit-r17-ui-surfaces-2026-04-17.md`, `docs_dev/manager-skill-escalation-guidance-2026-04-17.md`
**Spark task:** ALREADY APPLIED — commit `7b345b3e` on HEAD carries the same subject line and content. Files are confirmed present (git log match). Skip.

---

## 8867f31d — FEATURE — applied: yes

**Title:** feat(jsonl-reader): virtualized ChatTranscript (Phase 3)
**Files:** `components/agent-profile/sessions/ChatTranscript.tsx`
**Spark task:** ALREADY APPLIED — `components/agent-profile/sessions/ChatTranscript.tsx` exists on HEAD; commit `462c9dd3` on HEAD matches the Phase 3 virtualized ChatTranscript work. Skip.

---

## 8a2daee5 — BUG-FIX — applied: yes

**Title:** feat(governance): add G14c role-plugin uninstall on title release
**Bug:** After `DeleteTeam` reverted team agents to AUTONOMOUS via `ChangeTitle`, their `settings.local.json` still carried the old role-plugin (e.g. `ai-maestro-chief-of-staff@ai-maestro-plugins`). `uninstallAllRolePlugins()` in G15 hardcoded `GITHUB_MARKETPLACE_NAME` and silently no-oped for plugins from other marketplaces. AUTONOMOUS agents retained governance-scoped tools they must not have.
**Fix:** Added Gate 14c as symmetric counterpart to G16. G14c reads the agent's `settings.local.json` directly, finds role-plugins incompatible with the new title, and routes each through `ChangePlugin(rolePluginSwap=true)` — giving full gate chain (CLI uninstall + settings safeguard + G11 final-state verification) using the exact `name@marketplace` key from live settings, not a hardcoded guess.
**Files:** `services/element-management-service.ts`
**Spark task:** ALREADY APPLIED — confirmed present at line 2237 of `services/element-management-service.ts` on HEAD (`── GATE 14c: Uninstall role-plugin bound to the OLD title`). Skip.

---

## 8abdaa29 — FEATURE — applied: yes

**Title:** feat(jsonl-reader): add aim-jsonl-reader Rust streaming crate
**Files:** `rust-tools/aim-jsonl-reader/Cargo.toml`, `rust-tools/aim-jsonl-reader/src/` (protocol, index, reader, search, context, main), `rust-tools/aim-jsonl-reader/tests/integration.rs`
**Spark task:** ALREADY APPLIED — `rust-tools/aim-jsonl-reader/Cargo.toml` exists on HEAD; commit `c003168f` on HEAD matches. Skip.

---

## 8c88c33e — BUG-FIX — applied: yes

**Title:** feat(cli): aimaestro-agent.sh delete --delete-folder + sudo_required guidance (PROP #11 #12)
**Bug (1):** When an agent called `aimaestro-agent.sh delete` and the API returned 403 `sudo_required`, the CLI forwarded the raw error string with no explanation — agents wasted ~90s debugging.
**Fix (1):** CLI now intercepts HTTP 403 with `error=sudo_required` and prints a Rule 12 explanation directing the agent to ask the human user to delete via the dashboard.
**Bug (2):** The `--delete-folder` flag was missing; only `--keep-folder` existed. The DELETE curl call omitted `?deleteFolder=…` entirely, making both flags dead. The UI's "Also delete agent folder" checkbox had no CLI equivalent.
**Fix (2):** Added `--delete-folder` flag (opt-in, default false). DELETE URL now carries explicit `?deleteFolder=<bool>` (and `&keepData=true` when set). Help text updated with examples and Rule 12 note.
**Files:** `scripts/agent-commands.sh`
**Spark task:** ALREADY APPLIED — `scripts/agent-commands.sh` lines 541–633 contain both fixes on HEAD (`--delete-folder` flag at line 548, sudo_required guidance at line 632). Skip.

---

## 8c89de61 — BUG-FIX — applied: yes

**Title:** feat(team-wizard): filter COS/Orchestrator picker to AUTONOMOUS, not-in-team (PROP #16)
**Bug:** `TeamCreationWizard.tsx` fetched from `/api/sessions` (a Session-shape endpoint with no governance info) and showed EVERY agent as a picker option for COS and Orchestrator. Users could select a MANAGER, an existing COS of another team, a MEMBER, or a MAINTAINER — each of which would either silently override their title (security bug) or be rejected by ChangeTitle Gate 9 late in the flow, forcing restart from scratch.
**Fix:** Parallel fetch from `/api/agents` (carries `governanceTitle`) and `/api/teams` (carries `agentIds`). Locally computes agents-in-any-team set. Filters picker to agents that are: (1) not soft-deleted, (2) currently AUTONOMOUS, (3) not a member of any team. Updated `AgentOption` interface to carry `governanceTitle`.
**Files:** `components/teams/TeamCreationWizard.tsx`
**Spark task:** ALREADY APPLIED — confirmed at HEAD: lines 250–283 contain parallel fetch + `agentsInAnyTeam` set computation + AUTONOMOUS filter. Skip.

---

## 8d6e7b57 — DOCS — applied: yes

**Title:** docs(scenarios): apply SCENARIOS_TESTS_RULES.md remediation from rules audit
**Files:** `tests/scenarios/SCENARIOS_TESTS_RULES.md`
**Spark task:** ALREADY APPLIED — commit `045d06ee` on HEAD carries the same subject ("apply SCENARIOS_TESTS_RULES.md remediation"). Skip.

---

## 90001da4 — INFRA — applied: yes

**Title:** chore(deps): add zod for jsonl session browser validation
**Files:** `package.json`, `yarn.lock`
**Spark task:** ALREADY APPLIED — HEAD carries zod as a dependency (confirmed by grep matches for jsonl zod in batch 3). Skip.

---

## 92799e5f — TEST — applied: yes

**Title:** test(jsonl-reader): unit tests for useJsonlSession helpers (Phase 3)
**Files:** `tests/unit/useJsonlSession.test.ts`
**Spark task:** ALREADY APPLIED — `tests/unit/useJsonlSession.test.ts` exists on HEAD; commit `c27c9339` on HEAD matches Phase 3 unit tests for useJsonlSession helpers. Skip.

---

## 932e6cee — BUG-FIX — applied: yes (superseded)

**Title:** fix(haephestos): extend watchdog to 30min + client visibilitychange/retry (WT-004#1)
**Bug:** The Haephestos server watchdog killed the embedded session after only 2 minutes of no heartbeat. Interactive role-plugin creation can involve long user pauses (reading docs, filling multi-step forms, reviewing TOML preview, stepping away) that legitimately exceed 2 minutes. Users returned to find their session dead. Additionally, the client heartbeat had no retry logic — a single network hiccup could silently fail without escalation toward a false kill.
**Fix:** (1) `services/creation-helper-service.ts`: `WATCHDOG_TIMEOUT_MS` increased from `2 * 60 * 1000` to `30 * 60 * 1000`. (2) `components/HaephestosEmbeddedView.tsx`: heartbeat effect rewritten with three-attempt exponential-backoff retry (1s/2s/4s), `visibilitychange` listener to pause interval when tab is hidden and resume + immediately send when visible again, and proper cleanup of both interval and listener.
**Files:** `services/creation-helper-service.ts`, `components/HaephestosEmbeddedView.tsx`
**Spark task:** ALREADY APPLIED (superseded) — HEAD has watchdog at 120 minutes (not 30min; two subsequent commits bumped it further: `a27416d1` 30→60min, `2e06a59b` 60→120min). Heartbeat retry logic is also present at HEAD. This fix was applied and then superseded by more aggressive timeouts. Skip.

---

## 961631a4 — FEATURE — applied: yes

**Title:** feat(startup): warn on stale .next/ build directories on pm2 start (PROP #4)
**Files:** `scripts/start-with-ssh.sh`
**Spark task:** ALREADY APPLIED — `scripts/start-with-ssh.sh` lines 30–57 contain the stale `.next.stale*` directory scan and warning logic on HEAD. Skip.

---

## Summary

| SHA | Classification | Applied |
|---|---|---|
| 83ca6f03 | BUG-FIX | yes |
| 83f29eca | DOCS | yes |
| 8867f31d | FEATURE | yes |
| 8a2daee5 | BUG-FIX | yes |
| 8abdaa29 | FEATURE | yes |
| 8c88c33e | BUG-FIX | yes |
| 8c89de61 | BUG-FIX | yes |
| 8d6e7b57 | DOCS | yes |
| 90001da4 | INFRA | yes |
| 92799e5f | TEST | yes |
| 932e6cee | BUG-FIX | yes (superseded) |
| 961631a4 | FEATURE | yes |

**Totals:** 5 BUG-FIX (all applied), 2 FEATURE (both applied), 2 DOCS (both applied), 1 INFRA (applied), 1 TEST (applied) — **12 already applied, 0 pending re-application.**
