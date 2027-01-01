# Governance Audit — Consolidated Index

Nine audit reports assessed all **289 governance sub-rules** (R1–R42; the doc
carries no R21 table rows) against the shipped code. This index tallies their
verdicts and points at the report holding each detail — it does **not** restate the
prose. The machine-readable per-rule map is
[`docs/GOVERNANCE-ENFORCEMENT-MAP.md`](../../docs/GOVERNANCE-ENFORCEMENT-MAP.md);
this is the human companion.

**Headline.** Of 289 sub-rules: **141 `ENFORCED`** (a real code guard `file:line`
refuses the violation), **97 `UNENFORCED`** (no guard, advisory-only, or a proven
hole in the key clause), **33 `CONTRADICTED`** (code vs rule, or rule vs rule),
**3 `INVENTED`**, **2 `RULING-NEEDED`**, **13 `BEHAVIOURAL`** (agent conduct no
server code can police). The enforcement is real but **almost entirely untested**:
of the 141 ENFORCED rules, only **5** have a drift-failing test (R25.2, R28.1,
R41.1, R41.4, R41.5) — the other **136** are single-path guards nothing pins
against regression. Test coverage, not guard presence, is the governance layer's
weakest link.

## Tally by rule range

| Range | ENF | UNENF | INV | CONTRA | RULING | BEHV | Total |
|---|--:|--:|--:|--:|--:|--:|--:|
| R1-R8 | 52 | 9 | 1 | 5 | 0 | 0 | 67 |
| R9-R11 | 20 | 2 | 0 | 10 | 0 | 0 | 32 |
| R12-R16 | 1 | 19 | 1 | 8 | 0 | 6 | 35 |
| R17-R20 | 50 | 22 | 0 | 5 | 2 | 0 | 79 |
| R22-R25 | 1 | 12 | 0 | 2 | 0 | 6 | 21 |
| R28,R32 | 3 | 3 | 0 | 0 | 0 | 0 | 6 |
| R29-R31 | 0 | 6 | 0 | 2 | 0 | 0 | 8 |
| R26-R27,R33-R34 | 3 | 5 | 0 | 1 | 0 | 0 | 9 |
| R35-R41 | 11 | 13 | 1 | 0 | 0 | 1 | 26 |
| R42 | 0 | 6 | 0 | 0 | 0 | 0 | 6 |
| **Total** | **141** | **97** | **3** | **33** | **2** | **13** | **289** |

Report files (under `reports/governance-audit/`): R1–R8 `…-R1-R8.md` · R9–R11
`…-R9-R10-R11.md` · R12–R16 `…-R12-R16.md` · R17–R20 `…-R17-R20.md` · R22–R25
`…-R21-R25.md` · R28,R32 `…-R28-R32-strict-coverage.md` · R29–R31
`…-R29-R30-R31.md` · R26–R27,R33–R34 `…-R26-R27-R33-R34.md` · R35–R41
`…-R35-R41.md`. R42 was not covered.

## Contradictions (rule vs code, and rule vs rule)

Each line: the conflict in one sentence; detail in the named report.

