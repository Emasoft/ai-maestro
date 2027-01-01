# Pending Task Design Document (TRDD) Scope Report
**Generated:** 2026-04-15 | **Format:** Structured summary for multi-task implementation planning

---

## Summary Overview

| Metric | Count |
|---|---|
| **TRDDs Analyzed** | 4 primary |
| **Total Complexity** | XL + XL + L + M = **4 XL-equivalent** |
| **Critical Blockers** | 1 (see below) |
| **Key Dependencies** | TRDD-d9a5cd03 blocks SCEN-018 v2; TRDD-f79f6047 blocks overnight-batch v2 |

---

## TRDD #1: VPN-wide Global Human Chatroom

**TRDD ID:** `5eae0b65-117c-43d4-94da-a4293340c8c7`  
**Canonical Path:** `~/ai-maestro/design/tasks/TRDD-5eae0b65-117c-43d4-94da-a4293340c8c7-vpn-global-chatroom.md`  
**Status:** Not started  
**Priority:** Deferred (upstream dependencies completed, implementation not yet scheduled)

### Scope
Implements a VPN-wide shared chatroom where any human on the Tailscale mesh can post messages, see online status of peers, and maintain infinite scrollback via gzip-compressed JSONL logs. When a user selects their own card, it opens the global chatroom; selecting another user's card opens a 1:1 private chat. The chatroom is mesh-replicated (every host stores the full history), supports mentions/quotes/shouts with optional rate-limiting, and blocklists are client-side only (reversible, invisible to blocked user).

### Dependencies
- Task #84 (human user card in sidebar) — **completed**
- Task #103 (human chat panel with avatar + logout) — **completed**
- Task #104 (humans-belong-to-groups model) — **completed**
- Tailscale mesh operational at `~/.aimaestro/hosts.json`
- AMP federation layer (agent-to-agent and agent-to-user messaging already operational)

### Open Design Choices
1. **New host joins mid-history** — fetch last 1000 messages on join or full history on-demand? (Proposal: 1000 on join; user can request full via dedicated endpoint)
2. **Rate-limiting for shouts/pings** — max 1 per 10s or other floor? (Proposal: yes, reuse existing `checkRateLimit` helper)
3. **Mentions for offline users** — queue as AMP messages in their inbox? (Proposal: yes, bridges chatroom→inbox)
4. **Moderation controls** — any admin ops to clear spam? (Proposal: no — log is append-only; blocklist is only mitigation)
5. **Compression strategy** — gzip append-mode with periodic rotation or per-day rotation? (Proposal: per-day rotation, gzip daily)
6. **Message IDs** — UUID v4 or ULID for clock-drift tolerance? (Proposal: ULID)

### Files Modified
- `HumanUserPanel.tsx` — add tab bar (Chatroom | Messages | Roster); route self-card to `VpnChatroomView`, peer-card to existing chat
- `AgentList.tsx` — add peer humans section below local user card
- `server.mjs` — add WebSocket handler at `/ws/vpn-chat` and Tailscale-filtered endpoints
- `types/human-directory.ts` — new file defining directory entry structure
- `lib/human-directory.ts` — new file implementing read/write with locking
- `services/humans-sync-service.ts` — new file implementing periodic mesh sync
- `services/vpn-chat-service.ts` — new file implementing message creation, fan-out, signature verification
- `lib/vpn-chat-log.ts` — new file implementing append-only JSONL.GZ writer/reader
- `docs/GOVERNANCE-RULES.md` — add R21 section "Human Messaging"

### New Files to Create
- `components/VpnChatroomView.tsx` — main chatroom component with infinite scroll + compose bar
- `components/vpn-chat/MessageList.tsx` — scrollable message list with quote rendering
- `components/vpn-chat/ComposeBar.tsx` — input with @-mention autocomplete + shout toggle
- `components/vpn-chat/RosterColumn.tsx` — online user list with block/unblock menu
- `types/vpn-chat.ts` — message and history response types
- Test scenarios: `SCEN-023_vpn-chatroom-single-host.scen.md`, `SCEN-024_vpn-chatroom-mesh.scen.md`, `SCEN-025_vpn-chatroom-peer-1to1.scen.md`, `SCEN-026_vpn-chatroom-blocklist.scen.md`

