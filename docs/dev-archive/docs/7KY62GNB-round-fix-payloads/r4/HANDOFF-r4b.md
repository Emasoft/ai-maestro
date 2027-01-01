# Handoff r4b (TRDD-7KY62GNB) — after both round-2 reviews (a38dd8c750bd6300f, af182b603711955c8)

Tree: round 2 UNCOMMITTED (C4 staged rename to archived; E SQG3WBX8 untracked; D2 7N3XAFKS, parent, plan, D9VQWLCS unstaged).
Diffs: scratchpad r3-staged.diff / r3-unstaged.diff. D9VQWLCS already released to todo (WORKER-REPORT-d9.md).

## MEASURED 2026-10-23 (this session, read of lib/trdd-doctor.ts + lib/trdd-vocabulary.ts + lib/trdd-graph.ts)
- ai-maestro doctor reads `decision:` refs from `blocked-by:` (decisionRefList(fm[blocked-by]), doctor :1206), NOT from unblock-when.
  A decision ref in blocked-by fires BLOCKER-DECISION-PENDING (warn) and SUPPRESSES BLOCKER-RELEASED.
  Grammar: `decision: <text>` (quoted in a flow list when it has spaces); empty text = malformed.
- BLOCKER-RELEASED requires every card blocker in SHIPPED = {complete, completed, published, live} (vocabulary :178);
  cancelled/superseded do NOT release. Janitor `trdd:<id> terminal` uses TERMINAL (incl. cancelled/superseded) but a
  `decision:` predicate in unblock-when never auto-clears there, so keep both.
- So: put `"decision: janitor release stops moving the slug design folder in-tree"` in BOTH D2 and E `blocked-by:`
  (and keep the decision: predicate in unblock-when). Clearing it = the supervising session records the janitor
  release version in the card and removes the ref.

## Pending (r4b worker brief, then ONE review fork = round 2 of 2, then commit by explicit pathspec)
See the summary pending list: janitor delta split out of C9 (advisor), pre-block-column todo on D2/E, E boxes 1/2/4 +
ownership line + "transitively gated via D2" + scope incl server lib/pillar copy (or cite D3 98SYFA1K), D2 stale
"C1 and D1 only" sentence + blank line + who clears decision, plan D-line "C1, D1 and C9", C5 DD8 slug-row note,
parent STATE block, verify C9 janitor-delta box. Commit message corrects 64d75440f claims.
