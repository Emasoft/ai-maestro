# 3-pillars v4.0.0 fleet conformance audit — consolidated ledger

**Orchestrated by:** ai-maestro-9b (hub session) per owner directive 2026-09-30: guide every ai-maestro plugin's Claude to the latest governance rules and 3-pillars specs, verify janitor parity across the harness boundary.
**Arbiter audited against:** `design/specs/3-pillars-spec.md`, spec-version 4.0.0 (content commit 13e7bb02; branch head a40fdce19 on `governance-rules`, NOT on main — main serves 3.0.0).
**Mode:** READ-ONLY everywhere. No repo was modified. All fixes route as PRs after owner review.
**Verification standard:** every load-bearing finding spot-checked by the hub (file:line read) before acceptance; two audits came with session-side self-verification that was accepted in place of re-reads where noted.

## Fleet verdicts (14 audits, 13 distinct repos + janitor parity)

| Repo | Session | Verdict | Key findings |
|---|---|---|---|
| ai-maestro-janitor | ai-maestro-janitor-44 | 0 HIGH / 6 MED / 8 LOW | Chore handover has no claim-ahead lane; harness-only reads tolerate absence → **harness parity holds** |
| claude-plugins-validation | claude-plugin-validation-c7 | Conformant, 1 LOW | `_TRDD_LIFECYCLE_DIR_PARTS` encodes refused/ zone (validate_security.py:1599) — spec-vs-overlay, routed |
| ai-maestro-plugin (core) | ai-maestro-plugin-c8 | 5 CRIT + 4 MAJ | refusal subsystem teaches refused-as-folder (amama_proposal_approvals.py:13, bootstrap_design.py, test asserts it, 5 teaching docs); failed-as-terminal (column-transitions.md:80/100); review count 1 (exempt-operations.md:152) |
| ai-maestro-plugin (redundant pass) | webdesign-eb | Confirms + 1 new | exempt-operations.md:131 cites a test that does not exist (baseline-spec-ratchet.test.ts) — an unfalsifiable verification claim, why F1 survived |
| agent-identity | assistant-manager-b4 | CLEAN | Repo is a fork 43 commits behind upstream agentmessaging (maintenance observation for owner) |
| ai-maestro-autonomous-agent | autonomous-18 | PASS, 1 finding | TRDD-1N2F74I2 sits in design/refused/ (real card, real folder) |
| ai-maestro-web-scenario-tester | wst-18 | Conformant, 1 minor | Refused card KYWZN17D lacks ZON-04 frontmatter fields (approved/approval-judge/approval-datetime) |
| ai-maestro-maintainer-agent | maintainer-68 | CLEAN per own audit; 1 on-disk zone defect found by integrator sweep (hub-verified), unadjudicated by this repo's session | Self-corrected once: refused-column ruling IS reconciled in-harness via overlay (TRDD-MQE5D28T quoted); divergence remains OUT-of-harness only. Integrator separately found 3 refused cards stranded in proposals/ (hub-verified: 3 of 4) — fleet's only on-disk zone defect |
| ai-maestro-chief-of-staff | cos-d2 | 6 findings | main-agent.md:1117 teaches removed baseline (non_fast_forward/required_linear_history/1-approval); FULL_PROJECT_WORKFLOW.md:112 failed-as-terminal; persona feeds in-harness agents too → harness-parity weight |
| ai-maestro-architect-agent | architect-1b | PASS, 3 findings | op-configure-branch-protection.md:57,184 INSTRUCTS applying required_linear_history=true (worse than prose); main-agent.md:709 stale baseline |
| ai-maestro-orchestrator-agent | orchestrator-0a | 6 MAJ + 4 MIN | Invented status:ready/status:confirmed labels (SKILL.md:33 + 4 reference files) — v1 pipeline field re-created, resolve_column ValueError; pre-3.0 pipelines in remote-agent-coordinator |
| ai-maestro-programmer-agent | programmer-55 | 10 findings | Enforcing test asserts failed-as-terminal (test_governance_compliance.py:180 — a test teaching the bug); 8-site stale spec-pin (3.0.0) |
| ai-maestro-webdesign | webdesign-eb | CLEAN | Second fully-clean repo; 2 informational notes correctly classified |
| claude-plugin (AMP) | orchestrator-0a | Zero findings, VACUOUS | No design corpus / kanban surface exists at all — owner decision: should it? |
| role-plugins sweep (8 repos) | integrator-b8 | 9 findings | Cross-confirms most per-repo audits; NEW fleet-wide ghost: 6 repos cite ~/.claude/rules/trdd-approval-tiers.md as live, only autonomous debunks it |

## Fix-PR list (wrong under BOTH documents — no spec change needed)

