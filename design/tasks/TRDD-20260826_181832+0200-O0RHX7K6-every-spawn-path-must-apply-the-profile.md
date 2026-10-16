---
trdd-id: O0RHX7K6
status: tasked
title: One agent spawned without the sandbox profile defeats the confinement layer for the whole fleet
column: blocked
scope: project
project-id: ai-maestro
repo: Emasoft/ai-maestro
created: 2026-08-26T18:18:32+0200
updated: 2026-10-17T01:41:51+0200
current-owner: ai-maestro-hub-session
created-by: ai-maestro-hub-session
assignee: ai-maestro-hub-session
task-type: security
min-approval-requirement: manager
mandate: false
approved: true
derived: false
npt: []
eht: []
blocked-by: [TRDD-K4BEKT3L, TRDD-PSDCDNJ7]
release-via: none
priority: 1
severity: high
labels: [security, impersonation, sandbox]
external-refs: [TRDD-EVO7T245, TRDD-1V7UZ38I]
approval-judge:  manager 
approval-datetime: 2026-09-05T10:21:28+0200
implementation-commits: [aa33f6efc]
pre-block-column: planned
blocker-probe: sh -c 'f=lib/agent-exec-site-inventory.ts; test -f "$f" || { echo NO-INVENTORY; exit 0; }; t=$(grep -cE "^[[:space:]]*status:[[:space:]]*[^[:alnum:][:space:]][a-z-]+[^[:alnum:]-]" "$f"); n=$(grep -cE "^[[:space:]]*status:[[:space:]]*[^[:alnum:][:space:]]open[^[:alnum:]-]" "$f"); [ "$t" -gt 0 ] || { echo NO-PARSE; exit 0; }; [ "$n" -gt 0 ] && echo "GATE-SHUT $n of $t" || echo GATE-OPEN'
blocker-holds-if: not-match:^GATE-OPEN$
---

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17

