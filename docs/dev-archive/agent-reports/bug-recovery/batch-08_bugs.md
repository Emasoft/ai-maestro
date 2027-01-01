# Batch 08 — Bug recovery scan

Scanned: 9 commits. Classification follows each entry.

---

## efda226a — INFRA — applied: yes
**Title:** fix(installers): apply installer audit remediation (6 of 6 FAIL + 8 of 9 WARN fixed)
**Files:** `install-messaging.sh`, `scripts/bump-version.sh`, `scripts/ecosystem-config.sh`, `scripts/migrate-r20-disk-layout.sh` (new), plus 2 report files in `reports/kraken/`
**Spark task:** ALREADY APPLIED — HEAD already has `1ef988d4` ("fix(installers): apply installer audit remediation (14 fixed / 0 deferred)") which covers the same installer audit scope. `scripts/migrate-r20-disk-layout.sh` exists on HEAD. `CUSTOM_MARKETPLACE_NAME` is present in `scripts/ecosystem-config.sh`. Skip.

---

## f12bc60a — FEATURE — applied: yes
**Title:** feat(sessions-browser): add 4 API routes (Next.js + headless-router)
**Files:** `app/api/sessions-browser/agents/[id]/sessions/route.ts`, `app/api/sessions-browser/sessions/[sid]/context-breakdown/route.ts`, `app/api/sessions-browser/sessions/[sid]/range/route.ts`, `app/api/sessions-browser/sessions/[sid]/search/route.ts`, `services/headless-router.ts`
**Spark task:** ALREADY APPLIED — HEAD has `8f3677b3` ("feat(jsonl-reader): Phase 2 — Node wrapper + 4 API routes") and `app/api/sessions-browser/` directory exists with agents + sessions sub-routes. Skip.

---

## f2ac0e6a — BUG-FIX — applied: yes
**Title:** fix: SCEN-010 P0-002/P0-003 UI/UX around title dialog and team cards
**Bug:** (1) TitleAssignmentDialog Confirm button stayed disabled when user picked the displayed governance title, because the no-op check compared `selectedTitle === currentTitle` where `currentTitle` is the DERIVED display title from `useGovernance` (always returns "member" for agents in a team regardless of stored `governanceTitle`). (2) TeamCard showed no warning when team violated R12 composition (missing required titles).
**Fix:** (1) Fetch raw stored `governanceTitle` from `GET /api/agents/{id}.agent.governanceTitle` on dialog open into a new `storedTitle` state; compare `selectedTitle` against `storedTitle ?? currentTitle` (falls back during in-flight fetch). (2) Fetch `GET /api/teams/{id}/composition-check` on mount; if `complete===false`, show amber `AlertTriangle` icon with tooltip listing `missingTitles`.
**Files:** `components/governance/TitleAssignmentDialog.impl.tsx`, `components/sidebar/TeamCard.tsx`
**Spark task:** ALREADY APPLIED — HEAD has `2b8d1158` ("fix: SCEN-010 P0-002/P0-003 UI/UX around title dialog and team cards") and both `storedTitle` state + `composition` state with AlertTriangle badge are present in the current files. Skip.

---

## f463b4da — BUG-FIX — applied: yes
**Title:** fix(delete-agent): honor "Also delete agent folder" checkbox end-to-end
**Bug:** Three compounding root causes: (1) `DeleteAgentDialog` had no checkbox at all — `onConfirm()` took no args so user intent could not reach the API. (2) `app/page.tsx` `handleDeleteAgent` always called DELETE without a folder-delete signal. (3) `DELETE /api/agents/[id]` had no code path to remove the agent's `workingDirectory`. Additionally, `.git` subdirectory had readonly pack files that caused default `fs.rm` (without `force`) to fail silently, leaving `.git` behind (SCEN-022 root cause).
**Fix:** (a) Add "Also delete agent folder" opt-in checkbox to `DeleteAgentDialog`, route `deleteFolder` boolean via `onConfirm(deleteFolder?)`. (b) Thread `deleteFolder` through `AgentProfile.tsx` prop and `onDeleteAgent(agentId, deleteFolder?)`. (c) `handleDeleteAgent` in `app/page.tsx` appends `?hard=true&deleteFolder=true` when `deleteFolder===true`. (d) `DELETE /api/agents/[id]/route.ts`: parse `deleteFolder` param, resolve `workingDirectory` BEFORE registry delete, enforce strict containment under `~/agents/`, then call `fs.rmSync(path, { recursive: true, force: true })` after registry delete — `force:true` is mandatory to remove git readonly pack files.
**Files:** `components/DeleteAgentDialog.tsx`, `components/AgentProfile.tsx`, `app/page.tsx`, `app/api/agents/[id]/route.ts`
**Spark task:** ALREADY APPLIED — HEAD has `bf9eff21` ("fix: bugs, authContext, ChangeClient, hook cleanup, deleteFolder") and current `components/DeleteAgentDialog.tsx` contains `deleteFolder` state + checkbox. Skip.

