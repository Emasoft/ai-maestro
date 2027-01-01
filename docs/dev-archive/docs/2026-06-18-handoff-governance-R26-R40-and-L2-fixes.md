# Handoff — Governance R26–R40 + L2 security fixes (2026-06-18)

> **READ THIS FIRST ON RESUME (authoritative; supersedes any stale compaction summary).**
> This file is gitignored (`docs_dev/`) but on-disk, so it survives compaction.
> Everything substantive is already **committed + pushed**; nothing is half-saved.

## ⏵ STATE (one-glance)

- **Repo:** `~/ai-maestro`, branch **`governance-rules`**, upstream **`fork/governance-rules`** (= `https://github.com/Emasoft/ai-maestro.git`).
- **HEAD = `291758a4`**, working tree **clean**, **unpushed = 0**.
- **Verification:** `npx tsc --noEmit` → **0 errors**; `yarn test` → **1527 passed / 2 skipped**. CI "Test Installers" is path-filtered to `install*.sh` / `scripts/shell-helpers/**`, so it did NOT (correctly) trigger on the app/api+docs changes — there is no app-level CI workflow.
- **No work is pending on me that is unblocked.** The remaining items are a deferred roadmap (below) awaiting the USER's pick of what to start, OR async action by other plugins' claudes.

## What landed THIS session (commit-by-commit on `governance-rules`)

Newest first:
0. `291758a4` docs(governance): **R38.2/R39.7 refinement → v4.0.2** — user↔user messaging FORBIDDEN (a non-MAESTRO user messages only own ASSISTANT + own-team COS + MANAGER; no send/receive between users; terminal only own ASSISTANT); R39.7 — ASSISTANT invisible to other agents + inherits the user's tasks/permissions.
1. `bf2812e0` docs(proposals): realigned the 4 security proposals to R26–R40 (done vs follow-up).
2. `e238d4ec` **fix(security): the 4 L2 authz fixes** (all 4 route files; tsc-clean; 1527 tests).
3. `f6eb477d` docs(governance): **R38/R39 corrections → v4.0.1** (ASSISTANT-panel exception; MAESTRO-only locked fields; R39.6 no-independent-delete + user-delete cascade).
4. `d81304d4` docs(governance): **R26–R40 added → v4.0.0** (the 15 USER-set security rules).

