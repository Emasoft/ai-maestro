# Dimension: GOVERNANCE WHO-CAN-DO-WHAT BYPASS

**Audited fork:** `~/ai-maestro` (branch `governance-rules`) · **Date:** 2026-06-16

**Premise:** CLI scripts (`scripts/*.sh` → `~/.local/bin`) are UNTRUSTED — user-writable PATH,
carry the agent's own `AID_AUTH`. The SERVER (`app/api/**` + `lib/` + `services/`) is the only
real boundary. A finding is a REAL issue only when there is a concrete server-side gap (a control
the server does NOT enforce). Every claim below verified against actual source (file:line).

**Layer tags (future-integrity context):**
- **L1** = closed by the planned code-signing + hash + scan-before-execute (tamper → halt). Closes
  script/file TAMPERING. Does NOT help when the agent BYPASSES the script and curls the API directly.
- **L2** = SERVER AUTHORITY — server derives identity+title from the AID-resolved registry record
  and enforces governance on every mutation regardless of client input. Must be solid NOW.
- **both** = signing helps, but the durable fix is server authority.

---

## Verdict up front

The **core governance authority model is server-enforced and sound.** Identity + governance title
are ALWAYS server-derived (`lib/agent-auth.ts:48-176`), the RBAC engine `authorize()`
(`lib/authorization.ts:55-180`) reads the title from the verified auth result / registry — never
from a client header/body — and fails closed on errored auth (`authorization.ts:70-72`). The
message SENDER title for the comm-graph is the AUTHENTICATED agent's registry record
(`services/amp-service.ts:861,1197`), NOT the `X-AMP-Sender-Role` header. Team/governance mutations
that go through the API are gated by the server-derived caller title. The headline self-promote /
self-approve / forge-a-MANAGER-title vectors are all CLOSED.

**The real findings are at the EDGES where a script reaches a governance outcome WITHOUT touching the
server at all** — pure-filesystem paths the server cannot mediate. The single CRITICAL is that
**same-host agent-to-agent AMP messaging bypasses the comm-graph entirely** by writing directly to the
recipient's inbox.

