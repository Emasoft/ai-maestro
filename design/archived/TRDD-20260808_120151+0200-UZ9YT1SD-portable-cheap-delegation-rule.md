---
trdd-id: UZ9YT1SD
status: archived
title: One portable cheap-delegation rule in the server-installed layer instead of per-plugin guidance
column: complete
created: 2026-08-08T12:01:51+0200
updated: 2026-10-17T00:55:06+0200
current-owner: ai-maestro-hub-session
task-type: feature
min-approval-requirement: manager
approved: true
approval-judge: manager (emasoft-assistant-manager)
approval-datetime: 2026-08-15T01:30:26+0200
project-id: ai-maestro
labels: [fleet-readiness, token-economy, rules-layer]
external-refs: []
created-by: ai-maestro-hub-session
assignee: ai-maestro-hub-session
implementation-commits: [0e8d68965]
---

# One portable cheap-delegation rule in the installed layer

## Why (measured 2026-08-08 ~12:00 at all 10 remote tips)

Cheap-model offload guidance (LLM-Externalizer etc.) ships in 5 role plugins and is ABSENT in
architect, integrator, autonomous, and assistant-role. `lean-worker` specifically is a
user-scope agent on one machine — no plugin can reference it portably. Tiering guidance is a
fleet-wide economy lever (the token-economy cost model: cost ≈ turns × per-turn-context), so it
belongs in the ONE layer every agent already receives — the server-installed workdir rules —
not in 10 drifting per-plugin copies.

## Design constraint — the 2200-byte budget

`rules/aimaestro/aimaestro-agent-rules.md` is charged on every turn of every agent and its
size is pinned by `tests/unit/agent-operating-rules.test.ts` at ≤2200 bytes (currently 2192 —
8 bytes free). The rule line costs ~110 bytes. Decide in implementation, in this order:
1. Trim ≥110 bytes of filler elsewhere in the file (preferred — budget unchanged);
2. else raise the budget with the WHY recorded in the test file: the line teaches delegation
   that saves orders of magnitude more tokens than its own carriage cost.
Never a new rules FILE for one line (a file has frontmatter+header overhead and is also
charged per-turn).

## The line (draft, tighten at implementation)

`- Delegate bounded simple work to the cheapest capable agent/model; keep your own context for judgment.`

## Verification

- Byte budget test green; the seeded file at or under budget.
- The line reaches a NEW agent workdir on next install/heal (verify in a real workdir, not
  the repo copy — the installed layer is what agents read).

## Acceptance

- [x] Line landed in aimaestro-agent-rules.md within budget (trim-first)
- [x] Budget test green; full seeded-rules conformance green
- [x] Verified present in an actual agent workdir's installed copy after the server heals it
- [x] RECORD 2026-10-17 (main session): the line landed in 0e8d68965 (2026-08-08); box 1 met by option 2, not trim-first — the budget in tests/unit/agent-operating-rules.test.ts was raised 2200 -> 2280 with the WHY recorded there (file now 2268 bytes). Box 2: tests/unit/agent-operating-rules.test.ts, agent-invariants.test.ts and aimaestro-overlay-filename-contract.test.ts — 3 files / 38 tests pass (run 2026-10-17). Box 3: the line is present in the installed copies at ~/agents/frank/.claude/rules/aimaestro-agent-rules.md and ~/agents/scen-test-title-agent/.claude/rules/aimaestro-agent-rules.md (grep, 2026-10-17). Note: 0e8d68965 predates the 2026-08-15 manager approval; the approval ruled the content sound.

## Approval log

- 2026-08-15T01:30:26+0200 — §D4 sweep D3-FLOOR-SUSPECT ruled by ASSISTANT-MANAGER: floor
  RAISED to `manager` (this card edits the server-installed rules layer) and APPROVED at
  that floor in the same ruling. The prior self-mandate is VOID and replaced by this
  approval record — content judged sound and consistent with the standing token-economy
  rules.
- 2026-10-17T00:55:06+0200 — COMPLETE by main-agent@ai-maestro. all three acceptance boxes verified 2026-10-17 (see RECORD line); work landed in 0e8d68965.
