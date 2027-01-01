# Issue Triage — Part C (security / infra / state-location cluster)

Repo: Emasoft/ai-maestro · Branch at triage: governance-rules · Date: 2026-07-13
Issues: #54, #60, #55, #32, #56 · READ-ONLY (no GitHub mutations performed)

---

## Issue #54 — Sudo-gate the arbitrary-command path of PATCH /api/agents/[id]/session
**Classification:** RESOLVED-CLOSEABLE
**Evidence:**
- Commit `8a198248` ("fix(security): sudo-gate the arbitrary-command path of PATCH /session (#54, TRDD-ED9A4VVY)") present on branch `governance-rules` (`git branch --contains 8a198248` → governance-rules + fork/governance-rules; NOT on `main` yet).
- `security-registry.json:42` now carries `"PATCH_/api/agents/[id]/session": "strict"` (was absent → `requireSudoToken()` no-opped for the USER cookie path).
- Commit body + issue confirm the 3-part fix: registry strict-classify, `lib/sudo-guard.ts` `STRICT_AGENT_RULES` entry (`send-command`, `targetFromPathId`), and `app/api/agents/[id]/session/route.ts` calling `requireSudoToken` ONLY on the arbitrary-`command` else-branch (curated `commandKey` allowlist branch deliberately exempt).
- Tests: `tests/unit/session-patch-sudo-gate.test.ts` (6 tests green), `sudo-guard-strict-agent-coverage.test.ts` extended; `tsc --noEmit` 0 errors (per issue comment).
**Assessment:** The engineering is demonstrably complete and proven — the inverted gate (arbitrary-command path unguarded while the safer `queue` route was strict) is closed and consistent with `queue`. The only thing standing between "done" and "closed" is the `governance-rules → main` merge; the issue author deliberately left it OPEN pending that PR. The deprecated twin `POST /api/sessions/[id]/command` shares the same USER no-sudo gap but is EXPLICITLY tracked as a separate follow-up (it has a live frontend caller needing coordinated `sudoFetch` wiring), so it is out of this issue's scope. Recommend closing on merge.
**Drafted action** (closing comment):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Verified done on `governance-rules` — closing on merge to `main`.
> - `security-registry.json:42` → `"PATCH_/api/agents/[id]/session": "strict"` (was absent; that absence was the whole bug — `requireSudoToken()` no-opped for the system-owner cookie path).
> - `lib/sudo-guard.ts` `STRICT_AGENT_RULES` gained the `send-command` / `targetFromPathId` entry (agents get the same matrix as the `queue` route; the strict-coverage guardrail stays satisfied).
> - `app/api/agents/[id]/session/route.ts` gates only the arbitrary-`command` else-branch; the curated `commandKey` allowlist branch stays exempt (its allowlist IS the boundary), so chat keystrokes and curated controls are unaffected.
> - `tests/unit/session-patch-sudo-gate.test.ts` (6 green): USER arbitrary-command w/o sudo → 403; USER `commandKey` → not sudo-blocked. `tsc --noEmit` clean.
>
> Commit `8a198248` (TRDD-ED9A4VVY). This is on `governance-rules`, not `main` — closing this issue tracks the governance-rules PR merge. The deprecated twin `POST /api/sessions/[id]/command` has the same USER gap and remains a **separate** follow-up (live frontend caller → needs coordinated `sudoFetch` wiring), not part of this fix.

---

