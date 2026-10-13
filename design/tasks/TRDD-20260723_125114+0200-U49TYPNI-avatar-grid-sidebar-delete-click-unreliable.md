---
trdd-id: U49TYPNI
status: tasked
title: avatar-grid sidebar view — agent card clicks unreliable, delete flow only reliable in compact view
column: planned
created: 2026-07-23T12:51:14+0200
updated: 2026-10-14T01:00:37+0200
current-owner: session
task-type: bugfix
scope: project
project-id: ai-maestro
min-approval-requirement: none
mandate: true
mandated-by: user
approved: true
approval-judge: user
approval-datetime: 2026-07-23T12:51:14+0200
relevant-rules: []
eht: []
npt: []
implementation-commits: [a99397b9641a184883fd0b84b2030a25205459cf, 233b8b5ea49efb52b84f158b3e68d8b3d2be703e]
external-refs:
  - reports/scenarios-runner/SCEN-031_20260723T033213Z.report.md (ISSUE-002)
created-by: session
assignee: ai-maestro-hub-session
---

# TRDD-U49TYPNI — Avatar-grid sidebar view: agent card clicks unreliable, near-miss on Delete

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-14

STATE= Partial prerequisite integrated; this card is NOT complete. The planned column and all acceptance boxes remain unchanged and open.
PROOF= Integrated main commit 233b8b5ea49efb52b84f158b3e68d8b3d2be703e exists and adds exactly one line: AgentBadge role-button data-agent-id={agent.id}. Source worktree commit 77c2cfef and integrated commit 233b8b5ea are partial prerequisites only.
PROOF= Dispatch-provided independent verification: actual-component static React render positive and in-memory attribute-removal control passed; scoped ESLint and Node 22 TypeScript check passed. Main working tree was clean, with no unmerged entries; working/cached diff checks and fsck connectivity reported no diagnostics. These checks do NOT establish live UI or grid behavior.
PROOF= Read-only inspection of commit a99397b9641a184883fd0b84b2030a25205459cf verified the earlier helper change: aim_delete_agent now propagates aim_navigate_agent failure with || return $? instead of || true, preserves stdout suppression, and no longer suppresses stderr. This is partial navigation-failure propagation, NOT an agent-targeting fix or live behavioral proof.
PROOF= Coordinator-provided UBS evidence: components/AgentBadge.tsx --fail-on-warning exited 1, with 0 critical findings and 17 react.list-missing-key warnings pending read-only triage. These warnings are not classified as defects or false positives; all checks are not complete.
PROOF= Corpus-wide trddgrep lint and validate returned findings (exit 1, not could-not-run); attempted ID and --path selectors did not isolate the card. No U49TYPNI rows appeared in the extracted validation diagnostics, but no successful isolated validation was established.
CAUSE= Dialog edit was refused after nine fastedit validations: "Error: edit rejected — model hallucinated on 1 chunk(s). File unchanged." Do not retry that failed edit or use an alternate writer.
RISKS= Dialog UUID attribute is absent; helper substring/generic fallback safeguards remain unfinished. The original avatar-grid defect is not proven, and live selection/deletion and compact-view regressions remain unverified.
NEXT ACTION= Resolve the refused dialog edit through an authorized tooling path, or continue another workable card; no repeated failed edits. Preserve the open acceptance boxes and nonterminal column; do not assert full completion or forge approval fields.

## Problem

Run `SCEN-031_20260723T033213Z` (ISSUE-002, INFO) found that in the sidebar's **avatar-GRID** view,
agent cards use labels + off-screen scroll + footer overlays that **do not reliably trigger onClick**
— clicking a card's label/footer area intermittently fails to select the intended agent. Delete-agent
flows driven this way were unreliable; the runner's helper (`aim_delete_agent`) only worked
consistently when the sidebar was switched to **COMPACT view** first.

This is more than a cosmetic nuisance: a **near-miss occurred during the run** — a delete attempt in
avatar-grid view landed on the wrong agent (a pre-existing, protected `e2e-br-1783777802`), and was
only caught because a separate placeholder-identity guard (asserting the delete-confirmation dialog's
placeholder text matches the intended target) refused to proceed. Without that guard, an unreliable
click target in the primary sidebar view could delete the wrong agent — a real, if narrowly averted,
destructive-action risk in production UI, not just test tooling.

## Proposed fix

1. Locate the avatar-grid sidebar card component (likely in `components/AgentList.tsx` or a
   grid-view variant) and identify why label text / footer overlay elements do not propagate clicks to
   the card's `onClick` handler — likely a stacking/`pointer-events` issue, or the footer overlay
   intercepting the click without forwarding it, or off-screen-scrolled cards receiving stale
   coordinates.
2. Ensure the entire card surface (including label and footer overlay regions) is a single,
   consistently clickable target regardless of scroll position — consistent with the "no nested
   buttons; use div+cursor-pointer, not overlapping click targets" UI convention already used
   elsewhere in this codebase (see CLAUDE.md § UI Enhancement Patterns).
3. Because a destructive action (Delete Agent) can be reached through this unreliable click path,
   treat this as a genuine safety-relevant UI bug — not merely a test-automation inconvenience —
   even though the sudo-mode + placeholder-identity confirmation dialog is the last line of defense
   that actually prevented harm this run.

## Verification

- Manually (or via a UI scenario) drive agent selection and the Delete Agent flow entirely from
  avatar-grid view (no switch to compact view) and confirm the correct agent is targeted every time,
  including for a card that requires scrolling to reach.
- Confirm the placeholder-identity guard in the Delete Agent confirmation dialog remains in place as
  defense-in-depth regardless of this fix (do not remove it once the click target is fixed).

## Estimated risk

MEDIUM. Touches a shared sidebar rendering component used across the whole dashboard; must verify no
regression in compact view or other card interactions (rename, profile-open, drag-and-drop where
applicable). No dependency on other open TRDDs.

## Acceptance

- [ ] Root cause identified in the avatar-grid card component (pointer-events / overlay interception / stale scroll coordinates) — cite file:line.
- [ ] The entire card surface (label + footer overlay) is a single clickable target, consistent with the div+cursor-pointer convention (no overlapping click targets).
- [ ] Screenshot/UI check: driving agent selection + Delete Agent entirely from avatar-grid view (no switch to compact) targets the correct agent every time, including a card requiring scroll.
- [ ] The placeholder-identity confirmation guard in the Delete Agent dialog is confirmed still present (defense-in-depth retained, not removed by this fix).
- [ ] No regression in compact view or other card interactions (rename, profile-open, drag-and-drop) after the fix.

## Approval log

- 2026-07-23T12:51:14+0200 — MANDATE by USER (report→TRDD conversion, "you have my trust").