- DONE: box 1 (spawn-path trace, Notes 01:17) and box 3 (tests/security/agent-spawn-site-census.test.ts, 19 tests), box 3 scoped to literal binary names.
- CLASSIFICATION (corrects the 01:17 Notes line, which says "all spawn agents"): agent-client sessions = sessions-service createSession (:1044), wakeAgent (agents-core-service :2397), help assistant (help-service :131), creation helper (creation-helper-service :704). Pane only, a client is typed into it later by wake = restoreSessions (sessions-service :1602). Not an agent = keychain watchdog (lib/tmux-server-keychain-watchdog.ts :84).
- CONSTRAINT on box 2 (per the worker's trace of lib/session-restart.ts; the send-keys lines were not re-read by the parent): restart and wake type the relaunch into the existing pane, so the profile must wrap the pane SHELL at new-session; wrapping the client launch command leaves restarted agents unconfined. Whether the watchdog pane is wrapped is a box-2 decision.
- GATED: boxes 2 and 4 — lib/agent-exec-site-inventory.ts still has 6 open entries (agent-cli-script, jsonl-reader-binary, plugin-builder-build-script, mcp-discovery-script-source, external-handoff-clear, fleet-env-var-cli).
- KNOWN GAPS: shape (b) does not see a binary that is not a string literal. Hand sweep 2026-10-17 (parent): 16 identifier-first exec calls (24 further grep hits were regex .exec) + 14 template-literal calls + call-expression first argument (0 hits) + member-expression first argument (1: lib/jsonl-reader.ts:225 spawn(this.binaryPath), the aim-jsonl-reader binary) — none starts an agent session. Bindings READ: session-stop, session-restart, fleet-session-scan, plugin-builder, boot-persistence, server.mjs attach, jsonl-reader; classified by NAME only (inferred): pss-lifeline bin, external-compaction python, amp-init ampInitPath, element-descriptions pssBin, smtp SECURITY_BIN, agentlens. The commit message of aa33f6efc gave 17+23 and claimed the sweep complete; both corrected here. Also: the allowlisted execFileAsync('claude', args) in element-management-service.ts is matched by line text, so a change to what args holds would pass. Still unswept: a first argument that is an awaited call, an index expression, a ternary or a spread, and .js/.cjs files.
- WORKER-REPORTED, not re-checked by the parent: the getRuntime-branch, setRuntime, caller-census, split-window and createSession method/property neuters; the restart/wake send-keys line numbers.
- NEXT ACTION: none here. Of the 6 open exec sites, 4 name TRDD-K4BEKT3L as remedy (agent-cli-script, jsonl-reader-binary, plugin-builder-build-script, external-handoff-clear) and K4BEKT3L is still a proposal awaiting approval — that is this card's blocked-by. Not expressible in blocked-by: mcp-discovery-script-source is now owned by TRDD-PSDCDNJ7 (proposal), and fleet-env-var-cli is owned by the janitor repo (TRDD-KHM8XOYN there). The gate stays shut until all 6 close, not just K4BEKT3L. The blocker probe measures the gate itself: it counts status entries whose value is open (any quote style, spacing or trailing comma) and releases only when that count is 0; it prints NO-PARSE if it finds no status entries at all and NO-INVENTORY if the file is missing, and neither releases the card. The probe is a text heuristic for the board; the authority is execSiteShipGate in tests/security/agent-exec-site-inventory.test.ts.

## Problem

The sandbox layer is only as good as its application. One code path that starts an agent
without the profile leaves that agent unconfined, and an unconfined agent defeats the layer
for the whole fleet — it can reach every other agent's tmux pane, keys and files.

## Evidence (measured 2026-08-26) — and it is FAVOURABLE

```
grep for tmux `new-session` across lib/ services/ app/api:
  lib/agent-runtime.ts   <- the real spawn path
  lib/session-env.ts     <- comment only
  lib/tutorialData.ts    <- documentation string
```

Essentially ONE chokepoint. The only other spawn path is the docker route, already carded as
TRDD-1V7UZ38I. That makes this enforceable rather than aspirational — which is the reason to
card it now, while the count is one.

## Task

1. INVESTIGATE — confirm `lib/agent-runtime.ts` is the sole non-docker spawn path, including
   restart, wake, recovery and headless mode, which may re-enter it or may not.
2. ASSESS — for each entry point that leads to a running agent, whether it passes through
   the chokepoint.
3. SAFEGUARD — apply the profile AT the chokepoint, and add a guard test that fails if a
   second spawn site appears.

## Acceptance

- [x] Every path that results in a running agent is traced to the chokepoint or listed as an
      exception with its own remedy.
- [ ] The profile is applied at the chokepoint.
- [x] A test asserts exactly one spawn site exists, and reddens when a second is added.
      (literal binary names only — a binary held in a variable is a pinned blind spot, hand-swept clean 2026-10-17; see STATE).
- [ ] Restart / wake / recovery each demonstrated to produce a CONFINED agent.

## Prerequisite added 2026-08-26 — TRDD-NB70FKKT

> **`blocked-by:` is deliberately EMPTY, and that is not an oversight.** This card is
> `column: proposal` — it has not been approved, so it is not in the pipeline and cannot be
> "blocked" in the pipeline sense. Setting `blocked-by` here produced a real ERROR
> (`GRAPH-BLOCKED-NOT-BLOCKED`) from `trddgrep validate`. **On approval, this card must enter
> the board as `blocked` with `blocked-by: [TRDD-NB70FKKT]` until that card is answered.**
> The prerequisite is recorded below as prose precisely because the field cannot carry it yet.

Do NOT ship this profile as a claimed boundary while an unconfined process executes scripts
from the agent-writable tree. Found by the janitor session applying this card set's own
writable-guarantor predicate to their own tree, verified here: `scripts/aimaestro-agent.sh` is
`-rwxr-xr-x`, agent-uid-owned, and `plugin_manage.py:194` subprocess.run()s it from OUTSIDE any
agent sandbox.

Today that grants nothing — under single-uid an agent that can write the script can already act
as that uid directly. **It becomes live exactly when this card lands**, which is why it is a
prerequisite and not a follow-up: a confined agent writes the script and waits for an unconfined
process to run it.

General form worth carrying: confinement is defeated by anything unconfined that consumes
attacker-writable input — a script, a config naming a command, or an env var selecting a binary
(`$AIMAESTRO_CLI` is a second instance).

## Approval log

- 2026-09-05T10:21:28+0200 — APPROVED by  manager  (min-approval-requirement: manager). APPROVED:  sandbox module built (lib/agent-sandbox-profile.ts) but NOT wired into lib/agent-runtime.ts spawn path . USER /goal 2026-09-05 'complete all TRDD and pending tasks'; screened 2026-09-05 (reports/triage/20260905_101808+0200-proposal-screen.md), grounding verified in-tree.
- 2026-10-17T01:29:47+0200 — column → blocked. all 6 open exec sites name TRDD-K4BEKT3L as remedy
- 2026-10-17T01:31:17+0200 — CORRECTION to the line above: 4 of the 6 open exec sites name TRDD-K4BEKT3L, not all 6; see STATE NEXT ACTION.

## Notes

2026-10-17T01:17:00+0200 box1+box3 (worker): TRACE of the createSession callers - sessions-service.ts:1044 createSession (API app/api/sessions/create; headless-router.ts:849 imports the SAME sessions-service createSession; also element-management-service.ts:11199), :1602 restoreSessions (POST /api/sessions/restore, headless 872; boots a pane only, launches no client), agents-core-service.ts:2397 wakeAgent (POST agents/[id]/wake, headless 1446; also boot-restore-service.ts:181, session-reconcile-service.ts:141, lib/fleet-hard-recovery-runner.ts:52 relaunch, teams-service.ts:629, element-management-service wake calls), help-service.ts:131 createAssistantAgent (api/help/agent), creation-helper-service.ts:704 createCreationHelper (api/agents/creation-helper/session, headless 1384): all spawn agents. EXCEPTION lib/tmux-server-keychain-watchdog.ts:84 is NOT an agent: a probe session in AGENTS_ROOT driven by the lib/agent-invariants.ts:476 sweep, it only runs the keychain probe. FINDING: restart does NOT re-enter createSession - lib/session-restart.ts runRestartSequence types /exit then the relaunch command into the EXISTING pane via raw tmux send-keys (callers: api/sessions/[id]/restart, me/restart, headless-router 1078/1185, fleet-restart-driver); wakeAgent of a live pane likewise send-keys the client (agents-core-service.ts:2583). So the agent client is always a child of the pane shell that createSession made; the profile must wrap that pane shell at new-session (box 2) to confine restart/wake/recovery - wrapping a launch command would miss the restart path. TEST tests/security/agent-spawn-site-census.test.ts (18 tests; shapes: new-session argv, other process-starting tmux verbs, agent-CLI spawn/exec, docker run/exec/create, second AgentRuntime/createSession/getRuntime branch/setRuntime caller, runtime.createSession caller census; each has a positive control, allowlist reasons, failures name file:line). NEUTER (fake line in a real production file, reverted, git diff clean): new-session argv -> 'real tree has exactly the chokepoint site' red; claude spawn and codex shell form -> 'no agent-CLI spawn beyond allowlist' red; docker run -> 'exactly the TRDD-1V7UZ38I docker agent path' red; implements AgentRuntime -> 'defines exactly TmuxRuntime' red; runtime.createSession caller -> 'exactly the traced callers' red; setRuntime call -> 'no production code swaps it' red; extra getRuntime branch -> 'getRuntime() has exactly one return branch' red; split-window verb -> 'real tree uses none of them' red. Box 2 stays gated: 6 exec sites still open in lib/agent-exec-site-inventory.ts (agent-cli-script, jsonl-reader-binary, plugin-builder-build-script, mcp-discovery-script-source, external-handoff-clear, fleet-env-var-cli); box 4 untouched.
2026-10-17T01:20:24+0200 parent check (main-agent@ai-maestro): re-ran the census neuters independently in services/help-service.ts and services/agents-docker-service.ts, each restored with git diff clean - new-session argv, literal spawn('claude'), a second docker run in the allowlisted file AND in another file, and implements AgentRuntime each reddened exactly their named test (1 of 18). A binary held in a variable (spawn(bin, ...)) stayed GREEN: a known blind spot of shape (b), now named in the scanner doc and pinned by a test. BOX 2 CONSTRAINT: because restart and wake type the relaunch into the existing pane, the profile must wrap the pane SHELL at new-session; wrapping the client launch command would leave every restarted agent unconfined.
2026-10-17T01:23:29+0200 blind-form sweep (main-agent@ai-maestro): box 3's guard sees only agent binaries written as literals, so every production exec call whose FIRST argument is a variable was checked by hand - 17 real calls in lib/ services/ app/ server.mjs (23 further grep hits were regex .exec). They run tmux (session-stop, session-restart, keychain watchdog, fleet-session-scan, server.mjs attach), git (plugin-builder), lsof/ps, security, launchctl/systemctl, python, pss, agentlens, amp-init and the jsonl reader binary; the two agent-client calls (system-tracker.ts:197, api/system/client-availability) pass --version only. So no agent session is spawned through the blind form today. Box 3 scope: literal binary names are pinned by the test; the variable form rests on this dated hand sweep. Also not caught: the allowlisted execFileAsync('claude', args) in element-management-service.ts is matched by its line text, so a change to what args holds would pass unnoticed.
2026-10-17T01:41:38+0200 CORRECTION to commit d22dc8479's message (which cannot be amended): it says GATE-SHUT 6 of 10 'on the real file and on four reformatted copies'. Measured: the real file and 2 reformatted copies (single-quote/no-space/no-comma; two spaces/no-comma) printed GATE-SHUT 6 of 10; the all-closed copy printed GATE-OPEN; the renamed-field copy printed NO-PARSE; a missing file printed NO-INVENTORY.
