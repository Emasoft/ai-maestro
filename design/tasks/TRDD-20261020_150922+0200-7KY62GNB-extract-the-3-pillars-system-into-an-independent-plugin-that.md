---
trdd-id: 7KY62GNB
title: Extract the 3-pillars system into an independent plugin that other plugins can depend on
column: planned
status: tasked
created: 2026-10-20T15:09:22+0200
updated: 2026-10-20T15:09:22+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T15:09:22+0200
---

# Extract the 3-pillars system into an independent plugin that other plugins can depend on

USER goal 2026-10-20: 'make a independent plugin version of the 3-pillars system to use as dependency for all other plugins'. RECON COMPLETE (/tmp/3pillars-plugin-recon.md, 532 lines). CLOSURE: 26 TS/MJS files + 2 entries + 4 leaves = 13,668 LOC; 18 lift as-is, 7 need edits, 7 stay; ZERO Next.js/app imports in the offline closure. The corpus root is ALREADY external-capable (lib/pillar/kinds.ts:232 defaultDesignDirFor(cwd) = cwd + design/, overridable by --design-dir; verified live against a synthetic foreign corpus). Only the WRITE GATE is checkout-keyed, and it re-keys to the plugin root. BLAST RADIUS: 110 files in ai-maestro (10 app/api/trdd routes, 27 lib/, 14 scripts/, server.mjs, 58 tests) + three-pillars-spec-conformance.test.ts, aimaestro-overlay-filename-contract.test.ts, one-json-io-implementation.test.ts, docs/GOVERNANCE-RULES.md 0, and the janitor's rules_installer.py. PHASES: 0 Freeze+baseline (byte + scope-semantics pin) - 1 Plugin skeleton + launcher rewrite + Node pin + native-module story (RISKIEST) - 2 Move the library + 3 entry points, old copies become shims - 3 Rules move (janitor surrenders the 3 IND files; two rule files split; the spec moves) - 4 ai-maestro re-points and the old copies go (the 110-file blast is paid here) - 5 Python parity across the TS plugin, ai-maestro-plugin's 2471-LOC Python pillar scripts, and the janitor's trdd_common.py. RULE MOVEMENT: the 3 IND universal bases (trdd-design-tasks, prrd-design-rules, universal-kanban) MOVE to the plugin (already plugin-shipped by the janitor, so it is a transfer of ownership and the janitor's installer must stop pushing them); the 6 DEP harness overlays STAY in ai-maestro except aimaestro-pillar-cli-usage.md which SPLITS; governance-trdd-kanban.md SPLITS (CLI half to plugin, approval half to ai-maestro) and currently has NO canonical home in either repo; project-local rules STAY. PHASE 1 RISKS: the write gate's 'inside the ai-maestro checkout' semantic becomes false and CLAUDE_PLUGIN_ROOT is ephemeral per update; better-sqlite3 is ABI-locked and needs a host C++ toolchain or per-platform prebuilts (the dev-browser precedent ships a prebuilt binary); the Node pin must be re-established from zero and must NOT repeat scripts/pin-node.sh's silent zsh degradation (measured bash v22.23.1 vs zsh v26.5.0, past engines <26). FIVE OWNER QUESTIONS: (1) does the plugin REPLACE the janitor's ownership of the IND bases or sit beside it - two plugins pushing ~/.claude/rules/ will fight; (2) who owns governance-trdd-kanban.md, which has no source in either repo today; (3) is ai-maestro-plugin's Python pillar implementation retired or is it the server-side path - two live implementations of one normative contract is the drift surface; (4) does the plugin ship a memgrep equivalent or depend on the janitor's Rust memgrep via a dependencies entry; (5) is better-sqlite3 acceptable as a plugin dependency at all - if not the index format is a Phase-1 decision.

## Approval log

- 2026-10-20T15:09:22+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