## Issue #55 — Script layer has no USER auth path (get_auth_args emits only the AID bearer)
**Classification:** OPEN-BACKLOG
**Evidence:**
- `scripts/shell-helpers/common.sh:382-388` — `get_auth_args()` emits `-H "Authorization: Bearer $AID_AUTH"` ONLY when `AID_AUTH` is set, else an EMPTY array. No `aim_session` cookie / USER path.
- `scripts/shell-helpers/common.sh:400-403` — `api_query()` re-implements the same AID-only conditional inline (the 7th call site the issue comment flagged; still not collapsed to one helper).
- The "empty array on no credential, no error" fail-fast inversion (issue comment §4) is still present (`_arr=()` line 384).
- `git log --oneline -50 | grep -iE 'auth.arg|cookie|#55'` → no implementing commit. The only issue activity is an analysis comment (split into 1a/1b), not code.
**Assessment:** Genuine remaining work in THIS repo — nothing landed. The server already ACCEPTS a `aim_session` cookie as system-owner on non-strict verbs (`middleware.ts:71`, `lib/agent-auth.ts` Case 1, `lib/authorization.ts:150-153`, per the analysis comment), so the gap is purely the shell layer never sending it. Concrete next step: **1a** — collapse the ~7 Bearer-building call sites into one helper and teach that one the cookie, then test with the user-authority model both ON and OFF. **1b** (strict verbs from a shell) is blocked on a governance question — `lib/sudo-guard.ts` states a sudo token is minted only for the USER via the UI (R32.2), so minting from a TTY is a Tier-2 change and NEEDS-USER-DECISION. This issue is the critical-path dependency for the janitor's fleet auth (#56 deliverable 3, and #60).
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status: still OPEN, nothing implemented yet. Confirmed against current `governance-rules`:
> - `scripts/shell-helpers/common.sh:382` `get_auth_args()` still emits only the AID Bearer (empty array when `AID_AUTH` unset); `api_query()` at :400 still rebuilds the same conditional inline — the seven sites have not been collapsed.
>
> Recommended split so the mechanical half isn't held hostage to the governance half:
> - **1a (do it — unblocked):** collapse the auth-arg call sites into one helper and have it also send the `aim_session` cookie. The server already grants the system-owner cookie on non-strict verbs (`middleware.ts:71`, `lib/agent-auth.ts` Case 1, `lib/authorization.ts:150-153`), so this is plumbing. Pin the user-authority model both ON and OFF in the test (`authorization.ts:143` denies a `userId` whose title isn't maestro/maestro-delegate).
> - **1b (needs owner decision):** strict verbs from a shell would require minting a sudo token outside the UI, which R32.2 / `lib/sudo-guard.ts` forbid today — a Tier-2 governance change.
>
> This is the critical path for the janitor's fleet auth (blocks #56 deliverable 3 and #60).

---

## Issue #60 — Authenticated daemon→agent command injection for janitor freeze-recovery (signed daemon identity)
**Classification:** NEEDS-USER-DECISION
**Evidence:**
- Feature request from the ai-maestro-janitor repo; **0 comments, 0 implementation** on the ai-maestro side (`gh issue view 60 --json comments` → length 0).
- No server capability exists: `grep -rln 'daemon.enroll|daemon principal|/api/daemon|daemonPubkey' app/api lib scripts` → no matches. There is no daemon-enrollment endpoint, no non-agent signed principal, and no raw-interrupt (ESC/cancel) session primitive.
- Requests two primitives against a **frozen** agent session: (1) submit a slash-command prompt, (2) send a raw ESC/interrupt — authenticated by an Ed25519-enrolled daemon keypair (least-privilege scope), with nonce + `issued_at` replay protection.
**Assessment:** This introduces a brand-new privileged principal — a single machine-wide launchd daemon that can interrupt/inject into ANY managed agent session. That is a trust/governance decision only the owner can make, not plumbing: it is essentially the "Option 2 — MANAGER-titled service identity for a machine-wide daemon" that the #55 analysis explicitly flagged as "a large blast radius that should not be reached for" while #55/1a is unclaimed. It is also GATED on #55 (the janitor has no server auth path at all today). The engineering (transport, interrupt primitive, session-id mapping, enrollment UX, Ed25519 vs existing primitive) can be designed by the team once the owner decides the principal is wanted. Decision needed before any build.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Confirmed: nothing built on the ai-maestro side yet (no daemon-enrollment endpoint, no non-agent signed principal, no raw-interrupt session primitive — grep across `app/api`, `lib`, `scripts` is empty).
>
> Before design/build, this needs an **owner decision**, because it creates a new privileged principal: a single machine-wide launchd daemon able to interrupt and inject slash-commands into ANY managed agent session. That is the "machine-wide daemon service identity" that the #55 analysis flagged as a large blast radius — a governance call, not plumbing.
>
> Question for the owner: approve introducing an Ed25519-enrolled **daemon principal** with a narrow, least-privilege verb set (submit-recovery-prompt + raw ESC interrupt on a session, replay-protected), enrolled via an owner-authorized one-time step? If yes, we design transport + the interrupt primitive + session-id mapping.
>
> Also gated on **#55** — the janitor has no authenticated server path today, so that lands first regardless. The janitor side (a new `fleet_inject` channel + request signing) is ready to build against whatever this exposes.

---

## Issue #32 — Plugins write per-agent state outside the agent working directory (breaks backup + host migration)
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- Fleet-wide governance audit driven by the MANAGER (AMAMA) ledger in the issue thread; each role-plugin self-audits and fixes its OWN tree (correct ownership boundary — no plugin edits another's source).
- Already shipped ✅ (per-plugin self-audits, with commits): maintainer v1.7.0 (`5995a26`), chief-of-staff v2.20.3 (`9a077a8`), assistant-manager/AMAMA (clean by construction), orchestrator v1.9.1 (`bdb497e`). Pattern adopted fleet-wide: `${AIMAESTRO_AGENT_DIR:-${CLAUDE_PROJECT_DIR:-$PWD}}/.aimaestro/...`, never `$HOME`.
- Remaining before close (MANAGER ledger): SELF-AUDIT REQUIRED — architect, integrator, programmer; INFERRED-clean→confirm — core (`ai-maestro-plugin`), autonomous, amvcp. Janitor is OUT OF SCOPE by role (designed machine-global state).
- ai-maestro-repo-specific: `grep -rln AIMAESTRO_AGENT_DIR lib scripts app services` → **empty**. ai-maestro does NOT ship `AIMAESTRO_AGENT_DIR` as a first-class env var; plugins fall back to `CLAUDE_PROJECT_DIR` (which Claude Code wires today), so their fix is correct either way — shipping the env var is optional.
**Assessment:** Almost none of the remaining work is in THIS repo. The fix pattern is ratified and 4/~10 in-scope plugins have shipped; the issue closes when the remaining 3 self-audits + 3 INFERRED confirmations land, each in its own plugin repo, tallied by the MANAGER governance layer. The one ai-maestro-side item is an optional decision: ship `AIMAESTRO_AGENT_DIR` as a first-class env var (currently absent; not required for correctness). Waits on: architect/integrator/programmer self-audits, core/autonomous/amvcp confirmations, and the MANAGER ledger close.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Cross-repo governance item, on track — most remaining work lives in the individual role-plugin repos, not here. Confirmed shipped ✅: maintainer v1.7.0 (`5995a26`), chief-of-staff v2.20.3 (`9a077a8`), AMAMA (clean), orchestrator v1.9.1 (`bdb497e`), all on the ratified `${AIMAESTRO_AGENT_DIR:-${CLAUDE_PROJECT_DIR:-$PWD}}/.aimaestro/...` pattern.
>
> Remaining before close (MANAGER ledger): self-audits from **architect, integrator, programmer**; INFERRED-clean confirmations from **core (`ai-maestro-plugin`), autonomous, amvcp**. Janitor is out of scope by role.
>
> One ai-maestro-side note: this repo does **not** currently ship `AIMAESTRO_AGENT_DIR` as a first-class env var (`grep -rln AIMAESTRO_AGENT_DIR lib scripts app services` is empty). Plugins fall back to `CLAUDE_PROJECT_DIR`, which Claude Code wires today, so their relocation is correct without it — shipping `AIMAESTRO_AGENT_DIR` is an optional convenience, not a blocker. Keep open until the fleet ledger is fully ✅.

---

## Issue #56 — Janitor as harness heartbeat at server launch (skill coverage map over scripts/)
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- Coordination/design issue between ai-maestro and the janitor; the ai-maestro side already answered the four design questions in-thread (script-family ownership split by the `AID_AUTH`-required test; janitor **pushes** advisory telemetry, server never depends on a janitor ping; server exposes read-only liveness).
- ai-maestro-owned deliverable NOT yet built: `scripts/script-manifest.json` (the comment: "I'll own `scripts/script-manifest.json` — emitted from each script's `--help`, with a `--check` drift mode for CI"). Confirmed absent: `ls scripts/script-manifest.json` → No such file; `docs/SCRIPT-LAYER.md` remains hand-written (9987 bytes).
- Explicit ordering in-thread: deliverable 3 (janitor fleet ops) is gated on **#55** (janitor auth path); the manifest is the ai-maestro precursor; the janitor's `janitor-aimaestro-doctor` (read-only, no auth) can start unblocked.
**Assessment:** Design is agreed; execution is split and sequenced across two repos. In THIS repo the concrete unbuilt item is `scripts/script-manifest.json` + a CI `--check` drift gate (so a new script verb can't land unlisted, letting the janitor generate its skill-coverage set by construction). The janitor side (doctor probe, fleet skills) proceeds on its own repo, with the auth-dependent pieces gated on #55. Waits on: the ai-maestro `script-manifest.json` build, #55 (for the auth-dependent janitor deliverables), and the janitor's own skill implementation.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Design is settled in-thread (ownership split by the `AID_AUTH`-required test; janitor **pushes** advisory telemetry, the server never depends on a janitor ping and must boot/run correctly with no janitor installed; server exposes a read-only liveness surface). What remains is split execution across two repos.
>
> ai-maestro-side precursor, **not yet built**: `scripts/script-manifest.json` — emitted from each script's `--help` (7/7 `aimaestro-*.sh` already implement `--help`), with a CI `--check` drift mode so a new verb can't land unlisted. Confirmed absent today; `docs/SCRIPT-LAYER.md` is still the hand-written source. Generating the janitor's skill-coverage set from that manifest keeps coverage complete by construction.
>
> Sequencing (unchanged): the janitor's read-only `janitor-aimaestro-doctor` is unblocked and can start now → this repo's `script-manifest.json` → the auth-dependent janitor fleet deliverables, which are gated on **#55**. Keep open as the coordination tracker; it closes when the manifest ships and the janitor's dependent skills land.

---

### Verification notes (grounding)
- All checks were read-only (`gh` reads, `git show`/`git branch --contains`/`git log`, `grep`, `Read`). No GitHub mutations, no writes to the repo other than this report.
- #60 has 0 comments on the ai-maestro side (unanswered feature request).
- #54's fix is on `governance-rules` only, not `main` (verified via `git branch --contains 8a198248`).
