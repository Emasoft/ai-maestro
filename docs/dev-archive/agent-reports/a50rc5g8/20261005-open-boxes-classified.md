# TRDD-A50RC5G8 unchecked boxes classified (read-only, 2026-10-05)

Card: design/tasks/TRDD-20261005_012948+0200-A50RC5G8-*.md. Ordinals from awk over all `- [ ]`/`- [x]` lines. 38 unchecked boxes (ordinals 36 and all other [x] omitted).
Destination lines: XTDMQO68 (X), 8E6XMDEX (E), BZW1QAZ5 (B), VR4OPNVI (V, design/proposals/; Q1-Q8 are the numbered list in its Problem section, Q9-Q19 are acceptance boxes), TCDIVXPS (T). Destination line numbers are file line numbers.

| # | L | Box (first 90) | Class | Evidence |
|---|---|---|---|---|
| 5 | 66 | Cemetery PURGE is user-only (entailed...). Cemetery RESTORE: gate NOT ruled | USER | V L49 (Q13): "13 (DECIDE) Headless mode has no sudo layer. Cemetery purge (permanent) is now reachable there by the owner without sudo". Purge half is met: app/api/agents/cemetery/route.ts:277 requireSudoToken then :285 isSystemOwner (d437e8a54). Restore gate = Q13, not ruled |
| 6 | 67 | Each guard neutered, red set recorded; headless path exercised | OPEN | No consolidated neuter record for the original delete subject on this card; per-commit neuters exist but the box asks for each guard |
| 7 | 68 | Hard delete requires BOTH the MAESTRO user ... AND a sudo token ... three surfaces | OPEN | Headless hard delete 4e9fcf807 and purge d437e8a54 landed (git log); third surface (session kill) undecided (Q8, V L32) and model-ON/OFF test of both states not recorded |
| 8 | 69 | USER ANSWER recorded: is a process-level session kill a "hard-kill"... | USER | V L32 (Q8): "8. From A50RC5G8, still open: is a process-level session kill a hard-kill reserved to the user?" |
| 9 | 70 | USER confirms or amends COS_DELETABLE_TITLES ... | USER | V L32 (Q8): "Which titles may a chair soft-delete (today: member, architect, orchestrator, integrator)?" |
| 10 | 71 | One UN-MOCKED round trip: soft delete, restore, restored agent authenticates | OPEN | Existing test tests/unit/cos-soft-delete-leaves-archive.test.ts mocks the zip export (card L65 says so); no un-mocked round-trip test found by name |
| 11 | 72 | A new agent taking a soft-deleted agent name adopts the kept folder... decide | USER | V L61 (Q17): "17 (DECIDE) When a new agent is created with a soft-deleted agent's name it adopts the old agent's folder. Refuse the name, adopt, or start clean?" |
| 12 | 73 | The 403 for the soft-only refusal is chosen by message substring; replace... | OPEN | Still substring: app/api/agents/[id]/route.ts:199 `errStr.includes('forbidden') \|\| ... 'reserved to the user'`; DeleteAgentResult (services/element-management-service.ts:9243) not read for a status field; no change found |
| 13 | 74 | The MANAGER delete branch examined... | OPEN | Card Approval log says "The MANAGER branch is unchanged ... and has not been examined"; no destination carries it |
| 14 | 75 | UI label "Delete Agents Too" ... correct for agent callers or state it is the owner behaviour | OPEN | Card L115 correction: owner-only display NOT established; no change made |
| 17 | 78 | ChangeTeam does not revoke the moved agent's tokens... | NOTE | Superseded: card L90 ("supersedes the earlier 'revoke on team change' box") and L93 ("SUPERSEDED by the reader fix and is not work"). Revocation-on-completed-delete is carried separately by E L64 |
| 19 | 80 | Landed d7381136e ...Remaining: ORCHESTRATOR manage-trdd edit rule keeps token-first shape | LANDED | 3a78439f6 ("two stale-token grants bound to the registry"); lib/authorization.ts:633 "the registry decides (the caller must be the orchestratorId of a team containing the" and :1034-1044 orchestrator verdict by team.orchestratorId |
| 20 | 81 | WHO CAN WRITE team.chiefOfStaffId ... | MOVED | X L53: "Cross-host add-to-team and transfer-agent can place an id that is not a live agent into agentIds (per worker table; saveTeams, no validation)". Headless/full routes and updateTeam parts landed (f53b8a1f6, 96245c34c); cross-host assign-cos landed 5ce4c6a5a (services/cross-host-governance-service.ts:583-590) |
| 21 | 82 | The caller TITLE in authorize() is token-first ... verify ChangeTitle revokes; G11 WARN | MOVED | E L51: "Make a failed G14b revocation fail the title change instead of logging a WARN (the gate already declares an undo)"; E L58 LANDED 49f411162 (confirmed in git log); token-first title itself E L53 held for the user (V Q10 L45) |
| 22 | 83 | The test allowing a COS to delete its team orchestratorId pins CURRENT behaviour only | USER | V L32 (Q8) COS-deletable titles incl. orchestrator |
| 23 | 84 | Live data 2026-10-05 (read-only): 3 teams... 2 teams name a chiefOfStaffId absent | MOVED | V L42: "REPORT, not a question: per a read-only script (2026-10-05, soft-deleted rows excluded) 2 of the 3 live teams name a chiefOfStaffId with no live agent"; correction V L43; detector X L50 |
| 24 | 85 | CORRECTIONS to the five boxes above (review, 2026-10-05) | NOTE | Pure record of corrections |
| 25 | 86 | AUDIT of chiefOfStaffId writers - STATIC TRACE BY A WORKER | NOTE | Report of a worker audit; its actionable findings are the boxes at ordinals 26, 34 and X L48/L53 |
| 26 | 87 | HEADLESS chief-of-staff route has NO authorize and no self-assign ban | LANDED | f53b8a1f6; services/headless-router.ts:3191 route, :3204-3212 `authorize(auth, 'manage-team')` before the password block, :3215 self-assign ban |
| 27 | 88 | Stale token team id still GRANTS at two readers ... bind both to the registry | MOVED | E L43: "issuer_team_id comes from the registry" (still open: app/api/agents/[id]/portfolio/route.ts:237 `issuer_team_id: ctx.teamId`). Grant readers landed: 3a78439f6; lib/portfolio-issue-guard.ts:113-122 chairsTeamContaining reads loadTeams() |
| 28 | 89 | No target-title guard on the non-delete COS sites | USER | V L25 (Q1): "a chair may not change the title of a MANAGER or an ASSISTANT listed in its team" and V L29 (Q5) unblock/wake/hibernate a MANAGER. Guard added as interpretation in 3a78439f6 |
| 29 | 90 | Token revocation on team change ... Preferred fix is to stop trusting the token team id | NOTE | Superseded by the reader fix per card L93; revocation residue carried by E L41 and E L64 |
| 31 | 92 | INTERPRETATION, NOT A USER RULING: a chair may not change the title of a MANAGER or ASSISTANT | USER | V L25 (Q1) |
| 32 | 93 | WORDING: three boxes say a chair or agent CAN do something ... static reading | NOTE | Wording disclosure, nothing to do |
| 33 | 94 | New titles a chair can ASSIGN ... orchestrator REACHABLE ... needs a ruling | USER | V L30 (Q6): "May a chair appoint a team member as ORCHESTRATOR when the slot is empty?" |
| 34 | 95 | ROOT: updateTeam accepts any uuid as chiefOfStaffId | LANDED | 96245c34c; lib/team-registry.ts:58-62 assertNewSlotHolderIsLiveAgent throws 404 (getAgent excludes soft-deleted), :71 resolveSlotBarredId, used at :363 and :419; cross-host 5ce4c6a5a services/cross-host-governance-service.ts:583-590 |
| 35 | 96 | Owner path: governance password gives an owner session... Audit of other headless handlers NOT done | MOVED | B L40: "Table of every mutating headless handler: gate quoted, full-mode twin's gate quoted, verdict"; B L43 audit done. Untested-branch half is ordinal 39 |
| 37 | 98 | CORRECTIONS (review, second set) | NOTE | Record of corrections |
| 39 | 100 | No test drives the headless chief-of-staff route with the model-ON owner shape; throwing-lookup / unreadable-registry untested | LANDED | 529e9ea38 (git log); tests/unit/headless-chief-of-staff-route-authorization.test.ts:174 model-ON shapes; tests/unit/portfolio-issue-guard.test.ts:118 unreadable registry denied; tests/authorization.test.ts:976-982 per-site `unreadable` cases |
| 40 | 101 | Mint guard: soft-deleted subject still listed in agentIds passes chairsTeamContaining | LANDED | fbcdf7b2e; app/api/agents/[id]/portfolio/route.ts: `if (!getAgent(subjectAgentId)) ... 'Subject agent not found' 404` (diff read; line shown by grep) |
| 42 | 103 | Grandfathered chairs: add a detector; rollback restoring a soft-deleted chair now 404 | MOVED | X L50: "Detector (lint or heartbeat finding) for a team whose chair or orchestrator is not a live agent"; X L51: "DeleteTeam G03 undo traced: can the 404 fire inside a rollback? fixed or proven unreachable" |
| 43 | 104 | Stale references to the deleted lookupTeamIdForAgent ... ORCHESTRATOR may edit a TRDD assigned to its COS | LANDED | 529e9ea38 fixed comments (stat lists the 5 files); grep of lib tests services app finds one remaining mention, lib/authorization.ts:22 (explanatory comment, not a stale reference). Ruling half = V L31 (Q7) |
| 46 | 107 | CLOSING THIS CARD: boxes whose subject moved ... ticked one by one | OPEN | The closing act itself, still to be done |
| 47 | 108 | The relevant: field set on the four split cards is read by no tool | OPEN | `relevant:` appears on V L16; lib/trdd-doctor.ts:1751 mentions only `relevant-rules`; no reader found; no destination carries it |
| 50 | 111 | TRIAGE 2026-10-05 (worker-classified, mostly unread) | NOTE | Pointer to a triage report; card says do not tick from it |

## Counts
MOVED 5 (20, 21, 23, 27, 35, 42 = 6, see below), LANDED 6, USER 8, NOTE 7, OPEN 8.

Exact: MOVED 6 (20, 21, 23, 27, 35, 42); LANDED 6 (19, 26, 34, 39, 40, 43); USER 8 (5, 8, 9, 11, 22, 28, 31, 33); NOTE 7 (17, 24, 25, 29, 32, 37, 50); OPEN 8 (6, 7, 10, 12, 13, 14, 46, 47). Total 35.

Correction to the header: 35 unchecked boxes, not 38 (awk list: 5-14, 17, 19-29, 31-35, 37, 39, 40, 42, 43, 46, 47, 50 = 35).

## Caveats
- LANDED rows: commit existence confirmed with git log -1; file lines read for 19, 26, 34, 40, and test files located by grep for 39, 43 (test bodies not re-run, no neuter run by me).
- Partial rows: 5 and 7 are part landed, part USER/OPEN; 20, 27 and 35 are MOVED only for their open part, the rest landed.
- Nothing was executed; no card or code file was modified.
