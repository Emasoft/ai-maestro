# Handoff — R26-R40 roadmap + memory wiki (2026-06-19, READ FIRST ON RESUME)

> Gitignored (docs_dev/), on-disk → survives compaction. Supersedes the
> 2026-06-18 handoffs for everything that changed this session. Everything
> substantive is committed + pushed unless noted.

## ⏵ STATE
- Repo `~/ai-maestro`, branch **`governance-rules`**, upstream **`fork/governance-rules`** (= github.com/Emasoft/ai-maestro).
- **ROADMAP COMPLETE.** HEAD = `7034e744`, tree clean, all pushed. The full R26-R40 implementation landed in 7 commits: `322b5aa7` R32, `55494306` auth-holes, `792021b3`+`b250c28b` R28, `1604e6df` R36-38, `45303940` R33-40, `7034e744` R39 (+ role-plugin source `0b1e0d8` local). Every behavioral change behind a default-OFF flag/toggle (`governance.userAuthorityModelEnabled`, `ledger.enforceAidAssociation`, empty `OPERATIONS_REQUIRING_TOKEN`); each wave verified zero-regression; **full suite 1793 pass / 2 skip / 0 fail; tsc 0**. #46 DONE: proposals archived (`c8bae574`), headless-router /api/messages IDOR TRDD filed (`cb316e1c`, design/tasks/...f4a8fa1c — a REAL confirmed GET/PATCH/DELETE unauth gap mirroring the fixed Next.js routes; Tier-0 fix for a follow-up), `.swp` moved, dead-cjs delete dropped (it's a required shim). ALL TASKS #37-46 COMPLETE. REMAINING (non-task, optional): the deferred memory-librarian reorg (125 findings, mostly intentional forward-links + old un-migrated flat notes — wiki is functional, 110 atoms), MANAGER-driven fleet propagation of R26-R40 (their job), and the headless-IDOR fix itself (tracked by f4a8fa1c). To ACTIVATE the new governance models: flip the default-OFF flags after a clean migration (deliberate USER act). To ENABLE the new models: flip the flags in governance.json / security-config after a clean migration (deliberate USER act).
- (history) Prior HEAD `1604e6df`.
- **DONE + pushed:** R32 (`322b5aa7`), auth-holes (`55494306`), R28 part-1 (`792021b3`) + part-2 (`b250c28b`), R36-38 (`1604e6df`). Suite at **1725 pass / 2 skip / 0 fail**; tsc 0. R36-38 behind `governance.userAuthorityModelEnabled` DEFAULT-OFF (isSystemOwner flip flag-gated; flag-off = legacy `!agentId`, verified zero-regression).
- **R33-40 RUNNING** (workflow `wn97yx3to`, behind `ledger.enforceAidAssociation` toggle DEFAULT-OFF). **R39 is the LAST wave** (assistant title + comm-graph node + delete-block; source already authored at ~/agents/role-plugins/ai-maestro-assistant-role-agent + local-committed). Tail R33-40 → R39 is SEQUENTIAL (share element-management-service/communication-graph/ecosystem-constants). On each return: verify (idle-machine `npx vitest run` green with the flag/toggle OFF) → commit by name → launch next. Memory wiki DONE (110 fact-atoms). #46 leftover (archive 3 proposals + headless-IDOR TRDD) + the deferred memory-consolidate/split housekeeping remain (non-urgent).
- `npx tsc --noEmit` = 0 errors; `npx vitest run` = **1594 pass / 2 skip** (idle machine; under concurrent agent load the suite throws FALSE 5000ms timeouts — re-run timed-out files in isolation to confirm, they pass).

## Commits THIS session (newest first)
- `792021b3` feat(security): **R28 part-1** — portfolio/secure-enclave token CORE + CreateAgent integration (G01e check + consume-after-success + ChangeTitle G14e issuer-revoke + types/ledger ops + 7 new lib/portfolio + types/portfolio + app/api/agents/[id]/portfolio). All inert behind an EMPTY `OPERATIONS_REQUIRING_TOKEN` (decision D2) → zero regression.
- `55494306` fix(security): **auth-holes** — requireAuth + ownership on 8 unauth GET routes (browse-dir realpath scope-confinement, local-config/repos/skills own-id, sessions/subconscious/element-content/composition-check authenticated). Federation routes (hosts/peer, agents/unified|directory|email-index) deliberately LEFT for a user decision.
- `322b5aa7` feat(security): **R32** — agent-aware sudo guard (agents NEVER sudo; USER op+subject-bound token; D1 session→agentId; R28 portfolio seam pre-wired). +40 tests.
- (local, ~/agents repo) `0b1e0d8` **R39 role-plugin SOURCE** authored (quad-match, unpublished) at `~/agents/role-plugins/ai-maestro-assistant-role-agent/`.
- Branch-protection baseline applied to keystone repo Emasoft/ai-maestro (was 0 rulesets); #35 + #36 coordination replies posted.

