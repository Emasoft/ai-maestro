# TRDD-U27WXLWT — wave-1 worker report

Date: 2026-09-25T22:55:52+0200 · Branch: `fix/pillar-cli-issues-165-167` (no commits made, per instructions)

## Task 1 — semantic repo identity (the "origin names the upstream" defect)

### What the janitor actually reads (READ-ONLY, plugin cache 3.6.1)

`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.6.1/scripts/fleet_status.py`:

- `_remotes()` (L199-215) reads **ALL remotes** via `git remote -v`, first URL per remote wins. Its own docstring documents this exact repo's inversion ("`origin` → the UPSTREAM ... `fork` → the owner's own repo — the exact inversion of the usual convention").
- `_git()` (L275-329) emits five git columns per project row: `origin` (verbatim from the remote NAME `origin`), `forked_from` (resolved from a remote conventionally named `upstream`/`parent`), `yours` (the remote whose OWNER matches `gh auth user`, resolved offline from `~/.config/gh/hosts.yml` — PRRD G11.2), `remotes` (all non-origin remotes as `name → slug`), `branch`/`uncommitted`.
- So 3.6.1 ALREADY keys on semantics for the two judgment columns (`yours` = owner comparison, not the name `origin`; `forked_from` = a naming convention it treats as heuristic). The `origin` column still prints whatever `origin` points at, faithfully.

