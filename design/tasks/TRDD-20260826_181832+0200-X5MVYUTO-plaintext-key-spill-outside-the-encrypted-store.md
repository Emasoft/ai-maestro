---
trdd-id: X5MVYUTO
status: tasked
title: Encryption at rest does not stop the server writing decrypted keys to logs temp files or crash dumps
column: planned
scope: project
project-id: ai-maestro
repo: Emasoft/ai-maestro
created: 2026-08-26T18:18:32+0200
updated: 2026-10-17T02:58:18+0200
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
blocked-by: []
release-via: none
priority: 2
severity: medium
labels: [security, encryption-at-rest]
external-refs: [TRDD-NFHFN8AJ]
approval-judge:  manager 
approval-datetime: 2026-09-05T10:21:35+0200
implementation-commits: [cbf064408, f6041c287, 74985b333, 49428e898]
---

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17

- DONE: cbf064408 (SMTP password out of the keychain-write error); f6041c287 (AID_AUTH out of failed tmux new-session/set-environment errors); census of spill paths (box 1 stays open, see its note); 74985b333 + 49428e898 (logs/ 0700, its files 0600, at every start; live-verified).
- OPEN, agent-workable: imported agent zip written to os.tmpdir() at default mode and not unlinked on the Zip Slip reject path (services/agents-transfer-service.ts:229-253); terminal transcript logging captures secrets when ENABLE_LOGGING=true (server.mjs:1420-1461).
- OPEN, owner-gated: a global log-redaction layer (box 2); AID_AUTH on tmux argv visible to ps (F2, TRDD-EVO7T245).
- NOTE: f6041c287's message names the console.error sinks agents-core-service.ts:2399, sessions/create route ~123 and sessions-service.ts:1129; those line numbers come from the worker census, not a parent read.
- NEXT ACTION: the two reads box 1 still needs (every multi-line console.* call; what Next.js logs for a route error). Boxes 2 and 3 wait on the owner decision about a global log-redaction layer. Known residual of the lockdown: lstat then chmod is not atomic, so an owner-only swap of an entry for a symlink between the two would chmod the target; only the owner can write logs/.

## Problem

Encryption at rest protects the store. It does not protect a plaintext copy the server
writes somewhere else — a temp file, a debug dump, a log line, a crash report, or a
`console.log` during an incident.

Observed on this host during the same session: an unrelated dev script writing to
`/tmp/settle5.txt`, i.e. writing intermediate state to a world-readable location is an
established habit in this codebase's tooling.

## Task

1. INVESTIGATE — grep the server for any path that can serialize a decrypted key or token:
   log calls, error objects carrying config, temp files, crash handlers, telemetry.
2. ASSESS — which of those are reachable in production and whether the plaintext survives.
3. SAFEGUARD — a redaction layer at the log boundary, no plaintext key in any error object,
   crash reports disabled or scrubbed, and temp files for decrypted material forbidden.

## Acceptance

- [ ] Every serialization path for decrypted material enumerated.
  (census below, 2026-10-17; its counts are the worker labels, not re-checked by the parent. Stays open until two reads are done: every multi-line console.* call, and what Next.js logs for a route error. The pm2 daemon core-dump limit is also unknown.)