- **R3.1** — doc says "eight titles"; `VALID_TITLES` has nine (`assistant` added by R39). — R1-R8
- **R3.8** — rule: "COS decides staff composition"; code makes `manage-team` MANAGER-only, COS gets 403. — R1-R8
- **R3.11** — rule: reassigning MANAGER "immediately revokes" the old; code REFUSES reassignment ("only one MANAGER"). — R1-R8
- **R4.3** — rule: MANAGER and MAINTAINER "not in any team"; code lets MANAGER join multiple teams, nothing bars a MAINTAINER. — R1-R8
- **R7.6** — mandated badge colours amber/gold + indigo; code renders MANAGER red, COS yellow. — R1-R8
- **R9.3** — rule: blocked teams forbid add *or remove*; ChangeTeam G01b carves out removal (`teamId=null`) on a blocked team. — R9-R11
- **R9.13** — "never persisted role-less"; three paths persist a titled agent with 0 role-plugins, and the named `RegisterAgentFromSession` doesn't exist. — R9-R11
- **R10.2** — "only user/MANAGER may hibernate"; `SELF_DRIVE_ACTIONS` lets any agent self-hibernate. — R9-R11
- **R10.4** — "MEMBER/etc cannot hibernate any agent"; same self-hibernate carve-out. — R9-R11
- **R11.1** — "no persisted role-less agent"; broken by the same three paths as R9.13. — R9-R11
- **R11.7** — "fourfold identity — all 4 must match or rejected"; code silently *repairs* mismatches / accepts incomplete. — R9-R11
- **R11.8** — "client determined ONLY by `compatible-clients`"; code hard-codes `['claude-code']` for predefined plugins, never reads the toml. — R9-R11
- **R11.9** — "converter preserves the name, never overwrites"; code suffixes the name and overwrites in place. — R9-R11
- **R11.10** — path/suffix drift: suffix applies only for non-Claude, path is `<client>-custom-marketplace/`, not `custom-plugins/<client>/`. — R9-R11
- **R11.12** — restatement of R9.13; same three offending paths. — R9-R11
- **R12.2** — "team lacking a title is NON-FUNCTIONAL, COS must add"; `PG06` only WARNs and continues, and the COS can't add (`manage-team` MANAGER-only). — R12-R16
- **R12.5** — "COS decides composition from a design-requirements doc"; no such doc is modelled and the COS holds none of the authority. — R12-R16
- **R14.1** — "COS immediately recreates a deleted title agent"; no recreation code exists and the COS can't add to the team. — R12-R16
- **R15.3** — "attachments MUST go to GitHub, not AMP"; `amp-send.sh` ships a first-class `--attach` feature. — R12-R16
- **R15.4** — "AMP carries only the GitHub URL, never content"; `ATTACHMENTS_JSON` carries file content. — R12-R16
- **R16.1** — "password MUST NEVER be given to any agent"; `aimaestro-teams.sh` documents `--password` as "required for agent callers". — R12-R16
- **R16.5** — "user physically types, agent never transmits"; the agent CLI serialises the password into the request body. — R12-R16
- **R16.7** — "scenario tests are the only exception"; passing the password via API IS the shipped production agent workflow. — R12-R16
- **R17.11** — R17.11 names `custom-plugins/<client>/` for the converted core plugin; code writes `core-plugins/<client>-core-marketplace/` (per R20.25) — two rules, two mandatory paths. — R17-R20
- **R18.3b** — "X→Claude with no canonical source MUST refuse"; `findBestSource` emits from any IR (incl. non-Claude), so the abort is unreachable. — R17-R20
- **R18.6** — "converted output preserves the name, stored in `role-plugins/<name>/`"; code suffixes `-<client>` and uses `<client>-roles-marketplace/`. — R17-R20
- **R19.9** — R19.9 lists MAINTAINER comm partners (COS, AUTONOMOUS, other MAINTAINERs); comm graph allows only HUMAN + MANAGER (rule stale, code correct). — R17-R20
- **R20.21** — "iterate every per-client marketplace subfolder at startup"; server registers the two *containers* themselves, iterates nothing (also breaks Invariant 22). — R17-R20
- **R24.4** — "plugins ship NO per-plugin memory system"; AMAMA/architect/core plugins ship `*-memory-*` skills with their own store. — R21-R25
- **R25.1** — "plugins ship NO per-plugin TRDD reimplementation"; AMAMA's `amama_proposal_approvals.py` reimplements the whole TRDD lifecycle, bypassing `manage-trdd`. — R21-R25
- **R27.1** — "agent MAY self-install with MANAGER/COS permission"; code both lacks the approval gate AND blanket-bans self-install (opposite on both sides). — R26-R27,R33-R34
- **R29.1** — R29.1b: "creating a team auto-creates COS + 5 members" contradicts R12.1/R12.2/R31.1 and the code (auto-creates only the COS). — R29-R31
- **R30.3** — "neither MANAGER nor COS may create a team lacking the 5 base agents"; the only creation path always makes a 1-of-5 team and returns 201. — R29-R31

## Needs a USER ruling

Every `INVENTED` and `RULING-NEEDED` sub-rule, with the one-line decision required.

