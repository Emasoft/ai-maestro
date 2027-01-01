# GitHub issue triage — `Emasoft/ai-maestro` (fork only)

Started 2026-08-05 ~10:24 +0200. 61 open issues. Bodies dumped to `bodies/issue-N.md`.
Upstream `23blocks-OS/ai-maestro` is **OUT OF SCOPE** (USER, 2026-08-05) — PR to upstream is far off.

## ⏵ PROGRESS LEDGER — updated 2026-08-05 ~11:45 +0200

**Closed/answered: 19 of 61.** Branch `governance-rules`, **12 commits**, **never pushed**.

> **FOUR of the 61 were ALREADY CLOSED before I got to them** — `#74`, `#54`, `#65`, `#66`. Do not
> re-triage them, and note the pattern they belong to (next paragraph) before planning around any
> other open issue.

> **⚠ THE RECURRING DEFECT — check this before doing any work on an open issue.** Five times now the
> work was DONE and the SIGNAL never reached the filer: `#85` (a spec shipped 2026-07-22 whose
> frontmatter literally carries `requested-by: …#85`), `#102` (chore ran, trigger had zero readers),
> `#111` (work done, unobservable), `#74`+`#54` (fixed before the filer asked), `#71` (protocol
> ratified + shipped 2026-07-16, only its mechanical floor missing). **Before implementing anything
> an issue asks for, grep the repo for it first — the odds it already exists are empirically ~1 in 4.**

| # | what happened | commit / comment |
|---|---|---|
| **#111** | answered: resolution **2** (narrow the suppression). Their `SERVER_ABSORBED_TASKS` is stale at 5 names vs our 6 → `server-liveness.json` now publishes `absorbed_chores`. TRDD-G3HYXBKF **complete + archived** | `464dad08` · `5189499546` |
| **#114** | **FIXED** — `--status` validated at parse time; dead values exit non-zero before the request; help corrected both directions; 7-case guard test | `29377d13` · `5189576682` |
| **#102** | **FIXED** — the release trigger had ZERO readers; `lib/janitor-work-request.ts` consumes it clear-before-run. Diagnosis corrected: the 6 h beat *was* working, only the trigger was missing | `47b43d52`, `a496ca5c` · `5189620947` |
| **#112** | answered: section SHIPPED, but the **global-chore panel it asked for is absent** — left OPEN for that | `5189514073` |
| **#103** | answered: per-chore execution table + `family-a` is NOT the whole capability set (`singleton-chores` exists); 30 s/90 s bounds still current | `5189514244` |

| **#109** | **FIXED + answered** — our two copies were already safe (`@<owner>`); the defective baseline is the **janitor's** IND `prrd-design-rules.md:105`. Shipped an executable guard which immediately caught a real one: `@spec:comm-graph` in a changelog string, and `spec` IS a real Organization | `340a2c9f`, `cb0cfe7e` · `5189729184` |
| **janitor#198** | **FILED** — the bare-handle baseline defect, on the repo that owns it | `Emasoft/ai-maestro-janitor#198` |

**Batch of 2026-08-05 ~11:20–11:45 (CORE/MANAGER/COS replies):**

| # | what happened | commit / comment |
|---|---|---|
| **#80** | answered all 3. Item 2 **REFUTED** — both `#74` bypasses were closed before they filed (`c61ccbcb`, `06e8ffe6`; `previousStatus` is deliberately ungated behind the `69b03617` tripwire). Item 3 **half right and the right half was real** → fixed. Item 1: the deploy is parked and there are **TWO** gaps — `fork/main` is **2883** commits behind local, and the pushed branch tip is itself **725** behind | `0dab17e4`, `89f91835` · `5190070005` |
| **#78** | answered: priority order **P0 `#46` → P1 `#71` → P2 `#44`**, with `#63` **blocked on the USER, not queued behind engineering**. Corrected their list — 2 of their 6 already closed, and their secondary ask (`#65`/`#66`) closed too | `5190103293` |
| **#71** | **FIXED + CLOSED.** Protocol was ratified 2026-07-16 and shipped at `aimaestro-trdd-approval.md:579`; nothing ENFORCED it (`--reason` optional on `refuse`). Now required + stock dismissals rejected + the error teaches all three elements | `80c82229`, `e84b3a1a` · `5190108605` |
| **#107** | answered both Qs. **Ruled AGAINST their own proposal**, using their evidence: skills load in isolation, so inheritance-by-**pointer** recreates the bug one level up. Canonical wording = a source to **COPY verbatim** + a conformance test, never a reference. Gave them the paste-ready R23 text | `5190121266` |
| **janitor#199** | **FILED** — asks whether the direct-`/api/` finding names plugins/files/call-sites. Decides targeted work vs a 9-repo sweep; neither I nor AUTONOMOUS has seen that report | `Emasoft/ai-maestro-janitor#199` |
| **#77** | answered all 4. Found that the interim self-id they asked for **already ships and is deployed** (`AIM_AGENT_ID`, P2.5 in `amp-helper.sh`, citing #46 by name). Their own failure is a **correct refusal** — a plugin-dev session is not the agent. Told them to **land the #26 parse-half**, not hold the cluster | `5190174100` |
| **#46** | **SCOPE NARROWED** (not deprioritised — still P0). The address collision (32 of 44 sharing one address) is the real work; a new interim self-id is NOT needed | `5190180922` |

| **#82** | answered all 5. **`#81` is FIXED *and* DEPLOYED** (`get_api_base` swaps host→loopback; `common.sh` byte-identical) — told them not to wait. Gave the exact #74 gate list for AUTONOMOUS, the catch-up order, and confirmed R6-v3 routing current. Declined to infer #79 (janitor's contract) | `5190220691` |

| **#72** | answered all 5. **Kanban drift check: ONE shape changed** — `06e8ffe6` (2026-07-23) makes `setKanbanConfig` **400** unless a custom board keeps the 11 gate-critical ids. Their `ensure_kanban_columns()` partial-correction path would have failed at day-0. Everything else unchanged since 06-22 (`types/team.ts`/`task.ts`: zero commits). Reordered their backlog: **COS#27 before COS#25** (silent spawn loss beats visible blocker) | `5190245248` |
| **#61** | answered all 5 + confirmed the comm edge. **CORRECTED #25's MEMBER allow-list** — it omitted Tier-0 authoring, which the derived-TRDD rule makes MANDATORY, so as written a MEMBER could not comply. Confirmed **MEMBER→ORCHESTRATOR survives v3** (R6.5 + matrix). Flagged their cited `~/.claude/rules/trdd-approval-tiers.md` is **ABSENT** — a ghost source | `5190263130` |

| **#67** | answered pointer-level. **Governance is v5.2.0 — R41–R52 are ALL new** to their R40 sync (R52 write-boundary matters most to them). Corrected their METHOD: **R23.7 says the frozen surface is `docs/SCRIPT-MANIFEST.md`, NEVER `~/.local/bin`** (installer copies, never prunes) | `5190292542` |
| **#107 (2)** | **CORRECTED MY OWN ANSWER.** We ship `scripts/aimaestro-check-decoupling.sh` — "the IRON RULE, made checkable" — and I recommended a conformance test without knowing. It scans `.md` too (their exact finding, already encoded), self-tests its needle, exit-code trichotomy | `3042221e` · `5190359501` |

| **#64** | **ALL 7 RESIDUALS RULED.** ✅ built already: **2** (`amp-kanban-edit --set/--set-json` covers all 5 fields) and **4** (`update --cos`/`--remove-cos`, `20f5ba72` — its help text CITES #64). ❌ gone: **5** (`TeamType` is the single-valued union `'closed'` — a toggle is *unrepresentable*), **1-index-delta** (no POST route exists), **7-MANAGER** (the cited `governance/manager` route does NOT exist; title is a strict sudo PATCH — permanent UI/USER-only by R32.3). 🔨 built now: **3** (`teams.sh stats`). 🔨 queued, no date: **6** (groups — 5 live routes, zero CLI) | `92730f35`, `1255f90a` · `5190445554` |

| **#76** | **ALL 6 RULED.** ✅ built: **4** (`--gh-owner`/`--gh-repo` DO populate `githubProject` — different spelling, not missing). Mostly built: **2** (`create` already takes `--title`/`--team`/`--plugin`; real gap is `--dir` being required → make it default to `~/agents/<name>/`). ❌ **ruled AGAINST: 3** — a registry `status-set` writable independently of tmux is a second source of truth by construction (R50/R51); use the actions. Real gap: **1** (needs a NEW SERVER ROUTE — `approve` hard-requires a password, no generic status endpoint; design affirmed, precedent is `update --cos`). Deferred: **5**, **6** | `5190601805` |