---

## f5dceba9 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): add UI-side session-browser types (Phase 3)
**Files:** `types/sessions-browser.ts`
**Spark task:** ALREADY APPLIED — `types/sessions-browser.ts` exists on HEAD and HEAD has `73ae30f1` ("feat(jsonl-reader): add UI-side session-browser types (Phase 3)"). Skip.

---

## fa6f7f28 — DOCS — applied: no
**Title:** docs: patch specs for 3 external plugins (MANAGER escalation, MAINTAINER lifecycle, AUTONOMOUS privileges)
**Files:** `docs_dev/plugin-patch-ai-maestro-assistant-manager-agent-2026-04-17.md`, `docs_dev/plugin-patch-ai-maestro-autonomous-agent-2026-04-17.md`, `docs_dev/plugin-patch-ai-maestro-maintainer-agent-2026-04-17.md`
**Spark task:** These are `docs_dev/` files (gitignored). They are MISSING from disk. The commit contains patch specification documents for applying to 3 external plugin repos — they are not code fixes but rather change instructions for external repos (`Emasoft/ai-maestro-assistant-manager-agent`, `Emasoft/ai-maestro-maintainer-agent`, `Emasoft/ai-maestro-autonomous-agent`). The MANAGER escalation guidance was independently committed on HEAD (`7b345b3e`). The MAINTAINER and AUTONOMOUS patch specs are the deliverables that were supposed to be applied in separate sessions. Since these are docs_dev/ scratch files for external repos and HEAD has `7b345b3e` covering the MANAGER escalation part, this is low-priority. N/A for code re-application; the external plugin repos would need separate sessions if the MAINTAINER lifecycle and AUTONOMOUS privilege specs still need to be applied.

---

## fda5fdda — FEATURE — applied: yes
**Title:** feat(jsonl-reader): useJsonlSession hook for Sessions tab (Phase 3)
**Files:** `components/agent-profile/sessions/useJsonlSession.ts`
**Spark task:** ALREADY APPLIED — file exists on HEAD and `b19b146b` ("feat(jsonl-reader): useJsonlSession hook for Sessions tab (Phase 3)") is in HEAD log. Skip.

---

## fe460049 — FEATURE — applied: yes
**Title:** feat(jsonl-reader): wire Sessions tab into AgentProfilePanel (Phase 3)
**Files:** `components/AgentProfilePanel.tsx`
**Spark task:** ALREADY APPLIED — HEAD has `e69c39f1` ("feat(jsonl-reader): wire Sessions tab into AgentProfilePanel (Phase 3)") and current `AgentProfilePanel.tsx` shows `'sessions'` in the `TopTab` union with count badge. Skip.

---

## ff3066fa — TEST — applied: yes
**Title:** test(scen-023): add R17 exhaustive surface audit scenario (WT-017#3)
**Files:** `tests/scenarios/SCEN-023_r17-exhaustive-surface-audit.scen.md`
**Spark task:** ALREADY APPLIED — file exists on HEAD and `98277c4d` is in HEAD log. Skip.

---

## Summary

| SHA | Classification | Applied |
|-----|---------------|---------|
| efda226a | INFRA | yes |
| f12bc60a | FEATURE | yes |
| f2ac0e6a | BUG-FIX | yes |
| f463b4da | BUG-FIX | yes |
| f5dceba9 | FEATURE | yes |
| fa6f7f28 | DOCS | no (docs_dev/ files, gitignored, low priority) |
| fda5fdda | FEATURE | yes |
| fe460049 | FEATURE | yes |
| ff3066fa | TEST | yes |

**Total: 2 bug-fixes / 4 features / 1 docs / 1 infra / 1 test — 8 already applied, 1 not applied (docs_dev/ gitignored — no action needed for code)**