**Conclusion for the card:** the janitor side is already patched (someone fixed janitor#111/#112 in 3.6.1's fleet_status.py). Our side's deliverable — a machine-readable semantic answer the janitor/any consumer can key on — is what this pass adds in OUR repo.

### Changes made (this repo, 2 files — REVISED per adversarial review)

1. **`lib/ecosystem-constants.ts`** — after `AI_MAESTRO_REPO` (L381), added:
   - `export const AI_MAESTRO_UPSTREAM_REPO = AI_MAESTRO_REPO` — DERIVED, not restated (review
     finding 2: one definition per URL; a comment names AI_MAESTRO_REPO as the live upstream
     that update-remote-guard.sh consumes, so a future "supersede" cannot break the guard).
   - `export const AI_MAESTRO_PUSH_TARGET_REPO = 'https://github.com/Emasoft/ai-maestro'`
   - docstring naming TRDD-U27WXLWT and the rule: key on ROLE, never on remote NAME.

2. **`scripts/ecosystem-config.sh`** — new block after `MARKETPLACE_REPO_URL`, mirroring the TS
   constants; variables namespaced `AI_MAESTRO_*` per the file's own convention (review finding 2):
   - `AI_MAESTRO_UPSTREAM_REPO="${AI_MAESTRO_REPO#https://github.com/}"` — DERIVED from
     AI_MAESTRO_REPO (URL→slug), so the upstream URL keeps exactly one definition in this file too.
   - `AI_MAESTRO_PUSH_TARGET_REPO="Emasoft/ai-maestro"`

### Review round (adversarial fork, synchronous)

Findings 1 (zero consumers today — accepted, recorded; the card's box 1 requires the semantic
artifact to exist greppable, and wiring is a separate change with no caller), 2 (duplication as
second source of truth + bare-name collision risk — ACCEPTED and fixed: both upstream values now
derived; shell vars prefixed `AI_MAESTRO_*`), 3 (AI_MAESTRO_REPO left live with no deprecation
note — fixed via the derive-comment pointing at update-remote-guard.sh), 5 (skipped
mirror-consistency test is a real gap — acknowledged as follow-up, NOT fixed here: the repo's
test-suite conventions require a neuter run per new test and the card's effort is `small`; the
constants' shell comment names the TS file as source of truth, same protection level as the
pre-existing AI_MAESTRO_REPO mirror line). Finding 4 confirmed the VALUES correct against the
card's verified remotes. Fixes were defects the review itself found — no second review round per
the turn-protocol rule.

Sourcing smoke-test: `source scripts/ecosystem-config.sh` → `UPSTREAM=23blocks-OS/ai-maestro PUSH=Emasoft/ai-maestro` (re-run after the review fixes).

### Not done (deliberately)

- No rename of git remotes — the card's own STATE block reserves that decision for the USER (Acceptance box 2).
- No consumer rewiring — no code in this repo currently reads these constants (they are for the janitor/issue-filing flows to key on; the janitor reads remotes itself in 3.6.1). Wiring a consumer would be a separate change with no caller today.
- No new mirror-consistency test for the two new constants — the existing test (`tests/unit/user-scope-plugin-whitelist.test.ts` L200) pins only the DEFAULT_USER_SCOPE array. A pin for UPSTREAM_REPO/PUSH_TARGET_REPO would be reasonable follow-up but is not in this card's scope; the constants are 2 lines with the TS file named in the shell comment as source of truth, same protection level as AI_MAESTRO_REPO today (unpinned).

## Task 2 — stopped-vs-hibernated: externally visible? (VERIFY-ONLY, read-only)

**Answer: YES, the distinction is externally visible — on two surfaces — but NOT on `Agent.status`.**

1. **The state vocabulary**: `lib/agent-hibernation.ts` L35-39 — `HibernationState = 'running' | 'hibernated' | 'crashed' | 'never_woken'`. `Agent['status']` is `active|idle|offline|deleted` (`types/agent.ts`), no hibernated value — all three inactive variants read `offline` there. The USER's model maps: their "stopped/not-running, auto-resumes" = code's `crashed` (persistence record survives ⇒ clean hibernate never ran ⇒ resumed on wake); their "hibernated, no auto-resume" = code's `hibernated`. The discriminator is session persistence (`hasPersistedSession`), load-bearing per the L23-27 comment.

2. **Authenticated GET**: `GET /api/agents/hibernation` (`app/api/agents/hibernation/route.ts`) returns `gatherHibernationRoster()` — every live agent's per-agent `state` + `reason`, plus orphaned persistence rows. Auth required (CC-GOV-008, metadata-leak gate). `export const dynamic = 'force-dynamic'` so no route-cache freeze.

3. **Unauthenticated file channel**: `lib/janitor-daemon-publisher.ts` `publishHibernationResponses()` writes each janitor's entitled slice atomically (`writeAtomic`) into the project's `.janitor/daemon_responses/`. The janitor reads THIS (`janitor#194`), not the API — confirmed in its own fleet_status.py (L121-143 `_run_state`: `agent_state == "hibernated"` → "hibernated · deliberate (no auto-resume)"; `never_woken` → healthy-created; `crashed` → will auto-resume).

**This matches Acceptance box 4, already ticked on the card** — my independent read-only verification reaches the same conclusion; no follow-up card needed.

## Verification run

| Check | Command | Result |
|---|---|---|
| Shell syntax | `bash -n scripts/ecosystem-config.sh` | pass (SYNTAX-OK) |
| Sourcing smoke-test | `source … && echo $AI_MAESTRO_UPSTREAM_REPO $AI_MAESTRO_PUSH_TARGET_REPO` | `23blocks-OS/ai-maestro Emasoft/ai-maestro` |
| Type-check | `bash scripts/with-node.sh npx tsc --noEmit` | exit 0, 0 lines (re-run post-fix) |
| Related unit tests | `vitest run tests/unit/user-scope-plugin-whitelist.test.ts tests/unit/update-remote-guard.test.ts` | 2 files / 24 tests passed (re-run post-fix) |

## Files touched

- `~/ai-maestro/lib/ecosystem-constants.ts` (+11 lines: 2 constants + docstring)
- `~/ai-maestro/scripts/ecosystem-config.sh` (+10 lines: 2 constants + comment block)

Card frontmatter untouched; nothing committed; no branches; nothing outside this repo or /tmp written.
