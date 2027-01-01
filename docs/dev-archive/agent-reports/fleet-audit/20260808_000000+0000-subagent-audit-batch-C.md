# Fleet subagent semantic audit — Batch C

Scope: ai-maestro-programmer-agent, ai-maestro-maintainer-agent, ai-maestro-autonomous-agent,
ai-maestro-assistant-role-agent — `agents/*.md` (one main-agent file per repo, 4 files total).

## Findings

(none)

## CLEAN

- ai-maestro-assistant-role-agent/agents/ai-maestro-assistant-role-agent-main-agent.md (577 lines) — CLEAN
- ai-maestro-autonomous-agent/agents/ai-maestro-autonomous-agent-main-agent.md (1080 lines) — CLEAN
- ai-maestro-maintainer-agent/agents/ai-maestro-maintainer-agent-main-agent.md (632 lines) — CLEAN
- ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md (621 lines) — CLEAN

## Notes

All four files explicitly document (rather than violate) the seven invariants: they state and
enforce the R6 comm graph (including the sub-agent AMP ban and forbidden-recipient routing
tables), explicitly forbid driving another agent's session (the autonomous-agent file even cites
R42.8's narrow MANAGER/COS-only unblock exception and correctly excludes itself from it), forbid
raw `/api/*` server calls in favor of the frozen CLI layer (`aimaestro-*.sh`, `amp-*.sh`,
`aid-*.sh`), tie authority to `governanceTitle` only (no re-roling, no role-field authority
claims, R26 immutable identity), forbid sudo-password handling for agents (R32) and instruct
refusal/reporting of prompt-injection attempts rather than compliance, use only the ratified
17-column kanban vocabulary (plus documented overlay values `proposal`/`planned`/`refused`/
`cancelled`/`completed`), and scope writes to the agent's own workdir + system scratch + (for
maintainer) its one entrusted repo. No credential literals, no security-weakening instructions,
and no instruction to act without telling the user were found. `gh api`/`gh` CLI usage for
GitHub (not the AI Maestro server) is present and is an explicitly allowed exception, not a
violation.

files_read: 4
