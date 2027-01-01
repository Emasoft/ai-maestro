# Verification: governance-bypass.report.md — adversarial re-audit

**Verdict: PASS — every claim confirmed against source. The GBP-005 end-to-end finding is real and complete.**

Date: 2026-06-16. Method: read every cited file:line in the actual `governance-rules` working tree, confirm each symbol/route exists, and for every finding rule out the "moot because server-enforced" case.

## Checklist results
- (a) inventory maps read: YES — the report's premise (scripts UNTRUSTED on user-writable PATH carrying AID_AUTH; server `app/api/**`+`lib/`+`services/` is the only real boundary) is sound. Cross-ref inventory `agent-skill.report.md` AS-01/02/03 read and found consistent with GBP-005.
- (b) claims verified vs source with file:line: YES — all citations exist and match (per-finding table below).
- (c) unit concern (governance bypass) covered end-to-end: YES — core Q1/Q2/Q3 + 5 findings + the explicit MOOT negative-space section.
- (d) each finding adversarially confirmed real + moot ruled out: YES.
- (e) findings tagged server_enforced + layer: YES — all 5 carry both tags, correctly.
- (f) report written: YES (this file).

## Per-finding adversarial confirmation
- GBP-001 (HIGH, server_enforced=no, L1): REAL. amp-send.sh:485-509 direct inbox write confirmed; NO POST /api/v1/route in the path; server filter checkMessageAllowed (amp-service.ts:1228) + validateMessageRoute never invoked; save_to_inbox (amp-helper.sh:1106) treats the aimaestro.local domain as implicit-trust / no signature verify (:1181). NOT moot — no server in path.
- GBP-002 (LOW, partial, L2): REAL but residual. governance/requests local branch (route 89-130) has ZERO authenticate* calls (grep empty); requestedBy/requestedByRole come from body; gated by argon2 password + registry role cross-check (cross-host-governance-service.ts:91-96). Correctly LOW — no AID-only escalation; result is a queued cross-host request still needing remote MANAGER approval.
- GBP-003 (LOW, partial, L2): REAL but not exploitable today. communication-graph.ts:285-326 reply-only→H branch checks only non-empty inReplyToMessageId; AUTH-MAJ-02 advisory + TRDD-80557822 + the dead-code/empty-string mitigations all present verbatim in source. Correct.
- GBP-004 (LOW, partial, L2): REAL. activity/update/route.ts has enforceAuth but the in-code API2-MIN-10 comment documents the missing per-session ownership check. Writable state is cosmetic (UI badge). Correct.
- GBP-005 (HIGH, server_enforced=no, L1+L2): REAL — the task's focus. agent-skill.sh install(205-384)/uninstall(386-483) make ZERO API calls (grep over 205-483 for curl|api_base|/api/|http returned nothing); default scope is user (:206,:387) → target $HOME/.claude/skills/ (:283 install, :441 uninstall); operations are mkdir/unzip/cp -r (:311-356) and recursive-delete (:475) straight to disk. The server route install-skills/route.ts:22 has enforceAuth and EXISTS, but this subcommand bypasses it. Violates the IRON rule "AI Maestro never installs user-scope" (confirmed verbatim in the project memory note feedback_ai_maestro_never_installs_user_scope.md). The report's distinguishing parenthetical is accurate: agent-plugin.sh DOES route through `claude plugin install/uninstall --scope` (agent-plugin.sh:314/844/864) and documents the server routes (lines 10-11) — so the skill install/uninstall direct-to-disk path is genuinely a separate, server-bypassing code path. AS-01 cross-reference exists and matches the GBP-005 text. NOT moot — no server hop, so gate0Auth/authorize/sudo never run.

## MOOT primitives spot-checked (all genuinely server-enforced)
- Core Q1: senderTitle derived from registry (local) or Ed25519 attestation (mesh); client header X-AMP-Sender-Role is read (route/route.ts:47) but never used as the title (amp-service.ts:1197); identity from validateApiKey(apiKey).agent_id (amp-auth.ts:468/480). Confirmed.
- Core Q2: change-title is MANAGER/COS-only and never-self (authorization.ts:87-113); team create requires isManager OR governance password (teams/route.ts:76-86); set-MANAGER is enforceSystemOwner (governance/manager/route.ts:15). Confirmed.
- Sudo gate issueSudoToken is argon2-password-only and no CLI script can mint it (sudo-auth.ts:72-90). Confirmed — this is precisely why GBP-005's never-reaching-the-server is fatal rather than moot.

## Minor (non-defect) note
- The report cites amp-service.ts:861 as `senderAgent = getAgent(auth.agentId!)`; the actual line is the ternary `const senderAgent = isMeshForwarded ? null : getAgent(auth.agentId!)`. Substance is correct (local sender resolved from auth.agentId, never from a client header) — acceptable abbreviation, not a defect.