## REMAINING roadmap (the "complete all tasks" mandate) — use `/workflow-verified-implement`
Implement in SEQUENCE (they share lib/agent-auth.ts, services/element-management-service.ts, lib/communication-graph.ts, security-registry.json — NOT concurrency-safe). Specs in `reports/impl-spec/`. Decisions in `docs_dev/2026-06-19-R26-40-impl-decisions-and-plan.md`.
1. **R28 part-2** — fill the `requirePortfolioToken` seam in lib/sudo-guard.ts (gated by the empty op-set), CreateTeam portfolio check in services/teams-service.ts, register the portfolio ledger in lib/ledger-startup.ts + app/api/teams/route.ts thread, + the 7 portfolio unit tests. (Part-1 already landed the core.)
2. **R36-38** — user-authority model + comm-graph R38.2. Behind feature flag `governance.userAuthorityModelEnabled` DEFAULT-OFF (the breaking isSystemOwner flip + comm-graph fail-closed only activate when ON). Spec: reports/impl-spec/...R36-38-user-spec.md.
3. **R33-40** — signed-ledger recovery + foreign-host approval. Spec: ...R33-40-ledger-spec.md.
4. **R39 repo-side Phase A** — assistant title + comm-graph node + independent-delete block (Phase B user-coupling behind the flag). Source already authored. Spec: ...R39-assistant-spec.md.

## CRITICAL LESSONS (do not relearn the hard way)
- **RL retries MUST be UNBOUNDED.** Phase 2 (`wn3196gvm`) ended `rate-limit-exhausted` because I capped RL retries at 7. The user's `/workflow-verified-scan-and-fix` template + my `/workflow-verified-implement` command make RL retries UNBOUNDED with real setTimeout backoff (a server limit is transient → it WILL clear). Use conc=1-2 during a storm. DESPITE the "exhausted" verdict, the agents' EDITS had landed (they were throttled on the verify step) — so ALWAYS `git status` + tsc after, the work may be there.
- **`scripts/ai-maestro-hook.cjs` is NOT deletable** — it's an architecturally-required thin shim over `aimaestro-hook.sh` (R23.3 + PLUGIN-ABSTRACTION-PRINCIPLE); its refactor is proposal `c94c60e9`, not a delete. (Recon mis-flagged it as "dead"; claim-verification caught it.)
- **`[id]` bracket paths**: quote them in `git add` ("app/api/agents/[id]/...") — the shell glob-eats them.
- **Use the user's commands as templates** — `/workflow-verified-scan-and-fix` (fix existing files) and the new `/workflow-verified-implement` (build features from specs). Agents NEVER git/build; the main session commits per-unit after.

## Memory wiki (the user's parallel ask — built this session, LOCAL scope)
- `~/.claude/projects/-Users-USER-ai-maestro/memory/`: 5 macro hubs (backend/frontend/security/install/plugins) + governance-r26-r40-security-model + 6 in-depth pages, MEMORY.md hub-nav section. Wikipedia-style (tier/globs/`## Applies to`↔`## Governed by`/`## See also`, bidirectional link law).
- **Each memory is a `memgrep fact` ATOM**: body lines `<ISO-ts> #cat @comp kind:k sess:e1b4c900 :: text` (validated against the parser regex in memory.rs:1446; greppable by `memgrep fact --cat/--comp/--kind`). `sudo-r32-agents-never-sudo.md` is the canonical converted template; a background agent (`ab15662a`) is converting the other 11 pages — VERIFY with `memgrep fact <memdir>` + `memgrep reindex` on its completion.

## #46 cleanup status
- DONE: `.swp` → `.trashcan/`. `.gitignore` already has `*.swp`.
- DROPPED: ai-maestro-hook.cjs delete (misdiagnosis, see lessons).
- REMAINING: archive 3 code-complete proposals (design/proposals/{2ee0c2d8,593e0d15,f9f71e4a} → design/archived/ with column:completed + Approval-log); file a TRDD for the headless-router /api/messages IDOR (services/headless-router.ts ~1478/1502/1508 — same IDOR the Next.js routes had, now fixed there).

## Coordination (GitHub)
- Emasoft/ai-maestro#35 (MANAGER coord), #36 (deploy) — replies posted. NOTE: #35 reply said the cjs would be removed — that's now corrected (it's a refactor not a delete); mention on next #35 touch.
- MANAGER drives R26-R40 fleet propagation (3/9 plugins done, 5 awaiting wake). No plugin needs a core-app answer.

## Heartbeat protocol
Each `[janitor-heartbeat]` → run `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/dispatcher-stub.py`, surface verbatim; `[janitor-renew]`→/janitor-arm, `[janitor-reload]`→/reload-plugins, `[janitor-resume]`→resume; no output = silent.
