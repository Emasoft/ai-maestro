# #32 — Governance violation: plugins write per-agent state outside the agent working directory — breaks AI Maestro backup + host migration

author: Emasoft · created: 2026-05-21T18:32:37Z · updated: 2026-07-28T14:02:05Z

---

## Symptom

Across at least one AI Maestro role-plugin (`Emasoft/ai-maestro-maintainer-agent`), per-agent state is being written to **host-global paths** instead of the agent's own working directory. Concretely, those plugins read/write:

| Path | Plugin | Purpose |
|---|---|---|
| `~/.aimaestro/maintainer/<agentId>/processed-issues.json` | ai-maestro-maintainer-agent (`maintainer-patrol`) | Ledger of triaged GitHub issues |
| `~/.aimaestro/maintainer/<agentId>/branch-rules.json` | ai-maestro-maintainer-agent (`workflow-protect-branch`) | Cached default-branch ruleset (used by the agent's branch-rules-awareness loop) |
| `~/.aimaestro/maintainer/<agentId>/guardian-baseline.json` | ai-maestro-maintainer-agent (`maintainer-guardian`, new in PR) | Guardian Mode T1-T5 threat baseline |
| `~/.aimaestro/maintainer/<agentId>/guardian-state.json` | ai-maestro-maintainer-agent (`maintainer-guardian`, new in PR) | Per-patrol delta-vs-baseline state |
| `$HOME/agents/<agent-name>/workspace[-<sid8>]` | ai-maestro-maintainer-agent (`maintainer-fix`) | Per-session clone of the maintained repo |

All five live under `$HOME` on the host, **outside the AI Maestro agent's own working directory**.

## Why this is a governance violation

AI Maestro's value proposition has two pillars that this pattern silently breaks:

1. **Backup / recovery.** AI Maestro is supposed to be able to revive an agent even if the entire agent working folder is deleted. The backup snapshots the working folder; state living in `$HOME/.aimaestro/` is **invisible to the backup**, so after a restore the agent boots into a clean ledger, no Guardian baseline, no branch-rules cache, and starts re-processing already-handled issues / re-applying already-applied rulesets / re-flagging branch-rule changes that the user already vetted.

2. **Agent migration between hosts.** The user clicks "move agent from office laptop to home desktop" — AI Maestro exports the agent dir, ships it across, the new host re-imports. The new host's `$HOME/.aimaestro/` does NOT contain the per-agent subdirectory from the old host. The migrated agent boots blind: no ledger, no baseline, no branch-rules cache. **Migration is not actually portable.**

If other role-plugins in the marketplace follow the same pattern, the problem multiplies. This needs an audit across all plugins.

## Recommendation

AI Maestro should expose a **first-class env var** that points to the agent's own working directory (something like `AIMAESTRO_AGENT_DIR` or reuse `CLAUDE_PROJECT_DIR` if that's already wired). Every plugin should write per-agent state under that directory — for example:

\`\`\`bash
STATE_DIR="\$AIMAESTRO_AGENT_DIR/.state"   # NOT \$HOME/.aimaestro/...
mkdir -p "\$STATE_DIR"
\`\`\`

That way:

- The state lives where AI Maestro backups already snapshot.
- The state is part of the export bundle; migration just works.
- There's no per-host \`<agentId>\` collision when two agents share the same host.

If a working-dir env var already exists in AI Maestro, please point me at it and I'll fix the maintainer plugin in the open PR. If it doesn't yet exist, that's a separate AI Maestro feature request.

## Severity

Per the maintainer of this fork: \"this is a fundamental violation of the governance rule that forbids agents to write outside their own working dir. Do you understand that such thing is a disaster?\" — this rates as a **breaking design bug** that needs a coordinated fix across AI Maestro + all role-plugins in the marketplace.

## Audit scope

This issue documents only `ai-maestro-maintainer-agent`. **A sweep across `Emasoft/ai-maestro-plugins` and any sibling plugin marketplaces is required** to find all peers with the same pattern before the fix lands, otherwise migration will keep silently breaking for the unaudited plugins.

## Plugin PR context

The new Guardian Mode work in `ai-maestro-maintainer-agent` (PR not yet pushed) ADDS two more such files (`guardian-baseline.json`, `guardian-state.json`). Those will be relocated to the agent working directory in the same PR. The pre-existing files (`processed-issues.json`, `branch-rules.json`, `workspace`) need the same relocation — that's the in-PR cleanup the maintainer is now asking me to do.