### Complexity Estimate
**XL** (10–14 days of focused work)
- Phase A (mesh humans directory): 1–2 days
- Phase B (VPN chatroom backend): 3–5 days
- Phase C (UI components): 3–4 days
- Phase D (4 scenarios): 2 days
- Phase E (governance rules): 0.5 day

### Security Implications
- **Tailscale-only endpoints** — all `/api/v1/mesh/*` paths MUST be behind `server.mjs::isAllowedSource` IP filter; no fallback to LAN/public
- **System-owner auth** — only logged-in web UI user can post to chatroom; agents with AID tokens rejected with 403
- **End-to-end signatures** — every message signed with Ed25519 key (same as AMP); relays verify before appending
- **No cross-VPN leakage** — `/api/v1/info` MUST NOT advertise chatroom capability to untrusted callers
- **Blocklist privacy** — local-only, never transmitted; blocked user never learns they are blocked

### Parallelization
- **Sequential:** Phase A → Phase B (B depends on A's humans directory)
- **Can run in parallel:** Phase C and Phase D can both start after Phase B (UI depends on backend, scenarios can develop concurrently)
- **Sequential cleanup:** Phase E (rules) last
- **Not blocking other tasks** — this feature is standalone and does not unblock downstream work

---

## TRDD #2: R20 Disk Migration — Custom-Plugins/Role-Plugins Layout

**TRDD ID:** (not found; referenced as task #113)  
**Related to:** "R20 v3.6.0 disk migration — custom-plugins/role-plugins legacy layout → container+marketplace-<client>/ model"  
**Status:** Pending (task #113 listed as pending in task list)  
**Priority:** P1 — blocks plugin distribution & marketplace integration

### Search Results
- **Grep search for `R20` or `container+marketplace` or `disk migration`** returned **no TRDD file**.
- The task exists in the task list (#113) but **NO design document was found**.
- References in code suggest this is a significant disk reorganization (legacy custom-plugins/ → container+marketplace-<client>/ model).
- Cross-reference from TRDD-d9a5cd03 mentions "R20 disk migration" but only in passing; main focus is on PR review, not layout.

### Action Required
**This TRDD is MISSING from the design/tasks/ folder.** The implementation scope cannot be accurately assessed without the design document. Recommend: user writes or provides the TRDD before scheduling this task, or it remains blocked.

### Inferred Scope (from task title alone)
Likely involves:
- Migrating custom-plugins/ registry from legacy flat layout to container-based directory structure
- Establishing marketplace-<client>/ namespacing for plugin versions
- Updating all registry lookups, cache paths, and loader code
- Backward compatibility or deprecation path for existing custom-plugins

### Complexity Estimate (Unknown)
**Cannot estimate without TRDD.** Based on task title alone, likely **L–XL** (disk migration + registry refactor is typically 1–2 weeks).

---

## TRDD #3: Scenarios-Autorunner v2 with Dev-Browser Integration

**TRDD ID:** `f79f6047-d8f1-43ac-8356-d071f5d5e8c9`  
**Canonical Path:** `~/ai-maestro/design/tasks/TRDD-f79f6047-d8f1-43ac-8356-d071f5d5e8c9-scenarios-autorunner-v2-dev-browser.md`  
**Status:** Not started — spec for plugin rewrite after 2026-04-14 overnight batch  
**Priority:** P0 (overnight batch exposed 5 critical architectural flaws)

### Scope
Rewrites the `scenarios-autorunner` plugin to use `dev-browser` (Playwright-based, QuickJS sandbox) instead of `chrome-devtools-mcp`, eliminating Chrome-fork explosion, extension dependency, and phase redund­ancy. Integrates rate-limit self-healing via account-switcher + durable cron + idempotent state machine. Master setup/cleanup runs once per batch (not per-scenario). Shares ONE persistent Chromium across 22 scenarios. Exposes AI Maestro helpers (login, sudo-modal, delete-agent, etc.) as QuickJS functions. Scenarios declare `browser_stack: dev-browser` (default) or `browser_stack: chrome-devtools-mcp` (legacy).

### Dependencies
- `dev-browser` CLI installed (new dependency; optional fallback install via `npm install -g` or `~/.local/lib/`)
- Playwright + Chromium (pulled by dev-browser)
- TRDD-1222f06a (rate-limit retry design) — this v2 rewrite is its delivery vehicle
- Task #140 (evaluate rate-limit solution) — **completed**

### Open Design Choices
1. **QuickJS API coverage** — does dev-browser's sandbox support enough Playwright API for helpers? Must verify before commit.
2. **Login session persistence** — do session cookies survive across `dev-browser exec` invocations or start fresh each time?
3. **Screenshot path writable from sandbox** — dev-browser restricts I/O to `~/.dev-browser/tmp/`; screenshots need to move to `tests/scenarios/screenshots/` via Bash after screenshot.
4. **Daemon memory stability** — running Chromium 8 hours across 22 scenarios; does it leak memory? Does daemon recover from page crashes?
5. **Backward compatibility** — rewrite all 22 existing scenarios or introduce `browser_stack` field? (Proposal: field for backward compat)
6. **Bulk delete UI feature** — if manual per-agent cleanup is too slow, implement "select all scen*" bulk delete? (Optional for v2)

### Files Modified (scenarios-autorunner plugin)
- `references/SCENARIOS_TESTS_RULES.md` — update Rule 8 (point at dev-browser), Rule 10 (timestamped convention), Rule 6 (ban direct API cleanup), add Rule 13 (AUTONOMOUS-PROTOCOL with durable cron + state machine)
- `agents/scenario-runner.md` — update prompt to use dev-browser CLI scripts, not CDP MCP tools
- `agents/cleanup-runner.md` — **new agent type** for UI-driven cleanup (not direct API calls)
- `skills/run-scenarios-batch/SKILL.md` — master setup calls daemon start, master cleanup calls daemon stop + cleanup-runner

### New Files to Create (scenarios-autorunner plugin)
- `scripts/install-dev-browser.sh` — installs dev-browser + Playwright Chromium on demand
- `hooks/scripts/dev-browser-daemon.sh` — lifecycle (start/stop/status/health) for persistent daemon
- `references/dev-browser-aim-helpers.js` — QuickJS helpers: `aimLogin`, `aimSudoModal`, `aimTakeScreenshot`, `aimCreateAgent`, `aimDeleteAgent`, `aimWaitForIdle`, `aimAssertNoAgentFolderLeak`
- `scripts/run-overnight.sh` — optional outer wrapper for rate-limit resilience (while-loop with `claude --continue`)

### New Files to Create (ai-maestro project)
- `scripts/run-overnight.sh` — wrapper convenience script for user
- `tests/scenarios/scenarios-autorunner.config.json` — optional daemon socket path + helper include config

### Complexity Estimate
**XL** (8–9 days)
- Phase 1 (spike): 2 days — validate QuickJS API + login helper
- Phase 2 (helpers): 2 days — write aim-helpers.js
- Phase 3 (daemon wiring): 1 day — scripts + hooks + preflight
- Phase 4 (runner rewrite): 2 days — update prompt + test subset
- Phase 5 (full test): 1 day — run 22 scenarios unattended
- Phase 6 (publish): 0.5 day — `publish.py --minor`

### Security Implications
- **QuickJS sandbox isolation** — scripts run in WASM sandbox with restricted file I/O (only `~/.dev-browser/tmp/`); no host access
- **Cleanup via UI only** — **CRITICAL**: Rule 6 violation in v1.2 (direct `/api/agents` DELETE) exposed latent auth bypass. v2 MUST spawn `cleanup-runner` subagent that drives dashboard UI (navigate → Profile → Danger Zone → Delete → sudo auth → confirm). NO direct API cleanup. Document in Rule 6 what NOT to do.
- **Rate-limit resilience** — account-switcher rotates OAuth tokens on 429; durable cron persists in `.claude/scheduled_tasks.json`; state machine is idempotent (replays safe)
- **No extension dependency** — dev-browser uses Playwright directly; no `claude-in-chrome` extension required

### Parallelization
- **Sequential:** Phase 1 (spike validates API) → Phases 2–3 (can run in parallel)
- **Sequential:** Phase 4 (runner rewrite) depends on Phase 2–3 completion
- **Sequential:** Phase 5 (full test) depends on Phase 4
- **Sequential:** Phase 6 (publish) last
- **Can run in parallel with other TRDDs** — this is an infrastructure rewrite; does not block feature development

---

## TRDD #4: MAINTAINER PR Review Lifecycle (SCEN-018 v2)

**TRDD ID:** `d9a5cd03-b930-48ac-ae38-b77a6d36a7df`  
**Canonical Path:** `~/ai-maestro/design/tasks/TRDD-d9a5cd03-b930-48ac-ae38-b77a6d36a7df-maintainer-pr-review-lifecycle.md`  
**Status:** Not started — awaiting user approval of design  
**Priority:** BLOCKS overnight batch — SCEN-018 v1 is insufficient  
**Created:** 2026-04-15

### Scope
Expands MAINTAINER role from "solo fixer" (clone → fix → publish) to "gatekeeper/reviewer" (reviews PRs, posts inline comments, enforces branch ruleset, re-reviews on push, approves, merges, publishes release). Introduces two parallel code paths:
- **Alpha (direct-fix)**: bug issue opened → MAINTAINER alpha runs `maintainer-fix` (clone → branch → fix → test → commit → push → close issue) — existing behavior, no plugin changes needed except persona language tweak
- **Beta (PR-review)**: contribution proposal issue → MAINTAINER beta WELCOMES the contrib (not refuses) → contributor opens actual PR → MAINTAINER beta reviews (posts inline comments, requests changes OR approves) → if changes requested, contributor iterates + pushes new version → MAINTAINER beta re-reviews → when clean, approves + merges + publishes release

Adds two new governance rules (R19.8, R19.9), updates communication graph smoke test (Phase 2.5), and refines two-layer enforcement model (GitHub ruleset for humans, plugin-persona + MANAGER AMP for agents).

### Dependencies
- TRDD-d9a5cd03 user feedback (2026-04-15 post-user-approval corrections) — **incorporated**
- Maintainer plugin v1.0.2 (currently published) — will rewrite to v2.0.0
- Task #145 (create ai-maestro-autonomous-agent v1.0.1) — **completed** (blocks the contributor's role-plugin)
- Task #153 or similar (verify communication graph is wired correctly) — should be quick smoke test
- Test repos `Emasoft/scen018-test-repo-alpha` and `Emasoft/scen018-test-repo-beta` with branch rulesets installed

### Open Design Choices / Decisions Resolved
**All 7 decisions from §9 of the TRDD have been RESOLVED by user feedback in §11-16:**

1. **Agent roster** — **RESOLVED:** MANAGER + MAINTAINER alpha + MAINTAINER beta + AUTONOMOUS contributor (§11.1)
2. **`maintainer-fix` disposition** — **RESOLVED (Option A):** keep it; alpha uses it for direct-fix path, beta uses new `maintainer-review` for PR-review path (§11.3, §11.9)
3. **Branch ruleset** — **RESOLVED:** minimal 3-rule set (require PR, block force-push, block delete); NOT used for agent enforcement — only human-contributor defense (§14.1)
4. **Seeded PR flaw** — **RESOLVED (YES):** contributor's first PR deliberately flawed (skip regression test) so MAINTAINER beta's review loop fires at least once (§11.9, §14.1)
5. **SCEN-018 v2 vs new SCEN-023** — **RESOLVED:** rewrite SCEN-018 v2 in-place (v1 is now a strict subset) (§11.9)
6. **Overnight batch inclusion** — **RESOLVED:** standalone first; include in batch only after 1 clean standalone pass (§11.9)
7. **Timeline** — **RESOLVED:** 1.5–2 days focused work (§11.9)

**Additional items resolved in §12–16:**
- **Communication graph** — already correct (§12); no code change needed; Phase 2.5 smoke test added to scenario
- **Contributor role-plugin** — **ai-maestro-autonomous-agent v1.0.1** (mandatory under R9.13); NOT ai-maestro-programmer-agent (§13)
- **Approval enforcement** — plugin-persona + MANAGER AMP + scenario assertions; NOT GitHub ruleset (§14)

### Files Modified
**Maintainer plugin v2.0.0 (in `/tmp/ai-maestro-maintainer-agent`):**
- `agents/ai-maestro-maintainer-agent-main-agent.md` — persona rewritten: "reviewer/gatekeeper" framing; add "Working with contributors" section; add "Branch ruleset compliance" section; add "Release cutting" section; add "MANAGER oversight" section
- `skills/maintainer-patrol/SKILL.md` — updated to poll PRs every 60s (configurable via `MAINTAINER_POLL_INTERVAL_MS`); track PR head SHA; dispatch `maintainer-review` on push
- `skills/maintainer-triage/SKILL.md` — add new classification: "contribution-proposal" (signal: "I'd like to submit a PR" language); action: welcome + label + wait for PR
- `CHANGELOG.md` — version bump to v2.0.0; document new skill, new classification, new persona sections

**Test repos:**
- `Emasoft/scen018-test-repo-alpha` — install minimal branch ruleset (require PR, no force-push, no delete)
- `Emasoft/scen018-test-repo-beta` — same ruleset + empty `CHANGELOG.md` + `v0.1.0` git tag

**Scenario file:**
- `tests/scenarios/SCEN-018_maintainer-lifecycle.scen.md` — rewrite v2 (currently v1.0.2, ~21 min; v2 ~45 min with parallel paths + review loop)
- Backup of v1: `SCEN-018_maintainer-lifecycle.scen.v1.md.bak` (temporary, cleaned in commit)

**Governance:**
- `docs/GOVERNANCE-RULES.md` — add R19.8 (MAINTAINER MUST NOT merge PRs from unauthorized users without MANAGER AMP approval); add R19.9 (MAINTAINER MUST enforce branch ruleset before merge)

### New Files to Create
- `skills/maintainer-review/SKILL.md` — 10-step PR review skill: fetch PR metadata + diff → classify → run tests → read branch ruleset → post inline comments → request-changes OR approve → merge → cut release → close issue → report to MANAGER
- `SCEN-023_vpn-chatroom-...` (if not used elsewhere) — reserved for future use if SCEN-018 v2 gets split
- Communication-graph smoke-check helper (if not already in test fixtures)

### Complexity Estimate
**L** (3–5 days of focused work, but execution order matters)
- **Plugin v2.0.0 work** (2–3 days): new `maintainer-review` skill, updated `maintainer-patrol` + persona + triage classification
- **Test-repo prep** (0.5 day): branch ruleset installation, initial git tags
- **Scenario rewrite** (1.5–2 days): 40–50 steps (vs v1's ~21), parallel paths, all assertions
- **Smoke-test standalone** (1 day): run, fix bugs, re-run until PASS
- **Add to batch** (optional, 0.5 day): if standalone passes, add to overnight batch; otherwise keep manual-only

### Security Implications
- **Two-layer enforcement:** GitHub ruleset (defense against human contributors) + plugin-persona + MANAGER AMP (enforcement for agents). No direct GitHub-level approval for agents — all decisions are plugin-code + MANAGER audit.
- **Role-plugin mandatory:** contributor must use `ai-maestro-autonomous-agent` v1.0.1 which forbids `gh pr merge` without explicit user instruction
- **Contributor persona restrictions:** persona forbids cross-agent mutation, writable-scope limited to own workdir, never `gh pr merge` without explicit prompt, never self-merge
- **MANAGER oversight:** both MAINTAINERs send AMP status updates at each step; MANAGER acknowledges and intervenes if either agent violates stated rules or slacks
- **Communication graph:** Phase 2.5 smoke test verifies all 9 edges (3×3 clique: MANAGER ↔ MAINTAINER ↔ AUTONOMOUS) work end-to-end; any 403 rejection → scenario FAIL

### Parallelization
- **Sequential:** All decisions must be confirmed by user before Step 2 starts
- **Plugin v2.0.0 work (Step 2):** must happen in `/tmp/ai-maestro-maintainer-agent` clone, independent of main project
- **Test-repo prep (Step 3):** can happen in parallel with Step 2
- **Scenario rewrite (Step 4):** depends on Step 2 completion (plugin v2.0.0 must be published first so scenario can reference it)
- **Smoke-test (Step 5):** sequential, runs after Step 4
- **Batch inclusion (Step 6):** conditional on Step 5 passing
- **Does NOT block other features** — this is a scenario/plugin rewrite; feature development can continue in parallel

### Critical Blocker
**User approval required before Step 2 begins.** The TRDD lists 7 decisions, all marked RESOLVED per user feedback 2026-04-15, but formal confirmation is needed before plugin v2.0.0 work starts. Estimated impact: 1–2 hours approval + discussion, then 3–5 days dev.

---

## Task #131: MAINTAINER_POLL_INTERVAL_MS Environment Variable

**Status:** In Progress (per task list)  
**Found In:** Task #131 in `~/.claude/tasks/*/` (no TRDD file)  
**Reference:** TRDD-d9a5cd03 §4.2 mentions it as "already in progress"

### Scope
Simple environment variable addition: make the maintainer-patrol polling interval configurable via `MAINTAINER_POLL_INTERVAL_MS` (default 60000 ms = 60 seconds, as per TRDD-d9a5cd03 user requirement "every minute").

### Current Status
- **No search hits** for existing `MAINTAINER_POLL_INTERVAL` in services/, app/, scripts/ codebases (not yet implemented)
- **Task #131** is marked `[in_progress]` but no active work visible
- **TRDD-d9a5cd03 §4.2** documents the requirement: "Patrol tick default should be 60 seconds (not 300s) to match the user's 'every minute' requirement. Configurable via `MAINTAINER_POLL_INTERVAL_MS` (task #131, already in progress)."

### What Needs to Happen
1. Find the maintainer-patrol polling loop in the maintainer plugin (likely in `/tmp/ai-maestro-maintainer-agent/skills/maintainer-patrol/` or similar)
2. Replace the hardcoded tick interval (currently 300s or similar) with `process.env.MAINTAINER_POLL_INTERVAL_MS || 60000`
3. Document the env var in the plugin's README or INSTALL.md
4. Test that setting `MAINTAINER_POLL_INTERVAL_MS=5000` makes it poll every 5s (for testing)

### Complexity Estimate
**S** (< 1 hour)
- Locate polling loop: 10 min
- Add env-var read + default: 10 min
- Test locally: 10 min
- Update docs: 10 min

### Not Blocking
This is a simple config tweak that unblocks TRDD-d9a5cd03's `maintainer-patrol` update but is independent of the main plugin v2.0.0 rewrite. Can be done in parallel or as a quick 1-hour task before the plugin work starts.

---

## Cross-TRDD Dependencies & Sequencing

### Dependency Graph

```
Task #131 (MAINTAINER_POLL_INTERVAL_MS)
  └─> TRDD-d9a5cd03 (MAINTAINER PR review lifecycle)
        ├─> Task #145 (ai-maestro-autonomous-agent v1.0.1) [completed]
        ├─> TRDD-1222f06a (rate-limit retry design) [completed, delivered by TRDD-f79f6047]
        └─> Communication graph verification
              └─> (no blockers; Phase 2.5 smoke test covers this)

TRDD-f79f6047 (scenarios-autorunner v2 + dev-browser)
  ├─> TRDD-1222f06a (rate-limit retry) [completed evaluation; v2 is delivery vehicle]
  └─> dev-browser CLI (new external dependency)

TRDD-5eae0b65 (VPN chatroom)
  ├─> Task #84 (human card) [completed]
  ├─> Task #103 (human chat panel) [completed]
  ├─> Task #104 (humans-groups model) [completed]
  └─> (no blockers for implementation to start)

Task #113 (R20 disk migration)
  └─> (MISSING TRDD — cannot assess dependencies without design doc)
```

### Recommended Execution Order

1. **Task #131 (1h, in parallel with anything)** — add env var, unblocks maintainer-patrol polling update
2. **TRDD-d9a5cd03 (user approval + 3–5 days)** — plugin v2.0.0 rewrite; blocks SCEN-018 v2 run; blocks overnight batch schedule
3. **TRDD-f79f6047 (8–9 days, can overlap with #2)** — autorunner plugin rewrite; unblocks next overnight batch after SCEN-018 v2 ready
4. **TRDD-5eae0b65 (10–14 days, can start immediately)** — chatroom feature; no blockers; does not block other work
5. **Task #113 (unknown, blocked)** — requires TRDD to be written/provided first

### Critical Path to Next Overnight Batch

```
[user approval of TRDD-d9a5cd03]
  ↓ (0.5 day)
[Task #131: add env var]
  ↓ (0.5 day)
[Plugin v2.0.0: write maintainer-review skill + update patrol]
  ↓ (2–3 days)
[SCEN-018 v2: rewrite scenario]
  ↓ (0.5 day)
[Smoke-test SCEN-018 v2 standalone]
  ↓ (1 day)
[IF PASS: start TRDD-f79f6047 v2 autorunner work in parallel]
  ↓ (8–9 days)
[Phase 5 full-batch test of autorunner v2]
  ↓ (1 day)
[IF PASS: add SCEN-018 v2 to overnight batch schedule]
  ↓
[next overnight batch ready]
```

**Total critical path: ~5 days (approval + small tasks + SCEN-018 v2 prep), then +8–9 days for autorunner v2, staggered.**

---

## Summary Table

| TRDD | Scope | Complexity | Status | Blocker | Est. Days |
|---|---|---|---|---|---|
| TRDD-5eae0b65 (VPN chatroom) | Mesh-replicated global chatroom + 1:1 chats + roster | XL | Not started | None | 10–14 |
| Task #113 (R20 migration) | Disk layout legacy→container+marketplace | Unknown | Pending | MISSING TRDD | TBD |
| TRDD-f79f6047 (autorunner v2) | dev-browser integration + rate-limit healing | XL | Not started | None (dev-browser dep) | 8–9 |
| TRDD-d9a5cd03 (MAINTAINER v2) | PR review lifecycle + contrib welcome + 2-layer enforcement | L | Awaiting approval | User decision | 3–5 (+approval) |
| Task #131 (poll interval env var) | Configurable maintainer-patrol tick | S | In progress | None | 1 |

---

## Critical Blockers & Risks

### Blocker #1: User Approval on TRDD-d9a5cd03
- **Impact:** SCEN-018 v2 cannot start until all 7 decisions (now all "resolved" but pending formal confirmation) are approved
- **Mitigation:** User confirms decisions in writing; then implementation can begin immediately
- **Timeline impact:** +0.5 day before dev starts

### Blocker #2: Task #113 Missing TRDD
- **Impact:** Task #113 (R20 disk migration) cannot be scheduled or estimated
- **Mitigation:** User writes TRDD or provides design doc; otherwise task remains pending indefinitely
- **Timeline impact:** Unknown; blocks at least 1 week of follow-on plugin/marketplace work

### Risk #1: QuickJS API Coverage (TRDD-f79f6047 §7.1)
- **Risk:** dev-browser's QuickJS sandbox may not expose enough Playwright API for our helpers
- **Mitigation:** Spike (Phase 1, 2 days) validates API coverage before committing to full rewrite
- **If confirmed:** blocker resolved; proceed. If not: evaluate fallback (keep some chrome-devtools-mcp for unsupported operations)

### Risk #2: Daemon Stability (TRDD-f79f6047 §7.4)
- **Risk:** 8-hour continuous Chromium run across 22 scenarios could leak memory or crash
- **Mitigation:** Phase 5 (full-batch test, 1 day) explicitly measures memory + crash recovery
- **If confirmed:** acceptable; proceed. If leaks detected: add daemon restart at scenario boundaries

### Risk #3: Scenario Test Runtime (TRDD-d9a5cd03 §7)
- **Risk:** SCEN-018 v2 with parallel paths + review loop could exceed 90 minutes; batch may be too large
- **Mitigation:** Recommendation is to run standalone first, then conditional batch inclusion (§11.9, §6 decision resolved)
- **If runtime exceeds batch window:** keep as standalone validation, exclude from nightly batch

---

## Recommendations for Plan

1. **Immediate (Today):** User confirms TRDD-d9a5cd03 decisions in writing → unblocks Task #131 + plugin v2.0.0 work
2. **Parallel streams:**
   - **Stream A:** Task #131 (1h) → plugin v2.0.0 (2–3 days) → SCEN-018 v2 (1.5–2 days) → standalone test (1 day)
   - **Stream B:** TRDD-f79f6047 Phase 1 spike (2 days, starting day 2) → if API validates → Phases 2–6 (6–7 days, days 5–11)
   - **Stream C:** TRDD-5eae0b65 chatroom can start day 1 (no dependencies); runs ~14 days in parallel
3. **User must provide:** TRDD for Task #113 or deprioritize it
4. **Test timing:** SCEN-018 v2 standalone test ~day 5 (before batch inclusion decision)

---

**END OF REPORT**
