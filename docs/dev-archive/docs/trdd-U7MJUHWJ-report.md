# TRDD-U7MJUHWJ — ASSISTANT filesystem containment allowlist — implementation report

Card: design/tasks/TRDD-20260905_210445+0200-U7MJUHWJ-assistant-role-filesystem-containment-hook-set.md
(the prompt's "allowlist" filename was a slug variant; the corpus carries "-hook-set").
Parent: TRDD-3QRUDK12 (USER ruling, verbatim FS-containment clause). All 3 acceptance boxes ticked.

## What shipped

1. **`rules/aimaestro-hooks/assistant-fs-containment-guard.sh`** (new, 0755) — the PreToolUse
   hook. Blocks reads AND writes outside the allowlist (the ruling contains reads too):
   - allowlist = the session workdir ($CLAUDE_PROJECT_DIR) + `$ASSISTANT_LOCAL_FOLDERS` +
     `$ASSISTANT_PROJECT_FOLDERS` env entries + ~/.claude and ~/.aimaestro (the assistant's
     own dot-state) + /dev sinks.
   - Tools covered: Read, Glob, Grep, LS, Write, Edit, MultiEdit, NotebookEdit, Bash
     (Bash = absolute-path token scan outside heredoc bodies; ponytail ceiling noted in-script:
     lexical scan, not a shell parser).
   - Fail-closed: unresolvable workdir → exit 2 (same ruling as subagent-write-guard,
     TRDD-YR4G2CZH). Sibling-prefix leak prevented ("$root" matches "$root"/* but not sibling
     names). Fixed during testing: heredoc regex must allow `<< 'EOF'` spacing (the sibling
     subagent-write-guard.sh:210 has the same latent bug — NOT fixed here, out of scope);
     allowlist entries are realpath-normalized so /tmp→/private/tmp symlinked roots match.

2. **`lib/assistant-fs-containment-seed.ts`** (new) — the seeder, ownership-contract shape of
   lib/agent-rules-seed.ts: byte-owns the installed script (restores tampered bytes, re-asserts
   0755), owns the settings.local.json PreToolUse entry, and REPROJECTS the env allowlist
   values every pass (an agent-side allowlist edit survives ≤1 watchdog interval; a collab
   grant lands only by server write, TRDD-U4KP0H92 path). `readAssistantLocalFolders()` reads
   `AIM_ASSISTANT_LOCAL_FOLDERS` (empty default); `getAssistantCollabFolders()` reads the
   agent registry's `assistantProjectFolders` (absent → empty — nothing reachable by default).

3. **`lib/agent-invariants.ts`** — one new row `assistant-fs-containment`, triggers
   create+wake+periodic. Periodic is deliberate and WHY-commented: the repair is two file
   writes (no package manager/network), and a containment guard enforced only at wake is
   enforced by the very agent that may have broken it. Row self-resolves the title from the
   registry (`governanceTitle === 'assistant'`), skips (writes nothing) for everyone else —
   zero caller changes; provisioning installs it automatically via the existing create/wake/
   boot-sweep pipeline (third acceptance box).

4. **Tests** — `tests/unit/assistant-fs-containment.test.ts` (new, 17 tests: the guard is
   exercised by REAL bash spawnSync, incl. heredoc-body exemption, sibling-prefix leak, fail-
   closed, tamper-restore, unreadable-settings refusal) + updates to
   `tests/unit/agent-invariants.test.ts` (periodic id pin, outcomes length 4→5).

## Verification
- vitest: assistant-fs-containment.test.ts + agent-invariants.test.ts = 41/41 pass.
- tests/governance/r20-marketplace-governance.test.ts = 44/44 pass (R20.19 plugin-row pin holds).
- `bash scripts/with-node.sh npx tsc --noEmit`: my files clean. 3 pre-existing errors remain in
  files this task never touched (agent-keychain-probe.ts, communication-graph-user-routing.test.ts,
  app/api/agents/email-index/route.ts — the tree is shared with sibling workers).
- Manual bash smoke of the guard: 9 scenarios, all verdicts correct.

## Not done / notes for the orchestrator
- No commit (per instructions). Files to stage: rules/aimaestro-hooks/assistant-fs-containment-guard.sh,
  lib/assistant-fs-containment-seed.ts, lib/agent-invariants.ts,
  tests/unit/assistant-fs-containment.test.ts, tests/unit/agent-invariants.test.ts, the TRDD card.
- Per-agent UID isolation (TRDD-a1019073) is still the real sandbox; this makes escape transient
  and self-healing (≤5 min), stated in the seeder's HONEST LIMIT comment.
- Sibling latent bug observed, not fixed: .claude/scripts/subagent-write-guard.sh's heredoc
  regex lacks `[[:space:]]*` after `<<-` (same fix applied here).

## Post-verification note (16:58)
A sibling worker overwrote lib/agent-invariants.ts and tests/unit/agent-invariants.test.ts mid-run
(both reverted to committed HEAD, wiping my row and pin edits). Re-inserted; the row's collab-folder
import was re-consolidated into assistant-fs-containment-seed.ts at the same time. Final re-run after
recovery: 41/41 (my two files) + 46/46 (r20 + write-guard suites). Orchestrator should stage my five
files promptly to avoid a second collision.
