# Board triage 2026-10-07 (read-only)

Scope: 157 cards in design/tasks/ with column todo, dev, planned, design, approval, blocked or human_review; 47 open GitHub issues on Emasoft/ai-maestro. Priority shown as P0..P3, blank where the card has none. Checks marked "verified at HEAD" were a grep or read of the current tree; everything else comes from the card text and was not re-checked.

## Summary

- Set A (code-bounded, doable now): 45 cards
- Set B (needs an owner ruling): 42 cards primary (44 including split cards; 33 questions)
- Set C (needs something else): 67 cards primary
- Already done or closable: 8 cards (some also appear in A/B/C because one box remains)
- Duplicates: 4 pairs/groups
- Cards unclassified: 0
- Split cards (appear in more than one set): 1V7UZ38I, B7G2R0SX, CQD0EP6R

## Set A: code-bounded, doable now (sorted by priority, then size)

| id | title | P | size | files (most likely) | boxes / notes |
|---|---|---|---|---|---|
| 963CTSUO | Registry status and sessions never update for a created agen | P0 | M | services/element-management-service.ts, services/boot-restore-service.ts, tests/integration/ | all 4: reproduce on fresh POST /api/agents or rule out; fix + regression test; unblocks WLWHVMKT boot-restore box. Reproduction may need a live server (not grep-verified (from card text)) |
| WB3K4Y09 | The governance rules teach agents to hand-write approvals, s | P0 | M | rules/aimaestro/aimaestro-trdd-approval.md, lib/trdd-create.ts (mandate path) | in-repo half: stop rules teaching hand-written approvals; persona half is another repo. not grep-verified (from card text) |
| F1SL03CK | Decide whether a portfolio token becomes MANDATORY for Creat | P0 | M | lib/portfolio-check.ts:34 (OPERATIONS_REQUIRING_TOKEN, still shipped empty), security-registry.json, services/element-management-service.ts | boxes 1 and 3 (flip to v1 set; add POST /api/agents). Box 2 (mint standing agent:create mandates BEFORE deploy) is live work, see Set C. Also unblocks 8K68E16G. Partly landed: ade1543a4 authorizes POST /api/agents (verified at HEAD) |
| 1V7UZ38I | The docker agent path is dormant and would expose an unauthe | P1 | S | app/api/docker/info/route.ts, security-registry.json | the unconditional box only: GET /api/docker/info is gated (route exists, not listed in security-registry.json: verified at HEAD). The wanted-or-not ruling is in Set B |
| 91TLL7DW | Kernel-attested identity is void on any route that takes the | P1 | M | app/api/**/route.ts, lib/agent-auth.ts, one pin test | audit every route that takes the acting agent from a parameter; pin with a test. not grep-verified (from card text) |
| P5RB1L01 | Agent Online status must reflect the client, not just tmux s | P1 | M | services/session-reconcile-service.ts, lib/agent-runtime.ts (getForegroundCommand :227), status derivation | status must reflect client not tmux. not grep-verified (from card text) |
| TJRFVZRC | A chat message to an agent whose client cannot act must surf | P1 | M | services/agents-chat-service.ts, components/AgentChat.tsx, lib/agent-runtime.ts | chat send must probe pane foreground and surface an error. Chat service has no foreground probe (verified at HEAD) |
| HUSKG52P | Derive strict-route rules from one source instead of 4-way s | P1 | M | security-registry.json, lib/sudo-guard.ts (STRICT_AGENT_RULES, STRICT_ROUTE_TO_PORTFOLIO_OP), requireSudoToken call sites | derive strict-route rules from one source. 4-way duplication still present (verified at HEAD); card has no checklist |
| HGE9T6VT | Authentication is substituting for authorization — the headl | P1 | L | services/headless-router.ts, lib/sudo-guard.ts (STRICT_AGENT_RULES :366), security-registry.json, tests/ | all 5: table-driven headless router, fail-closed, parity + exploit tests. not grep-verified (from card text) |
| 8J8J174D | Full mode has no semantic credential gate while headless clo | P1 | L | app/api/** (response, toml-preview routes), middleware / lib auth | boxes 2-5 (class closed in full mode, bootstrap positive control, IBCT still validates); box 1 (gate or whitelist the two no-auth routes) has an owner-free default = gate. not grep-verified (from card text) |
| Z70X3LEW | Normative 3P-TOOL clause family — role plugins bind to the p | P2 | S | design/specs/3-pillars-spec.md via specgrep | author the 3P-TOOL clause family; no checklist. not grep-verified (from card text) |
| HNJ3T3W0 | A name held by a soft-deleted tombstone can be re-created, p | P2 | S | services/element-management-service.ts CreateAgent (name check near :10345) | count tombstoned names in the uniqueness gate; card says keep until orphan-workdir removal path ships (see its body). not grep-verified (from card text) |
| 9YB99SRW | Surface why the governance-title control is inert on a dead- | P2 | S | components/ agent profile governance-title control | surface why the title control is inert on a dead-client agent; root cause undetermined by the card. not grep-verified (from card text) |
| FM2ERCE6 | SessionReconcile should relaunch an orphan shell-only pane,  | P2 | M | services/session-reconcile-service.ts:104-112 | relaunch orphan shell-only pane instead of only killing. Still kill-only (verified at HEAD) |
| X5MVYUTO | Encryption at rest does not stop the server writing decrypte | P2 | M | lib/ log/serialization paths for decrypted tokens, one test | enumerate serialization paths; token-not-in-log test; crash-dump note. not grep-verified (from card text) |
| ZKQ38TSG | Publish per-chore last-run stamps so either side can answer  | P2 | M | lib/server-liveness (writeServerLiveness), runAbsorbedDutyTick, tests | 7 boxes: per-chore last-run stamps in server-liveness.json. not grep-verified (from card text) |
| IAR39SQB | Make SCEN-030's R42 observation pollable and split from flee | P2 | M | tests/scenarios/SCEN-030*.scen.md and setup scripts | split fleet-build from a pollable R42 observation (doc edit). not grep-verified (from card text) |
| QXRWQ232 | Bootstrap the Codex marketplace manifest file when absent | P2 | M | services/plugin-storage-service.ts, lib/client-capabilities.ts:72-75 | all 4: Codex marketplace manifest bootstrap. not grep-verified (from card text) |
| TLSE2FEF | Unauthenticated capability-set endpoint with per-verb revisi | P2 | M | new route app/api/capabilities, security-registry.json | endpoint in this repo (box 1 true in headless and full after rebuild); core-plugin reader and #88 comment are C. not grep-verified (from card text) |
| RZTIE0T1 | Browser-panel preview script verb for artifact-producing plu | P2 | M | scripts/aimaestro-panel.sh (new screenshot verb) + spec in design/specs/aimaestro-scripts-spec.md | 2 boxes; round-trip needs a live dashboard. not grep-verified (from card text) |
| C94C60E9 | Script SSOT and code-signing readiness — dedupe AMP tree, ro | P2 | L | scripts/ AMP tree dedupe, hook through CLI | planned, no checklist, audit-report driven (reports/script-audit). Card body not read in detail |
| A6D93B9C | Route CLI plugin skill and local-message mutations through t | P2 | L | scripts/agent-plugin.sh, scripts/agent-skill.sh, scripts/amp-send.sh, install endpoint | 7 boxes: route CLI mutations through the server API; forbid agent --scope user. not grep-verified (from card text) |
| 1EE4A3C1 | Self-contained portable agents — workdir .aimaestro mirror,  | P2 | L | lib/agent-registry.ts, services/boot-restore-service.ts, sessions.json reconcile, createPersona | phases 1-3; phase 1 alone is M. not grep-verified (from card text) |
| YB4T4RTL | Converge the 37 non-AIO mutation sites onto their all-in-one | P2 | L | services/ call sites of deleteAgentBySession, createAgent, saveAgents, renameAgentSession | 13 boxes: converge 37 non-all-in-one sites. not grep-verified (from card text) |
| 2G1AR7BB | TRDD write gate disagreement on mandated-by field between CL | P | S | lib/trdd-store.ts:927 setTrddField, lib/pillar/trdd-candidate.ts (RECORD_ONLY_FIELDS includes mandated-by, line 51), lib/trdd-edit-guard.ts:213 | 2 boxes: make set and API agree on mandated-by. Card may be partly fixed by RECORD_ONLY_FIELDS: not checked |
| GLFSHTBH | create library appends a second Approval log heading when th | P | S | design/tasks/*.md (10+ cards with two ## Approval log headings in my count) | code fix and test already landed (lib/trdd-create.ts:371-380, tests/unit/trdd-create.test.ts:449); the last box (no card with 2 headings) is still unmet. Per-card repair via trddgrep edit, not a script |
| AUC1GJ9B | CreateAgent allowExternalFolder under-agents refuses (g05c t | P | S | tests/integration/createagent-g05c-gitignore.test.ts, services/element-management-service.ts | test B red on unmodified code (stash A/B recorded in card); fix CreateAgent allowExternalFolder under ~/agents. not grep-verified (from card text) |
| 6B1ND5TD | SCEN-015 S012 S016 S019 Action fields wait on the agent cloc | P | S | tests/scenarios/SCEN-015*.scen.md | 1 box: residue on S012/S016/S019 (typed directive location), per the card's own 2026-10-07 note. not grep-verified (from card text) |
| 3AUQ2CL9 | creation-helper wizard test writes the developer real haephe | P | S | tests/ creation-helper wizard test (HOME redirect landed in b14d7f2ea) | 4 boxes: containment assertion, full-suite untouched check, second temp dir. Code landed per card |
| UZ9YT1SD | One portable cheap-delegation rule in the server-installed l | P | S | rules/aimaestro/aimaestro-agent-rules.md, lib/agent-rules-seed.ts, budget test | boxes 1-2; box 3 needs a live workdir heal. not grep-verified (from card text) |
| IJI8TU3L | Release TRDDs derived from the founding directive must not s | P | S | rules/aimaestro/aimaestro-trdd-approval.md, §D4 watchdog check | boxes 1, 2, 4; box 3 (cross-repo issue) is Set C. not grep-verified (from card text) |
| CAVCTULL | The agent-route authorization coverage guard misses the whol | P | M | agent-route authorization coverage guard + ledger | decide the 19 ledger entries one at a time. not grep-verified (from card text) |
| LS1UNUP1 | Author the credential and authentication spec in design spec | P | M | design/specs/ (new credential and authentication spec) | write the spec; derive from code, cite lib/aid-token.ts, lib/session-secret.ts, lib/amp-auth.ts. not grep-verified (from card text) |
| 06G43RK2 | approval provenance has a blind spot where a review verdict  | P | M | scripts aimaestro-trdd.sh verify, lib/trdd-store.ts (promote/archive token) | review-verdict approval provenance blind spot. not grep-verified (from card text) |
| C3CHP8L2 | createNewTeam has no team-level compensation - a failure aft | P | M | services/teams-service.ts (createNewTeam :275, catch :597) | team-level compensation, reverse-order test. not grep-verified (from card text) |
| CQD0EP6R | A scenario runner must never wait — the orchestrator owns th | P | M | tests/scenarios/SCEN-014 S020/S024, SCEN-031 phase files | rewrite steps so no runner waits on the fleet; re-run box is Set C. not grep-verified (from card text) |
| 7FTV9MTY | Re-land the endpoint-unreachable statusline rotation behind  | P | M | lib/ rotator state (RotatorState), statusline rotation, tests | 6 boxes: debounce for endpoint-unreachable rotation. Column is design; code-only but touches the live rotator logic. not grep-verified (from card text) |
| SX5FPMG0 | Branch-protection baseline shape is derived from the APPLIER | P | M | lib/branch_protection-style apply code, spec design/specs/baseline-github-rulesets-spec.md | 5 boxes; re-measure of 9 repos is a GitHub read. not grep-verified (from card text) |
| U49TYPNI | avatar-grid sidebar view — agent card clicks unreliable, del | P | M | components/ avatar-grid card component | 5 boxes: single clickable target, root cause; screenshot check needs a live dashboard. not grep-verified (from card text) |
| R268J32X | The route-authorization guard cannot see 17 mutating unautho | P | L | route-authorization guard test + ledger, ~17 routes | decide the 17 mutating unauthorized routes one by one, each real one its own card. not grep-verified (from card text) |
| 2UPK4XZG | A card's wait condition is never re-evaluated after the thin | P | L | scripts/ detector (trdd-drift style), probes, tests | tri-state probes, detector emitting finding on PASS, never moves a card. not grep-verified (from card text) |
| RB72KQI2 | Tests write outside their fixtures and tests integration is  | P | L | tests/** leaking outside fixtures, tests/integration CreateAgent failures | 6 boxes. Needs a live server for the up/down comparison: partly C. not grep-verified (from card text) |
| BZW1QAZ5 | Headless handlers that mutate teams or titles — audit author | P | L | services/headless-router.ts handlers, tests/ | 28 boxes: audit and fix weaker headless handlers; table + fail test. not grep-verified (from card text) |
| XTDMQO68 | Team chair and orchestrator slots are a trust anchor — valid | P | L | lib/team-registry.ts, services/teams-service.ts, cross-host requests | 8 boxes: validate chair and orchestrator writes. not grep-verified (from card text) |
| 8E6XMDEX | Token claims are not authority — title is still token-first  | P | L | lib/aid-token.ts, services/element-management-service.ts ChangeTitle, issuer_team_id | 18 boxes: token claims are not authority. not grep-verified (from card text) |

Size guide: S one file plus a test, M two to five files, L more. Floor is none or manager unless the note says otherwise; manager-floor cards sit in column planned, which I read as already approved. Cards with column design (7FTV9MTY, ZKQ38TSG) are drafts: confirm the design before coding.

## Set B: needs an owner ruling (answer yes/no or pick one)

1. [47A35BA2] For the three open gated findings (SF3 /term forged bearer, role-plugins/status + governance/reachable info-leak policy, status-route regex ReDoS), do you approve the fix approaches in the card STATE block, and do you accept F7/F9 as SKIPPED? Default: approve SF3 deep-validate (no one-shot token consumption), require auth on the two GET routes, substring match for ReDoS; accept F7/F9 as SKIPPED.
2. [L6VV9Q7U] Three rulings on authorize(): (1) is a process-level session kill reserved to the user, (2) are create-session and link-session system-owner-only like register-agent, (3) who administers groups (manage-group)? Default: (1) yes, user only; (2) system-owner only; (3) MANAGER plus own-team COS.
3. [SCLSRS6E] Which agent authorization policy applies to the ten remaining strict routes of the control/monitor API epic? Default: MANAGER and own-team COS only, per the R42 self-only pattern.
4. [KFN3HAFB] Capability 2 (global janitor control ops for harness agents) has no legal route today: do you want it dropped, or redesigned jointly with the janitor? Default: drop it and close the card.
5. [A50RC5G8] Confirm COS_DELETABLE_TITLES (member, architect, orchestrator, integrator), cemetery purge user-only, hard delete needs user plus MANAGER, and rule on whether a process-level session kill is a hard-kill reserved to the user? Default: confirm all as written in the card.
6. [8K68E16G] After F1SL03CK lands, do you still want a CHIEF-OF-STAFF to soft-delete own-team agents with MANAGER approval (card says mandate already approved)? Default: yes, proceed once F1SL03CK is done.
7. [0KMDJVON] The freeze code has landed; the one open box (COS gets an AMP message naming missing titles) is blocked by RND4LDFK. Close this card without that box, or wait? Default: wait; it is not in the open set to unblock.
8. [1HUKAYI6] The stty -echo mitigation for the governance-login cleartext echo has landed; the card says the password on this host must be rotated. Have you rotated it, and may the card close? Default: close after you confirm the rotation.
9. [EVO7T245] Stage 2 of the AID_AUTH leak fix uses a Unix domain socket with peer credentials, which changes how every agent authenticates. Approve that architecture? Default: yes, stage 1 first (all 47 sites), stage 2 afterwards.
10. [1V7UZ38I] Is the docker agent path wanted? If not, make it refuse; if yes, finish it (authenticated, loopback-bound container /term). Default: not wanted; make it refuse.
11. [F0NJBQ51] Is the user blocklist feature finished, and which principal may block and which may unblock? Default: only the operator and system owner may block or unblock; agents never.
12. [OHCZHBQ2] Sign off the enumerated list of HARD-INVALID conditions that keep an agent hibernated? Default: approve the list in the card as written.
13. [NFHFN8AJ] Keychain ACL for the encryption key binds to an ad-hoc-signed node: sign the binary, or use alternative custody? Default: alternative custody, no signing.
14. [Y5M4ZOES] Change docs/GOVERNANCE-RULES.md:769 (R19.5, still names ~/.aimaestro/maintainer/<agentId>/processed-issues.json) to the workdir path $AGENT_WORK_DIR/.aimaestro/state/...? Governance-corpus edit. Default: yes, change it.
15. [YJUIFOLO] May GET /api/v1/agents/me accept the mst_ session secret (AID_AUTH) in addition to amp_live_sk_ keys? Default: yes, mst_ and aim_tk_ both.
16. [H18PO5YJ] What exactly must be done to make the MANAGER, MAINTAINER and AUTONOMOUS role plugins "ready" (the earlier 3-title restriction was a misread)? Default: no code; only run a live check that each can be created and woken.
17. [U9UNWXMV] Go-ahead for the three-tier TRDD scope/kanban rule edits, and confirm assumption A1? Default: wait for your reading of A1; no rule edits.
18. [HW72YBZW] Where should the assistant-to-user binding and the R39.9 MANAGER-collaboration permission be persisted, with what default and revocation path? (also decides R39.4 keep-vs-strip) Default: persist on the user record, default off, revocable from the profile panel; keep R39.4 as committed.
19. [40CUZA1Z / QR9FSL3Q / HR8CES7H / OEG0V589 / OC9ELGSO / W9FA6ACZ / PLOVIPZE / 3QRUDK12] Eight cards (R44-R48 implementation and remote-user work) are held under the transition-phase hold: lift the hold for any of them? Default: no, keep the hold, and leave K8UEIATW, Y894NLRQ, HB3OKWBN, FIOXLUCH, 17X8X06D, KMWQ79UX (same family) untouched.
20. [B02F376B] Tamper-proof title verification for the directory guard hook: option A (per-call attestation) or the token option? Default: option A (per-call attestation).
21. [LJL6YUZ4] Rule on the 15 deferred Claude Code alignment items (adopt, not-applicable, or defer each). Default: defer all except A1 (file issues on three plugin repos only if you say so).
22. [HF2DY4VT] Settings-edit API reports success true while auditOk is false: pick option 1, 2 or 3 (option 3 already landed in 4fc3f93e; option 1 changes a shipped contract). Default: keep option 3, close the card.
23. [UIDK2SDL] Add the comment above isStale in lib/server-lockfile.ts naming the janitor as an out-of-repo reader? Default: yes.
24. [9SEQ4QI9] Is an ASSISTANT-specific containment hook wanted, and may the ownership ruling be recorded on issues 127 and 39 (GitHub write by you)? Default: not wanted now; record the ruling in the card only.
25. [JY6IDFFC] Ruling on core issue 69: hold adoption until deployed, or teach it with the prerequisite? And is hibernation.json server-local by design? Default: teach with the prerequisite; server-local by design.
26. [U27WXLWT] Rename the git remotes to the conventional layout (origin = your fork, upstream = 23blocks-OS)? Outward-facing. Default: no rename; fix the report to key on role, not remote name.
27. [YUK66AJO] Disposal of the 20 RAG-CozoDB scripts on PATH and 3 .bak files: delete, re-home under scripts/, or leave and record? Default: leave and record.
28. [L58QB3FR] Run the capped throttled scenario batch or decline it? If run, state max units, deadline, model pin. Default: decline for now.
29. [N6V7WB69] Which registered agent runs the agent-subject half of the manage-trdd smoke? Default: register a throwaway MEMBER for it.
30. [WMNE9OU3] File the cross-repo issue on ai-maestro-plugin (kanban-sync install gap and superseded model)? GitHub write on your own repo. Default: yes, file it.
31. [6WTIA4ZT] Reopen issue 142 or file a new fleet-adoption issue? Default: new issue.
32. [2LIS20K1 / P9H0Q7SZ / CQD0EP6R / B7G2R0SX] Four cards sit in column approval (verifiable signatures, escalation verb with ack, runner-never-waits split, harness acceptance): approve them to todo? Default: approve all four; CQD0EP6R is already half-measured.
33. [TCDIVXPS / G6EBLBIQ] Both are in human_review with code landed (6626cbe60; 25e5fc97e, 91b06b30b) and no open boxes: accept and close? Default: accept.

## Set C: needs something else

| id | title | needs |
|---|---|---|
| E5AAE555 | Haephestos ephemeral-session hardening | host without Claude installed (blocked on 66KNYSXY) |
| 66KNYSXY | E2E smoke of the Haephestos ephemeral session on a host with | host without Claude installed, live Haephestos session |
| 8E8BE91A | Upstream AMP Sync Before PR Submission | merge/sync with upstream main; looks stale (P3, references phase 6 and feature/team-governance) |
| 80557822 | R6 Communication Graph Downstream Sync | other repositories: ai-maestro-plugin and 8 role plugins republish; in-repo part (invert reply-only tests, remove ADVISORY ONLY at lib/communication-graph.ts:509 and R6.10 note) is A-M but needs the one-reply-per-message enforcement built first (verified still absent) |
| A1019073 | Controlled execution environment for AI Maestro agents — UID | large feature (UID separation, sandbox); card says do not implement now |
| 903B7A20 | Overnight fleet-readiness campaign — govern-compliance + scr | umbrella across plugin repos; GitHub and publish work |
| BRRJK57P | USER fleet program — every plugin self-audits twice, remedia | umbrella fleet program across plugin repos |
| MN0Q1IA2 | USER nine-point fleet-hardening directive — updates cadence, | human_review umbrella; live rotator check; card warns 8 items already shipped, re-verify before building |
| F181A4AE | Package scenario-UI-testing as the ai-maestro-web-scenario-t | other repo (web-scenario-tester), blocked on 44RGLOO8 |
| 44RGLOO8 | The published web-scenario-tester ships the live governance  | other repo PR (web-scenario-tester #4) review, release and tag decision |
| WLWHVMKT | External workdir adoption is broken — one authority for agen | live server restart and boot-restore E2E |
| 96ZED7BA | The scenario suite was testing the opposite of what matters  | re-run of four live scenarios |
| SB5I53K1 | A fleet-wide stop and restart verb on the script layer so th | janitor-side verb plus fleet restart; waits on D5XDT49I |
| 4ALV5ISB | An idle agent never wakes to process an inbound AMP mandate  | large feature: server idle-wake (duplicate of DKXPTVL6 and issue 51; its wake-event card 9DYUI97S is superseded) |
| DKXPTVL6 | Active idle-agent wake mechanism so a filed directive reache | large feature: active idle-agent wake; claim 1 already fixed (services/sessions-service.ts:1359 gate before activity bump) |
| Z1VNCV3U | The MANAGER staffs a portfolio correctly but never dispatche | other repo: MANAGER persona (ai-maestro-assistant-manager-agent) |
| ZTDJCNZP | MANAGER writes requirements as ad-hoc markdown never as TRDD | other repo: MANAGER persona |
| 5F3490TA | MANAGER should delegate repo-create + branch-rules + CI + cl | other repo persona + live SCEN-031 re-run |
| BYCN5PB7 | MANAGER must land the requirements on main (or an already-me | in-repo half done (276cef26); remaining is deployed verification and persona PR #33 on another repo |
| N33FVBSZ | MAINTAINER branch-protection fallback when GitHub rulesets 4 | other repo: MAINTAINER role plugin branch-protection skill |
| CHN16JXZ | Fleet recovery — server-internal liveness detection + ensure | live relaunch verification of a dead test agent (human_review) |
| AQTGAY60 | DeleteAgent leaves the agent's local plugin records behind i | live create/hard-delete cycle (human_review) |
| KCRMSNL7 | Absorb the janitor daemon continuity family (Family A) into  | epic, blocked on 1GGQ4HWY, 9ZIF82HI, CHN16JXZ; janitor daemon coordination |
| 1GGQ4HWY | Server OAuth manager — ROTATE/REFRESH/REAUTH cascade, keycha | owner-gated OAuth manager design, live rotator, keychain |
| OUAQARPL | chore ownership of oauth-rotator-tick flapped between the ja | live 24h daemon log re-read; janitor side |
| CVQJNW3A | Teach the REAUTH route once — close the slot-recapture hole  | live consent page with owner present, rotator arming |
| VXFI1BR5 | switchLiveTo discards a working credential at rotate-off ins | OAuth credential rotation logic; needs live measurement of the single-use-grant race (floor user) |
| W4MTW35A | The identity mapping table that kernel peer credentials rely | needs OS-level UID separation (sandbox) to make the mapping unwritable by agents; floor user |
| 7EOEIA4M | An agent-declared MCP server is a process whose sandbox and  | live macOS measurement of MCP process sandbox/identity |
| K5X9WYEJ | A connected socket carries its peer credentials so an agent  | live socket/fd-passing measurements |
| V93RLKEB | Shell rc files and the Claude Code shell-snapshot directory  | macOS sandbox profile live probe |
| Q79M7JV7 | The sandbox profile leaves macOS persistence surfaces writab | macOS sandbox profile live probe |
| O0RHX7K6 | One agent spawned without the sandbox profile defeats the co | sandbox chokepoint trace plus live restart/wake demonstration |
| RXENA70O | Rooting all agent credentials in the keychain concentrates a | live keychain birth-condition investigation |
| MANP68KP | A keychain ACL prompt in a headless server hangs or denies a | live headless keychain behaviour |
| SBJRNYYY | 25 of 87 CLI scripts on PATH are stale and 7 were never depl | host action: deploy 25 stale and 7 missing scripts to ~/.local/bin (floor user); amp-helper.sh safety fix is in the repo but not deployed |
| D9C27OQ0 | Fleet deadlock detector — a worker acknowledged a mandate bu | needs worktree.baseRef resolution plus janitor/server watchdog leg |
| B7G2R0SX | Harness-readiness acceptance criteria + un-gated verificatio | live SCEN-031 run to pass (in Set B as approval) |
| 5CIL7A07 | Programmatic per-client terminal-continuity automaton | blocked on three EHTs; live Claude frames |
| U6AS2YWB | AskUserQuestion event ESC-flood then cursor-ready then direc | needs a live captured AskUserQuestion frame (3RIWC3FI) |
| 3RIWC3FI | Capture a live AskUserQuestion menu frame as a fixture so th | capture from a live Claude Code session |
| Y8VPE3NS | Retry-wedge event the ai-maestro 90 contract | code built (RETRY_WEDGE_RE at lib/continuity-events-claude.ts:19); remaining box is two empirical PTY observations from a live session |
| 8C1Z42GV | Multi-client registry entries and detection tests | needs captured Codex/OpenCode/Kimi frames that do not exist yet |
| D0SI66XM | Multi-client runtime-behaviour settings enforcer (codex / ge | per-client config research for other clients (step 2 blocked) |
| TIV1RHMW | convert the settings-gate API into a true all-in-one functio | deferred on purpose by the owner (2026-08-01) |
| PL2QGW18 | Adopt the Agent Client Protocol for every non-Claude client | deferred by the owner (2026-07-27) |
| 4UCBYEZ4 | Live-verify TRDD-2PFVKO7P after the ai-maestro server restar | start the server (pm2) and check the dashboard |
| 2PFVKO7P | Align ai-maestro to Claude Code 2.1.259 through 2.1.287 | blocked on 4UCBYEZ4 |
| U991KMFL | Owner performs the live recovery-relay verification with rea | owner must perform a live recovery-relay check with real SMTP credentials |
| GMWH3NG5 | Push the local branch to fork main and let CI see the curren | push to fork main (owner authorizes) |
| MSLBWEDK | Live install and update of the parameterized installer again | clean VM or spare host for a live installer test |
| BD8OS8U7 | PSS suggests elements from plugins R17.24 disabled in the ag | another repository (PSS) |
| 4O8YRCBL | Fleet audit — publish.py template erases changelog history a | other repos: template owner issue and per-repo pings |
| LXF16IXG | Emasoft/AgentlensPro carries a stale require_code_owner_revi | GitHub ruleset change on Emasoft/AgentlensPro (GitHub write) |
| ZUAFN6PB | Central fleet re-sweep for postable-body handles with the co | relays to fleet role-plugin repos |
| 5Y7IKVLW | Is the subagent write-guard hook ever invoked, and its two c | a real bare-name subagent spawn probe |
| FY6I2MO2 | agent-creation wizard completion modal can persist and overl | code landed; remaining boxes are UI screenshots and a scenario re-run with the owner |
| 9HVPW12Z | The agent-facing governance-request route still demands the  | design column: needs design review before code (agent-facing governance-request route, AID_AUTH) |
| KMWQ79UX | Native-user registration so ASSISTANT auto-provisioning has  | large feature: native-user registration (no registration event exists); part of the held remote-user family |
| K8UEIATW | Tailnet-gated remote USER registration service | remote-user family; large feature, depends on the held registration work |
| Y894NLRQ | Per-USER authentication and session model for remote registr | remote-user family; large feature |
| HB3OKWBN | ASSISTANT auto-provisioning pipeline for registered remote U | remote-user family; large feature |
| FIOXLUCH | Dashboard multi-user surfaces for remote USER registration a | remote-user family; dashboard feature |
| 17X8X06D | MAINTAINER PR-review workflow wiring for ASSISTANT-authored  | ASSISTANT PR workflow, needs the MAINTAINER plugin repo |
| SPS63XHA | R39.5 and R39.7 are marked ENFORCED but their guards encode  | blocked on HW72YBZW; pins guards to rule text once the persistence model exists |
| 17K0SHDQ | Close ai-maestro#46 — the four remaining work items after th | live kanban round-trip, hub-owned, blocked on U4N18CRY |
| D46B42E9 | JSONL Session Browser (Rust streaming reader + chat transcri | large feature (Rust crate + 4 routes + UI); P3 |
| WO3JCALY | Drain the entire TRDD board to terminal under the user manda | meta ledger card for the current drain effort; nothing to build |

## Already done or closable (evidence)

- X8R2HP9D (Successful sudo-token mints consume a global 5-per-minute bu): sudo mint buckets: lib route app/api/auth/sudo-password/route.ts:82-83 (global bucket) and :183 (resetRateLimit); card STATE says DONE 916f7f30, awaiting human review. Boxes still unticked.
- GLFSHTBH (create library appends a second Approval log heading when th): code half done: lib/trdd-create.ts:371-380 plus tests/unit/trdd-create.test.ts:449 (corpus cleanup box still open, see Set A)
- 1HUKAYI6 (aimaestro-governance.sh login echoes the governance password): mitigation landed: scripts/aimaestro-governance.sh:344-369 (stty -echo with restore trap); password rotation is the owner
- 8I0JUCK9 (E2E smoke of manage-trdd write verbs 798OAHMX C): throwaway smoke card ("Throwaway C."), approved and verified per its own log: close
- LRB76G4S (RETRACTED — a mention-grep was read as a dependency; the res): card says RETRACTED (finding was false): close; its one box is trivial
- TCDIVXPS (Headless DELETE sessions has no authorization — any agent ca): implementation 6626cbe60, 0 open boxes, human_review
- G6EBLBIQ (TRDD corpus selection is caller-supplied rather than caller-): implementation 25e5fc97e, 91b06b30b, 0 open boxes, human_review
- DKXPTVL6 (Active idle-agent wake mechanism so a filed directive reache): claim 1 already fixed at services/sessions-service.ts:1359 (card says so itself)

## Duplicates

- 4ALV5ISB: DKXPTVL6 (and issue 51); its server-side wake event card 9DYUI97S is superseded
- E5AAE555: 66KNYSXY covers the same Haephestos E2E smoke
- 2PFVKO7P: 4UCBYEZ4 is its live-verify tail; LJL6YUZ4 holds its deferred rulings
- 5CIL7A07: Y8VPE3NS / U6AS2YWB / 3RIWC3FI / 8C1Z42GV are its EHTs, not duplicates

## Issues to cards

Match method: grep of design/tasks and design/proposals for the issue number; a hit can be a loose "#N" mention, so treat as a pointer. Card ids not in the open set are in backburner, proposal or archived.

| issue | title | cards | state |
|---|---|---|---|
| #176 | trddgrep why drops blocked rows and duplicates blockers | none | NO CARD. A-S; bug verified at HEAD: scripts/trddgrep.mjs printChain (:596-617) prints no row for a card with open blockers and has no dedupe |
| #175 | 3-pillars spec still describes design/refused/ | none | NO CARD. A-S/M; stale text verified at HEAD: design/specs/3-pillars-spec.md:453-475 (3P-ZON-04). Owner ruling 2026-09-24 already made. Governance corpus edit via specgrep |
| #174 | GRAPH-FALSE-COMPLETE should tolerate superseded parents | none | NO CARD. A-M validator change (trddgrep validate); the successor-work field needs a small design choice (default: STATE line the validator recognises) |
| #173 | Adopt the trddgrep fix row in governance-trdd-kanban.md | none | NO CARD. That rule file is not in this repo (it is the janitor global rule); likely C: decline or point to janitor |
| #172 | amp identity guard help text says cd resolves identity | none | NO CARD. A-S; text verified at HEAD: scripts/amp-helper.sh:333 option 1. Whether cd truly cannot resolve identity: not checked |
| #171 | trddgrep set title keeps old slug | SZZTVPJF (backburner) | A-S if promoted |
| #170 | no verb repairs a format defect on an archived card | OYWFHTKU (proposal) | needs approval |
| #169 | 5 trddgrep write verbs ungated | 8I77XISF (proposal), 6WTIA4ZT mention | owner policy call (a/b); in B-style |
| #164 | USER-scope group access control for pillar CLIs | 4DC4QYP1 (backburner) | large |
| #163 | OWNER DIRECTIVE canonical 3-pillars layout | 4DC4QYP1, 35VKIGTC (backburner) | large; owner directive |
| #162 | ship pillar-CLI usage rules in-repo | KQRUBOVV (proposal); rules/aimaestro/aimaestro-pillar-cli-usage.md exists | may be partly done |
| #158 | unblock-when semantics fixes | 2UPK4XZG (open, Set A) | A |
| #157 | cold-cache-clear lane never fires | YRZXUBW8 (proposal) | owner decision: arm or decline |
| #150 | populate dirs via staging + atomic rename | NPAEP3QJ (proposal) | needs approval |
| #143 | R42.3 false since Claude Code 2.1.224 | VBV57DRH, X2TO8B7C (not in open set) | USER-tier request |
| #134 | amvcp authorized to integrate | KCRMSNL7, BRRJK57P | C |
| #133 | --project-board URL to githubProject | none | NO CARD; op-4; needs GitHub org access: C |
| #131 | role plugins say forbidden send returns 403 | VBV57DRH | other repos |
| #130 | MANAGER state report + 4 probe gaps | D49OPVWP, 3HRLKY88 (not in open set) | coordination |
| #127 | ASSISTANT bring-me-up-to-speed, R39 | 9SEQ4QI9, N02MQWBA | B (see Set B) |
| #126 | janitor sync request | BRRJK57P | coordination |
| #120 | MAINTAINER bring-me-up-to-speed | 1YI3IKYU | coordination |
| #116 | CLI deployment contract | TLSE2FEF, JY6IDFFC | B/A |
| #112 | live JANITOR REPORT section in settings page | U27WXLWT (mention only) | feature request, no dedicated card |
| #111 | server absorbs 5 of 11 janitor chores | MN0Q1IA2, U27WXLWT, KCRMSNL7 | C |
| #110 | script layer cannot read input-field state | MN0Q1IA2, RMTKN2QU | C |
| #109 | bare-@mention rule fleet-wide | none | NO CARD; question to the hub: B/C |
| #107 | role plugins must instruct frozen CLI in skills | BRRJK57P, 0QC40GBG | other repos |
| #95 | server absorbs oauth-rotator-tick but does not run it | KCRMSNL7, ZKQ38TSG | C (live) |
| #90 | retry-wedge recovery | MN0Q1IA2, 5CIL7A07, Y8VPE3NS | C |
| #88 | unauthenticated version/build-stamp endpoint | TLSE2FEF, JY6IDFFC | A-M |
| #80 | status request governance-rules deploy | YJUIFOLO, TLSE2FEF, JY6IDFFC | coordination |
| #79 | daemon must honor fleet-control-plane contract | KFN3HAFB, KCRMSNL7, CHN16JXZ, ZKQ38TSG | C |
| #77 | ORCHESTRATOR status + directives | YJUIFOLO, SCLSRS6E | coordination |
| #76 | 6 verbs COS layer lacks | 9HVPW12Z, SCLSRS6E, BRRJK57P | C |
| #75 | janitor settings-ensurer sanctioned edit API | none | NO CARD; cross-repo: C |
| #72 | COS up-to-speed | none | NO CARD; coordination: C |
| #68 | janitor-facing surface | KCRMSNL7, SB5I53K1, FNF7I0V6 | C |
| #64 | frozen-CLI verbs CORE needs | SBJRNYYY, 9HVPW12Z, JY6IDFFC, BRRJK57P | C |
| #63 | LAUNCH plan | 3I9Y0NYK (not in open set) | owner decision |
| #59 | approval ladder unenforced | KCRMSNL7, N1FYP2AW, 1GGQ4HWY, P9Y1TE0W | mixed |
| #57 | joint testing plan before the switch | 8C1Z42GV | C |
| #51 | active idle-agent wake | 4ALV5ISB, DKXPTVL6, CHN16JXZ, RMTKN2QU | C (duplicates) |
| #47 | APPROVAL vs MANDATE signatures | YJUIFOLO, 2LIS20K1, WB3K4Y09, 17K0SHDQ | B/A |
| #44 | fleet plugins upgrade publish pipeline | 903B7A20, S1AWES1V | C (fleet) |
| #43 | kanban pillar round-trip hand-off | SBJRNYYY, 903B7A20, DKXPTVL6 | C |
| #39 | ASSISTANT auto-provisioning gated on native-user registration | KMWQ79UX, 903B7A20, 9SEQ4QI9, HB3OKWBN | C (held family) |

Issues with NO card (9): #176, #175, #174, #173, #172, #133, #109, #75, #72. Of these, #176, #175, #172 are small verified code or doc fixes and #174 is a small validator change; they are the best candidates for a new Set A card. Issues with no open-set card but a backburner or proposal card: #171, #170, #169, #164, #163, #162, #157, #150.

## Caveats

- 157 cards were triaged from frontmatter, STATE blocks and the first four open boxes; I did not read every card whole. Where a card is described as "not grep-verified" the file list comes from the card text.
- Several filenames carry a lowercase id (for example c94c60e9, a6d93b9c): match case-insensitively.
- Open-box counts come from the card file and include boxes the card itself marks as owner-side or live.