- [ ] A test that logs an object containing a token and asserts the token does not appear.
  (needs a global log-redaction layer, flagged NEEDS OWNER in cbf064408's message.)
- [ ] Crash-dump behaviour recorded and, if it can carry keys, disabled or scrubbed.
  (recorded 2026-10-17: yes, via error text only - server.mjs:46-90 writes error.stack to logs/crash.log, 0644, unrotated; the live source the census found, AID_AUTH echoed in tmux error text, is closed by f6041c287 (AID_AUTH on tmux argv, F2, stays open); access restricted 2026-10-17 by 74985b333 + 49428e898: lockDownLogsDir sets logs/ 0700 and each file in it 0600 at every server start; observed live after pm2 restart (drwx------ logs/, -rw------- crash.log, pm2-error.log, pm2-out.log; server online, 0 unstable restarts). Not scrubbed: redaction at write is the global log-redaction layer of box 2 (owner-gated), so this box stays open on the same decision.)

## Approval log

- 2026-09-05T10:21:35+0200 — APPROVED by  manager  (min-approval-requirement: manager). APPROVED:  plaintext key spill outside encrypted store still unaddressed . USER /goal 2026-09-05 'complete all TRDD and pending tasks'; screened 2026-09-05 (reports/triage/20260905_101808+0200-proposal-screen.md), grounding verified in-tree.

## Census 2026-10-17

- Source: docs_dev/20261017_022231+0200-X5MVYUTO-spill-census.md (read-only census; production scope 824 files; VERIFIED = code path read or run, INFERRED = grep or reasoning only).
- F1 (MEDIUM, mechanism VERIFIED): lib/agent-runtime.ts:333-335 (new-session `-e AID_AUTH=<secret>`) and :422-425 setEnvironment (called at services/sessions-service.ts:1118). Secret: AID_AUTH plaintext session secret (lib/session-env.ts:147). Sink: execFile Error message/cmd/stack carries the full argv, proven by a real run. Printing sites: services/agents-core-service.ts:2399 (VERIFIED), app/api/sessions/create/route.ts:~123 (VERIFIED), services/sessions-service.ts:1129 (VERIFIED code path), services/element-management-service.ts:11213 ops trace (VERIFIED code, HTTP exposure INFERRED); unhandled ones reach server.mjs:46-90 crash.log. Reachable: yes, any tmux new-session/set-environment failure. Survives: yes, pm2-error.log 0644, 621 MB, unrotated; 0 AID_AUTH= or aim_tk_ matches in logs so far.
- F2 (LOW/MEDIUM, VERIFIED): same two tmux calls put AID_AUTH on argv visible to ps for ms; client scripts/agent-helper.sh:191 and scripts/aimaestro-teams.sh:75-77 put the bearer on curl argv, aimaestro-teams.sh lines 208,308,361,373,444 put --password on argv; keychain writes by design: lib/oauth-rotator/safe-storage.ts:468-480 and lib/smtp-credential.ts:70-74 (-w); lib/setup-bootstrap.ts:134-146 setup code on osascript/notify-send argv (6 digits, TTL 300 s). Survives: no, process lifetime only.
- F3 (FIXED, VERIFIED): lib/smtp-credential.ts:77-81 rethrows only code/exit status after cbf064408; oauth-rotator logs describeSecurityArgv only (safe-storage.ts:261-275, 344); the 10 add-generic-password lines in pm2-error.log are redacted.
- F4 (LOW as designed, MEDIUM with F1, VERIFIED): crash handlers, see the Box 3 answer below.
- F5 (temp files; 7 of 8 rows VERIFIED, MCP secret content INFERRED): services/agents-docker-service.ts:188-190 GITHUB_TOKEN in mkdtemp dir, 0600, unlinked in finally :206-212 (mitigated); services/agents-transfer-service.ts:229-230 whole imported agent zip (private.pem) in os.tmpdir(), default mode, predictable name, unlinked at :234,239,283,288 but NOT on the Zip Slip reject branch ~:253 (MEDIUM on Linux, LOW on macOS); :631-632 extracted tree under os.tmpdir()/aimaestro-import-<ts> mkdir 0755, removed at :733-735,:1112,:1141-1143; app/api/settings/mcp-discover/route.ts:131,158 and app/api/settings/element-content/route.ts:86-87 .mcp.json copies at 0644, unlinked in finally; lib/setup-bootstrap.ts:101-103 setup-code.txt writeFile then chmod 0600 (race), unlinked only on successful verify :206, absent now; lib/oauth-rotator/slots.ts:358-363 and live.ts:195-201 Linux no-keyring plaintext 0600 slot (by design, INFO). No path writes the decrypted security-config, governance password or sudo/session tokens to a temp file.
- F6 (MEDIUM when enabled, VERIFIED): server.mjs:138 ENABLE_LOGGING=true, :1420-1423 opens logs/<session>.txt default mode, :1456-1461 writes raw PTY data. Off by default; logs/ has no *.txt now.
- F7 (INFO/by design, VERIFIED): services/agents-transfer-service.ts:486-499 archive.directory(keysDir,'keys') puts keys/private.pem in the exported zip (:512) and POSTs it to a peer (:1223).
- F8 (VERIFIED by-design items, 1 INFERRED): one-time returns app/api/v1/auth/token, AMP register, login, sudo-password; app/api/governance/email/route.ts:16-22 and configure/route.ts:93 return status only; app/api/settings/element-content/route.ts:~104 returns String(err).substring(0,500); headless-router createSession error handling (services/headless-router.ts:849) not traced (INFERRED); 0 routes serialize process.env/headers/body; 0 single-line console.* calls print secret values (30 read).
- Sources held in clear (VERIFIED): lib/security-config.ts _cachedPassword (module memory only); lib/host-keys.ts private.hex plaintext 0600; lib/amp-keys.ts:171-180 private.pem 0600; lib/amp-inbox-writer.ts:295-343 copies machine private key into each agent dir; lib/key-rotation.ts:189-211 previous private key hex 0600; lib/smtp-credential.ts non-macOS plaintext JSON 0600; aim_tk_, amp_live_sk_ and AID_AUTH stored hashed only.
- Totals (corrected 2026-10-17 by a parent recount of the lines above): the original line said 14 paths, 12 VERIFIED, 2 INFERRED, and does not add up. Its breakdown (F1 x4, F2 x3, F5 x6, F6, F7) sums to 15, F5 itself says 8 rows, and at least 4 items are INFERRED (F1 ops-trace HTTP exposure, F5 MCP secret content, F8 headless-router error echo, Box 3 pm2 daemon core-dump limit). Every VERIFIED label in this section is the worker classification, not re-checked by the parent.
- Open gaps: multi-line console.* calls not exhaustively read; Next.js's own route-error logger output not inspected beyond the log files; pm2 daemon core-dump limit unknown.
- Box 3 answer: YES, indirectly via error text; no process-dump mechanism exists. (1) server.mjs:46-68 uncaughtException does console.error(error) at :48 and appends error.stack to process.cwd()/logs/crash.log (:56-58). (2) server.mjs:71-90 unhandledRejection logs reason at :74 and appends reason?.stack || reason at :85. (3) execFile message/stack already contain "Command failed: <file> <all argv>", so argv secrets reach crash.log; neither handler redacts. (4) logs/ mkdir 755, crash.log 644, 681 MB, 12.86 M lines, 989,594 "Unhandled rejection" entries, no rotation; pm2-error.log 644, 622 MB (ecosystem.config.js:71-72). (5) AID_AUTH (F1) is the only live server-side secret argv; SMTP -w patched in cbf064408; OAuth keychain calls use spawnSync (safe-storage.ts:333, slots.ts:280) so no Error is built. (6) No process.report/--report-*/--heapsnapshot*/--inspect flags and no core-dump config in repo (grep = 0); `ulimit -c` in the census shell = 0, pm2 daemon limit not checked (INFERRED). (7) crash.log, pm2-error.log, pm2-out.log: 0 matches each for aim_tk_, amp_live_sk_, AID_AUTH=, Bearer <20+ chars>, aim_session=, BEGIN .*PRIVATE KEY, quoted password, X-Sudo-Token. (8) Other crash handlers (scripts/trdd-doctor.mjs:28, pillars-lint.mjs:43, trddgrep.mjs:77, trdd-watchdog.mjs:25) are CLI-only and handle no secrets.
