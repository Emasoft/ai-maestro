# Proposed Improvements — SCEN-012 R17 Core Plugin Enforcement (2026-04-21T05:29:26Z)

**Based on report:** `reports/scenarios-runner/SCEN-012_20260421T052926Z.report.md`
**Scenario verdict:** PASS (after one P0 bug fix applied in-place on `feature/team-governance` @ c3d69829)

This run uncovered one P0 regression that was fixed in-place per Rule 4
FIX-AS-YOU-GO. The proposals below focus on the follow-up work that
should happen to prevent a recurrence: (1) scenario rewrite to match the
current architecture, (2) an assertive PG-gate to guarantee R17 at
CreateAgent time, (3) a CI-enforced lint/grep to kill the substring-match
pattern. Priority follows standard P0-P3 scale.

---

## PROP-P0-001: Add PG08 CreateAgent post-gate to assert R17.1 invariant

**Priority:** P0 — this is the only structural fix that makes BUG-001-class
regressions impossible to repeat silently.

**Problem:** Today's `CreateAgent` G11 relies on `InstallElement` returning
success + PG01 verification. Both signals were circumvented by the
substring bug (BUG-001). Even with the boundary-match fix applied, a future
regression in any adapter, the CLI, or the per-client emitter could again
leave `settings.local.json` without the core plugin while G11 reports success.
R17.1 is non-negotiable; CreateAgent should FAIL rather than emit an agent
that violates it.

**Root cause:** No post-creation gate that reads the FINAL state from disk
and refuses to return 201 unless the core plugin is actually enabled.

**Proposed fix:**

File: `services/element-management-service.ts` — inside `CreateAgent()`,
after G11 (and after G12 AMP init) and before the ledger emit, add a new
gate:

```ts
// ── G11b: R17.1 invariant assertion — refuse to return success if
//    the core plugin is missing or disabled. This is the LAST line of
//    defense against any sibling gate claiming success while leaving
//    settings.local.json empty (the SCEN-012 BUG-001 class of regression).
if (workDir) {
  const { detectClientType, getClientCapabilities } = await import('@/lib/client-capabilities')
  const clientType = detectClientType(program)
  const caps = getClientCapabilities(program)
  if (caps.plugins && clientType === 'claude') {
    const localSettingsPath = join(workDir, '.claude', 'settings.local.json')
    let coreEnabled = false
    try {
      const s = JSON.parse(readFileSync(localSettingsPath, 'utf-8'))
      const ep = (s.enabledPlugins || {}) as Record<string, boolean>
      const k = Object.keys(ep).find(key => {
        const at = key.indexOf('@')
        return (at >= 0 ? key.substring(0, at) : key) === 'ai-maestro-plugin'
      })
      coreEnabled = !!k && ep[k] !== false
    } catch {/* file missing or corrupt — treat as violation */}

    if (!coreEnabled) {
      ops.push(`G11b: R17.1 VIOLATED — ai-maestro-plugin not enabled in ${localSettingsPath}`)
      // Rollback: delete the registry entry we just created, kill the tmux session,
      // remove the workdir. Refuse to persist an R17-violating agent.
      try {
        const { execSync: exSync } = await import('child_process')
        exSync(`tmux kill-session -t ${agent.name}`, { stdio: 'ignore' })
      } catch { /* best effort */ }
      try { await deleteAgent(agent.id) } catch { /* best effort */ }
      result.success = false
      result.error = `R17.1 violated: ai-maestro-plugin not enabled in ${localSettingsPath} after G11. CreateAgent refuses to emit a non-compliant agent.`
      return result
    }
    ops.push(`G11b: R17.1 asserted — ai-maestro-plugin present and enabled`)
  }
}
```

For non-Claude clients (Codex, Gemini, OpenCode, Kiro), the equivalent
assertion goes through the adapter's `detectState()` (same pattern as the
existing PG01). Claude+unknown clients use the direct settings read above.

**Verification:** Delete the BUG-001 fix temporarily, run SCEN-012 Phase 1,
confirm CreateAgent returns 500 with the exact error message above instead
of silently producing a broken agent. Then restore the fix.

**Files touched:** `services/element-management-service.ts` (single gate add,
~30 LOC).

---

## PROP-P0-002: Grep-level lint rule — ban `k.includes('ai-maestro-plugin')`

**Priority:** P0 — without this, the same substring-match class is likely to
reappear in future code added around plugin logic.

**Problem:** The `.includes()` substring-match idiom is natural JS but
dangerous when scanning plugin keys, because `ai-maestro-plugin` is a
prefix of the marketplace name `ai-maestro-plugins`. Six sites in the
codebase were affected; a naïve code-reviewer would have accepted any of
them as "matches all marketplace variants of ai-maestro-plugin", missing
that it ALSO matches siblings like `ai-maestro-autonomous-agent`.

