# Todo-column sweep — ai-maestro TRDD board — 2026-10-08

READ-ONLY sweep of the 64 `column: todo` cards. Method: `trddgrep --column todo --porcelain --limit 0`,
then STATE block / NEXT ACTION per card (`trddgrep show`, targeted file reads). No card modified.

SUMMARY: 64 cards — 40 DRAINABLE / 14 OWNER-RULING / 7 EXTERNAL-EVENT / 3 UNPARSEABLE.

| id8 | class | evidence (quoted from card) |
|---|---|---|
| 903B7A20 | DRAINABLE | "Its `## NEXT ACTION` section carries an explicit **REMAINING (pick up in fresh context)** list — real pending work" |
| WLWHVMKT | DRAINABLE | "NEXT ACTION. Open a TRDD for (2) — registry status/session tracking on CreateAgent — and fix it, then re-run the boot-restore E2E." |
| 96ZED7BA | DRAINABLE | "concrete NEXT ACTION (SCEN-014 S017/S019/S023, then run 009 → 011 → 022 → 014)" |
| CVQJNW3A | OWNER-RULING | "NEXT ACTION — box 1, and it needs the OWNER, not more code" (arming the repair leg must not be done casually) |
| BRRJK57P | OWNER-RULING | "NEXT ACTION — one owner decision, not a work item. The two EHTs go into the owner's batch document as numbered rows" |
| 80557822 | UNPARSEABLE | no STATE block, no NEXT ACTION; 2026-04-24 card, body is historical design prose |
| A1019073 | OWNER-RULING | "Do NOT implement now — deferred during the active token-burn emergency; scope carefully when resourced" (a resourcing decision) |
| SCLSRS6E | EXTERNAL-EVENT | "NEXT ACTION: none for this epic — every phase (A-G) is done… Final acceptance (the janitor actually driving the fleet through the wrappers)" — needs a live fleet exercise; blocked-by open effects |
| H18PO5YJ | OWNER-RULING | "REVERTED / MISREAD… Awaiting USER clarification on what 'ready' concretely requires" |
| U27WXLWT | OWNER-RULING | "NEXT ACTION: answer the remote-naming question on `ai-maestro#112` … so the column semantics are settled" (naming decision raised by USER) |
| OHCZHBQ2 | DRAINABLE | USER directive already given: "an agent with no title cannot exist. it must be automatically kept hibernated" — engineering: one validity gate |
| 9SEQ4QI9 | DRAINABLE | ownership ruling recorded ("The role plugin is the WRONG owner… No role plugin ever ships containment hooks") — server-side provisioning is the remaining engineering |
| DKXPTVL6 | OWNER-RULING | "NOT authorized to execute; route it for MANAGER approval (or the USER's word) before any build" |
| JY6IDFFC | DRAINABLE | spec authoring is concrete work ("Spec and ruling on the aimaestro-agent.sh deployment contract" — draft the spec; the ruling follows it) |
| KMWQ79UX | DRAINABLE | STATE re-checked premise, root cause narrowed ("Both are GET-only… no registration EVENT for auto-provisioning to hook") — implementation work |
| GMWH3NG5 | DRAINABLE | user mandate pre-approved ("MANDATE issued by user (min-approval-requirement: user)"); block verified real: "HEAD `7c6b364e` is on no remote branch at all" |
| 8J8J174D | DRAINABLE | mode-parity gap documented with acceptance section — implement the semantic credential gate in full mode |
| 1EE4A3C1 | UNPARSEABLE | no STATE block, v1-format feature card; remaining work not stated in a NEXT ACTION |
| Y8VPE3NS | EXTERNAL-EVENT | "the ONLY remaining action is to observe one real retry-wedge — box 6 ticks on that observation" |
| YB4T4RTL | DRAINABLE | "NEXT ACTION unchanged in kind, re-ranked by severity… 1. `app/api/v1/auth/token/route.ts::issueGovernanceToken`" — converge bypass sites |
| RZTIE0T1 | DRAINABLE | "REMAINING SCOPE of this card is ONLY the `screenshot` verb… Spec-first when pulled" |
| TLSE2FEF | DRAINABLE | Problem/root cause/proposed fix complete — build the unauthenticated capability endpoint |
| WMNE9OU3 | OWNER-RULING | "neither actionable from here: the fix belongs in `ai-maestro-plugin`, and reaching another project's tracker… needs the owner's word" |
| YUK66AJO | DRAINABLE | census + remediation procedure given in-card ("Re-derive (a census is a snapshot, never a citable number)" with commands) |
| L58QB3FR | OWNER-RULING | "a cost decision the owner has never been asked" — spend authorization for the scenario batch |
| N6V7WB69 | EXTERNAL-EVENT | smoke must run as a registered agent ("needs a registered agent, not a console"; "Do NOT mint an `aim_tk_` for an agent this session is not") |
| B02F376B | EXTERNAL-EVENT | frontmatter: "**Waiting on:** AI Maestro core API support" |
| 8E8BE91A | UNPARSEABLE | no STATE block, P3 card from 2026-04; remaining work not determinable from the header |
| LRB76G4S | DRAINABLE | "NEXT ACTION: work the two real residues in `## What actually survives` below, or close this card" |
| D46B42E9 | DRAINABLE | scoped feature build on an already-cut branch ("Feature branch: `feature/jsonl-session-browser` (already cut…)") |
| FY6I2MO2 | OWNER-RULING | "NEXT ACTION — needs the owner, do not self-authorize… the ai-maestro server is STOPPED by owner directive" |
| LS1UNUP1 | DRAINABLE | write the credential/auth spec ("no file in `design/specs/` matches auth|password|credential|token|secur") |
| 06G43RK2 | DRAINABLE | blind spot documented with measured control table — extend `aimaestro-trdd.sh verify` |
| U991KMFL | OWNER-RULING | "NOT PERFORMABLE BY AN AGENT, AND NOT UNDER ANY DELEGATION… begins with the owner RESETTING THEIR PASSWORD" |
| MSLBWEDK | EXTERNAL-EVENT | "a PHYSICAL act on a machine this session does not have" (live install against a clean target host) |
| 6WTIA4ZT | OWNER-RULING | 14/15 fleet repos still run the pre-fix hook — adoption requires cross-repo publish/release acts, not a local edit |
| CAVCTULL | DRAINABLE | guard scan root too narrow — widen `agent-route-authorization-coverage.test.ts` to the collection subtree |
| R268J32X | DRAINABLE | "app/api/ outside agents/ is still not covered by anything" — widen the guard and audit the 17 routes |
| 4O8YRCBL | DRAINABLE | task stated: "Sweep the fleet repos' `scripts/publish.py` for `git-cliff` invocations using `-o`… list carriers" |
| BD8OS8U7 | DRAINABLE | "This card is the ai-maestro-side CONSUMER-CONTRACT note only" — author the contract note in this repo |
| 3RIWC3FI | EXTERNAL-EVENT | needs "a rendered AskUserQuestion menu frame captured from a LIVE Claude Code session (not typed from memory)" |
| 3AUQ2CL9 | DRAINABLE | "NEXT ACTION: read the ensure-persona route lines 21-130… answers box 3 structurally, costs one read… Then write the box-2 positive assertion" |
| 66KNYSXY | EXTERNAL-EVENT | E2E smoke "on a host without Claude" — needs a host condition this box does not have |
| GLFSHTBH | DRAINABLE | code defect located ("lib/trdd-create.ts (~line 220) unconditionally does `lines.push('## Approval log', '')`") — fix the duplicate heading |
| K8UEIATW | DRAINABLE | mandated by USER ruling TRDD-3QRUDK12 — build the tailnet-gated registration service |
| Y894NLRQ | DRAINABLE | mandated EHT — build the per-USER auth/session model |
| HB3OKWBN | DRAINABLE | mandated EHT — build ASSISTANT auto-provisioning (after K8UEIATW/Y894NLRQ land) |
| 17X8X06D | DRAINABLE | mandated EHT — wire MAINTAINER PR-review for ASSISTANT-authored PRs |
| FIOXLUCH | DRAINABLE | mandated EHT — build the dashboard multi-user surfaces |
| 6B1ND5TD | DRAINABLE | concrete test-authoring fix: split SCEN-015 S012/S016/S019 into UI burst + verify step per Rule 15 |
| 2G1AR7BB | DRAINABLE | two write gates disagree on `mandated-by:` — evidence with file:line given; reconcile the guards |
| C3CHP8L2 | DRAINABLE | "createNewTeam… has no team-level compensation" — implement the rollback |
| UIDK2SDL | OWNER-RULING | "NEXT ACTION: owner says yes or no to a one-line comment. Nothing else in this card needs doing." |
| 5Y7IKVLW | DRAINABLE | "Two checks inside the guard disagree about the project root. Measured 2026-09-13, driving the script directly" — fix + run the spawn probe |
| 4UCBYEZ4 | DRAINABLE | "ALL THREE BOXES LIVE-VERIFIED AND TICKED… the card is complete pending its move to testing/complete through the normal transition" |
| LJL6YUZ4 | OWNER-RULING | "NEXT ACTION: the user rules on each item; each adopted item then gets its own card." |
| RB72KQI2 | DRAINABLE | three named test-fixture violations ("writes a 3-byte file named `-o`…") — fix the tests |
| 8E6XMDEX | DRAINABLE | "The caller TITLE is token-first… It is safe only if every title change revokes the agent's tokens" — security refactor, evidence with file:line |
| BZW1QAZ5 | DRAINABLE | audit headless handler authorization against full-mode twins; ledger + routes named |
| XTDMQO68 | DRAINABLE | "who can write them, and with what, is a security boundary of its own" — validate every writer of the chair/orchestrator slots |
| 3AQQAZ8V | DRAINABLE | 24 s test case measured; acceptance = find what runs and fix ("Not yet known: which invariant") — diagnose and fix |
| ADYYHLIC | OWNER-RULING | "NEXT ACTION: none workable without the USER — push decision, restart decision." |
| ADM0CHTJ | DRAINABLE | clampConfig only guards `typeof value === 'number'` — harden the non-numeric path |
| EC9DB4GM | DRAINABLE | revoke-on-kill landed; remaining limits are engineering ("five callers wrap the kill in a catch that ignores errors… team freeze logs a failed revocation instead of failing"); live check waits on server rebuild (owner hold) |

## Caveats

- SCLSRS6E's final acceptance is a live fleet exercise; its four open effects must land first.
- EC9DB4GM's last item (item 8) and 4UCBYEZ4 are anchored on the server being rebuilt/restarted — owner-held today — but their STATE work itself is local engineering.
- GMWH3NG5's push is authorized by a user-issued mandate; note ADYYHLIC separately records that pushes now wait on the USER's explicit word, so re-read that card before executing.
