# HW72YBZW grant-surface proposal card — authored 2026-09-27

**Card:** `RWA6YD80` — `design/proposals/TRDD-20260927_011609+0200-RWA6YD80-grant-surface-for-userpermitsmanagercollaboration-route-ui-a.md`
**Title:** Grant surface for userPermitsManagerCollaboration — route UI and producer wiring
**Column:** proposal · **task-type:** feature · **min-approval-requirement:** manager · **author:** main-agent@ai-maestro

## What it contains

Sections: Problem, Root cause, Proposed fix, Verification, Estimated risk, Acceptance (6 boxes), Approval log (empty note re: parent HW72YBZW at human_review).

- Problem: R39.9 standing permission has storage+default ruled (HW72YBZW 2026-08-22) but no grant surface — dead letter.
- Fix: UserRecord field beside assistantAgentId (types/user.ts:69), PATCH on /api/governance/users (GET-only today, exposes assistantAgentId at line 47), UI toggle in `components/HumanUserPanel.tsx` (verified: it is the human user's own panel, reads /api/governance). No auto-grant.
- In-scope per parent's acceptance list: producer wiring, same-commit lock-test deletion (tests/unit/communication-graph-user-routing.test.ts:217), GOVERNANCE-ENFORCEMENT-MAP R39.5/R39.7 re-upgrade.
- Verification: gate-neuter reddens exactly the flag-gated allow; absent-field reads as deny.
- Risk: MED-HIGH (security boundary; branch unreachable, starts from deny-all).

## Facts verified before writing

- `/api/governance/users` route.ts: GET only, `assistantAgentId: u.assistantAgentId` at line 47.
- Lock test at tests/unit/communication-graph-user-routing.test.ts:217 ("NO PRODUCTION CALLER builds an assistantSender block").
- `userPermitsManagerCollaboration` lives only in lib/communication-graph.ts:83 (type) and :394 (read).
- HumanUserPanel.tsx exists, is the local human user's chat-only panel (app/page.tsx), fetches /api/governance.

## Deviations from the task brief

- `--parent HW72YBZW` was accepted by trddgrep but produced ERROR `GRAPH-PARENT-IS-DERIVED` (HW72YBZW is itself an EHT of SPS63XHA — the depth-1 rule forbids a derived card being a parent). Tried reparenting to SPS63XHA, but that left a half-written derivation edge (SPS63XHA.eht does not name RWA6YD80), so removed the frontmatter parent line per the brief's fallback: the HW72YBZW reference lives in the BODY (Problem, Root cause, Approval log) only.
- Final `trddgrep validate RWA6YD80`: zero findings.

Card is NOT committed (task says author only; commit is the orchestrator's).