**Proposed fix:** Add a lint rule (custom ESLint rule OR a `pre-commit` grep)
that rejects any occurrence of the dangerous pattern.

File: `.claude/hooks/pre-commit-forbid-core-plugin-substring.sh`
(or equivalent in whatever hook framework the project uses):

```bash
#!/usr/bin/env bash
set -e
OFFENDING=$(git diff --cached --name-only --diff-filter=d | \
  xargs -I{} grep -lE "\.includes\(['\"]ai-maestro-plugin['\"]\)" {} 2>/dev/null || true)
if [[ -n "$OFFENDING" ]]; then
  echo "ERROR: detected dangerous \`k.includes('ai-maestro-plugin')\` pattern — see SCEN-012 BUG-001." >&2
  echo "Use boundary-aware matching instead:" >&2
  echo "  const at = k.indexOf('@'); const n = at >= 0 ? k.substring(0, at) : k; return n === 'ai-maestro-plugin';" >&2
  echo "Offending files:" >&2
  printf "  %s\n" $OFFENDING >&2
  exit 1
fi
```

Also works as a GitHub Actions step. Optional: extend to cover the broader
class of `k.includes(name)` in any file under `services/` where `name` is
known to be a plugin-identity variable.

**Verification:** Introduce the old pattern in a test file, confirm the
hook rejects the commit. Remove the test file. Verify regular commits
still pass.

**Files touched:** new hook + CI workflow (~20 LOC each).

---

## PROP-P1-001: Rewrite SCEN-012 Phase 4 and Phase 6 for hibernate+wake verification

**Priority:** P1 — the scenario file itself carries stale expectations.

