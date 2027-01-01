# SCEN-022 11th-HOUR Improvement Proposals

**Source report:** `reports/scenarios-runner/SCEN-022_2026-04-30T14-10-31Z.report.md`
**Run date:** 2026-04-30T14:10:31Z
**Verdict:** PARTIAL — Phase 0 PASS, S004 FAIL (MANAGER agent did not execute autonomous CLI invocation), Phases 1-5 SKIP, CLEANUP PASS

This scenario tests whether a MANAGER agent can autonomously drive AI Maestro
operations end-to-end via the bundled skills (agent-management,
team-governance) and the `aimaestro-agent.sh` CLI — without the user
clicking buttons. The S004 FAIL surfaces a deeper architectural concern
about how MANAGER agents discover and select the right skill from natural
language.

---

## P0-PROP-001: Strengthen `agent-management` skill triggering for natural-language "create agent" requests

**Severity:** P0 (CRITICAL — blocks the entire scenario family that depends on MANAGER autonomy)

**Problem (verified at S004):**
The MANAGER agent received this exact prompt:
> Create a new AUTONOMOUS agent named "scen022-autobot" (title AUTONOMOUS auto-resolves to the mandatory role-plugin ai-maestro-autonomous-agent per R9.13), program "claude", working directory "~/agents/scen022-autobot". Use the aimaestro-agent.sh CLI (NOT the web UI). Report success to me via AMP when done.