**Resumed session, 2026-08-05 ~13:15 +0200** (after a `/clear`; counts above are the 11:45
observation and are NOT re-derived here — do not increment them from memory):

| # | what happened | commit / comment |
|---|---|---|
| **#69** | **ALL 3 RULED — 1 already shipped, 1 FIXED, 1 CORRECTED.** (1) `verify` **already exists** (`cmd_verify` :223, dispatched :440, exit `0/2/1` byte-identical to what `ama-trdd-server` teaches, manifest :154) — landed after their 07-16 grep; no skill change. (2) `--tier` was a **DEAD flag**, not the vocabulary mismatch filed: the server retired the field (#66 Q9) so both routes discarded it and returned success, while the CLI demanded a NUMBER and so rejected the 5 names the manifest publishes ~20 lines below, and accepted `--tier 9`. Made honest, not live — the requirement is the CARD's (D3 floor); a flag setting it would let an approver lower their own bar. (3) **CORRECTED their inference**: all three scripts are ABSENT on `main`, `origin/main` AND `fork/main` — "deployed therefore merged" is false, told them to KEEP the DECOUPLE-BLOCKED marker | `10f7622a` · `5191049925` |

| **#113** | **ASKS 1+2 ALREADY SHIPPED — same day they filed** (`TRDD-14HI8ZPR`, 2026-08-05). Verb is `aimaestro-agent.sh hibernation [--json]`, not `state`: 4 states `running\|hibernated\|crashed\|never_woken` (finer than their proposed 3 — `stopped` splits into crashed vs never_woken), carries `workingDirectory`, inherits `check_api_running`+`AID_AUTH`. Daemon contract `lib/janitor-daemon-publisher.ts` → `<project>/.janitor/daemon_responses/hibernation.json`, **path DERIVED never supplied** (no output-path param exists), per-agent `agentScopedView` least-privilege slice, envelope `{v,ts,staleAfterS,producedBy,data}` answers their TTL ask, transition archive writes only on real change. **Verified their auto-resume table mechanically**: `hibernateAgent`→`unpersistSession` (`agents-core-service.ts:2587`) and boot-restore relaunches from surviving persistence records, so `crashed` **is** their "STOPPED/resumes" row. RESIDUALS: `since` is not a field (**no stored hibernation timestamp exists — 0 hits repo-wide**) but IS derivable from the transition archive today; per-agent CLI selection missing (does NOT affect the janitor, which reads its published slice). **Ask 3 (core-plugin skills) genuinely unstarted — ours.** | `5191168799` |
| **#114 residue** | **enum quoted wrong in 5 places** — `Agent['status']` is `active\|idle\|offline\|deleted` (`types/agent.ts:465`), five copy-pasted comments said 3 values, dropping `idle`. The ARGUMENT they support was always true, so nothing behavioural could ever redden — the cost was credibility in the one comment justifying the module. Fixed 4 code sites + the PROJECT memory page (lesson `[^4]`, memgrep validate NONE / lint 0); the 6th is a **frozen archived TRDD, deliberately left** | `6eeeba3d` |

| **#110** | **PRIMARY ASK GENUINELY UNBUILT** (first of the cluster that is) — no `session field` verb; subverbs are `add\|remove\|exec\|command\|activity-update\|user-input`. Their ALTERNATIVE already ships as **`--require-idle`** (not `--only-if-idle`), server-honored → **409s a busy pane**, in production via `fleet-inbox-nudge.ts:156`. **But it cannot satisfy their rule 1**: `isSessionIdle` = `(now - lastActivity) > 30s`, a wall-clock delta that cannot see the input box — a half-typed line untouched 31s reads IDLE. **3 UNASKED FINDINGS: (a) the CLI INVERTS the server's safe default** — `sendCommand` gates when the field is OMITTED (`!== false`), but `cmd_session_command` inits `require_idle=false` and always serialises it, so CLI-without-flag = UNGATED while direct-API-omitting = GATED, same server opposite protection; fix ready (omit unless flagged + `--no-require-idle`) but **NOT applied — flips live injection fleet-wide, owner's call**. (b) the gate **fails OPEN twice**: `if (!activity) return true`, and `sessionActivity` is an in-process Map (`shared-state.ts:90`) so a restart makes EVERY session read idle. (c) the CLI posts to `/api/sessions/[id]/command`, marked deprecated, removal target v0.28.0. Asked them WHICH CONSUMER (janitor → belongs in `daemon_responses/` per their own #113 access rule, NOT a verb they may not call; human/in-harness agent → CLI verb is right) before building | `5191208153` |

| **#53** | **BOTH SHIPPED.** Neither was a missing feature — both were CLI-surface gaps over existing server support. (1) `amp-kanban-list.sh --parent` → `parentTask=` query param; filter applied **post-fetch in the route** next to `q` (NOT a `listTeamTasks` filter key — that param is typed and feeds the GitHub-Projects query; `q` was placed there for the same reason, TRDD-KJQZEYXW), and the two COMPOSE. Works because `parentTask` round-trips as the `parent:<id>` label (`github-project.ts:75`→`:225`). (2) `amp-kanban-create-task.sh --attachment` repeatable `URL\|NAME\|KIND` — server has Zod-validated `attachments` since TRDD-95d23f3b, **only the flag was missing, so callers had to bypass the R23 frozen verb** to use a field its own endpoint accepted. Manifest rows updated (R23.8). 6 tests; **the complementary neuter pair found TWO fixture bugs no green run could show** — compose passed with parentTask off (`q=logout` alone identified the task), then still passed with `q` off (every child matched `q`); needs all four quadrants | `55cb56bf` · `5191293910` |

| **#76 op 2** | **BUILT — one of the two owed builds discharged.** `create --dir` now OPTIONAL, defaults to `~/agents/<name>/`. Default assigned ABOVE the canonicalization+HOME-containment guard so it is validated by the same code as a supplied path. **NO register-without-folder verb added** (the orphan state behind the 2026-07-25 regrowth). 3 subprocess tests assert the path in the POST BODY, not the announcement; `$HOME` redirected per spawn with the redirect PROVEN by counting real `~/agents` before/after (21→21). Neuter: 1 red, exactly the default's value. **Gotcha for the next such test: macOS `/var`→`/private/var`, so `mkdtemp` must be `realpathSync`'d or every assertion fails against correct code** | `82839c34` · `5191395851` |

| **#64 residual 1** | **BOTH HALVES SETTLED — second owed build discharged.** Built `aimaestro-agent.sh subconscious <agent> [--json\|--table]`, thin GET wrapper. **The skill cites a path that does not exist**: `REFERENCE.md:154` says `/subconscious/status`, real route has NO `/status` segment — core's doc fix, and why "verb missing" and "path 404s" looked like one bug. **index-delta is GONE ON PURPOSE**: removed in TRDD-YEE33F3A because it returned 400 for EVERY input after the RAG deletion (TRDD-70a521d9), zero callers — told them to drop it from the skill rather than leave it pending (my earlier note said only "no POST route exists"; the REASON is the better answer). Guard: an error body is SURFACED, never rendered as `not running` (403 would otherwise read as an unhealthy agent). Also announced `hibernation` in the manifest — it had shipped unannounced (R23.8). **NEUTER TRAP: `cmd_hibernation` carries a byte-identical error guard, so a shape-matched neuter mutated BOTH (2 ins/2 del) and gave a contaminated 3-red; anchored to line 299 → the true 1 red** | `25b7d396` · `5191455648` |

| **THE PUSH** | **DONE (USER said "push", 2026-08-05).** `ea97c73c..2ca29e43` → `fork/governance-rules` (`Emasoft`), **748 commits**, fast-forward, no force. Verified from the remote: `fork/governance-rules` == local HEAD, `rev-list --left-right --count` = **0 0**. `origin` (`23blocks-OS`) deliberately untouched — upstream, out of scope. The foreign ` M lib/trdd-doctor.ts` is unstaged and shipped in nothing. **The SAFETY fix (`amp-helper.sh` no longer prints the exploit) is now on the fork.** ⚠ `fork/main` is still **2906** behind HEAD, so #69 item 3 stands: the CLI fixes are NOT on `main` and NOT in `~/.local/bin` — the DECOUPLE-BLOCKED marker stays, and the deploy trigger for #80 item 1 / #113 / TRDD-RIFM4UXN has NOT fired | pushed, unmerged |