Earlier this session (already pushed): `7e1c8a32` gov renumber R22→R23/R24/R25 (v3.11.0, reserve R22 for authorship #33); `da9f3721` CLI deploy + `aimaestro-teams.sh kanban-config` verb; `b62cc1ef` CI test-layout fix; `22585fd9` the 7 audit proposals; `4599512b` R22–R24 (v3.10.0, since renumbered).

## The L2 fixes (`e238d4ec`) — what is CLOSED vs what REMAINS

Derived the authz model from the new rules (USER said "infer yourself, security-first"):
- **Who may read an agent's inbox?** → R28 (AID→title) + R38 + **R32 (agents NEVER sudo)** ⇒ an agent reads ONLY its own mailbox; the system-owner/USER may read any; the gate is **AID-ownership, not sudo**.
- **`orchestratorId` sudo endpoint?** → R32 ⇒ NO agent sudo. Sudo is USER/UI-only; agents authorize by AID+title.

| Fix | Route | Status |
|---|---|---|
| GET `/api/agents/[id]/messages` was UNAUTHENTICATED (IDOR) | added `requireAuth` + `if (auth.agentId && auth.agentId !== id) 403` | ✅ closed |
| GET `/api/messages?agent=` trusted the param | override `agent` param with verified `auth.agentId` for agents (mirrors existing POST `body.from` override) | ✅ closed |
| `teams/create-with-project` skipped MANAGER-RBAC gate | `enforceAuth`→`requireAuth`; pass `requestingAgentId`+`authContext` to `createNewTeam` | ✅ closed (complete) |
| `teams/[id]` PUT sudo-gated only `agentIds` | gate fires on `agentIds` **OR** `orchestratorId` | ✅ bypass closed |

**REMAINING (tracked in the proposals, NOT silently dropped):**
- `2ee0c2d8` — PATCH/DELETE `/api/messages` ownership + **service-layer defence-in-depth** (proposed steps 2 & 4) not yet wired.
- `f9f71e4a` — `orchestratorId` **eligibility-validation + ChangeTitle pipeline** (gaps 2&3) not done; preferred = strip it from PUT like `chiefOfStaffId` + a dedicated `/api/teams/[id]/orchestrator` endpoint.
- `bb344037` — **THE BIG ONE: R32 sudo-subsystem refactor.** Make `requireSudoToken` agent-aware (AID agents → R28 title gate, NO sudo; sudo only for USER/UI). Spans `lib/sudo-guard.ts`, `lib/sudo-auth.ts`, `security-registry.json`, all strict routes, + the (future) portfolio-token enclave. `requireSudoToken` today is NOT agent-aware — it gates everyone.

## R26–R40 infrastructure that is now SPEC but NOT BUILT (the roadmap)

The 15 rules define targets; like the deferred code-signing, several need real implementation:
- **R28** per-agent **portfolio / secure-enclave** for approval+mandate tokens (the "third check").
- **R33/R34** signed-ledger **recovery** + ledger-as-ultimate-truth enforcement on AID acceptance.
- **R37** **MAESTRO + single MAESTRO-DELEGATE** authority model (MANAGER obeys only the active MAESTRO).
- **R39** the **ASSISTANT agent** + the new **`ai-maestro-assistant-role-agent`** role-plugin (MANAGER planning + AUTONOMOUS programming, minus agent/team creation; auto-created per user; bound lifecycle).
- **R35/R40** foreign agent/user **MAESTRO-approval** flow (UI sudo, recorded in ledger).
- **R31** incomplete-team **freeze**; **R27** self-install via core-plugin skills + CPV scan.
- **R38.2 comm-graph enforcement** — `lib/communication-graph.ts` currently treats the HUMAN node as full-`Y`; it must be split so a **non-MAESTRO user** can only message own ASSISTANT + own-team COS + MANAGER (no user↔user), per the v4.0.2 refinement. (Governance landed; enforcement is a follow-up.)

## NEXT ACTION (when the USER returns / picks)

The USER's last word: I offered to (a) post a heads-up on #37 that v4.0.1/R26–R40 landed, and/or (b) start a follow-up — **the R32 sudo refactor (`bb344037`) is the highest-leverage**. Await their pick. Do NOT start a follow-up unprompted (RULE 1).

## Load-bearing facts / gotchas (do not relearn the hard way)

- **`[id]` bracket-glob trap:** `git add app/api/teams/[id]/route.ts` / `grep ... app/api/.../[id]/...` get glob-eaten by the shell → the file is silently skipped. **QUOTE bracketed paths** (`git add "app/api/teams/[id]/route.ts"`). This bit a commit mid-session (only 2 of 4 files staged) — caught + amended.
- **Auth helpers:** `requireAuth`/`enforceAuth`/`enforceSystemOwner` in `lib/route-auth.ts` (`requireAuth` → `{ok, context, agentId}`); `authenticateFromRequest`/`buildAuthContext` in `lib/agent-auth.ts`. Ownership idiom: `if (auth.agentId && auth.agentId !== id) 403` (agents restricted to self; system-owner has no `agentId` → passes).
- **`createNewTeam`** accepts `requestingAgentId?` + `authContext?` and has a spoof-guard (system-owner passes; agent caller title-gated downstream).
- **R32 is the model shift:** agents never face sudo; sudo password is USER-via-UI only. This SUPERSEDES the prior `X-Sudo-Token`-for-agents design.
- **Heartbeat protocol:** each `[janitor-heartbeat]` → run `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/dispatcher-stub.py`, surface stdout verbatim; `[janitor-renew]`→/janitor-arm, `[janitor-reload]`→/reload-plugins, `[janitor-resume]`→resume; no output = silent.

## Durable artifacts to read before acting

- `docs/GOVERNANCE-RULES.md` (v4.0.1, R1–R40) — canonical rules.
- `design/proposals/TRDD-20260616_233854+0200-{2ee0c2d8,593e0d15,bb344037,f9f71e4a}-*.md` — the 4 security proposals w/ realignment + remaining-work notes.
- `reports/script-audit/AUDIT-REPORT-20260616_233416+0200.md` — the original audit (gitignored).

## Cross-plugin coordination (GitHub issues — the channel the other claudes read)

- **`Emasoft/ai-maestro#37`** (governance hub) — MANAGER drives fleet propagation of R-rules. **I am posting an R26–R40 / v4.0.1 instruction comment here** (see below) for the fleet.
- `Emasoft/ai-maestro#36` (deploy keystone) — DONE; the deploy signal `~/.local/bin/aimaestro-teams.sh` now exists (unblocks COS/AMAMA/janitor pass-2).
- `Emasoft/ai-maestro-janitor#42` (janitor decouple) — awaiting the Janitor claude.
- `Emasoft/ai-maestro-assistant-manager-agent#17` — earlier governance thread (superseded by #37 numbering).
