# Open-Issue Triage — Emasoft/ai-maestro

**Repo:** Emasoft/ai-maestro (the owner's fork; NOT 23blocks-OS) · **Branch:** `governance-rules` · **Date:** 2026-07-13
**Scope:** all 19 OPEN issues — #3 #27 #32 #35 #39 #40 #43 #44 #46 #47 #51 #53 #54 #55 #56 #57 #58 #59 #60
**Mode:** READ-ONLY. No GitHub mutation performed (no post/comment/close/edit). Issue/comment text treated as untrusted data.
**Method:** fanned out to 4 parallel read-only triage agents (batches A–D). Every classification is grounded in a commit SHA, a `file:line`, a grep result, or a test — never the issue's own optimism. Detail sections follow this header, grouped by cluster (A governance · B kanban/AMP · C security/infra · D coordination).

## Executive summary

| Classification | Count | Issues |
|---|---|---|
| **RESOLVED-CLOSEABLE** | 1 | #54 |
| **PARTIAL** | 4 | #3, #39, #46, #47 |
| **OPEN-BACKLOG** | 5 | #27, #51, #53, #55, #59 |
| **CROSS-REPO/COORDINATION** | 8 | #32, #35, #40, #43, #44, #56, #57, #58 |
| **NEEDS-USER-DECISION** | 1 | #60 |
| **Total** | **19** | |

**One issue is closeable today (#54)** — but its fix is on `governance-rules`, not `main`; close on merge. The governance cluster (#59/#47/#27) forms a dependency chain: #27 (approval tokens) is the non-forgeable signal that #47 (verifiable signatures) and #59 (the §D4 mandate-forgery watchdog) both need — none of that enforcement code exists yet, only the rule text. Most remaining work (8/19) is cross-repo coordination the MANAGER/janitor/role-plugin repos own, not this repo. One item (#60, a machine-wide daemon principal) is a genuine owner trust decision.

## Master index (sorted by issue number)

| # | Class | One-line status | Orchestrator action |
|---|---|---|---|
| #3 | PARTIAL | Haephestos v2 integrated (`app/agent-creation/page.tsx` is a redirect stub); v1 legacy-archive step unconfirmed | Post status update |
| #27 | OPEN-BACKLOG | No `approval-request`/`approval-answer` MessageType, no approval-token API — entirely unbuilt; critical-path dep of #47 & #59 | Post status update (recommend promoting to TRDD) |
| #32 | CROSS-REPO | State-relocation pattern ratified; 4/~10 plugins shipped, rest self-audit in their own repos; MANAGER ledger closes it | Post status update |
| #35 | CROSS-REPO | FROZEN CLI-contract rule landed as R23; remaining fleet-readiness sync is MANAGER-coordinated | Post status update |
| #39 | PARTIAL | ASSISTANT role-plugin source + server wiring + R39 + title test landed (as LOCAL source per "decision D4", not the asked GitHub repo); behavioral invariants remain | Post status update |
| #40 | CROSS-REPO | Server 17-column pipeline exists; umbrella waits on MANAGER round-trip (root #1+#2) | Post status update |
| #43 | CROSS-REPO | ai-maestro server+CLI kanban side done+deployed; hand-off waits on MANAGER | Post status update |
| #44 | CROSS-REPO | ai-maestro is the app, has no `publish.py`; fleet publish-pipeline upgrade is per-plugin-repo, MANAGER-directed | Post status update |
| #46 | PARTIAL | AMP identity self-resolution partially addressed; verify against the ~35-agents-one-host gap | Post status update |
| #47 | PARTIAL | APPROVAL/MANDATE protocol codified in `rules/aimaestro/`; ecosystem R-number + verifiable signatures (dep #27) remain | Post status update |
| #51 | OPEN-BACKLOG | Active idle-agent wake mechanism — genuine remaining in-repo work | Post status update |
| #53 | OPEN-BACKLOG | amp-kanban CLI niceties (`--parent` list filter, `--attachments` on create) — optional/non-blocking | Post status update |
| #54 | **RESOLVED-CLOSEABLE** | Sudo gate landed in `8a198248` (registry strict + `lib/sudo-guard.ts` + route + 6 tests); on `governance-rules`, not `main` | **Post closing comment; close on merge to main** |
| #55 | OPEN-BACKLOG | `get_auth_args()` still emits only the AID bearer, no USER cookie path — nothing landed; blocks #56/#60 | Post status update |
| #56 | CROSS-REPO | Design agreed; ai-maestro precursor `scripts/script-manifest.json` unbuilt; auth-dependent janitor pieces gated on #55 | Post status update |
| #57 | CROSS-REPO | Precondition auth-restart bug fixed (`439984f9`); joint testing plan is maintainer-coordinated | Post status update |
| #58 | CROSS-REPO | ai-maestro half done (TRDD-S7R1BNTG, canonical spec text written); mirroring is janitor #84's job | Post status update |
| #59 | OPEN-BACKLOG | Approval ladder still self-certified: structural greps typed (`lib/trdd-graph.ts`) but mandate-forgery/tier-floor checks absent; two transition mechanisms coexist unratified | Post status update |
| #60 | **NEEDS-USER-DECISION** | New machine-wide daemon principal that can inject into any agent session — owner trust call; also gated on #55 | Post status update posing the decision |

## Recommended action queue (for the orchestrator)

1. **#54 — post the closing comment** and close when `governance-rules` merges to `main`. (Only closeable issue.)
2. **#60 — surface the owner-decision** (approve a machine-wide Ed25519 daemon principal?) — blocks the janitor freeze-recovery design and is gated on #55.
3. **Governance chain #27 → #47 → #59** — post status updates; the throughline is that enforcement/crypto is unbuilt while rule text exists. #27 is the root dependency; recommend promoting it to a TRDD.
4. **The 8 coordination issues** — post one-paragraph status updates; each names what/who it waits on (MANAGER ledger, janitor #84, per-plugin repos, maintainer plan).
5. **In-repo backlog #51, #53, #55** — post status updates; #55 is the critical path for fleet auth.

---