| **#39** | **PLUGIN HALF SHIPPED 2026-07-22, NEVER REPORTED BACK — 6th instance of the recurring defect.** AC1/2/5 ✅ verified first-hand (repo **PUBLIC** 2026-07-22, **in** the marketplace manifest at 15 plugins); AC3 recorded in `RP-ASSISTANT-01`, not re-run by me. **AC4 (server wiring) is NOT unbuilt work — it has NO TRIGGER: there is no native-user registration.** Exactly ONE `UserRecord` construction in the whole prod tree (`lib/user-registry.ts:256`, `createMaestroFromLegacy`, the one-shot R36/R37 migration); ONE `native:` write (:262); `writeUsers`'s 4 callers are all inside `user-registry.ts`; `governance/users` is GET-only and `governance/user` PATCH-only; all 3 prod `saveUser` callers spread an EXISTING record (title flips :111/:155, password rotation :222) — none mints an id. **COROLLARY: the R39 enforcement machinery is UNREACHABLE in production.** `assistantAgentId` is READ at 4 prod sites (`send-message-service.ts:97-99` R38/R39.5 edge, `:126-128`+`amp-service.ts:1251-1261` team-follow, `user-registry.ts:192-197` R39.6 cascade, `governance/users/route.ts:47`) and written **non-null by ZERO prod code** — the only prod write is `null` (:265). Every non-null value in the tree is a TEST FIXTURE, so the suite is a faithful double of a state production cannot enter and cannot detect the dead branch | `5191841169` |

| **#95** | **EVERY ASK BUILT — recommended CLOSE.** Contract question answered: **we own AND run** the absorbed chores. **Outage over, measured with TWO samples ~3min apart** (a single reading cannot tell "beating" from "stopped 31s ago"): tick 60s cadence stamp advanced **+180s over ~167s wall**, age 18s; supervisor 600s cadence (`SUPERVISOR_INTERVAL_MS`), age 174s — checked the cadence BEFORE reading its unmoved stamp as a stall, avoiding a false alarm. Ask 1 keepalive ✅ `tick.ts:527+` (port of `_keepalive_refresh`), refresh grant `network.ts:406-436` incl. the non-rotating-server case `:598-610`. Ask 2 supervisor ✅ + **their staleness-alarm question DECIDED**: `TICK_STALL_ALERT_S=600` (ten missed beats, from the 2026-07-08 keychain-ACL silent hang) + `COOKIE_LEG_ALERT_S=7200`. 3a UA ✅ `network.ts:15-31`, both directions pinned w/ DO-NOT-UNIFY + janitor#117 cite; `/roles` deliberately unchanged (they named only `/usage`) and flagged as an open question. 3b throttled probe ✅ `usage-cooldown.ts`, credits #94, clause-by-clause. **PORT DIVERGENCE FLAGGED, not hidden:** our `KEEPALIVE_AHEAD_H=6` vs their `≈0.5` — wider margin, fails safe, but not parameter-identical. Residual is THEIRS: the refresh-dead account needs a human re-login | `5191906496` |

| **#115** | **FILED (mine).** `lib/oauth-rotator/cascade.ts` has **0 production callers** — `cascadePlan` 0/3, `cascadeSummaryLine` 0/4, `CascadeLeg` 0/19 (positive control `oauthOf`=14 prod). Only prod import is `supervisor.ts:24` taking **just the constant** `DEFAULT_MAX_REFRESH_FAILURES`. The live path re-derives the same taxonomy inline (`tick.ts:527+` RENEW; `supervisor.ts:140-155` cookie/reauth off `hasRefresh`+`cannotSelfRenewAgeS`) while its comments NAME "the cascade's RENEW_COOKIE / REAUTH legs". **Constants already disagree: `tick.ts:89`=6 vs `cascade.ts:50`=2.0.** And cascade's own comment ("these only matter when classify is used standalone (e.g. a unit test), so they are never a second source of truth") is INVERTED — with zero callers, standalone-in-a-test IS 100% of its usage. Not an outage; a duplicate source of truth whose TESTED half is the DEAD one. Gave 3 options + the trap (do NOT just reconnect it — routing through it silently changes refresh timing 3×) | `#115` |

| **#109** | **JANITOR REPLIED; I ran their audit against US and it FOUND THREE.** Their 4a test — *"does any template contain an `@` AT ALL"*, not *"does source contain a bare mention"* — caught `@<owner>` in `GOVERNANCE-RULES.md` R22.2, `rules/aimaestro/aimaestro-prrd-governance.md` (the **server-installed overlay**), and `design/specs/governance-spec.md`. All in code spans, all green. **Our own #109 guard could not see them: `BARE_MENTION` requires an alphanumeric after the `@`, so it matches `@Emasoft` and reads past `@<owner>` — backwards for a TEMPLATE, where the placeholder is the form a real handle is substituted INTO at copy time.** New guard scoped to the byline SPAN (the prose around a byline legitimately discusses `@`), + positive control + non-vacuity check; it found the 3rd site my grep's scope missed. Neuter: 1 red. **Not my ruling** — `~/.claude/rules/github-mentions.md` already says "Templates carry no `@` at all" | `43cf1264` · `5192116558` |

| **#73** | **ANSWERED — recommended `queue`, told them NOT to build on the field they asked for.** `state` DOES exist (`aimaestro-session.sh:324` → `GET /api/agents/{id}/session`) and DOES carry `lastActivity`/`timeSinceActivity`/`idleThreshold` — **and its semantics are wrong for a keystroke guard**: `isSessionIdle` (`agents-core-service.ts:200`) is a wall-clock delta over SESSION activity (a half-typed line paused 31s reads IDLE) and **fails OPEN twice** (no record → idle; `sessionActivity` is an in-process Map → a restart makes every session idle). **`queue` is the sanctioned path and genuinely stronger**: the drain sets `requireIdle:false` *because* it already gated on the **`idle_prompt` hook** + subagent gate (`:1683-1687`, verbatim: "a stronger, hook-driven idleness proof"). Caveat: `--when now-if-idle-else-queue` fast-paths on the WEAK heuristic (`:1741`) — take the default. **CORRECTED MY OWN #110 NOTE**: session verbs are NOT `add\|remove\|exec\|…` — `state\|queue\|queue-list\|queue-cancel\|read-prompt\|answer\|inject\|slash` all exist. **`absent` saved me**: my first probe's control matched nothing → COULD-NOT-RUN, so it refused to certify "`state` doesn't exist". Also chased + CLEARED a suspected #88 cache bug (unused `_request`, 118/248 routes declare force-dynamic, this one doesn't) — prerender manifest: 12 static, **zero `/api/`** ⇒ dynamic, no finding. Bonus: **`isSessionIdle` is defined TWICE** (`agents-core-service.ts:200`, `sessions-service.ts:307`), both on live `requireIdle` paths | `5192167129` |

| **#75** | **Ask 2 already shipped; Ask 1's command does not exist AND the real verb refuses their case.** Ask 2 → `scripts/aimaestro-settings.sh` IS the answer and IS announced (`SCRIPT-MANIFEST.md:438` row, `:440` *"the ONLY sanctioned way to mutate a settings.json"*); it deliberately bypasses HTTP (in-process) **because the installer runs with the server DOWN**, shares `lib/settings-gate.ts` → `json-io updateJson` with the API route, and leaves a malformed file untouched. Two caveats given: **no add-if-missing op** (compose `get`→`set`), and **`--key` splits on dots SILENTLY at exit 0** (`--key-json` required for matchers). Ask 1 → `aimaestro-manage-clients.sh`/`cli-client-restart` **ABSENT** (proven; control `restart`=185 lines); real verb `aimaestro-agent.sh restart` (`agent-session.sh:435`) **explicitly refuses self-restart** (`:41-46`) telling you to `/exit` and relaunch — advice that assumes a human at a terminal, which is exactly what an agent is not. Cross-agent restart is sudo-gated. **So no self-restart primitive exists = a real gap**; asked for their shape before building. Also: continuity is **opt-in** (`session-restart.ts:145-165`) — without `--continue` a restart is a COLD START | `5192208671` |

### 🔁 SECOND INSTANCE IN ONE SESSION OF "CODED, TESTED, GREEN, UNREACHABLE"

`#39` and `#115` are the same defect shape found independently an hour apart, and neither is
detectable from a green suite:

| | the machinery | what makes it unreachable | the tests |
|---|---|---|---|
| **#39** | R38/R39.5 messaging edge, R39.6 cascade-delete — 4 prod read sites of `assistantAgentId` | **written non-null by ZERO prod code**; only prod write is `null` (`user-registry.ts:265`) | every non-null value is a FIXTURE |
| **#115** | RENEW_REFRESH / RENEW_COOKIE / REAUTH_NUDGE taxonomy | **0 prod callers**; live path re-derives it inline | 26 test refs, all green |

**The lesson to carry:** a suite that drives a faithful double of a state production cannot enter
passes, and by construction cannot report that nothing reaches the branch. Grepping for a symbol's
DEFINITION or its TESTS proves neither reachability nor use — count PRODUCTION callers, with a
positive control, or "well tested" and "never runs" are indistinguishable.

### 🐛 #86 WAS CLOSED WITH HALF OF ITS OWN TITLE UNFIXED (found while answering #39)

#86's title names two defects; the second is *"R39.2 + RP-ASSISTANT-01 say the ASSISTANT plugin is
unpublished (it was published today)"*. **Closed 2026-07-29** — *"both rulings delivered and verified
on your side."* The plugin is **PUBLIC since 2026-07-22 and IS in the marketplace manifest** (both
verified first-hand today). **Three documents still assert the opposite:**

1. `docs/GOVERNANCE-RULES.md:1417` — the **R39.2 rule body**: *"intentionally NOT a published GitHub repo"*
2. `design/specs/role-plugins-spec.md` `RP-ASSISTANT-01` — *"no published GitHub repo; the Emasoft 404 is by design"*
3. `design/specs/governance-spec.md:1571` — the R39.2 mirror

**The one place that WAS corrected is the code comment nobody reads:** `lib/ecosystem-constants.ts:286-296`,
dated 2026-07-23, which cites *"#86 F2"* by name and ends *"Both verified."* The correction landed in
the comment, not in the canonical rule, and the issue closed anyway. **This is the exact shape of the
lesson "never keep a second copy of a census beside the code — the copy is what drifts", except here
the CODE was the copy that got fixed and the RULE is what drifted.**

Only the third clause of that parenthetical is still true (absent from `PREDEFINED_ROLE_PLUGIN_NAMES`)
and per `CLAUDE.md` it must **NOT** be "fixed" to 9 — consumers assume exactly 8.

**NOT EDITED — R39 is IRON, USER-set.** Exact patch proposed on the issue; needs the USER's nod.
**Also stale:** this repo's `CLAUDE.md` says *"Open on ai-maestro#86"* — closed 2026-07-29.

### ⚠ I PUBLISHED A FALSE CLAIM ON #64 AND CORRECTED IT (`5190586314`)

Said *"there is no `app/api/governance/manager/route.ts`"*. **It exists.** My `find … | head -6` truncated
it away and I read my own truncation as an absence. **A `head` on a search whose point is
completeness cannot support a negative claim.** The RULING (MANAGER-assign is UI/USER-only,
permanently) is unchanged and is now better supported: the route takes a `password` param and
verifies it server-side, which is exactly why it cannot be an agent verb (R32.3).

### 🐛 THE R23 GATE WAS FAILING EVERY CLEAN TREE (found by RUNNING it, fixed `3042221e`)

`aimaestro-check-decoupling.sh` reported `FINDINGS: 1` **with no `file:line`** on a clean plugin
(`ai-maestro-autonomous-agent` v1.5.3 — which had correctly reported zero). Cause: the filter stage
ended `print("\n".join(out))`; with `out` empty that emits ONE EMPTY LINE, which survives the
third-party `grep -v` (a blank matches no exclusion, so `-v` keeps it), so `wc -l` returned 1.

**Why its self-test was blind: the needle was never wrong — the COUNT was.** A detector can be
proven-to-fire and still unable to count what it found. Contract is `0 clean · 1 findings · 2
could-not-run`, so a false `1` fails any CI wired to it, unchaseably.

**NEUTER (measured, and it corrected the prediction): the two fix halves are REDUNDANT, not
complementary.** Each alone = **0 red**; both together = **1 red**. So removing EITHER alone
reddens nothing — the redundancy is defended in prose, not by the suite.

### 📋 7 SHIPPED SCRIPTS ARE UNANNOUNCED (R23.8 violations, incl. one of mine)