After 2m36s and 108 messages, the MANAGER:
- Loaded `team-governance` skill (the WRONG one — it's for team CRUD)
- Read `team-governance/references/REFERENCE.md` (irrelevant — no team operations needed)
- Did NOT load `agent-management` skill (the CORRECT one with `aimaestro-agent.sh` CLI documentation)
- Never invoked `aimaestro-agent.sh create --name scen022-autobot --title AUTONOMOUS --program claude ...`
- The turn ended (`stop_reason: null`) without sending the AMP completion report

**Root cause analysis:**
The skill discovery mechanism is `description`-string matching at conversation start. Examining the two skills:

- `agent-management` skill description (in MANAGER plugin v2.7.11) — UNKNOWN — needs verification
- `team-governance` skill description: "Use when managing teams or governance titles. Trigger with /team-governance. Loaded by ai-maestro-plugin"

The MANAGER's persona instructions probably told it to "manage governance" → it picked team-governance. Even though the prompt explicitly says "Use the aimaestro-agent.sh CLI", the MANAGER did not load the skill that documents this CLI.

Additionally, `agent-management` skill is (per its name and prior CLAUDE.md notes) for the `aimaestro-agent.sh` CLI — but MANAGER role-plugin's persona may not declare it as a primary skill.

**Concrete fix proposal (multi-part, verified by hand-test before commit):**

1. **Audit `agent-management` skill description.** Open `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.5.7/skills/agent-management/SKILL.md` (or current version) and verify the `description:` field contains a strong trigger phrase like "Use when CREATING, deleting, or managing AGENTS via aimaestro-agent.sh CLI".

2. **MANAGER role-plugin persona update.** In `Emasoft/ai-maestro-assistant-manager-agent` repo, update `agents/ai-maestro-assistant-manager-agent-main-agent.md` to explicitly list:
   ```
   When asked to CREATE, DELETE, or RENAME an AGENT, IMMEDIATELY load the
   `agent-management` skill (NOT team-governance — that one is for TEAMS).
   The agent-management skill provides aimaestro-agent.sh CLI documentation.
   Do NOT research first; load the skill, run the CLI, report success.
   ```

3. **Add a fast-path skill resolver for unambiguous CLI verbs.** Files to modify (all in core plugin):
   - `Emasoft/ai-maestro-plugin` repo, file `skills/agent-management/SKILL.md`
   - Make the description start with "AUTHORITATIVE FOR: create-agent, delete-agent, rename-agent, list-agents. Triggered by any prompt mentioning aimaestro-agent.sh CLI or agent CRUD operations."

**Verification command (after fix):**
```bash
# Spawn a fresh MANAGER, send the SCEN-022 prompt, expect aimaestro-agent.sh
# invocation in the conversation log within 60s of prompt sent.
RUN_ID=$(date -u +%Y%m%dT%H%M%SZ)
# Use SCEN-022 setup, send prompt, then:
sleep 60
grep -c "aimaestro-agent.sh" ~/.claude/projects/-Users-USER-agents-scen022-manager/*.jsonl
# Expect: > 0
```

**Priority rationale:** P0 because this is the central success criterion. The
plugin abstraction principle (CLAUDE.md "Plugin Abstraction Principle")
requires that agents discover capabilities through skills, not direct API
calls. If skills don't trigger reliably from natural language, the entire
abstraction is broken — every MANAGER-driven scenario in the future
will fail the same way.

---

## P0-PROP-002: Investigate "stop_reason: null" + 108-message-turn premature termination

**Severity:** P0 (CRITICAL — symptom of context exhaustion or hook cancellation)

**Problem:**
The S004 turn ended with `stop_reason: null` (not "end_turn", not "tool_use", not "max_tokens", not "stop_sequence"). The conversation log shows:
- `messageCount: 108`
- `turn_duration: 156493ms` (2m36s)
- Last assistant message: `thinking` (empty thinking block)
- Final hook_cancelled: `ai-maestro-hook.cjs` after 5040ms

The combination of "empty thinking" + "stop_reason null" + "hook cancelled" suggests the turn was killed externally — either by Claude Code's safeguards (the Stop hook timeout cascade) or by a context-window soft limit.

**Hypothesis 1: Stop hook timeout cascaded into turn-kill.**
`ai-maestro-hook.cjs` is invoked on `Stop` event. If it runs >5s, Claude Code cancels it. This is normal. BUT — if the Stop hook ALSO writes state that the next turn depends on, cancelling it may corrupt subsequent turn state. The fact that the MANAGER session went idle and no follow-up turn fired is consistent with this.

**Hypothesis 2: Cache-creation tokens exhausted the 1M context window.**
The final assistant message had `cache_creation_input_tokens: 6988`, `cache_read_input_tokens: 109382`. After 108 messages × similar token counts, the context could have hit a soft cap that ends the turn without firing `end_turn`. Claude Code may not surface this as `max_tokens` because the stop happened in cache-creation, not generation.

**Hypothesis 3: The MANAGER's persona instructions caused infinite skill-loading recursion.**
The MANAGER read team-governance, then its REFERENCE.md, then started reading more references. Each read consumes 50KB+ tokens. Without a "stop researching, act" gate, the MANAGER can loop on reading until context is full.

**Concrete fix proposal:**

1. **Audit ai-maestro-hook.cjs Stop branch for synchronous I/O.**
   - File: `Emasoft/ai-maestro-plugin/scripts/ai-maestro-hook.cjs`
   - Add 3-second internal timeout, return early if dashboard is unreachable.
   - Move state writes to fire-and-forget (no `await fs.writeFile`).

2. **Add MANAGER persona "act don't research" guard.**
   - File: `Emasoft/ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md`
   - Add: "If user asks for a SPECIFIC action (create, delete, rename), execute it within 5 tool calls. Do NOT read more than ONE skill reference document. If you find yourself reading docs after 3 minutes, STOP and execute with current knowledge."

3. **Investigate stop_reason:null** in the Anthropic SDK / Claude Code source.
   - Reproduction: spawn fresh MANAGER, give "create agent" prompt, monitor jsonl in real time.
   - Look for the message where `stop_reason: null` first appears — see what tool the assistant was about to use.

**Verification command:**
After fix #2 (persona guard), the MANAGER's first 10 tool calls when given the SCEN-022 prompt should include exactly one `agent-management:Read` and one `Bash:aimaestro-agent.sh`.

**Priority rationale:** P0 because turns ending without `end_turn` is a fundamental reliability concern across ALL agent autonomy scenarios.

---

## P1-PROP-001: "Also delete agent folder" checkbox does not actually delete the folder

**Severity:** P1 (cleanup correctness — leaves orphan folders on disk after every test agent deletion)

**Problem (verified at S014b):**
During the standard Delete Agent dialog, the runner:
1. Checked "Also delete agent folder ~/agents/scen022-manager" (verified via React event simulation)
2. Typed `scen022-manager` in the confirmation field
3. Clicked Delete Forever
4. Provided sudo password

Result:
- Registry entry: GONE (verified GET /api/agents)
- Folder: STILL PRESENT at `~/agents/scen022-manager/` with `.claude/` + `.janitor/` subdirs

This means every scenario that creates a test agent leaves a host-disk artifact behind, even after a "clean" UI deletion. Over time the host accumulates dozens of empty `.claude/` shells in `~/agents/`.

**Root cause analysis (preliminary):**
- `services/element-management-service.ts:DeleteAgent` has G03-SAFETY guard requiring workdir under `~/agents/` for `alsoDeleteFolder=true`. Folder IS under `~/agents/`, guard should pass.
- Hypothesis A: The dashboard's Delete Agent component sends `alsoDeleteFolder: false` regardless of checkbox state.
- Hypothesis B: The API DOES honor the flag but `fs.rm` fails silently on macOS extended-attributes-flagged folders (`@` symbol in `ls -la` output).
- Hypothesis C: The `.janitor/` subdir contains a lock file that prevents removal.

**Concrete fix proposal:**

1. **Audit `components/agent-profile/DangerZone.tsx` (or similar):** verify the checkbox state is propagated to the DELETE call.
2. **Audit `app/api/agents/[id]/route.ts` DELETE handler:** verify `alsoDeleteFolder=true` is passed through to `DeleteAgent({ alsoDeleteFolder: true })`.
3. **Audit `services/element-management-service.ts` G09 (folder removal step):** ensure errors are LOGGED and SURFACED to the API response (not swallowed).
4. **macOS extended attribute strip:** before `fs.rm`, run `xattr -cr <path>` to clear quarantine/extended attrs.

**Verification command:**
```bash
# After fix, create+delete a test agent. Confirm folder gone:
curl -X POST .../api/agents -d '{"name":"test-deletefolder","title":"autonomous",...}'
# delete via UI with "Also delete folder" checked
ls -d ~/agents/test-deletefolder 2>&1 | grep -q "No such" && echo PASS || echo FAIL
```

**Priority rationale:** P1 because it's a hygiene/cleanup correctness issue. Over hundreds of scenario runs, this accumulates noise but doesn't break functionality.

---

## P1-PROP-002: Add "skill-discovered" telemetry to MANAGER turn logs

**Severity:** P1 (diagnostics — without this, P0-PROP-001 root cause is unfalsifiable)

**Problem:**
S004 failed because the MANAGER didn't load the right skill. But there is no easy way to see WHICH skills it considered, WHICH it loaded, and WHY it picked one over another. The conversation log only shows the file Read of the loaded skill — not the discovery decision.

**Concrete fix proposal:**
Add a `SkillLoad` telemetry event in `services/agent-local-config-service.ts` whenever a skill's description is matched against a user prompt. Format:
```jsonl
{"type":"telemetry","subtype":"skill_match","prompt":"...", "matched":[{"name":"team-governance","score":0.87,"reason":"contains 'governance'"}], "loaded":"team-governance"}
```

Stored in the agent's conversation jsonl alongside other system events. This lets debug-skill investigations like SCEN-022's autopsy resolve in seconds instead of guessing.

**Priority rationale:** P1 because it's prerequisite to closing P0-PROP-001 with confidence.

---

## P2-PROP-001: Add wizard advance button accessibility annotation

**Severity:** P2 (test-runner ergonomics)

**Problem (ISSUE-003):** Wizard Step 2 has TWO "Next" surfaces. The avatar pagination "Next →" (43x16) and the wizard advance arrow (icon-only, blue) collide in selectors. Test runners and accessibility tools can pick the wrong one.

**Concrete fix proposal:**
In `components/AgentCreationWizard.tsx`, add `aria-label="Continue to next step"` and `title="Continue"` on the wizard advance button. Add `aria-label="Next avatar page"` on the pagination button.

**Priority rationale:** P2 — affects only test runners and a11y users; humans use the visual context.

---

## P2-PROP-002: oh-my-hi Stop hook scans 758 transcripts on every turn

**Severity:** P2 (host-wide perf)

**Problem (ISSUE-002):** Every Stop event runs oh-my-hi's dashboard generator which iterates every `.jsonl` in `~/.claude/projects/`. With 758 files, the lightweight pass takes ~10s and skips 99.5%. This delays every turn end by 10s host-wide.

**Concrete fix proposal:**
- Cache last-scan mtime in `~/.aimaestro/oh-my-hi/scan-cache.json`
- Only re-parse files with mtime > last_scan_mtime
- Verify cache invalidation on plugin update.

**Priority rationale:** P2 — it's plugin-side perf, not blocking SCEN-022, but contributed to confusing slow-turn observation.

---

## P3-PROP-001: Stop-hook timeout cascade audit

**Severity:** P3 (defense-in-depth)

**Problem (ISSUE-001):** `ai-maestro-hook.cjs` Stop hook timed out at 5040ms. Claude Code's `hook_cancelled` mechanism then aborts it. Six other Stop hooks ran fine (<200ms each).

**Concrete fix proposal:**
- Add structured timing telemetry to ai-maestro-hook.cjs (which sub-step took how long).
- Reduce its work: state-clearing should be fire-and-forget HTTP POST with 1s timeout.
- If the dashboard is unreachable, the hook should noop, not block.

**Priority rationale:** P3 — Claude Code's cancellation mechanism prevents user-visible damage, but the cascade is messy in logs.

---

## P3-PROP-002: scen-prefix collision check in setup-SCEN-NNN.sh

**Severity:** P3 (defensive correctness)

**Problem (ISSUE-004):** Setup scripts assume the test agent name is unique. If a previous run left scen022-manager in registry (e.g., crashed mid-cleanup), the wizard create would fail. There's no programmatic pre-check.

**Concrete fix proposal:**
Add to `scenario-setup.sh`:
```bash
EXISTING=$(curl -s "${AIMAESTRO_API}/api/agents" -b /tmp/aim-session.cookies | jq -r '.agents[] | select(.name | startswith("scen'${NNN}'-")) | .name')
if [ -n "$EXISTING" ]; then
  echo "SETUP_FAIL pre-existing scen${NNN}-* agents: $EXISTING — cleanup left over from prior run, abort"
  exit 1
fi
```

**Priority rationale:** P3 — defensive; current convention works in practice.

---

## P3-PROP-003: SCEN-022 scenario authoring — explicit fallback path for MANAGER non-completion

**Severity:** P3 (scenario authoring)

**Problem:**
SCEN-022 phases 1-5 implicitly assume the MANAGER will complete S004. If it doesn't, the scenario file gives no guidance for the runner — should it abandon Phase 1 immediately, retry the prompt with more explicit instructions, or wait longer?

**Concrete fix proposal:**
Add to SCEN-022.scen.md after S004:
```markdown
### S004-FALLBACK: If MANAGER doesn't complete S004 within 60s
- **Action:** Capture screenshot, mark S004 as FAIL with reason "MANAGER autonomy failure — see report".
- **Goal:** Skip phases 1-5 and proceed directly to Phase 6 CLEANUP.
- **Verify:** scen022-autobot does NOT exist in /api/agents.
```

**Priority rationale:** P3 — affects only this scenario.

---

## Summary of priorities

| ID | Title | Priority | Effort |
|----|-------|----------|--------|
| P0-PROP-001 | Strengthen agent-management skill triggering | P0 | High |
| P0-PROP-002 | Investigate stop_reason:null + 108-msg termination | P0 | High |
| P1-PROP-001 | "Also delete agent folder" checkbox not deleting | P1 | Medium |
| P1-PROP-002 | Skill-discovered telemetry | P1 | Medium |
| P2-PROP-001 | Wizard advance button accessibility | P2 | Low |
| P2-PROP-002 | oh-my-hi scan cache | P2 | Medium |
| P3-PROP-001 | Stop-hook timeout cascade audit | P3 | Low |
| P3-PROP-002 | scen-prefix collision check | P3 | Low |
| P3-PROP-003 | SCEN-022 fallback step | P3 | Low |

The P0 proposals are entangled — fixing skill-discovery (P0-PROP-001) without
diagnostics (P1-PROP-002) is risky. Recommend: implement P1-PROP-002 first
to gain visibility, then iterate P0-PROP-001 with measurable feedback.