---

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| GOV-01 | Local AMP delivery bypasses the title comm-graph completely (no server hop) | **CRITICAL** | `scripts/amp-send.sh:485` (write); decision `:484-486`; `:466-484` local-provider block; helper `scripts/amp-helper.sh:1106 save_to_inbox`; bypassed control `lib/communication-graph.ts:236 validateMessageRoute` | For any `.local` recipient present on the same machine (`[ -d "$RECIPIENT_AMP_DIR" ] && [ -f "$RECIPIENT_AMP_DIR/config.json" ]`), `amp-send.sh` delivers by `echo "$DELIVERY_MSG" > "$RECIPIENT_INBOX/$SENDER_DIR/$MSG_ID.json"` — it NEVER POSTs `/api/v1/route`. The server's comm-graph (`amp-service.ts:1212 validateMessageRoute(senderTitle,recipientTitle,…)` → `403 title_communication_forbidden`) is only reached on the API path. A MEMBER can therefore write straight into a MANAGER's (or any forbidden-edge) inbox. Only "protection" is client-side `apply_content_security` (a bypassable injection-pattern wrapper, untrusted code). | **no** (local path has no server boundary) | L2 (+L1 helps: a signed script can't be edited to add this, but a bypassing agent can `echo > inbox` by hand) | Make ALL agent→agent delivery route through `/api/v1/route` (or a localhost API) so `validateMessageRoute` always runs. The recipient inbox must NOT be writable by other agents — write only via the server, OR enforce per-inbox FS ownership (recipient-only write) so a peer literally cannot drop a file. Do not rely on the script. |
| GOV-02 | `skill install --scope user` writes `~/.claude/skills/` directly — violates "AI Maestro never installs user-scope" IRON rule with no server boundary | **HIGH** | `scripts/agent-skill.sh:283` (`target_dir="$HOME/.claude/skills/$skill_name"`), copy at `:300-360`; uninstall `:441`; safety = only a path-contains-`.claude/skills/` string check `:462-467` | `skill install`/`skill uninstall` are a SEPARATE path from `skill add/list/remove` (which DO call `/api/agents/{id}/skills` with auth at `:100/:148/:193`). The install/uninstall path is pure `unzip`/`cp`/`rm` to `$HOME/.claude/skills/<name>` (user) or `<agent-dir>/.claude/skills/<name>` — ZERO API call. User-scope install is a governance/IRON-rule-forbidden mutation (only the human via Settings may do user-scope installs) executed with no server gate. Local pattern-scan `scan_skill_security` is bypassable (untrusted script). | **no** (operation never touches the API) | L2 (+L1: signing stops script edits but not an agent unzipping into `~/.claude/skills/` by hand) | Element install/uninstall MUST go through the server pipeline (`ChangeSkill`/InstallElement) which already enforces the user-scope prohibition; remove the direct-FS code path. The server cannot police a write it never sees — the durable fix is to forbid agents FS-write access to `~/.claude/skills/` (it is outside the agent's allowlisted workdir) and route every install via API. |
| GOV-03 | `POST /api/v1/governance/requests` (local-submit) trusts client `requestedBy`/`requestedByRole` as the SUBMITTER identity; never bound to the authenticated caller | **MEDIUM** | route `app/api/v1/governance/requests/route.ts:88-125` (no `authenticateFromRequest` in local branch; only middleware shape-check); body fields `:101-110`; service `services/cross-host-governance-service.ts:80 verifyPassword`, role-vs-registry check `:91-96` | The local-submission branch has NO per-route identity check — only the governance `password` is verified (`:95-97` route, `cross-host-governance-service.ts:80`). `requestedBy`/`requestedByRole` come straight from the body, validated only for format/enum (`:101-110`). The service DOES cross-check the named agent's actual role (`isManager(params.requestedBy)` `:92`, `isChiefOfStaffAnywhere` `:95`) — so you canNOT claim `manager` for a non-manager. BUT it never binds `requestedBy` to the AUTHENTICATED caller: an authenticated agent (any title) who knows the governance password can submit a request *as the real MANAGER* (`requestedBy=<real-manager-id>`). Blast radius is limited — the result is a QUEUED cross-host request still needing remote-MANAGER approval (`requests/[id]/approve/route.ts` derives approver from `auth.agentId`), so it is queue-pollution / mislabeled-submitter, not direct escalation. | **partial** (password-gated + role-vs-registry checked; submitter-vs-caller binding missing) | L2 | Derive `requestedBy`/`requestedByRole` from the authenticated token (mirror `POST /api/governance/transfers` which sets `requestedBy = auth.agentId`, route.ts:76 per inv-routes) and reject the body-supplied values, or 403 when `body.requestedBy !== auth.agentId` for non-system-owner callers. |
| GOV-04 | `POST /api/sessions/activity/update` verifies identity but not per-session ownership — any authenticated agent can post activity for ANY session | **LOW** | `app/api/sessions/activity/update/route.ts:14 enforceAuth` (identity ✓), explicit known-limitation comment `:24-36`, no caller↔sessionName binding | `enforceAuth` confirms the caller is a valid authenticated agent, but `sessionName` (`:22`) is validated only for charset (`:39`), never cross-checked against `auth.agentId`. Documented in-code as API2-MIN-10 (`:24-36`): any authenticated agent can broadcast a fake activity/notification status for another agent's session. Not a mutation of governance state; worst case is a misleading UI badge for a few seconds. Cross-session spoofing already requires authenticated access. | **partial** (identity yes, per-target ownership no) | L2 | Resolve `sessionName → agentId` and require it equals `auth.agentId` (or caller is MANAGER/COS-of-team). Comment notes this was deferred on perf grounds — cache the agent→session map for an O(1) check. |
| GOV-05 | Reply-only → HUMAN comm-graph edge accepts any non-empty `inReplyToMessageId` without loading/verifying the referenced message | **LOW** | `lib/communication-graph.ts:285-326` (AUTH-MAJ-02 in-code note), unlock `:318-326` | The `recipientIsHuman` + `reply-only` branch only checks that `inReplyToMessageId` is a non-empty string (`:318`) — it does NOT load the referenced message, verify the original sender/recipient pair, or check one-reply-per-inbound. ANY truthy id unlocks the edge. NOT exploitable today: the `recipientIsHuman` branch is dead code (the human is not yet an AMP-routable recipient — `amp-service.ts:1196 isUserSender` is always false; `:1203 recipientIsHuman` requires a `human`/`user` recipient title that no agent has), and the empty-string guard rejects `""`. Tracked as TRDD-80557822. | **partial/advisory** (dead branch today; in-code documented) | L2 | When Phase-2 maestro auth makes the human AMP-routable, enforce at the inbox layer: load the referenced message, verify it was H→THIS-agent, and mark it replied (one reply per inbound). Do NOT treat the graph's `allowed:true` as proof. |

---

## What was checked and found SOUND (no finding — the bypass vectors are closed)

These are the governance-bypass hypotheses the prompt asks about; each was verified against source
and is server-enforced, so none is a finding:

| Hypothesis (could a crafted script call …) | Verdict | Evidence |
|---|---|---|
| forge the message SENDER title via a client header (`X-AMP-Sender-Role`)? | CLOSED | Local sender title = `senderAgent.governanceTitle` where `senderAgent = getAgent(auth.agentId!)` (`amp-service.ts:861,1197`); mesh sender title = `verifiedSenderRole` set ONLY after `verifyRoleAttestation(...,forwardingHost.publicKeyHex)` Ed25519 verify (`:782-787`). The header is never the source of the title. (This is the API path; the local-FS path bypassing it entirely is GOV-01.) |
| self-promote via `POST /api/agents {governanceTitle:'manager'}`? | CLOSED | Title is applied only via `ChangeTitle` → `gate0Auth('change-title')` → `authorize` (no self, manager/COS-only, `authorization.ts:87-113`); registry write hardcodes `autonomous` and never passes body title (per inv-routes §1 CreateAgent G04). |
| self-promote via a forged AID token claiming a higher title? | CLOSED | `POST /api/v1/auth/token` issues the title from the REGISTRY after Ed25519 proof-of-possession against the agent's stored key (`v1/auth/token/route.ts:133,143`, `lib/aid-token.ts:173-215`); replay-bound to real `serverUrl`. |
| self-approve a cross-host governance request? | CLOSED | `requests/[id]/approve` takes approver from `auth.agentId` (body `approverAgentId` honored only for system-owner), password verified in `approveCrossHostRequest` (inv-routes §7). |
| change another agent's title without being MANAGER/COS? | CLOSED | `authorize('change-title')` — only `manager` (any) or `chief-of-staff` (own-team, team re-derived via `lookupTeamIdForAgent`), never self (`authorization.ts:87-113`). |
| delete an agent / create-or-delete a team without MANAGER? | CLOSED | `delete-agent` MANAGER-only never-self (`authorization.ts:118-126`); `POST /api/teams` requires server-derived `isManager` OR a verified governance password (`teams/route.ts:76-86`); `requestingAgentId = auth.agentId` server-derived (`:55`). `DELETE /api/teams/[id]` is sudo-strict (inv-routes §5). |
| register an arbitrary agent record (the bootstrap primitive)? | CLOSED | `authorize('register-agent')` = system-owner ONLY, not even MANAGER (`authorization.ts:142-144`). |
| set/remove the MANAGER (`POST /api/governance/manager`) as an agent? | CLOSED | `enforceSystemOwner` rejects any agent token (`lib/route-auth.ts:161`), + governance password (inv-routes §6). |
| slip a rejected token into the system-owner branch (errored-auth → allow)? | CLOSED | `authorize` checks `auth.error` FIRST and returns `allowed:false` (AUTH-CRIT-01, `authorization.ts:70-72`); `buildAuthContext` sets `isSystemOwner = !authResult.agentId` only when there is no error path (`agent-auth.ts:277-278`). |
| spoof identity with `X-Agent-Id` while sending another agent's token? | CLOSED | `X-Agent-Id` must equal the token-resolved id else 403; `X-Agent-Id` without `Authorization` → 401 (`agent-auth.ts:87-91,111-116,137-142,164-168`). |
| inject arbitrary text into another agent's tmux (prompt-injection) bypassing the graph? | CLOSED (API path) | `POST /api/sessions/[id]/command` runs `authorize(auth,'send-command',targetAgent.id)` (`command/route.ts:47`); a MEMBER falls through to the general deny (only manager/any, COS/own-team pass — `authorization.ts:154-179`). Note: AMP `notify` text-injection rides the same gate; the GOV-01 local-FS path does NOT inject tmux, it drops inbox files. |

---

## Doc-accuracy note (not a vulnerability)

`inv-routes.md §5` describes `POST /api/teams` identity source as "authContext (→ ChangeTeam/manage-team
gate0Auth)". The ACTUAL gate is an inline `isManager` (server-derived title) + `verifyPassword` check at
`teams/route.ts:76-86`; `lib/team-registry.ts:282 createTeam` does business-rule validation but does NOT
re-run `authorize('manage-team')`/`gate0Auth`. The control is equivalent and server-enforced (title is
server-derived, password verified), so this is a wording inaccuracy in the inventory, not a gap.

---

## Layer-2 must-be-solid-now summary

| Finding | Why L1 signing alone does NOT close it |
|---|---|
| GOV-01 | A bypassing agent does not need the script — it can `echo > ~/.agent-messaging/agents/<peer>/messages/inbox/...` by hand. Only server-mediated delivery + recipient-only inbox FS perms stop it. |
| GOV-02 | Same: an agent can `unzip`/`cp` into `~/.claude/skills/` directly. Must route element install via API + deny agents FS write to that path. |
| GOV-03 / GOV-04 / GOV-05 | All are HTTP routes — an agent reaches them by curling the API regardless of which script (signed or not) it uses. The fix is server-side identity-binding, not file integrity. |

**Bottom line:** the server-authority layer (L2) is strong for everything that goes THROUGH the API.
The exploitable gaps are the two pure-filesystem paths (GOV-01 CRITICAL, GOV-02 HIGH) where a governance
outcome is reached with no server in the loop, plus three server-side identity-binding gaps (GOV-03/04/05,
MEDIUM→LOW, two of them dead/advisory today). Layer-1 signing reduces the *script-tamper* surface but does
NOT substitute for closing GOV-01/02 at the server/filesystem-authority layer.