Evidence grade per item — HUB-VERIFIED = the hub read the cited line itself; SELF-REPORTED = the reporting session verified its own claim (hub checked key anchors only). Anchors were captured 2026-09-30 ~00:30 by different sessions; re-verify each anchor before editing.

1. HUB-VERIFIED **core plugin** exempt-operations.md:152 — review count 1 → 0 (Tier-3 ruling 2026-08-13)
2. HUB-VERIFIED **core plugin** exempt-operations.md:131 — delete or re-point the dead ratchet-test citation
3. HUB-VERIFIED (rows :80/:100) **core plugin** column-transitions.md:126-129, :80, :100 — failed-stays-retryable semantics
4. HUB-VERIFIED **programmer** test_governance_compliance.py:180 — remove `failed` from _TERMINAL_COLUMNS (test + code in one PR)
5. **programmer** 8-site spec-pin 3.0.0 → 4.0.0
6. HUB-VERIFIED **chief-of-staff** main-agent.md:1117-1118 — removed-baseline teaching; FULL_PROJECT_WORKFLOW.md:112 failed-as-terminal; :1050 frozen list
7. HUB-VERIFIED **architect** op-configure-branch-protection.md:57,184 — stop instructing required_linear_history=true; main-agent.md:709
8. **orchestrator** status:ready/confirmed teaching sites (SKILL.md:33, op-assign-task.md, github-assignment-workflow.md:119, op-handle-blocker-report.md:189, dependency-management.md:20, op-respond-bug-report.md:152) + pre-3.0 pipelines
9. **fleet-wide ghost** 6 repos citing ~/.claude/rules/trdd-approval-tiers.md as live
10. **integrator projects-v2 reference** — 8-column system incl. copyable code example
11. **assistant-manager** refused-as-archive-destination teaching
12. HUB-VERIFIED **web-scenario-tester** refused card KYWZN17D frontmatter fields (minor)
13. WITHDRAWN — maintainer's 3 refused cards in design/proposals/ are CONFORMANT with the owner ruling (refused stays in proposals/, open). Was a misreading of the stale spec.

## RESOLVED after integrator's review fork: the 2026-09-24 owner ruling (janitor#309) makes refused a metadata column — a refused card STAYS in design/proposals/, open. The enforcement chain implements it; the SPEC is the stale party (ZON-01/-02/-04 at lines 451-475 still mandate the folder; the 4.0.0 bump commit missed them). Repos' existing design/refused/ folders are legacy-redundant, not findings. Maintainer's 3 'stranded' refused cards are CONFORMANT — fix item 13 withdrawn. The spec amendment in the ai-maestro repo is the fix that reconciles every held finding.

- Was: refused-as-folder in core plugin scripts+tests+5 docs, CPV validate_security.py, autonomous's refused/ folder, architect's test_board_hygiene.py. RESOLVED: the repos teaching folder semantics were matching their written spec; the spec text itself is the defect (see above).
- The base spec text (3P-ZON-01/-02/-04) still mandates the refused/ folder; the overlay carries the column ruling. Downgraded per maintainer's self-correction: an inline overlay-precedence note in the base text is polish, not a mandatory amendment. OUT-of-harness readers still learn folder semantics.

## Owner decisions surfaced (not defects)