- **R1.6** (INVENTED) — decide: keep the invented group MANAGER/subscriber ACL, or restore R1.6's "any agent subscribes/unsubscribes freely" (no group governance). — R1-R8
- **R12.4** (INVENTED) — decide whose judgment sets MEMBER assignment: the rule's COS, or the code's "force-title every non-COS/non-MANAGER agent `member`, COS refused". — R12-R16
- **R40.2** (INVENTED) — decide the actor (MANAGER vs MAESTRO), the default (restrict vs allowlist), and whether the command universe is open or the hard-coded `{create_agent, create_team}`. — R35-R41
- **R17.18** (RULING-NEEDED) — the rule forbids any periodic state-mutating enforcement loop; the shipped `startAgentInvariantsWatchdog` (TRDD-VYQ8N4KR) is exactly that. Amend R17.18 or remove the watchdog. — R17-R20
- **R20.3** (RULING-NEEDED) — the rule mandates a per-request core-plugin check + forced hibernation (an enforcement loop) — directly contradicting R17.18, which forbids it. Decide which of R20.3 / R17.18 stands. — R17-R20

## Unenforced, ranked by blast radius

Top holes by severity (the report's own where given); one line each.

1. **R26.2** (CRITICAL) — unauthenticated AID-rebind backdoor: `POST /api/v1/register` is middleware-whitelisted; for any agent with `registeredVia` unset (empirically 24/24 live agents, incl. a MANAGER), an attacker adopts the agent, overwrites its keypair, and mints a live API key. — R26-R27,R33-R34
2. **R34.1** — the signed-ledger identity gate ships OFF (`enforceAidAssociation:false`): an AID with zero ledger history mints and spends; no ledger↔registry reconciliation, so a hand-edited `governanceTitle` (member→manager) is minted straight into a token. — R26-R27,R33-R34
3. **R28.3 / R28.2(check 3)** — the third of the "three checks" (portfolio/mandate token) is globally disarmed (`OPERATIONS_REQUIRING_TOKEN={}`): the mint side is fully built, the consume side gates nothing — the three-check is a two-check. — R28,R32
4. **R29.3a / R38.1 / R39.2** (H-02) — `POST /api/agents` never calls `authorize()` and isn't strict: any authenticated agent OR non-MAESTRO user can create agents; there is no MANAGER-exclusive creation authority anywhere. — R29-R31, R35-R41
5. **R30.1** — the mandate system is decorative: no operation ever requires a token, so a COS (indeed any agent) creates agents with no approval. — R29-R31
6. **R17.14** — headless core-plugin uninstall bypass: `DELETE /api/agents/role-plugins/install` calls `uninstallPluginLocally` directly with no core-plugin guard, uninstalling the "un-uninstallable" `ai-maestro-plugin`. — R17-R20
7. **R32.3** — the headless router has no sudo layer at all: a session-cookie owner deletes agents/teams and stops/restarts sessions with no sudo re-entry. — R28,R32
8. **R38.2 / R39.3** (H-03) — the `/term` WebSocket gate is authentication-only: any authenticated principal attaches to ANY agent's PTY and reads+writes any pane. — R35-R41
9. **R16.3** — headless `POST /api/governance/manager` runs `setManagerRole` with NO `authenticateAgent`, forging a system-owner context from an agent's body password. — R12-R16
10. **R41.2 / R41.3** — the mandate/ladder invariants live in a manually-run CLI linter, not a gate: any MEMBER can `PATCH mandate:true + mandated-by:manager` and the server writes the forged approval. — R35-R41
11. **R27.3** — no install path (UI, agent API, headless) scans a plugin with the CPV scanner; every install is unscanned. — R26-R27,R33-R34
12. **R19.7 / R19.6** — MAINTAINER security controls (no destructive git without MANAGER approval; issue-author must equal the `gh` user) exist only as prose — a MAINTAINER can `git push --force` today. — R17-R20
13. **R35.1** — the federation path is not refused: `amp-service` verifies the envelope signature against a `sender_public_key` supplied in the *same request body* (self-signed) and delivers to a local inbox — no approval, no allowlist. — R35-R41
14. **R4.9 / R4.5** — team membership never validates agent existence or de-dupes: phantom UUIDs and duplicate members persist in `teams.json`. — R1-R8
15. **R18.3d / R20.7** — the "prefer native over re-convert" priority-(3) probe is dead code (nothing writes there), so the core plugin is re-converted on every `ChangeClient` and native resolution silently degrades. — R17-R20
