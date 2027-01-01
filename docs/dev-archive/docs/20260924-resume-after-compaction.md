> **DO NOT ACT FROM THIS FILE.** It is stale session scratch from ~20:10. The authoritative plan is the STATE block of
> TRDD-MQE5D28T (design/tasks/). Read that; this file is kept only as history.

# Resume note — branch fix/pillar-cli-issues-165-167 (2026-09-24 ~20:10)

Pointers only; details live in the cited reports/cards/commits.

## In flight at compaction
- Fork "author project-id cross-check" (identity-crosscheck): owns lib/trdd-identity.ts, lib/trdd-create.ts,
  scripts/trddgrep.mjs, tests/unit/trdd-identity.test.ts, tests/unit/trddgrep-new-and-move.test.ts.
  Report will land in reports/pillar-cli-fixes/*-identity-crosscheck.md. Check no neuter remains, tsc 0, commit
  by name with a class-level message, then a REVIEW fork.
- compose_agent_handoff (llm-ext) running in background.

## NEXT (in order)
1. Fix the 19 NEW full-suite failures vs main (report: reports/pillar-cli-fixes/verify/20260924_200500+0200-branch-full-verify.md):
   18 in tests/unit/pillar-cli-e2e (likely `new` without --author since 6e6f46a64 — tests must pass --author or run
   with a registry-free HOME; do NOT loosen the rule); 1 rotator-root-join-surface (likely 0f88d42dc); 1 pillar-graph-cli;
   1 teams-stats-verb. Root-cause each (rerun alone), fix in forks with disjoint files, commit.
2. Then finish the full verify: tsc, `ESLINT_USE_FLAT_CONFIG=false npx eslint . --quiet` vs main's 68, headless-router
   parity for trdd create/approve/refuse/archive/promote (do they delegate to the Next routes?), and whether
   `trddgrep append <id> <h> "--literal"` eats a `--` line.
3. DONE 2026-09-24 ~23:14 — #168 correction POSTED (then evidence-narrowed in place):
   https://github.com/Emasoft/ai-maestro/issues/168#issuecomment-5822320362 — DO NOT post it again.
   Remaining from it: mutation-check the `move` tests (trddgrep-new-and-move.test.ts:755, :783) and add a test that an
   invalid `--approver` string is refused on a PLAIN move.
   SUPERSEDED BY THE MQE5D28T STATE BLOCK — read that first; this note is session scratch.
4. Remaining lifecycle: step 4.6 `trddgrep archive <id|path>` verb (TRDD-4NISAY49; default approver per #168 grammar);
   step 6 specs via specgrep (3P-ZON-01/04/05/06/12), GOVERNANCE-RULES, overlay D4 overclaims revocation (watchdog is
   detect-only), overlay "unchanged…" qualifiers + janitor#308 pointer + diagram fixes; janitor #308 update; CORE issue
   for refused/ dependents.

## Owner decisions pending (put in the final report)
- SECURITY (live on public main): owner rights from rewritable assignee/created-by; agents can read ~/.aimaestro/host-keys;
  sandbox profile never applied (TRDD-O0RHX7K6 planned); AID tokens visible via ps. Provenance design O1-O7 in
  .claude/local/reports/20260924_191825+0200-provenance-design.md; LOCAL card LMHV9EIC.
- Pre-push scrub: fb7057318 (+d51c1fc79) and a line in 920d4361d's message; OS-login history rewrite; squash 7e60cfc38+6e6f46a64.
- D9: may a card's own agent archive its failed card ("the agent … decide to give up")? Code keeps the strict reading.
- D1 reading of "filed" (= archived) — confirm.
- #168: migration of legacy identity values on open cards (mapping approval); no-PRRD default id policy.
- Global trddgrep runs this working tree (uncommitted edits/neuters are live machine-wide) — pin to an installed copy?
- Earlier items: #160/#157 decisions, #152 tick flag, P1 card 44RGLOO8, disk 98% full, JumpConnect CPU.