(Honest-tense note: harness parity is confirmed AS OF THIS AUDIT SNAPSHOT on this host — the structural checks (no claim-ahead lane, absence-tolerant reads) make the known #111 failure shape unlikely, but parity is a standing runtime property, not a one-time fact.)

Redundant-audit note: webdesign's independent second pass on the core plugin contradicted nothing and ADDED one finding the canonical audit missed (the dead ratchet-test citation) — the two-auditor defect detector working.

This ledger is an INDEX over the 14 per-repo reports (each row cites its source repo's reports/ path); the per-repo reports remain the evidence record, and fix-PR TRDDs will be the decision record. Re-derive any row from its source before acting on it.

- claude-plugin (AMP): no kanban/TRDD surface exists — is one wanted?
- agent-identity: fork is 43 commits behind upstream agentmessaging — sync or stay?
- a40fdce19 is unmerged to main (main serves spec 3.0.0) — merge timing
- janitor parity: CONFIRMED working (no claim-ahead lane, 8/13 chores server-claimed, remainder janitor-run)

## Process notes

- One brief error by the hub was caught and corrected mid-run: the spec content commit is 13e7bb02 (a40fdce19 is the branch head); "head a40fdce19" phrasing conflated them. All sessions were corrected in-band.
- One misaddressed directive (AMP audit → llm-externalizer session) was recalled same-turn.
- First-round dedupe: the core-plugin audit was initially fanned to 6 sessions before working trees were known; all answered NOT MY REPO and were redirected to their own repos. Net: no wasted work except one /tmp clone each, discarded.
- janitor's audit found 2 discrepancies in the HUB's brief, not the janitor (verified by hub: refused-folder is still spec text; a40fdce19 not on main). Janitor verdict accepted as delivered.

## Post-ledger correction (integrator review fork, hub-verified)

- janitor#309 owner ruling confirmed verbatim; enforcement chain cites recorded (trddgrep.mjs:1405, lib/pillar/kinds.ts:119-125, lib/trdd-vocabulary.ts:205-207, overlay :83,149).
- NEW highest-value fix: ai-maestro design/specs/3-pillars-spec.md ZON-01/-02/-04 — write the ruling in (one file reconciles all held findings fleet-wide).
- maintainer remaining finding: trdd-template.md:103 only.
- assistant-manager wording stale in both directions (neither archive-eligible per old spec nor frozen per ruling) — stays open in proposals/.
- 8-column findings better cited under 3P-KAN-03 (round-trip) than KAN-01/20; fix may teach the mapping rather than eliminate the GitHub-Project columns.
- Scope caveat: clean-repo PASS verdicts cover design/** at one reference-glob depth and local working trees; HEAD==origin/main confirmed only for maintainer (local 13 ahead, origin an ancestor).

## Addendum 3 — integrator second-review-fork residue (all hub-verified 2026-10-01)

1. Refusal-record gap: ALL 3 maintainer refused cards (DPJATWNB, VR0E17Q0, V4Z2MTT2) carry 0 refusal frontmatter fields (approved: rejected / approval-judge: / approval-datetime:). DPJATWNB + VR0E17Q0 predate the ruling with prose REFUSED lines (grandfathering arguable but unstated). V4Z2MTT2 is POST-ruling (2026-09-29) with NO refusal record at all — no prose, no fields (hub grep: 0/0) — an R49.4/R49.6 gap; routes janitor-side given the ticket-card exception.
2. 667cc949 verified as the janitor-machinery tug-of-war workaround, not a concession: "no refused/ folder for authored cards" stands with a de-facto ticket-card exception (ai-maestro's own 3 ticket cards sit in design/refused/ pending the code fix).
3. Assistant-manager's design/refused/ holds 2 real refused CARDS (32cea83e, 30ebf367, 2026-06-05, prose REFUSED present, frontmatter absent — hub-verified) — mirrored drift, so card placement there IS a finding; the empty folders elsewhere remain legacy-fine.

## Fix-list additions from Addendum 3

14. OWNER-TIER (round-4 identity): V4Z2MTT2 invariant conformance + withdrawn-card vocabulary. The R49.4 reading is settled (withdrawal, no approver declined — hub-verified), but the card STILL violates the overlay's unconditional invariant `approved: rejected ⟺ column == refused` (aimaestro-trdd-approval.md:350): column: refused with the field absent, greppable today. Owner must rule whether retract-on-refused is a sanctioned exception awaiting the vocabulary decision, or the invariant needs a withdrawal carve-out next revision.
15. assistant-manager: refusal frontmatter + placement decision for 32cea83e and 30ebf367
16. ai-maestro tooling: trddgrep lint has NO check for missing refusal fields — 27 findings on maintainer yet silent on this class; tool silence is not exoneration (add a refusal-record lint rule)

## Addendum 4 — round-3 review closes the cycle (hub-verified)

- V4Z2MTT2 reclassified WITHDRAWAL not refusal (git 820ae4d -> 10fe3ee; body line 21); fix item 14 rewritten as an owner-tier vocabulary question: `retract` has no column value of its own and borrows `refused`.
- assistant-manager's two refusal logs verified R49.1-complete (defect + bar + re-propose invitation): the AM residue stays as the missing frontmatter + abolished-folder placement; no new finding.
- maintainer's DANGLING-REF lint ERROR x2 is archived card O5D54XLG citing nonexistent TRDD-3E705C0 — unrelated to the refused cards.
- Cycle closed: each round's findings narrowed (zone model -> provenance -> metadata -> vocabulary naming); nothing remaining can flip a repo verdict.

## Addendum 5 — round-4 (final; fork ruled a fifth round negative-EV)

- V4Z2MTT2's invariant violation is INDEPENDENT of the withdrawal/refusal classification — hub-verified both ends: card has column: refused with no approved: field (line 4), invariant at overlay line 350 is unconditional. Fix item 14 rewritten above.
- AM R49.1 hedge: 30ebf367's invitation clause was truncated at its first word in integrator's read (defect+bar+invitation visible for both cards; 32cea83e fully read) — the hub's item stands as-is with this hedge recorded.
- Cycle CLOSED by integrator after four rounds. Final owner decision list: (1) ai-maestro spec ZON-01/-04 amendment; (2) 15 fix-PR items; (3) owner-tier rulings: withdrawn-card vocabulary/invariant carve-out, claude-plugin kanban surface, agent-identity fork sync (43 behind), a40fdce19 merge timing.