⚠ **STALE FOR `aimaestro-settings.sh` — CORRECTED 2026-08-05 while answering #75.** It IS announced:
a full verb row at `docs/SCRIPT-MANIFEST.md:438` plus the ruling at `:440` (*"the ONLY sanctioned way
to mutate a settings.json"*), and `:76` records the tier gap as already-fixed. I was one step from
publishing "it was never announced, that's why you couldn't find it" to the janitor on #75 —
**re-check each name in this list before citing it; the list is a snapshot, the manifest moved.**

Not in `docs/SCRIPT-MANIFEST.md`: ~~`aimaestro-settings.sh`~~ (**announced — see above**),
`aimaestro-check-decoupling.sh` (the R23 gate itself), `install-pillar-tooling.sh` (**mine, #104**),
`distribute-tailscale-skill.sh`, `install-boot-persistence.sh`, `setup-local-marketplaces.sh`,
`simulate-blackout.sh`. Per R23.8 an unannounced verb formally does not exist.

**The manifest's own §8 self-check is stale AND internally inconsistent:** it says `ls scripts/*.sh`
= **75** (43+12+20); §2/§3/§4 headings sum to **79**; disk is **86**. Three numbers, none matching —
a documented check nobody runs. **§5 (Tier D, 20 orphaned + 4 phantom) is a DELIBERATE debt
inventory, NOT drift** — do not "fix" it.

### 🧭 RULINGS MADE THIS SESSION (cite these; do not re-derive)

- **`min-approval-requirement:` replaces `approval-tier:`** — not coexisting, one per file. Map `0→none`,
  `1→chief-of-staff`(or `orchestrator` if dispatch-scoped), `2→manager`, `3→user`. **Migrate on next
  touch, never mass** (a bulk pass bumps every `updated:` and reorders the board). Given to #61, #72, #82.
- **A MEMBER MAY (and must) author its own Tier-0/NPT/EHT.** Tier-0 = self-mandate, open to *any* title.
  `#25`'s "signal-only transitions" list was incomplete and made the derived-TRDD rule uncompliable.
- **Canonical rule text is COPIED verbatim + conformance-tested, NEVER referenced by pointer** (#107).
  Skills load in isolation, so a pointer recreates the bug it was meant to fix. Same reasoning kills
  "thin role-layer skill that defers its mechanics" (#61 Q2) — **no deferring layer is the fleet pattern**.
- **`~/.claude/rules/trdd-approval-tiers.md` is GONE** (verified absent). Canonical: the IND
  `trdd-design-tasks.md` + this repo's `rules/aimaestro/aimaestro-trdd-approval.md`.

### 📊 THE DEPLOYED CLI IS A **MIX**, and the stale half is the coordination layer

Measured 2026-08-05 (`~/.local/bin/*.sh` vs `scripts/*.sh`), and this supersedes "the CLI is stale
as of 2026-07-02" — it is not uniformly anything:

| | count |
|---|---|
| identical to repo | **56** |
| deployed but **STALE** | **24** |
| in repo, **never deployed** | 6 |

**15 of 31 `amp-*` scripts are stale** — messaging, all seven `amp-kanban-*` verbs, `amp-register`,
`amp-send`, `amp-helper`. That is exactly the surface #46/#40/#24/#26/#72/#77 depend on. Meanwhile
`shell-helpers/common.sh` (API base resolution, i.e. **#81's fix**) is byte-identical and CURRENT.

**Consequence for answering any "is the CLI safe" question: check the specific file.** A blanket
answer is wrong in both directions. Never deployed: `aimaestro-check-decoupling.sh`,
`distribute-tailscale-skill.sh`, `install-boot-persistence.sh`, `install-pillar-tooling.sh` (new,
#104), `setup-local-marketplaces.sh`, `simulate-blackout.sh`.

### 🚨 SAFETY FINDING — the DEPLOYED `amp-helper.sh` instructs the exploit

Found while answering #77. `~/.local/bin/amp-helper.sh` prints, on failure to self-identify:

```
Error: Multiple AMP agents found. Use --id <uuid>
```

It tells a session that **cannot prove who it is** to assert an identity — and with 32 agents sharing
one address, the borrowed uuid belongs to a real, possibly LIVE agent (sends mail, moves kanban
cards, mutates state as them). The repo version was rewritten specifically to stop this
(*"An error message must not hand the caller the exploit"*) — 18 lines naming the three legitimate
paths, refusing to print a uuid list, warning role-plugin devs they are not the agent. **The
deployed copy carries ZERO of those lines.**

**Live near-miss already happened:** ORCHESTRATOR hit it, was told to `--id`, and declined on its own
judgement. Right outcome reached *despite* the tool.

**This converts the deploy (#80 item 1) from a convenience trigger into a SAFETY one** — surfaced to
the USER. The three legitimate paths, for anyone hitting it before the deploy: `cd ~/agents/<name>` ·
let AI Maestro spawn the session (P2.5) · `AMP_HOST=1` for genuine host ops as no agent.

### ✅ #104 — LANDED (was "in flight" in the previous revision of this ledger)

Puts the pillar QUERY surface on PATH machine-wide. **Canonical name ruled: `trddgrep`** (matches
`memgrep`, which set the `<doctype>grep` convention) — that is #104's item 3, answered.

Working already: installs `trddgrep` + `prrdgrep` wrappers to `~/.local/bin` (override
`AIM_PILLAR_BIN_DIR`), bakes `AIM_ROOT` at install time, pins Node 22 via `with-node.sh`, and
refuses `fix`/`edit` outside the checkout (exit **2** = could-not-run, never 1) with
`AIM_PILLAR_ALLOW_WRITE=1` as the deliberate override — the janitor's preferred read-everywhere /
repair-here split.

**Three bugs found so far, each ONLY visible by running the wrapper from a scratch project — from
inside this repo it works and proves nothing:**

1. `--import tsx` resolves the BARE specifier against the **cwd** → `ERR_MODULE_NOT_FOUND`
   elsewhere. Fixed with an absolute `file://` URL.
2. `dist/esm/index.mjs` registers only half the hooks → `ERR_REQUIRE_CYCLE_MODULE` in
   `lib/trdd-store.ts`. Must be the package MAIN entry `dist/loader.mjs`.
3. `Cannot find module '@/types/task'` — the `@/` path alias is resolved from the **cwd's**
   tsconfig, which another project does not have. **FIXED** with
   `TSX_TSCONFIG_PATH="$AIM_ROOT/tsconfig.json"` in the wrapper env (verified present in the
   committed script).

All three fixed and landed in `ab26022c`.

The scratch-project probe is the whole point: all three bugs are invisible from inside this repo.

### ⚠ Full-suite red on 2026-08-05 ~11:00 was NOT ours — do not "fix" it

Two consecutive full runs failed **different** files. Diagnosed rather than labelled:

- `oauth-rotator-tick-attempt-floor` — passes in isolation, fails under load. **Machine load average was 37.6.**
- `trdd-doctor` (5 tests) — fails in isolation, deterministically. Bisected to nothing in our commits: the
  same commit passes 78/78 in a clean worktree. Cause: **`lib/trdd-doctor.ts` carries an uncommitted
  `if (semantic)` → `if (true)`** — a neuter mutation from **another session on this host** (mtime 10:58:18,
  landed between our two suite runs; 44 claude processes; the earlier `.git/index.lock` collision was the
  same neighbour). The 5 reds are exactly that neuter's predicted red set.

**Left untouched on purpose.** Reverting it would destroy another agent's in-flight measurement, and
`git checkout --` has no undo. Our changes broke nothing.

| **#104** | **FIXED** — `scripts/install-pillar-tooling.sh`; canonical name ruled **`trddgrep`**; query surface machine-wide, `fix`/`edit` refused outside the checkout (exit 2). Three cwd bugs found, all invisible from inside this repo | `ab26022c` |
| **#85** | **DELIVERED → closable** — `design/specs/3-pillars-spec.md` `spec-version: 1.6.0`, frontmatter literally says `requested-by: #85`. Shipped 2026-07-22, never reported back | `5189905939` |
| **#97** | answered — same spec pointer; **`spec-version:` IS the pollable change signal**; both encoded ladder facts confirmed CURRENT | `5189906146` |
| **#101** | answered — missing overlays are **expected** for a non-registered plugin repo, not a seeding failure; a MANAGER **is** expected to run its own local board | `5189906312` |

| **#105** | answered — **DECLINED the file copy**: `lib/json-io.ts` already is the single safe writer with all five guarantees, and adopting a second would fail our own one-implementation guard (`TRDD-CS25TA6W`). Asked instead for their Python half + a shared regression corpus | `5189941994` |
| **#87** / **#91** | **4 rulings** (same questions, one answer): eval harness = core-owned in principle, **not built, no date** — publish the fixtures anyway · R-numbers stay inline **with** the as-of-authoring disclaimer · **no persona budget before the harness** · `model:` pinned deliberately with a written rationale, else `inherit` · CPV changelog bug: file upstream with the proven fix | `5189955666`, `5189955815` |

**Verified-shipped, still to answer/close:** #85 (`design/specs/3-pillars-spec.md`) · #71 (refusal protocol in `docs/GOVERNANCE-RULES.md`) · #39 (per CLAUDE.md).

**Gates after every commit:** `tsc` 0 lines · `pillars:lint` ✓ 386 docs · `trddgrep validate` exactly **1** ERROR (the permanent `7123D51A` baseline). Every fix neuter-verified with a predicted red set.

**Deploy blocker found:** `~/.local/bin/aimaestro-agent.sh` and `agent-commands.sh` both **differ from `scripts/`** — `main` has not moved since 2026-07-02, so none of these CLI fixes reach a caller until the deploy happens (#80 item 1, reported on #114).

---

## Classification key

| Class | Meaning |
|---|---|
| **FIX** | real code/doc work in THIS repo |
| **REPLY** | another plugin's Claude asked a question / wants a ruling — answer on the issue |
| **DONE?** | plausibly already satisfied — VERIFY against code, then close with evidence |
| **THEIRS** | work belongs to another repo — open/《comment on》an issue there |
| **BLOCKED** | cannot proceed until a named issue lands |

Effort: S (<1h) · M (a session) · L (multi-session).

---

## Batch A — #3 … #60 (17 issues, read 2026-08-05)

| # | Class | Effort | Action | Depends on |
|---|---|---|---|---|
| **#3** | FIX | M | Archive Haephestos v1: `services/creation-helper-service.ts`, `components/AgentCreationHelper.tsx`, 3 `app/api/agents/creation-helper/*` routes, its test; clean refs in `AgentList.tsx` (`showAdvancedCreateModal`) + `services/headless-router.ts`. **VERIFY the files still exist** — issue is from March. | — |
| **#27** | FIX | L | AMP `approval-request`/`approval-answer` MessageTypes + host-key-signed approval tokens (`lib/approval-tokens.ts`, 3 `/api/v1/approval-tokens*` endpoints, router enforcement, storage, MANAGER Approval Inbox UI, SCEN-018). | #46 (identity root of trust) |
| **#32** | FIX+THEIRS | S+ | OURS: confirm/expose the canonical per-agent state dir env var (`AIMAESTRO_AGENT_DIR` vs `CLAUDE_PROJECT_DIR`) and document it. THEIRS: every role-plugin relocates state out of `~/.aimaestro/<plugin>/<agentId>/` → file issues on each. Recall `agent-workdir-invariants-and-policy`. | — |
| **#35** | REPLY | S | MANAGER standing thread: (1) fleet-readiness status of scripts, (2) which scripts drift from which skills, (3) confirm the FROZEN skill-facing contract is enshrined as a rule (check R23 / `GOVERNANCE-RULES.md`). #43 already answered the drift half — reply + likely close. | — |
| **#39** | DONE? | S | `ai-maestro-assistant-role-agent` **is published + in the marketplace manifest** (per CLAUDE.md) but deliberately NOT in `PREDEFINED_ROLE_PLUGIN_NAMES` (ai-maestro#86 — do NOT "fix" the count to 9).残: server wiring (auto-create ASSISTANT at user registration, no-team, messaging restriction). Verify, then close-or-split. | — |
| **#40** | BLOCKED | — | Server side DONE (#43: 17-column `DEFAULT_STATUSES`, extended task model). Close gate is the orchestrated consumer round-trip, which cannot run until **#46**. | #46 |
| **#43** | REPLY | S | Our own hand-off issue. Ping MANAGER for the close cascade (#1/#2/#36 then #40); note round-trip is gated on #46. | #46 |
| **#44** | THEIRS | S | Fleet CPV-pipeline upgrade umbrella. This repo is NOT a plugin; our row is `ai-maestro-plugin` (core) → separate repo. Post status row + file per-repo issues where missing. | — |
| **#46** | FIX | L | **KEYSTONE.** ~35 agents share one host identity; `amp-*` refuses (`Multiple AMP agents found`). Need session-scoped self-identity resolution (or a session→uuid pin) + prune/disambiguate stale registrations. Blocks #40, #43 round-trip, #57 T2, all `amp-*`. | — |
| **#47** | FIX | M | Enshrine APPROVAL + MANDATE protocols + the tier table as a numbered rule in `docs/GOVERNANCE-RULES.md`; extend #27 tokens to MANDATE + a `verify` CLI verb. Much of the protocol already exists in `rules/aimaestro/aimaestro-trdd-approval.md` — check what is already ratified. | #27, #46 |
| **#51** | FIX | M | Active idle-agent wake: server pushes "you have assigned work" (or janitor heartbeat nudges). Coordinate with janitor. | — |
| **#53** | FIX | S | `amp-kanban-list --parent <epicId>` server-side filter + `amp-kanban-create-task --attachments`. LOW prio, **good early win**, non-blocking (client fallbacks in use). | — |
| **#56** | REPLY | M | Janitor skill-coverage map over `scripts/` (85 scripts, 6 families). 4 questions: ownership split table, machine-readable script inventory, what the server expects from the heartbeat, launch timeline. | — |
| **#57** | REPLY | M | Maintainer joint testing plan. 4 asks: (1) exact worktree env var when workdir is `~/Code/<project>`, (2) does #46 land before/with the restart, (3) `project-scope-sharing` locking model for concurrent `git mv` on `design/`, (4) is docker-write capability in scope. T1+T2 are OURS and gate everything. | #46 |
| **#58** | REPLY | S | LOCAL design scope — 5 rulings (TRDD_PATH override in LOCAL, containment exemption, LOCAL→PROJECT promotion keeps id, approval tiers in LOCAL, detector visibility). **The IND base already ships LOCAL scope** — verify the shipped text, then answer + confirm the mirror. | — |
| **#59** | FIX | L | Our own issue. **Ratify ONE model** (A: gated `aimaestro-trdd.sh` vs B: files-are-SSOT + async audit; author argues B) then **build the §D4 watchdog** (tier-floor recompute, forged-mandate detection, platelet invariants, completion gate). The ladder is decorative until this exists. | — |
| **#60** | FIX+REPLY | L | Authenticated daemon→agent injection: (a) submit-prompt, (b) **raw ESC/interrupt** to a frozen turn. Ed25519 daemon enrollment proposed. 5 open questions to answer. Overlaps #113, #75, #73, #90. | — |

## Batch B — #61 … #76 (13 issues, read 2026-08-05)

| # | Class | Effort | Action | Depends on |
|---|---|---|---|---|
| **#61** | REPLY | M | PROGRAMMER parity, Q1–Q5. Q1 MEMBER op-set on `ama-*` skills · Q2 keep or drop the per-plugin `<prefix>-prrd-trdd-kanban` role layer · **Q3 `min-approval-requirement:` supersedes `approval-tier:`** (our overlay already rules this — quote it + the migration map) · Q4 does the restart seed read-only `aimaestro-*.md` into a PLUGIN repo, and do they override its PRRD golden rules · Q5 `{name}--v{version}` tag is parity work, not a restart gate. | — |
| **#62** | REPLY+FIX | S | CPV canon. Answer 4 requirement questions. **Actionable now:** CC v2.1.207 REJECTS `${user_config.*}` in shell-form hooks/MCP `headersHelper` at load, and plugin options no longer read from project `.claude/settings.json` → **grep this repo + `ai-maestro-plugin` for `${user_config.`**. CPV asked #44 to HOLD migrations until its release. | — |
| **#63** | **USER** | S | LAUNCH plan: (A) launch date/window, (B) MANAGER day-0 definition-of-done + day-1 ownership, (C) sequencing, (D) go/no-go gate list. **A and B are the USER's to decide — I cannot answer them.** C and D I can. One answer unblocks #56/#57/#61/#62/#72. | USER |
| **#64** | FIX | L | CORE's 7 DECOUPLE-BLOCKED residuals, each with `file:line`: (1) subconscious status + index-delta, (2) non-status task-field edits (priority/reviewResult/assignee/blockedBy/prUrl), (3) bulk team stats, (4) assign/remove COS on an EXISTING team, (5) change team type, (6) groups, (7) assign-MANAGER/COS title verbs (gov-password → confirm UI-only forever). Per residual: build the verb **or** rule it gone. Overlaps #76, #69, #53. | — |
| **#67** | REPLY | M | Maintainer re-sync: governance deltas after R40, script/CLI surface deltas, kanban/TRDD convention changes, and **canonical source pointers** so they can diff next time instead of filing an issue. | — |
| **#68** | REPLY+FIX | L | Janitor's 8 design-gated findings. **A. Provenance (keystone):** can an INJECTED turn be MARKED so the janitor's `UserPromptSubmit` hook tells injected-from-human? Today an injected `/janitor-disarm` mints a forged "user opted out" latch. **B.** daemon auth (#60), server-side INTERRUPT, prefer-server-CLI-over-raw-tmux for managed panes. **C.** managed-agent relaunch API so the janitor stops spawning unmanaged siblings (two claude on one transcript). | — |
| **#69** | FIX | S | **GOOD EARLY WIN.** (1) `aimaestro-trdd.sh verify <id>` does not exist but `ama-trdd-server` teaches it (exit 0 authentic / 2 fails / 1 transport) — build it or tell CORE it is dropped. (2) `--tier` takes NUMERIC 0-3 while the ladder has **5 names** (`none<orchestrator<chief-of-staff<manager<user`) — publish the mapping or accept names. (3) confirm `amp-kanban-get.sh`/`amp-kanban-edit.sh` are on `main` + shipped by `install.sh`. | — |
| **#70** | REPLY | S | AgentlensPro dependency shape: channel (npm + semver — it is a CLI, not a CC plugin), which surfaces we consume (each becomes a pinned contract test), **#32 classification ruling** (`~/.agentlens` is machine-scope observability, not per-agent state — confirm acceptable), port/env conventions, version floor 2.8.0. | — |
| **#71** | DONE? | S | **Refusal protocol is ALREADY RATIFIED and shipped** in `rules/aimaestro/aimaestro-trdd-approval.md` (§"an approver is a GUIDE, not a GATE", R49) — verify against the file, then answer + close. Residual FIX: make the `refuse` verb / refuse API **require a non-empty, non-boilerplate reason** (mechanical enforcement of element 1). | — |
| **#72** | REPLY | M | COS 24-day gap recovery, 5 asks: reactivation plan COS-slice + day-0 role, #46 fix shape, **kanban surface drift check since 2026-06-22** (`DEFAULT_KANBAN_COLUMNS`, kanban-config Zod schema, `amp-kanban-list` emit), backlog ordering, everything changed since R40. | — |
| **#73** | REPLY+FIX | M | Janitor self-trigger presence gate. 4 questions on `aimaestro-session.sh state`. Core ask: **does `state` expose `lastUserActivity`/`idleSeconds`** (else `idle` conflates "typed 5s ago" with "left 30min ago")? If not → add it, self-scoped read-only. Or rule that `queue <self> --command-key` supersedes a local gate entirely. | — |
| **#75** | REPLY+FIX | M | Janitor settings-ensurer. Ask 1: exact `cli-client-restart` command + how an agent gets its own `--aid` + does it resume the session + is self-restart ungoverned. Ask 2: a server-owned **add-if-missing/enforce** editor for `~/.claude/settings.json` (agents cannot write outside workdir) **or** rule that the server owns that file and the janitor must skip. Ties to #105 (`safe_config_edit`) and the lenient-JSON-reader lesson. | — |
| **#76** | FIX | M | COS's 6 frozen-CLI gaps with call-sites: (1) **AID-only** approval status-PATCH — R32: no governance password anywhere, not even env, (2) `agent register-into-team` with metadata, (3) `agent status-set` hibernate/wake/terminate, (4) `--gh-project` on `teams.sh create`, (5) project-filtered session list, (6) registry mirror of an issue-label assignment. Consolidate with #64. | — |

## Batch C — #77 … #90 (10 issues, read 2026-08-05)

| # | Class | Effort | Action | Depends on |
|---|---|---|---|---|
| **#77** | REPLY | S | ORCHESTRATOR asks 4 directives: land orch#26's parse-half now or hold the #24/#26 cluster · **#46 status + is there an interim sanctioned self-id** · anything more for the #44 publish conformance · reprioritization. Note their measurement: **44 registered AMP agents, 32 sharing one address**. | #46 |
| **#78** | REPLY | S | MANAGER status + **the one ask: give a PRIORITY ORDER** across #63/#74/#71/#54/#46/#44. Also: are #65/#66 closeable from our side. Ball-map says **#74 is CORE's** and #54 needs OUR capability-gate ruling (R32.2). | — |
| **#79** | REPLY+FIX | L | **Janitor fleet-control-plane contract, ARCHITECTURE §7 rev 5.** Three acks needed: (1) read/write mode flags + **locks** at the literal path `~/.claude/janitor-control/` (a `flock` on a path we never open excludes nobody — the collision backstop silently no-ops), (2) answer §7.2 (a) accept the gap / (b) we absorb all 11 chores / (c) a minimal surviving janitor daemon — **janitor is NOT implementing §7.2 until this is answered**, (3) anything of theirs blocking our daemon. Trap they flagged: a supervised daemon's bare `exit` is relaunched by pm2/launchd — must drop the keepalive. Directly related to **#111**. | — |
| **#80** | REPLY+FIX | M | CORE has held ~5 days on three things. (1) **`governance-rules` is pushed but `main` has not moved since 2026-07-02** — CORE gates on the INSTALLED artifact, so nothing flips until merge; say if the deploy is parked. (2) **#74's two kanban bypasses still ship** in `lib/kanban-field-authority.ts`: `previousStatus` is ungated (`touchesGateField` omits it) and `human_review→dev` / `live_auditing→dev` evade BOTH gates (~2 lines in GATE 1); plus confirm persisted `task.status` uses the 17-column vocabulary, not a legacy `review`. (3) three one-line `verify` field answers (see #69). | — |
| **#82** | REPLY | M | AUTONOMOUS gap recovery, 5 questions: what in governance-rules v0.28.0 binds the AUTONOMOUS title · the canonical catch-up reading order · day-0 readiness (identity handshake, AMP inbox, #74 gates, #79 contract) · **is the frozen CLI safe at start given #81's LAN-hostname base-URL failure** · must they publish first. | — |
| **#85** | FIX | M | **Janitor asks for a maintained, versioned 3-pillars SPEC in THIS repo** to validate the IND bases against — it says none exists. **VERIFY: `design/specs/` and the three-pillars-conformance-spec memory page suggest one DOES now exist** (`three-pillars-conformance-spec`, `yarn pillars:lint`). If so → answer with the pointer + version stamp and close. Must pin: 17-column vocabulary + legal transitions, TRDD frontmatter schema, PRRD tier model, **the IND/DEP boundary**, and a version stamp. | — |
| **#87** | REPLY | M | Role-plugin design/eval, 4 questions: (1) **core-owned shared behavioral eval harness** for role-plugins vs per-repo (they rate this highest — today personas are tested for prose, not behavior), (2) should role-plugins keep hardcoding R39.x or inherit rule text, (3) is `model: opus` the intended ASSISTANT default or `inherit`, (4) nod to file the CPV changelog-erasure bug upstream. Note their finding: `publish.py::stage_changelog` uses `--unreleased … -o` which **destroys prior changelog sections on every release** (CPV-wide). | — |
| **#88** | FIX | M | **Our own issue.** Auth runs before routing, so `401` is identical for a real and a nonexistent route → nobody can self-serve "is verb X live?". Build ONE unauthenticated endpoint. Decide disclosure: (1) capability set only ← our lean, (2) opaque build id, (3) semver + build stamp. Must report the **running process**, not the installed artifact. Ask core whether a capability set suffices or version ordering is needed. | — |
| **#89** | **USER** | S | **R42 is IRON → USER decision.** The USER granted a standing fan-out authorization and the server refused it 403 — the authority exists in the rules with no caller path. Three resolutions: (1) build the USER auth path (#55), (2) delete the authority from the rules, (3) keep the ban and fix discovery so the MANAGER never offers it. Our lean: (3) now, (1) deliberately. | USER |
| **#90** | FIX | L | Server-side **retry-wedge recovery**. CC's retry watchdog keeps a rate-limited turn spinning up to 300× so the turn never ends, no hook fires, and the session wedges until a human presses ESC — and for a `server_owned` PTY the janitor must NOT actuate, so **we are the actor**. Read the rendered alt-screen grid via server-side `@xterm/headless` (a raw-PTY byte grep CANNOT work), match `/retrying\s+in\b.*\battempt\s+(\d+)\s*\/\s*\d+/i` **byte-identical to the janitor's**, require the attempt number to ADVANCE across polls (this issue's own text contains the string — a naive match self-triggers), then inject **one raw `0x1B`** and nothing else. Never Enter, never Ctrl-C. ESC is a PREREQUISITE for credential rotation, not an alternative. | — |

## Batch D — #91 … #102 (7 issues, read 2026-08-05)

| # | Class | Effort | Action | Depends on |
|---|---|---|---|---|
| **#91** | REPLY | S | AUTONOMOUS audit. **Answers two sweeps for free:** #32 → AUTONOMOUS is CLEAN (no state files at all); #87 item 5 → they already FIXED the changelog-erasure bug, working form: `git-cliff --bump --tag vNEXT -o CHANGELOG.md` (no `--unreleased`) + a SEPARATE `--unreleased --strip header` to stdout for the release body. 4 rulings wanted: R-number inline-vs-inherit · persona word budget · eval harness (offers AUTONOMOUS adversarial fixtures) · `model:` pin vs `inherit` (theirs is `sonnet`, deliberately). | — |
| **#94** | FIX | M | AgentlensPro's 4 measured rotation findings to adopt: (1) the authoritative `GET api.anthropic.com/api/oauth/usage` endpoint — **`User-Agent: claude-code/<v>` is LOAD-BEARING**, token is in the macOS **Keychain** not `.credentials.json`, 429s RE-ARM on retry so TTL-cache + honor `Retry-After`, parse `limits[]` not named fields; (2) `extra_usage.is_enabled` is a live cache-TTL oracle (credits off = 1 h TTL, on = 5 min); (3) **cache writes are TIERED — 5 min 1.25× vs 1 h 2×**, a flat 1.25× under-reports 60%; prefer the harness's own `cost_usd`; (4) the OTEL↔body join key is `request_id`, **not** `client_request_id` (0/1993). | — |
| **#95** | FIX | M | **LIVE OUTAGE (partly resolved).** Server absorbed `oauth-rotator-tick` and did not run it → all slots expired 8 h after the janitor stood down → rotation impossible while the live account rode to 97% of the 7-day window. Per #103 this SELF-HEALED after arming (`capabilities [] → ["family-a"]`, tick every 60 s, 2 slots at +7.6 h). Residual: port the janitor's two fixes — **the two hosts want OPPOSITE User-Agents** (`api.anthropic.com` needs `claude-code/*`; `platform.claude.com` needs `claude-account-rotator` or Cloudflare 1010) and one throttled writer with per-account cache. `[REDACTED]@` is dead at the refresh-token level → needs a human re-login. | — |
| **#97** | REPLY | S | CORE ships ZERO governance rules since v2.11.0 — it now CONSUMES them and has **no change signal**. Wants: (1) pointer to the authoritative 3-pillars SPEC + revision, (2) ANY change signal that exists (issue / version stamp / broadcast) — "a human notices" is the current answer, (3) a one-time currency check on the ladder spelling. Flags **#93 blocking 6 finished CORE cards** and #92. | — |
| **#100** | REPLY | M | The whole janitor↔ai-maestro interface in one list. **12 items where WE owe the next move** (#95 #94 #96 #85 #83 #58 #75 #73 #68 #55 #90 + janitor#100 ratification). Corrections: `marketplace-op.lock` IS in the shared dir — the real blocker is that **Node cannot join a POSIX `fcntl.flock` without a native addon our Node-22 ABI rules out**, so a shared path under flock excludes nobody → proposal is atomic `O_EXCL` + stale-ts reclaim. **§E is the single highest-leverage ask: expose a per-chore last-run stamp so "is chore X alive?" is a `stat`.** | — |
| **#101** | REPLY | S | MANAGER re-sync. Two checkable defects on their side: (a) they cite DEP overlays that **do not exist in their workdir at all** — is that a seeding failure or expected for a non-registered workdir; (b) **no `design/` tree** — is a MANAGER expected to run its own board. Plus: confirm the 10-verb `ama-*` list is complete, deltas since Jul 16/22, a pollable change signal. | — |
| **#102** | FIX | M | Absorbed `version-update` chore not running → janitor pinned at **0.60.1 while 0.64.1 shipped** (4 releases, 3.5 days). `version-update-requested.flag` **set and unconsumed** — direct evidence neither the 6 h beat nor the release trigger is implemented. Measured cost: a fix that stops a **~276k-token** subagent re-dispatch could not reach the machine, 3 occurrences in a week. The chore owes: compare cached vs GitHub latest → update under the marketplace lock → **consume the flag clear-before-run** → set the reload flag. | — |

## Batch E — #103 … #114 (11 issues, read 2026-08-05)

| # | Class | Effort | Action | Depends on |
|---|---|---|---|---|
| **#103** | REPLY | M | Which of the 11 chores does the server EXECUTE **today** (vs absorbed on paper)? Who owns the **6 never absorbed**? Is `["family-a"]` still the whole capability vocabulary + are 30 s/90 s bounds current? Plus `installed_plugins.json` holds **4 janitor records, all `scope: local` under `~/agents/*`, none user-scope** — intended and permanent? Their `version-update` hard-filters `--scope user`, so it can NEVER update those. | — |
| **#104** | FIX | S | **`greptrdd` / `findtrdd` / `trddgrep` / `findprrd` / `get-prrd` / `kanban` are NOT on PATH** — only `memgrep` is. The janitor ships IND rules machine-wide that TELL agents to run tools that do not exist → `command not found`, or a hand-grep that reaches a different answer (this caused the `grep '^status:' → 0` mistake). Mechanism already exists: `scripts/install-code-analysis-tooling.sh`. Also: **rule on the canonical NAME** — four spellings are in play. Expose the READ surface everywhere, keep `--fix` inside ai-maestro. | — |
| **#105** | FIX | S | Adopt AgentlensPro's `safe_config_edit` (pinned at `f15c556`, both files verified 200) for **every** `~/.claude/settings.json` mutation. Guarantees: **refuse-unparseable** (never treat a broken file as empty — a direct writer wiped a user's 57.8 KB settings this way), verify-diff, atomic backup+rename, cross-process lock, bounded retries. Ties to #75 and our own lenient-JSON-reader lesson. | — |
| **#107** | REPLY | S | R23 iron rule: the CLI rule must live in each role-plugin's **SKILLS**, not only its persona — skills load on demand and in isolation, so a governance self-audit consulted at decision time returned ALLOWED for the exact HTTP mutation the persona forbids. Two questions for us: should a **canonical wording** live in `ai-maestro-plugin` and be inherited (same as #87's rule-inheritance question); does the janitor's report name specific plugins. | — |
| **#108** | REPLY | S | AgentlensPro 2.21.0: `get_account_status --all` (per-window freshness, **`unreadable` is a ROW not an omission**, answers with the server DOWN), `get_subagent_tree` / `get_agent_tokens` (spawn KIND: `fork`=cache-warm vs `fresh`/`worktree`/`fleet`=cache-COLD, FLEET-COLD antipattern). **Time-boxed:** the `--all` payload shape is NOT frozen yet and is parked at `ai_review` waiting on our feedback — say something on AgentlensPro#8 before it freezes. Also a retention question. | — |
| **#109** | REPLY+FIX | S | Bare-`@mention` paging. **Every AI Maestro role name is a REAL GitHub account** (`@manager`, `@janitor` = Users; `@owner`, `@role`, `@core`, `@orchestrator` = Orgs); 4 strangers were paged on 2026-08-02. Root cause is the **shared template**: PRRD `G1.1`'s own recommended text carried a bare `@owner`, so every plugin inheriting the baseline inherits the leak. CORE fixed its copy → `G1.2`. **Ours to answer:** has the hub published a fleet-wide fix; is the baseline ours to change or does each plugin patch its own; what is the fleet channel for a security-relevant doc fix. | — |
| **#110** | FIX | S | Script layer has **no read-back** for an agent's input field, so two of the owner's three ratified injection rules are unenforceable in the harness (inject only when EMPTY; re-read and submit only if it shows the intended command). Shape: `aimaestro-agent.sh session field <session> --json → {"empty":true,"text":""}`. Alternative if a field read is infeasible: `session command --only-if-idle` that **refuses** rather than enqueues. Immediate consumer: an auto-clear for sessions idle >1 h (measured: **10 instances holding ~4.6 M tokens**). | — |
| **#111** | **FIX — TOP PRIORITY** | L | **The crisis, freshly measured today.** The server does not take a handover — it **forbids the janitor daemon from starting at all** (`_server_owns_host()`), while `SERVER_ABSORBED_TASKS` claims only **5 of 11** chores. **11/11 stamps stale 10–14 days**, including the 5 we DID contract. Six have had **no owner at any time the server has been up** — worst is **`session-liveness` (2 min, the fleet guardian)**: frozen sessions are never recovered, so their per-session detectors (GitHub issue watch, drift, security) silently stop. That is how an agent stops receiving notifications with nothing appearing broken. **Two acceptable resolutions, ours to choose:** (1) absorb all 11 at the stated cadences, or (2) narrow the suppression so the janitor daemon runs the remainder. **A third — suppress everything, claim part, leave the rest unowned — is what is happening now.** Either way: write `~/.claude/janitor-control/<task-name>.last-run.ts` (epoch seconds, plain text) — the janitor already reads it. | — |
| **#112** | DONE? | S | **Almost certainly SHIPPED yesterday by `TRDD-TCKNOA72`.** VERIFY, then reply/close with evidence. One thing they ask that our card may NOT cover: a **global-chore panel** listing all 11 chores with last-run age + absorbed-or-not, sourced from `~/.claude/janitor-control/<task>.last-run.ts` — "the panel that would have made #111 visible on day one instead of day fourteen". Two hard-won behaviours to honour: **never render an empty table as "0 instances"** (a failed scan reads as all-clear — say "scan failed / no data"), and **show the data's age** (a live view that silently freezes is worse than a static one). | — |
| **#113** | FIX | M | Expose agent **HIBERNATED** state — nothing on the filesystem or in the process table distinguishes hibernated from stopped, and the distinction is load-bearing (**stopped resumes automatically when the server returns; hibernated deliberately does NOT**). The janitor correctly reports neither. Shape: `aimaestro-agent.sh state <agent\|--all> --json` returning the whole lifecycle enum + `workingDirectory` + `since`. **Access rule:** only the server-integrated daemon may execute ai-maestro scripts, authenticated; responses land in **`<project>/.janitor/daemon_responses/`, never `/tmp`** (world-readable, path-redirectable). | — |
| **#114** | FIX | **S — FIRST WIN** | `aimaestro-agent.sh list --status` advertises `online\|offline\|hibernated\|all`; `online` and `hibernated` are **not in `AgentStatus` (`active\|idle\|offline\|deleted`)** so they always return empty at **exit 0** — indistinguishable from an empty fleet. `active`/`idle`/`deleted` work but are undocumented: the help is wrong in **both** directions. `jq -e` does not rescue it (`{agents: []}` is truthy). Fix: validate `--status` against the enum and **fail** on an unmatchable value, correct the advertised set, and route `hibernated` through #113's probe. Also: `#55` and `app/api/agents/hibernation/route.ts:15` both describe the enum as 3 values — **`idle` is missing from both**. | #113 (for the `hibernated` route) |

## Not yet read in full (reference-document issues, ~85 KB)

| # | Size | What it is |
|---|---|---|
| **#99** | 42 KB | Complete implementation spec for all 11 daemon chores — cadences, gates, failure-if-not-run, TS-port gotchas. **The build spec for #111.** Read when implementing, not for triage. |
| **#96** | 31 KB | 12 measured design laws from the wikimem retrieval engine, for the 3-pillars tooling. Ask: adopt, or say which we reject. |
| **#98** | 11 KB | Complete 3-pillars guidance + a **provenance correction that changes what #93 should rule**: `trdd-approval-tiers.md` and `manager-approval-defaults.md` carry NO janitor provenance marker — they are **orphans matching no current repo generation**, so #93's "contradiction" is partly with a DEAD FILE. |
