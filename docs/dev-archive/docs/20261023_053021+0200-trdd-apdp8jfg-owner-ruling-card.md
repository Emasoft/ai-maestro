# TRDD-APDP8JFG — owner-ruling marker card (side-session report)

OUTCOME= TRDD-APDP8JFG committed on governance-rules as 6fb1063508e9449982075e3b3363be583e461f18. Not pushed. Tree clean.

## What was done

- Card: design/tasks/TRDD-20261023_052937+0200-APDP8JFG-record-owner-rulings-via-a-tool-emitted-approval-log-line.md. column backburner, scope project, project-id ai-maestro, task-type infra, min-approval-requirement none (the trddgrep new default), current-owner main-agent@ai-maestro.
- Sections: Problem (cites 7c3a2131a, the three ids, the marker regex verbatim from the TRDD-2JGN9GC8 probe, and the verified log-line writers with file:line); Proposed fix (route a, recommended: owner-gated `aimaestro-trdd.sh record-ruling` behind enforceSystemOwner, with a headless twin and a host-signed token; route b: document the marker as hand-written, then close as docs); Acceptance checklist (7 boxes).
- Commit subject as specified; the body records the why and the G12.1 deviation.

## Deviations from the brief, and why

1. Written with `trddgrep new`, not `fastedit create`. PRRD G12.1 (GOLDEN, design/requirements/PRRD.md:146) forbids creating a TRDD by any route except trddgrep. A golden rule outranks a session instruction.
2. The frontmatter is not the minimal set. trddgrep new always writes the mandate fields (mandate, mandated-by, approved, approval-judge, approval-datetime), scope, project-id, assignee, status, and a MANDATE line in the Approval log. The floor stays at the default none so the tool routes the card to design/tasks/ as backburner. A manager floor would route it to design/proposals/ as `proposal` (measured in a scratch corpus). 57 of the 65 backburner cards in design/tasks/ carry floor none.
3. Committed directly in the main checkout (git -C, file staged by name), not in this session worktree. The worktree branch is based on main and cannot reach governance-rules.

## Verification

- Id collision: find -iname over design/, .claude/local/design/ and the janitor USER design root returns only the new card.
- Baseline vs after: trddgrep validate exits 1 both times, and the sorted (severity, rule, id) sets are identical: 5 ERROR MANDATE-FORGED (2JGN9GC8, JLA4OG1M, 41M8XTVK, 0F5OXA7Y, KU4SI6MQ), 90 WARN APPROVAL-NO-TOKEN, 4 BODY-STATE-CLAIM, 3 GRAPH-DECISION-BLOCKER, 3 BLOCKER-DECISION-PENDING, 1 STALE-COLUMN, 1 LEGACY-REFUSED-FOLDER. No finding names APDP8JFG.
- The exact command was rehearsed first on a copy of the corpus, with the same result.
- git status after commit: clean. Pre-commit PII gate: clean.

## Facts verified for the card (file:line on governance-rules 4bfa36b57)

- The string OWNER RULING: no match in lib/, scripts/, app/, services/ or tests/.
- Log writers: lib/trdd-create.ts:375 MANDATE; lib/trdd-store.ts:1033 APPROVED, :1070 REFUSED, :1294 column change, :1813 archive.
- promoteTrdd answers 409 outside proposals/: lib/trdd-store.ts:999-1001.
- trddgrep append writes the caller text verbatim: scripts/trddgrep.mjs:1357, appendTrddSection in lib/trdd-store.ts.
- enforceSystemOwner lib/route-auth.ts:161; isoLocal lib/trdd-store.ts:57; appendApprovalLog :358; headless approve twin services/headless-router.ts:4774; leave-blocked refusal lib/trdd-store.ts:1176.
- Attributed, not re-verified: the CLI --authority is an unauthenticated claim (from the 2026-10-21T00:57:05 entry of TRDD-41M8XTVK).

## Narrowed claims (disclosed, card not amended)

- "OWNER RULING appears nowhere in lib/, scripts/, app/, services/ or tests/": first measured over .ts/.mjs/.js/.cjs/.sh/.py only; re-run afterwards with no extension filter, still no match. The claim holds as written.
- "the STAMP ANNOTATION entries of TRDD-2JGN9GC8 and TRDD-JLA4OG1M call it the known defect, fourth recurrence": only the 2JGN9GC8 entry says "fourth recurrence"; the JLA4OG1M entry says the stamp is an estimate, hand-typed, not a read clock. Both record a typed timestamp; the "fourth recurrence" wording belongs to 2JGN9GC8 alone.

## New evidence, not in the card (candidate addition)

- Duplicate check: no other card proposes tooling for owner rulings. Seven other cards contain the words OWNER RULING, as hand-typed entries.
- None of the six hand-typed ruling lines in 7IJ08EUV, TYE9IBAG, HUSKG52P, TJRFVZRC, OCVO05B4 and 32PK69ND matches the probe regex of 7c3a2131a (0 of 6; a well-formed positive control matches). The shapes in use: no leading dash (7IJ08EUV), "OWNER RULING (verbatim):" (TYE9IBAG, HUSKG52P, TJRFVZRC, 32PK69ND), date without time and no em dash (OCVO05B4). This measures cost 3 of the card on real data: the convention already drifts in every existing hand-written instance.
- The shared side-session notes folder was empty; no sibling notes.
## Review disposition (adversarial REVIEW fork, applied in c3fd6d1f2)

Applied: the "fourth recurrence" misattribution (FACTUAL ERROR); the 0-of-6 drift evidence; the cost of route (a) against an advisory-only probe, and that (a) closes forgery only if the probes verify a token or trddgrep append refuses marker lines; a gate that the card stays in backburner until the owner chooses a route; two acceptance boxes (forgery closure, the six legacy lines). validate is still identical to the baseline.

Rejected, with reason:
- "refuse not checked for a zone": refuted, verified: refuseTrdd returns 409 outside proposals/. "advanceColumn not confirmed": inferred, not proven: advanceColumn is the only export in lines 1100-1154 and the guard sits at 1161-1176, inside the same function by every sign, but the scan stopped at 1154.
- "Tier 3 row is an analogy": kept as an analogy, not refuted. The row governs who approves a task, not who may call a runtime route; the wording was kept because an owner-reserved decision is something MANAGER cannot authorize.
- "box 7 is weak": kept as a regression check. The new boxes carry the real tests.
- "--author was added without evidence": not amended. Evidence: this session passed `--author main-agent@ai-maestro` to trddgrep new and the tool accepted it with no identity check, so the author is self-asserted.
- "re-proposal names no mechanism": kept, not refuted. The card still names no floor-change mechanism for after the owner picks route (a), and the backburner gate is prose that nothing enforces.
## Open

- The owner chooses route (a) or route (b): acceptance box 1.
- If route (a) is chosen, raise the floor only by re-proposal. A bare floor raise trips MANDATE-FORGED (the STALE pattern of TRDD-41M8XTVK).