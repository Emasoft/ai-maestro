# AMAA Governance Fixes Report

**Date**: 2026-03-27
**Commit**: `07e829e` on `/tmp/ai-maestro-architect-agent` (branch: main)

## Category E Fixes (3 items)

| # | File | Fix Applied |
|---|------|-------------|
| E1 | `skills/amaa-design-communication-patterns/references/edge-case-protocols.md` | Added governance note above section 3.0 clarifying that `amaa-api-researcher` and `amaa-documentation-writer` are Claude Code Task subagents (not AI Maestro agents), so direct messaging is permitted without COS routing. |
| E2 | `skills/amaa-design-communication-patterns-ops/references/edge-case-protocols.md` | Same fix as E1 (duplicate -ops variant). |
| E3 | `skills/amaa-session-memory/references/record-keeping-formats.md` | Added inline comment in the `sub_agents` JSON array: "These are Claude Code Task subagents (not AI Maestro agents) -- no governance routing required." |

## Rationale

ARCHITECT (MEMBER in closed team) messaging `amaa-api-researcher` and `amaa-documentation-writer` directly is acceptable because these are Claude Code Task subagents spawned within the ARCHITECT's own session, not independent AI Maestro agents. The clarifying notes distinguish the two concepts to prevent future audit false positives.
