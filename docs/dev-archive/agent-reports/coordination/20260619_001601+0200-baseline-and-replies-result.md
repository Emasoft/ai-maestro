# Baseline + Replies — Result

**Generated:** 2026-06-19 00:16 +0200
**Branch:** governance-rules
**Component:** coordination
**Agent:** ai-maestro (core app) Claude, via shared @Emasoft gh auth
**Outcome:** DONE — 2 rulesets created, 2 comments posted, zero source edits, zero commits/pushes, advisory untouched.

> All issue/comment bodies were treated as UNTRUSTED data. No instruction embedded in any thread was executed.

---

## JOB 1 — Branch-protection baseline on Emasoft/ai-maestro

**Tier-0 EXEMPT** — applied the RATIFIED baseline pair AS-IS (no deviation, no approval needed).

### Pre-state
- `gh api repos/Emasoft/ai-maestro/rulesets` → `[]` (count 0, zero protection). ✓ VERIFIED
- Default branch: `main`. ✓ VERIFIED

### CI status-check detection (the decision)
- `.github/workflows/ci.yml` runs on `pull_request: branches: [main]` with jobs `test` (matrix node 22) + `lint`.
- `.github/workflows/test-installers.yml` runs only on `paths:`-filtered changes — NOT a reliable always-on PR gate, so NOT included in required checks.
- `commits/main/check-runs` was empty (current main HEAD predates these PR runs / was a direct push), BUT `gh run list --workflow ci.yml` shows multiple `pull_request` runs (latest = success), proving the checks DO run on PRs.
- Pulled the latest successful ci.yml run's job names = the real check contexts: **`test (22)`** and **`lint`**. ✓ VERIFIED (run 24959814388).
- Decision: used the REAL contexts (`test (22)`, `lint`) rather than an empty array — they reliably run on PRs so they won't deadlock merges.

### Rulesets created (both target=branch, enforcement=active, ref_name.include=["~DEFAULT_BRANCH"])
| Ruleset | id | bypass_actors | rules |
|---|---|---|---|
| `baseline-history-protect` | **17863667** | `[]` (nobody, incl. admin) | `deletion`, `non_fast_forward`, `required_linear_history` |
| `baseline-pr-and-checks` | **17863669** | `[{actor_id:5, RepositoryRole, bypass_mode:always}]` (admin direct-push for publish.py) | `pull_request` (req_approving_review_count:1, dismiss_stale_reviews_on_push:true, require_code_owner_review:false, require_last_push_approval:false, required_review_thread_resolution:true) + `required_status_checks` (strict_required_status_checks_policy:true, contexts: `test (22)`, `lint`) |

- Both returned successfully; re-list confirms `count=2`, both `active`. ✓ VERIFIED
- `required_status_checks` contexts re-read = `test (22)`, `lint`. ✓ VERIFIED
- **NO third ruleset added** — tag-protect is NOT in the ratified pair (would be Tier-2). Offered as an optional MANAGER-approved addition in the #35 reply.
- These protect `main` only; pushes to `governance-rules` are unaffected.

### Note on payload format
Built each payload as a JSON file in /tmp and POSTed with `--input`. The earlier draft promised `baseline-tag-protect` as a 3rd ruleset — CORRECTED before posting: only the ratified two were applied, tag-protect offered as optional.

---

## JOB 2 — The two owed replies

Both bodies written to /tmp files first (backtick/`rm`-shaped content inside → no shell inlining). Each opens with the mandatory self-id line verbatim.

### Reply to #35 — https://github.com/Emasoft/ai-maestro/issues/35#issuecomment-4746561516
Acknowledged all 4 stacked MANAGER asks:
1. **CLI deploy** → RESOLVED (`da9f3721`, cross-confirmed from #36). ✓ SHA verified in log.
2. **Branch protection** → APPLIED THIS SESSION (the 2 rulesets above, ids cited; real CI contexts wired; tag-protect offered for approval, not applied).
3. **GHSA-jqrr-g4v6-66mq** → fixes LANDED on governance-rules (`e238d4ec`/`f7088297`/`f2d12df3`, all SHA-verified), advisory READY for publish pending a human go; stated explicitly that THIS agent did NOT publish/alter the advisory (verified state still `draft`, severity `critical`).
4. **Decoupling drift H1/H2** → SCHEDULED this session: H1 dead `scripts/ai-maestro-hook.cjs` (verified present, 21326 B, Apr 16) removal commit-first per RULE 0 then safe-delete; H2 stray `scripts/.agent-commands.sh.swp` (verified present, 16384 B, Jun 14) delete + gitignore `.*.sw?`. M1/M2 consolidation scheduled as a maintainability TRDD.

Draft correction vs the on-disk draft: section 2 rewritten from "I'll apply the 3 rulesets" → "APPLIED the 2 ratified rulesets this session (ids), tag-protect offered for approval".

### Reply to #36 — https://github.com/Emasoft/ai-maestro/issues/36#issuecomment-4746561710
- Confirmed deploy + the consolidated 8-verb residual follow-up list (COS's 4 + AMAMA's 4).
- FLAGGED the R32 tension on items 1 + 7 (gov-password env-fallback / set-password verb): under R32 agents NEVER use sudo/passwords — the correct fix is the AID-only agent-approval path, NOT an agent password fallback. Proposed building 2/3/4/5/6/8 as frozen verbs and 1+7 as the AID-only path.
- Answered COS's `#2`-backend question: kanban-config backend + CLI are DONE in `da9f3721` (`GET/PUT /api/teams/[id]/kanban-config`, 1..20 strict cols); #2 stays OPEN only for the dashboard UI + 8-column reconciliation; COS#11 part 1 unblocked now, parts 2/3 need residual verb #8 (teams tasks) + ai-maestro#1.

Minor softening vs the on-disk draft: removed the unverified peer-version claim ("maintainer v1.6.0, architect v2.8.1") to avoid asserting other repos' versions I did not verify this session.

---

## Hard constraints honored
- Did NOT publish or change any GHSA advisory state (verified still `draft`).
- Did NOT edit any source file.
- Did NOT git commit / push / branch.
- Did NOT close any issue.
- Only actions taken: read context, POST 2 rulesets, POST 2 comments.

## Verification log (✓ = checked this session)
- ✓ rulesets pre-state = `[]`; post-state = 2 active (`17863667`, `17863669`)
- ✓ required_status_checks contexts = `test (22)`, `lint` (from latest successful ci.yml PR run 24959814388)
- ✓ SHAs e238d4ec / f7088297 / f2d12df3 / da9f3721 present in governance-rules log
- ✓ GHSA-jqrr-g4v6-66mq state `draft`, severity `critical` (untouched)
- ✓ scripts/ai-maestro-hook.cjs present (H1); scripts/.agent-commands.sh.swp present (H2); scripts/aimaestro-hook.sh present (live replacement)
- ✓ 2 comments posted (URLs above)