**Problem:** SCEN-012 S023/S024/S027/S028 still expect `[Startup] R17:` log
lines and the `corePluginMissing` flag to be set by a startup audit. That
audit was explicitly removed months ago (server.mjs:1434-1438 comment:
"R17 compliance is enforced exclusively by the AIO Change* pipelines. No
startup audit, no periodic loop."). Every run of this scenario has to
adapt those four steps into hibernate+wake equivalents. The adaptation
is preserved in MEMORY.md but the scenario file is authoritative.

**Proposed fix:** Edit `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md`
to rewrite S023-S024 as hibernate+wake (simulating the user actually
un-trusting then resuming their agent) and S027-S028 likewise, with
explicit verification of the `[Wake] R17: ... installing before wake` and
`[Wake] R17: ai-maestro-plugin installed` log lines. Remove the
`corePluginMissing=true` expectation entirely — the flag is now only
set by `InstallElement` PG02 after a failed install, not by a background
audit.

**Why not P0:** The scenario still tests the RIGHT thing (R17 enforcement);
the test runner just adapts in-flight. Low churn, but keeping the scenario
file accurate is important for first-time readers.

**Verification:** Re-run SCEN-012 against the rewritten file, confirm the
adapted steps become PASS directly (no adaptation noted in the report).

**Files touched:** `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md`.

---

## PROP-P1-002: Unified test for every predefined role-plugin × title combo

**Priority:** P1 — prevents a BUG-001 recurrence in any single role-plugin path.

**Problem:** BUG-001 was exposed only because SCEN-012 specifically creates
an AUTONOMOUS agent and reads `settings.local.json`. If the same class of
bug existed only for MEMBER or ARCHITECT or INTEGRATOR, SCEN-012 wouldn't
catch it. The other SCEN-NNN files don't all explicitly assert that
`ai-maestro-plugin` is enabled post-creation — they each test something
else.

**Proposed fix:** Create a small integration test (not a UI scenario — a
unit-ish test spawned via `yarn test`) that for each of the 8 predefined
role-plugins and each of the 5 supported clients (claude, codex, gemini,
opencode, kiro), invokes `CreateAgent` through the public service entry
point and asserts (a) the agent exists in the registry, (b) its workdir
contains the correct per-client plugin file(s), (c) for plugin-supporting
clients, `ai-maestro-plugin` is enabled in the appropriate config file.

Suggested location: `tests/element-mgmt/create-agent-r17.test.ts`.

**Rollback safety:** Since this is backend-only (no tmux, no real CLI),
the test runs in <5s and can be gated by an env flag. It complements the
manual UI scenarios without replacing them.

**Verification:** Run it against the pre-fix commit (should fail for
AUTONOMOUS + claude) and the post-fix commit (should pass for all 40
combinations).

**Files touched:** new test file (~200 LOC) + optional entry in `vitest.config.ts`.

---

## PROP-P2-001: Clearer error surface when G11 fails in CreateAgent

**Priority:** P2 — improves developer experience.

**Problem:** When G11 fails (core plugin install returned !success), the
existing code logs `G11: WARN — ${installResult.error || 'core plugin install failed'}`
as an op entry but the CreateAgent return value is still `success: true`.
This is a "we tried, we failed, we still finished" pattern that makes
BUG-001-class regressions very hard to notice — the POST `/api/agents`
call returns 201 and the UI celebrates, yet the agent is R17-violating.

**Proposed fix:** If G11 WARN, set `result.warnings` array and surface them
on the API response (new optional field on `AgentCreateResponse`). The UI
should render a yellow "core plugin install failed — agent may be non-functional"
banner. This is orthogonal to PROP-P0-001 (which would prevent the agent
from existing at all) and acts as a belt-and-braces if that gate is ever
bypassed.

**Files touched:** `types/agent.ts`, `services/element-management-service.ts`,
`components/AgentCreationWizard.tsx`.

---

## PROP-P2-002: Merge `installPluginLocally` and `InstallElement` into a single canonical entry

**Priority:** P2 — reduce drift surface.

**Problem:** The code has TWO distinct code paths that write to
`settings.local.json`:
- `installPluginLocally(name, agentDir, marketplace)` (line ~1074) — used
  by ChangeTitle and a few other sites
- `InstallElement({ name, marketplace, action, scope, agentDir })` (line 244) —
  the newer AIO path, used by G11 CreateAgent

The two paths have overlapping but non-identical verification logic. The
older `installPluginLocally` does a `withSettingsLock` direct write for
non-predefined marketplaces, and shells to `claude plugin install` for the 8
predefined role-plugins. InstallElement shells to the CLI in ALL cases.
This divergence is what let BUG-001 slip in: the two paths update state
differently and had subtly different verification rules.

**Proposed fix:** Deprecate `installPluginLocally` — all callers should go
through `InstallElement`. Add a JSDoc `@deprecated` tag on
`installPluginLocally` with a reference to InstallElement. Over the next
sprint, migrate each call site. This is a larger refactor; filed as P2.

**Files touched:** many (audit `grep -n installPluginLocally services/`).

---

## PROP-P3-001: Document the marketplace-name-as-substring pitfall in CLAUDE.md

**Priority:** P3 — nice-to-have education.

**Problem:** The "marketplace name is a prefix of the core plugin name" hazard
is subtle enough that the Fix-As-You-Go investigation took ~15 minutes to
isolate despite a very clear symptom. A contributor adding NEW R17 code next
month will almost certainly re-encounter it.

**Proposed fix:** Add a short paragraph under CLAUDE.md's "Plugin Architecture"
section:

> **Pitfall — never match plugin keys with `includes('ai-maestro-plugin')`.**
> The marketplace name is `ai-maestro-plugins` (with trailing `s`), so ANY
> role-plugin key at that marketplace is a substring-match false-positive
> for the core plugin. Always split on `@` and compare the plugin segment
> with `===`. See SCEN-012 BUG-001 (2026-04-21) for the 6-site regression
> this caused.

**Files touched:** `CLAUDE.md` (single paragraph, ~6 lines).

---

## PROP-P3-002: Cookie lifetime across pm2 restart

**Priority:** P3 — dev-workflow QoL.

**Problem:** Every `pm2 restart ai-maestro` invalidates the scenario
runner's `aim_session` cookie, forcing a re-login. For SCEN-012 this added
~3 re-login cycles to the run.

**Proposed fix:** Persist session cookies to disk (Redis / SQLite) or use
signed JWTs that don't require server-side state. Should only affect the
auth layer. Low priority because it only affects dev workflow and scenario
runs, not production.

**Files touched:** `lib/agent-auth.ts`, optional new Redis/SQLite dep.

---

## Summary

| ID | Priority | Title | Files | Est. effort |
|---|---|---|---|---|
| PROP-P0-001 | P0 | Add CreateAgent G11b R17.1 invariant gate | 1 | 1 hour |
| PROP-P0-002 | P0 | Grep-level lint ban of `k.includes('ai-maestro-plugin')` | 2 | 30 min |
| PROP-P1-001 | P1 | Rewrite SCEN-012 Phase 4/6 to hibernate+wake | 1 | 30 min |
| PROP-P1-002 | P1 | Unit-ish test for every role-plugin × client combo | 2 | 2 hours |
| PROP-P2-001 | P2 | Surface G11 warnings on CreateAgent response | 3 | 1 hour |
| PROP-P2-002 | P2 | Merge installPluginLocally into InstallElement | many | 4 hours |
| PROP-P3-001 | P3 | Document marketplace-substring pitfall in CLAUDE.md | 1 | 10 min |
| PROP-P3-002 | P3 | Persist session cookie across pm2 restart | 2 | 1 hour |

**Implementation order:** apply P0-001 and P0-002 next. P1 items after
user approval. P2/P3 can wait for the next sprint cadence.
