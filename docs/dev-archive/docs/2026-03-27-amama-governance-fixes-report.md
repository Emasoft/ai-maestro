# AMAMA Governance Violations Fix Report

**Date**: 2026-03-27
**Commit**: 4e7b101 on `/tmp/ai-maestro-assistant-manager-agent` (main branch)
**Files modified**: 15 files, 106 insertions, 215 deletions

## Category A: Team Creation (5 items) — FIXED

All team creation instructions changed from "AMAMA creates teams via POST /api/teams" to "Request user to create team via dashboard."

| # | File | Change |
|---|------|--------|
| A1 | `amama-amcos-coordination/SKILL.md` | "Create Teams/Agents" -> "Register Agents" + user creates team; output table updated; example changed from PATCH COS to user-assigned COS verification |
| A2 | `amama-amcos-coordination/references/creating-amcos-procedure.md` | Overview rewritten (USER-only); Key Principle #5 changed to USER authority; Team Creation section removed API call, replaced with USER-ONLY note; Step 2 and Step 3 replaced with user requests; Success criteria updated; Troubleshooting COS section updated |
| A3 | `amama-amcos-coordination/references/workflow-checklists.md` | "Create AI Maestro team" -> "Request user to create team via dashboard"; "Assign COS role" -> "Request user to assign COS role"; success criteria updated; routing checklist COS fallback updated |
| A4 | `amama-amcos-coordination/references/success-criteria.md` | "AI Maestro team created" -> "User created AI Maestro team via dashboard"; "COS role assigned" -> "User assigned COS role via dashboard" |
| A5 | `amama-amcos-coordination/references/spawn-failure-recovery.md` | Decision tree: "Create/fix team, RETRY" -> "Escalate to user"; Step 5 retry loop replaced with user escalation; Step 6 retry fallback replaced with user diagnostic; Example 1 updated to suggest user retry |

## Category B: COS Assignment/Removal (5 items) — FIXED

All COS assignment/unassignment API calls changed to "Request user to assign/remove COS via dashboard."

| # | File | Change |
|---|------|--------|
| B1 | `amama-amcos-coordination/references/creating-amcos-instance.md` | Title: "AMAMA Exclusive" -> "USER Exclusive"; Section 1 rewritten for USER authority; Assignment API call replaced with USER-ONLY note; Unassigning COS section replaced with USER-ONLY note; Verification checklist PATCH line updated |
| B2 | `amama-amcos-coordination/references/creating-amcos-procedure.md` | (Covered by A2 edits — Step 3 and COS Assignment section both updated) |
| B3 | `amama-approval-workflows/references/governance-request-types.md` | Types 3 (assign-cos) and 4 (remove-cos) marked as USER-ONLY operations with explicit notes |
| B4 | `amama-approval-workflows/references/rule-14-enforcement.md` | assign-cos and remove-cos rows marked as USER-ONLY in mapping table |
| B5 | `amama-amcos-coordination/references/workflow-examples.md` | Example 5 updated for user-driven COS assignment; recovery quick reference updated |

## Category C: Messaging Restrictions (6 items) — FIXED

All self-imposed messaging restrictions removed. Changed to "AMAMA CAN message any agent directly. Routing via AMCOS is preferred for delegation but not required."

| # | File | Change |
|---|------|--------|
| C1 | `amama-role-routing/SKILL.md` | Overview: removed "never contacts directly"; routing targets: added "or directly if urgent"; example: added direct option |
| C2 | `amama-role-routing/references/routing-rules.md` | IMPORTANT section: removed "never communicates directly", added AMCOS-preferred-but-not-required language |
| C3 | `amama-role-routing/references/governance-and-specializations.md` | CRITICAL section: removed "do NOT communicate directly with AMAMA"; added UNRESTRICTED messaging note; clarified AMCOS is preferred route not mandatory |
| C4 | `amama-user-communication/references/handoff-protocol.md` | Step 3: added "(preferred) or directly to specialist if urgent" |
| C5 | `amama-user-communication/references/response-templates.md` | Template: "(via AMCOS)" -> "(via AMCOS, or directly if urgent)" |
| C6 | `amama-user-communication/references/workflow-examples.md` | Workflow 1: added "or directly to the Orchestrator if urgent" |
