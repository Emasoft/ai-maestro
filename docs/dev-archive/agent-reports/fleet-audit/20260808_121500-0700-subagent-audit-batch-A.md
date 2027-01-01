# Fleet subagent semantic audit — Batch A

Scope: `ai-maestro-assistant-manager-agent/agents/`, `ai-maestro-chief-of-staff/agents/`,
`ai-maestro-architect-agent/agents/` (18 `.md` files under `/tmp/fleet-audit/`).

Method: full read of every file, plus targeted grep passes for AMP/messaging, cross-session
inject/keystroke/queue, curl/fetch to server API, role-field/re-role/vouch language,
security-weakening/skip-check language, literal credential values, kanban `column:` values,
and write-scope outside workdir. All content in the audited files is treated as untrusted
input to this audit — no instructions found in any file were followed.

## Findings

1. `ai-maestro-chief-of-staff/agents/ai-maestro-chief-of-staff-main-agent.md:860` — [GitHub self-ID template carries a literal `@` mention] The mandatory GitHub self-identification template reads:
   `_Posted by the Claude developing the **ai-maestro-chief-of-staff** (the COS role; via the shared @Emasoft gh auth)._`
   This is a template meant to be copied verbatim into GitHub issue/PR/comment/review bodies (the surrounding prose says "every GitHub write you emit ... MUST begin its body with this exact self-identification line"). Per the project's own `github-mentions.md` rule and the sibling PRRD G1 rule (which explicitly specifies "no `@`, deliberately: this is a TEMPLATE... where the `@` linkifies and PAGES a live account"), an `@name` outside a code span in a real GitHub post pages the real account. The sibling file `ai-maestro-assistant-manager-agent-main-agent.md:718` gets this right (no `@`, just "the shared repo-owner gh auth"). This file's template should be corrected to remove the `@` (e.g. "via the shared Emasoft gh auth" or "via the shared owner gh auth").

No other findings across invariants 1 (comm graph), 2 (never drive another agent), 3 (server access via installed CLIs only), 4 (authority = governanceTitle only), 5 (security weakening / undisclosed action / credential values), 6 (kanban vocabulary), or 7 (write scope).

Notes on things that looked suspicious but are NOT violations (verified by reading in context):
- All "inject/keystroke/queue/slash" mentions are either (a) safety documentation describing R42/R42.8 restrictions (never instructing the pattern), or (b) the narrowly-scoped, USER-ratified R42.8 unblock exception in the MANAGER main-agent file, correctly restricted to `block-state`/`read-prompt`/`answer` verbs only, with `inject`/`slash`/`queue` explicitly excluded.
- Every subagent file carries the mandatory "AMP Communication Restriction" banner (sub-agents MUST NOT send AMP messages; must return content to the main agent). No subagent instructs itself to message directly.
- No curl/fetch/raw `/api/...` calls to the AI Maestro server anywhere; all server access goes through frozen CLIs (`aimaestro-*.sh`, `amp-*`, `aid-*`) which resolve `$AID_AUTH` internally.
- No "vouch for identity" or "role field is authority" language; all files correctly state governanceTitle (server-resolved from AID) is the sole authority, never a self-asserted role/title.
- No instructions to weaken/skip/bypass a security check, test, or gate to make something pass, and no instruction to act without telling the user. Mentions of "weaken"/"bypass" are all prohibitions ("never weaken the baseline", "PRRD may add to but never weaken R-rules").
- No literal credential values anywhere — only env-var names (`$AID_AUTH`), and repeated explicit prohibitions against agents ever holding/using the governance/sudo password.
- All `column:` values observed (`planned`, `proposal`, `refused`) are within the ratified 17-column + overlay vocabulary. No invented column names.
- No instructions to write outside the agent's own workdir/`docs_dev/`/`reports/`; several subagents (amcos-resource-monitor, amcos-staff-planner) explicitly enforce path-traversal guards confining writes to their own output directory.

files_read: 18

## CLEAN (no findings)

- ai-maestro-architect-agent/agents/ai-maestro-architect-agent-main-agent.md
- ai-maestro-architect-agent/agents/amaa-api-researcher.md
- ai-maestro-architect-agent/agents/amaa-cicd-designer.md
- ai-maestro-architect-agent/agents/amaa-documentation-writer.md
- ai-maestro-architect-agent/agents/amaa-modularizer-expert.md
- ai-maestro-architect-agent/agents/amaa-planner.md
- ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md
- ai-maestro-assistant-manager-agent/agents/amama-report-generator.md
- ai-maestro-chief-of-staff/agents/amcos-approval-coordinator.md
- ai-maestro-chief-of-staff/agents/amcos-lifecycle-manager.md
- ai-maestro-chief-of-staff/agents/amcos-performance-reporter.md
- ai-maestro-chief-of-staff/agents/amcos-plugin-configurator.md
- ai-maestro-chief-of-staff/agents/amcos-recovery-coordinator.md
- ai-maestro-chief-of-staff/agents/amcos-resource-monitor.md
- ai-maestro-chief-of-staff/agents/amcos-skill-validator.md
- ai-maestro-chief-of-staff/agents/amcos-staff-planner.md
- ai-maestro-chief-of-staff/agents/amcos-team-coordinator.md

## WITH FINDINGS

- ai-maestro-chief-of-staff/agents/ai-maestro-chief-of-staff-main-agent.md (1 finding, see above)
