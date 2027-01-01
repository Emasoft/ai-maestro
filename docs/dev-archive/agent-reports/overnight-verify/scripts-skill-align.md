# scripts-skill-align — verification report

**Repo:** `~/ai-maestro` · branch `governance-rules`
**Scope:** Verify the frozen CLI scripts (`scripts/amp-*.sh`, `aimaestro-*.sh`, `aid-*.sh`, `agent-*.sh`) cover the plugin fleet's skill needs per R23 (frozen-interface decoupling) and issues #45 / #35.
**Mode:** READ-ONLY. Every claim grounded at file:line and re-read before reporting.

---

## Inventory (45 `.sh` scripts in `scripts/`, all deployed to `~/.local/bin/`)

| Family | Verbs / scripts (skill-facing surface) |
|---|---|
| `aimaestro-agent.sh` | `list show resolve create delete update rename session hibernate wake restart skill plugin export import` (dispatch `scripts/aimaestro-agent.sh:88-102`) |
| `aimaestro-teams.sh` v1.1.0 | `list show create update delete add-agent remove-agent kanban-config help` (dispatch `scripts/aimaestro-teams.sh:320-327`) — **no `tasks`** |
| `aimaestro-governance.sh` v1.0.0 | `whoami\|config requests request approve reject transfer help` (dispatch lines, `cmd_whoami` wraps `GET /api/governance`) |
| `aimaestro-hook.sh` | hook intermediary (R23.3 shim target) |
| `agent-session.sh` | `... user-input ...` — `user-input` wraps `POST /api/sessions/me/user-input` (`scripts/agent-session.sh:31,278-285`) |
| `amp-*.sh` (28) | init/status/send/reply/inbox/read/fetch/register/delete/download/identity/security/statusline + kanban-{create-task,list,move,archive} + repo verbs (clone/create-branch/create-repo/submit-pr/...) + team-members + task-{done,blocked} + project-{info,repos} + list-local-repos + create-repo |
| `aid-*.sh` (7) | init/register/token/maestro-token/status/auth/helper |

---

## #45 — the four named verbs (confirmed against source)

Issue #45 is **OPEN**; commit history shows `transfer` (d946e0dc) and `kanban-config` (da9f3721) shipped for #36, but the four #45 verbs have **not** landed.

| # | Verb | Server endpoint | Endpoint exists? | CLI wrapper exists? | Verdict |
|---|---|---|---|---|---|
| 1 | **presence** (read availability) | `GET /api/users/me/presence` | YES (`app/api/users/me/presence/route.ts:30`) | **NO read wrapper.** Only the WRITE half exists: `agent-session.sh user-input` → `POST /api/sessions/me/user-input` (`scripts/agent-session.sh:285`) | **PARTIAL** — write side covered, read probe missing |
| 2 | **team-tasks** (read kanban) | `GET /api/teams/[id]/tasks` | YES (`app/api/teams/[id]/tasks/route.ts:43`) | **NO.** `aimaestro-teams.sh` has no `tasks)` case (`:320-327`) | **GAP** |
| 3 | **reassign-cos** | `POST /api/teams/[id]/chief-of-staff` `{agentId, password}` (`app/api/teams/[id]/chief-of-staff/route.ts:12-15,20`) | YES | **NO.** No `reassign-cos` verb; `cmd_update` flags are `--name --description --agents --orchestrator --gh-owner --gh-repo` (`scripts/aimaestro-teams.sh` cmd_update) — **no `--cos`** | **GAP** |
| 4 | **governance-status** | `GET /api/governance` → `{hasManager,...}` (`app/api/governance/route.ts:17-19`) | YES | **YES, under a different name:** `aimaestro-governance.sh whoami\|config` wraps `GET /api/governance` (`cmd_whoami`) | **COMPLIANT** (verb exists as `whoami`/`config`; only a naming/doc note) |

### Important correction to #45's item-3 suggestion
The issue asks "confirm whether `aimaestro-teams.sh update` covers reassign-cos via a `--cos UUID` flag." It does **not**, and a `--cos` flag on `update` would be **wrong**: `PUT /api/teams/[id]` deliberately **strips `chiefOfStaffId`** from the body (defense-in-depth CC-005, `app/api/teams/[id]/route.ts:103-115,23`). The canonical reassignment path is the dedicated `POST /api/teams/[id]/chief-of-staff` route. The fix MUST be a new additive `reassign-cos <teamId> <agentUUID> [--password P]` verb wrapping that route — never a `--cos` flag on `update`.

---

## #35 — frozen skill-facing contract

| Check | Result | Evidence |
|---|---|---|
| Frozen-interface rule enshrined in governance docs (issue #35 explicitly requested this) | **SATISFIED** | R23.1-R23.6 (`docs/GOVERNANCE-RULES.md:1166-1177`); R23.4 = "interface FROZEN, new capability = new CLI/optional flag, never a changed interface, sole exception security fix" |
| No skill-facing verb ever **removed or repurposed** (frozen-interface honored) | **COMPLIANT** | `git log -p` over `amp-*/aimaestro-*/aid-*.sh` shows zero removed verb-case lines; all changes additive (`transfer`, `kanban-config` added) |

---

## Deployed-copy drift (`scripts/` repo vs `~/.local/bin/`)

The repo is **canonical and ahead**; the deployed `~/.local/bin/` copies are **stale** (the installer has not re-run since several security/correctness fixes landed). 10 scripts drift:

| Script | Changed lines | Nature |
|---|---|---|
| `aid-init.sh` | 68 | **SUBSTANTIVE** — deployed copy is **missing the entire SH-MAJOR-04 fix** (UUID-keyed agent dirs that protect the agent's private key / fingerprint / tokens across renames; present in repo `scripts/aid-init.sh:106-149`, absent in deployed) |
| `amp-helper.sh` | 202 | **SUBSTANTIVE** — large divergence in the shared AMP helper |
| `aid-token.sh` | 28 | substantive |
| `aid-helper.sh` | 22 | substantive |
| `amp-reply.sh` | 13 | minor |
| `amp-send.sh` | 2 | cosmetic (`set -euo` vs `set -eo`); MF-023 path-traversal guard present in BOTH (`:490,671`) |
| `amp-inbox.sh` / `amp-init.sh` / `amp-read.sh` / `amp-register.sh` | 2 each | cosmetic (shebang / `set` flags) |

This is a **deployment-staleness** observation (re-run the installer), not a repo source defect — but it is exactly the "scripts ↔ skills drifted out of sync" symptom #35 flags, and it means agents on this host currently run a security-regressed `aid-init.sh`.

Also present in `~/.local/bin/` (not in `scripts/`): `aimaestro-agent` and `aimaestro-agent.py` — a Python dispatcher variant deployed but not source-tracked in `scripts/` (noted, not a skill-align gap).

---

## Bottom line
- **2 confirmed hard gaps** (team-tasks, reassign-cos) + **1 partial** (presence read-probe) — all owner=ai-maestro, server endpoints already exist, fix is additive new CLI verbs (R23.4-compliant). These block AMAMA's `DECOUPLE-BLOCKED` residuals and likely other role plugins.
- **governance-status is already satisfied** under `whoami`/`config` (no work needed; the plugin should point its skill at that verb, or the verb gets an additive `status` alias for discoverability).
- **Frozen-interface contract is honored** (no verb ever repurposed) and **documented** (R23).
- **Deployed CLI drift** (10 scripts; `aid-init.sh` security-regressed) — resolve by re-running the installer; consider an installer self-heal / version-check so deployed copies cannot silently lag the repo.
