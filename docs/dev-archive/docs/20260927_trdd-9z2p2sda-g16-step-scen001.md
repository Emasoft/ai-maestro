# TRDD-9Z2P2SDA — G15/G16 verify step added to SCEN-001

Date: 2026-09-27
Change: uncommitted working-tree edit to `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md` (60 insertions, 1 deletion — the version line).

## What was done

Two lettered steps inserted between S034b and S035, per the card's PREMISE-SETTLED NEXT ACTION
(title CHANGE, verify from server logs — not wizard creation):

- **S034c — Assign MAINTAINER title with a githubRepo.** Drives the ChangeTitle pipeline's
  G15/G16 gates through the UI (title badge → MAINTAINER radio → `scen001/fake-repo-g16` in the
  githubRepo field → Confirm → Rule-12 sudo modal with `$AIM_GOVERNANCE_PASSWORD` env-var NAME
  only). Sits after S034 (leave-team → AUTONOMOUS) because MAINTAINER is a STANDALONE title —
  the dialog disables it for in-team agents.
- **S034d — Verify `installed` from the pm2 logs.** Read-only (Rule 6). Derives
  `pm_out_log_path` / `pm_err_log_path` from `pm2 jlist` at run time (never hardcoded), then
  asserts BOTH halves:
  1. positive control: a `[ChangeTitle] Agent` summary line ending in `→ maintainer` in the OUT log;
  2. the actual claim: NO `[ChangeTitle]` DEGRADED/G15/G16 line in the ERR log (specifically no
     `G16: WARN — Failed to install` / `G16: WARN — Adapter install failed`).

Also bumped `version: "2.1"` → `"2.2"` (step set changed).

## Source facts verified (2026-09-27, `services/element-management-service.ts`)

The card's own line citations had drifted; the step pins STRINGS, not line numbers. Verified:

- Summary line (now at :4675, card said :4532): `console.log(\`[ChangeTitle] Agent ${agentId} "${agent.name}": ${oldTitle || 'none'} → ${effectiveTitle || 'none'} (${ops.length} gates, restart=${result.restartNeeded})\`)` — stdout → pm2 OUT log.
- `logDegradedOps` (:353-358, matches card): filters ops on `/\b(WARN|FAIL|DENIED|VIOLATION|MISMATCH)\b/` (WARN included — no silent filter), emits `console.warn` → STDERR → pm2 ERR log.
- G16 op strings verified from the gate body: success is `G16: Installed role-plugin "${target}"`;
  degraded forms are `G16: WARN — Failed to install "${target}": ${msg}`, `G16: WARN — Adapter install failed: …`, `G16: WARN — No adapter …`, `G16: WARN — Failed to emit plugin …`.
- MAINTAINER standalone-only: `STANDALONE_TITLES` (:2401) = manager/autonomous/maintainer/assistant; `TitleAssignmentDialog.impl.tsx` disables MAINTAINER for in-team agents ("Only available to standalone agents").
- R19.2: MAINTAINER requires `githubRepo` matching `owner/repo` (format validation only — nothing clones it), collected by the title dialog and forwarded via `updateAgentById` → ChangeTitle options.
- The HTTP PATCH response does NOT carry ChangeTitle's `operations` array (`updateAgentById` returns error/status/restartNeeded only) — the logs are the only durable record, which is why S034d verifies there.
- The err-log half is mandatory by design: a HEALTHY G16 emits no degraded line, so grepping only the out log would report "no WARN" forever (the vacuous-negative shape the card names).

## Verification of the edit itself

- 47 step headings; sequence S001…S039 intact, S034c/S034d between S034b and S035, no duplicates.
- S035's heading was briefly consumed by the insertion edit and restored immediately; `grep -n "^#### S035:"` confirms it at line 468.
- All 5 fields (Action/Goal/Creates/Modifies/Verify) present in both new steps.
- `TRDD-9Z2P2SDA` named in the file (2 occurrences) per the card's first acceptance box.
- `git diff --stat`: only this file changed (60+/1-). Not committed — left uncommitted per instructions.

## Not done (out of scope for this task)

- The second acceptance box (scenario RUNS against the live server) and the third (tick TRDD-JT3U4ZVM) remain open on the card — they require a scheduled scenario-runner dispatch, explicitly deferred by the card's NEXT ACTION to the orchestrator's clock (Rule 15).
