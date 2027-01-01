# SCEN-016 — 11th-HOUR Proposed Improvements

**Based on report:** `reports/scenarios-runner/SCEN-016_2026-06-23T13-18-05Z.report.md`
**Run ID:** 20260623T124829Z
**App build:** v0.35.54
**Branch:** governance-rules @ f7e9de26
**Verdict:** PASS (1 P0 app bug found + fixed + verified end-to-end)

---

## Context

SCEN-016 exercises the R18 ChangeClient pipeline (Claude → Codex) entirely through the UI.
The run uncovered a **P0 security-feature integration bug** (BUG-001) where SUDO-01/R32
op-bound sudo tokens permanently 403'd the `PATCH /api/agents/[id]` dispatcher route — making
ChangeClient, ChangeTitle-via-dispatcher, ChangeName, ChangeFolder, ChangeCLIArgs, ChangeAvatar
and every other Change* PATCH on that route **unreachable through the UI**. This was fixed in
place (Rule 4) and verified: the full R18 conversion ran cleanly afterward
(`11 gates, 2 plugins converted`), and all R18 sub-rules held including the previously-broken
Codex `rolePlugin` resolution.

The proposals below are categorized P0-P3.

---

## P0 — Critical

### P0-001 — Add a regression test for op-bound sudo on the dispatcher PATCH route (the BUG-001 guard)

**Problem.** BUG-001 (fixed this run) silently broke EVERY Change* operation reachable via
`PATCH /api/agents/[id]` once op-binding (SUDO-01/R32) shipped, because the route's sudo
guard used a "logical tag" path (`/api/agents/[id]/title`) that did not equal the real
request URL (`/api/agents/[id]`). It went undetected because:
- Unbound sudo tokens (the older default) skip the op-check, so existing tests passed.
- No test exercised the op-bound mint→verify round-trip against THIS route.

**Root cause analysis.** Op-binding's load-bearing invariant is
`mint-time-normalized-template === verify-time-checked-template`. The dispatcher route
violated it by passing a different template than the URL the client derives. The two halves
(`sudoFetch.deriveOperation` from the literal URL; the route's hardcoded `/title` tag) were
authored in different PRs and never tested together.

**Concrete fix (test).** Add `tests/services/sudo-op-binding.test.ts` (or extend an existing
sudo test) asserting, for every strict route that a client reaches with `sudoFetch`:
```
const literalPath = '/api/agents/abc123'           // what the browser sends
const minted = mintSudoToken-for-operation(method='PATCH', path=literalPath)
const guardTemplate = '/api/agents/[id]'           // what the route passes requireSudoToken
// 1. matchedEntryKey('PATCH', literalPath) must resolve to a registry entry
//    whose stripped template === guardTemplate
// 2. requireSudoToken consuming `minted` against guardTemplate must NOT 403 with
//    sudo_operation_mismatch
expect(consume(minted, 'PATCH', guardTemplate)).toBeNull()  // null = allowed
```
Parametrize over the actual (method, guardTemplate) pairs used in
`app/api/agents/[id]/route.ts`, `.../session/route.ts`, `.../transfer/route.ts`,
`app/api/teams/[id]/route.ts`, etc.

**Verification command.** `yarn test tests/services/sudo-op-binding.test.ts`

**Priority rationale.** This bug made a flagship feature (cross-client conversion) 100%
unreachable via the UI; only a runtime scenario caught it. A unit test makes the invariant
machine-checked so the next "logical tag" reuse fails CI instead of silently bricking the UI.

---

### P0-002 — Lint/guard: a route's `requireSudoToken(method, template)` MUST match a registry strict entry whose regex accepts the route's own URL

**Problem.** The bug class is "the path template passed to `requireSudoToken` does not
correspond to a strict-registry entry that matches the route's own request URL." There is
currently nothing that detects a template that is registered-but-unreachable (the `/title`
tag was strict in the registry, but no request URL ever matches it because there is no
`/api/agents/[id]/title` route).

**Root cause analysis.** Two truths must hold for op-binding to work, and neither is enforced:
1. The template a route passes to `requireSudoToken` must BE a strict registry entry
   (otherwise `requiresSudo` returns false and the guard no-ops — a silent auth hole).
2. That template's regex must match the route's OWN request URL pattern (otherwise the
   client's op-derived path can never normalize to it — the BUG-001 dead-end).

**Concrete fix.** A build-time/test-time scanner that:
- greps every `requireSudoToken(request, '<METHOD>', '<template>')` call site and the file's
  route path (from the `app/api/.../route.ts` directory structure),
- asserts `<METHOD>_<template>` exists in security-registry.json with level `strict`,
- asserts the route's own directory-derived URL template === `<template>` (or that the
  template's compiled regex matches a representative literal of the route's URL).
Emit a failing test for any mismatch. This would have caught BUG-001 at the moment the
op-binding feature shipped.

**Verification command.** `yarn test tests/security/sudo-template-coverage.test.ts`

**Priority rationale.** Same blast radius as P0-001 but broader — it guards the whole class
of "logical-tag sudo template" mistakes across ALL strict routes, not just the one this
scenario happened to exercise.

---

## P1 — High

### P1-001 — Surface the `sudo_operation_mismatch` (and `sudo_subject_mismatch`) errors inline in the sudo modal

**Problem.** When BUG-001 was live, the user experience was: enter password → modal closes →
the Program dropdown silently snaps back to "Claude Code" with NO visible explanation. The
`sudo_operation_mismatch` / `sudo_subject_mismatch` reasons live only in the server `devHint`
and console.error — invisible to the user, who would re-enter the password forever.

**Root cause analysis.** `lib/sudo-fetch.ts` returns the (failed) retry Response to the
caller; `handleProgramChange` (AgentProfilePanel.tsx:343-349) only `console.error`s it. The
SudoContext modal already closes on a successful MINT (200) even though the subsequent
op-bound PATCH retry is what fails — so the modal can't show the failure.

**Concrete fix.** When `sudoFetch`'s retry returns a 403 whose body `error` is
`sudo_operation_mismatch` or `sudo_subject_mismatch`, re-open the sudo modal (or a toast)
with the user-facing `message` ("That confirmation was for a different action…"). This needs
`sudoFetch` to signal the caller (e.g. throw a typed `SudoRetryRejected` with the parsed body)
so the UI can react, rather than returning an opaque Response the caller must re-parse.

**Verification command.** Manual: force a mismatch (or unit-test the `sudoFetch` rejection
path) and confirm the modal/toast shows the message.

**Priority rationale.** A silent permanent failure with no user-visible cause is the
worst-possible UX for a security gate. Even with BUG-001 fixed, ANY future op-binding edge
case (expired token, subject change, a new logical-tag slip) would reproduce the silent
dead-end. The error surface is the safety net.

### P1-002 — `scanCodexDirectory` rolePlugin resolution: lock in the now-working path with a test

**Problem.** Two prior SCEN-016 runs (2026-04-21, 2026-04-30) reported `GET /local-config`
returning `rolePlugin: null` for a Codex agent after ChangeClient, even though the plugins
array was correct — making the UI Role section show "No role plugin". THIS run shows it
resolves correctly (`rolePlugin: ai-maestro-autonomous-agent`), i.e. it was fixed in the
interim. But there is no regression guard.

**Root cause analysis (historical).** `scanClaudeDirectory`'s quad-match role-plugin
resolution was Claude-only; the Codex scanner added later didn't distinguish role plugins.
The fix (per prior-run memory, commit f2ec509d) added the Claude plugin cache + `.abstract/`
IR hub as resolution candidates for Codex.

**Concrete fix.** Add a unit/integration test: create an AUTONOMOUS Codex agent fixture
(`.codex/installed-plugins/{ai-maestro-plugin,ai-maestro-autonomous-agent}.json` +
`.abstract/` IR), call `scanAgentLocalConfig`, assert
`rolePlugin.name === 'ai-maestro-autonomous-agent'`.

**Verification command.** `yarn test tests/services/agent-local-config.codex-roleplugin.test.ts`

**Priority rationale.** This bug has REGRESSED at least once across runs (it was P0 in the
2026-04-30 run, fixed, then this run confirms it works). A test stops the regress cycle.

---

## P2 — Medium

### P2-001 — Reconcile version.json (0.27.3) with the running build (v0.35.54)

**Problem.** `version.json` / package.json report 0.27.3; the UI footer shows v0.35.54.
Whichever is stale, `bump-version.sh` (the documented single source of truth) was bypassed.

**Concrete fix.** Run `./scripts/bump-version.sh <correct-version>` to re-sync all references,
or investigate why the footer and version.json diverge (the footer may read a different source
like a build-time env var or a second version file). Decide the canonical source and make the
two agree.

**Verification command.** `grep -r "0\.27\.3\|0\.35\.54" version.json package.json` + UI footer check.

**Priority rationale.** Diagnostics and bug reports cite "what version is this?"; a 8-minor
divergence undermines every report.

### P2-002 — Cemetery TTL / periodic purge (19 stale cross-run archives)

**Problem.** The cemetery holds 19 archives, all from prior scenario/dev runs, none current.
They clutter the Cemetery UI and could mask a genuine leak (a real deletion that SHOULD have
archived but didn't would be lost in the noise).

**Concrete fix.** Add a configurable cemetery TTL (e.g. purge archives older than N days) run
by the same startup/maintenance pass, OR a "Purge all older than X" UI action. Keep it
opt-in/configurable since the cemetery is a recovery safety net.

**Verification command.** Inspect `GET /api/agents/cemetery` count before/after the TTL pass.

**Priority rationale.** Hygiene; not urgent but improves cemetery signal-to-noise for every
future deletion-related scenario.

### P2-003 — `aim_login` helper should verify with an authenticated probe, not `hasSidebar`

**Problem.** After a server restart, `aim_login` reported "already_logged_in" because the SPA
still rendered the cached sidebar, but API calls 401'd. A `page.goto` reload was needed to
surface the real (logged-out) state. The helper trusts a stale DOM artifact.

**Concrete fix.** In `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh::aim_login`,
after the `hasSidebar && !hasLoginForm` check, do a cheap authenticated probe
(`fetch('/api/auth/session')` or `GET /api/agents` and check status !== 401) before declaring
`already_logged_in: true`. If the probe 401s, force a reload + re-login.

**Verification command.** Restart the server mid-session, call `aim_login`, confirm it
re-authenticates rather than falsely claiming already-logged-in.

**Priority rationale.** This cost time during the fix cycle (the 401-after-restart was
initially mistaken for the agent being deleted). A robust login probe prevents that confusion
in every scenario that restarts the server (which is every Rule-4 fix cycle).

---

## P3 — Low / Nice-to-have

### P3-001 — Implement the S023 abort-before-uninstall unit test (the deferred negative test)

**Problem.** S023 (verify ChangeClient aborts BEFORE any uninstall when the plugin source is
missing — R18.4 no-partial-state) is correctly deferred (not UI-reachable; would require
hiding a plugin from disk, a Rule 6 violation). But the test still doesn't exist.

**Concrete fix.** Write `tests/services/element-management-service.ChangeClient.test.ts`:
mock `scanAgentLocalConfig` to return a plugin whose source `resolveConversionSource` cannot
resolve, call `ChangeClient`, assert it returns an error BEFORE any uninstall side-effect (no
`.claude/settings.local.json` mutation, no folder writes). This is the proper home for the
R18.4 abort assertion that the UI scenario can't cover.

**Verification command.** `yarn test tests/services/element-management-service.ChangeClient.test.ts`

**Priority rationale.** Closes the one genuinely-unverified R18 sub-rule (R18.4 abort path).
Low priority because the happy-path R18.4 ("old plugin removed, new installed, no partial
state") was verified this run; only the failure-injection branch is untested.

### P3-002 — Rewrite SCEN-016 S014 to the current Config-tab `<select>` UI

**Problem.** S014's spec text (and its embedded "authoring fix applied via Rule 4" note)
describes the Program field as an Overview-tab WORK CONFIGURATION EditableField. The UI has
since moved it to a Config-tab native `<select>` (`ClientSection.tsx`). The spec is now
doubly-stale (it documents a prior relocation that has itself been reverted).

**Concrete fix.** Update S014 to: "Click Config tab. Locate the Program `<select>`
(id `agent-program-select`, current value 'claude'). The selector lives in the Config tab's
ClientSection, NOT the Overview WORK CONFIGURATION section." Update S016 to: "select 'codex'
→ confirm the 'Change AI Client?' dialog (Cancel/Convert) → click Convert → fill sudo modal."

**Verification command.** Re-read SCEN-016 against the current `ClientSection.tsx`.

**Priority rationale.** Keeps the scenario self-consistent; the runner adapted correctly this
time but a future runner shouldn't have to re-discover the control location.

### P3-003 — Optimize ChangeClient: skip re-emission when the target IR is already current

**Problem.** This run reused a pre-existing Codex emission (the `.abstract/` IR and
`codex-core-marketplace` dir existed from a prior build at 13:59), yet the log shows
`emitForClient: overwriting ...` for both plugins — i.e. it re-emitted even though the IR was
unchanged. For a 62-file emission × N plugins, this is avoidable filesystem churn.

**Concrete fix.** In `convertAndStorePlugin`/`emitForClient`, hash the source plugin (or the
IR) and short-circuit the emission if the target marketplace dir already reflects the same
hash. R18.3d already prefers existing emissions; extend it to also SKIP re-emit when the
existing emission is provably current.

**Verification command.** Run ChangeClient twice claude→codex→claude→codex; assert the second
codex conversion logs "reused existing emission (IR unchanged)" instead of "overwriting".

**Priority rationale.** Pure performance; correctness is unaffected (overwriting with
identical content is safe). Worth it only if cross-client conversion becomes hot-path.

---

## Summary of proposals

| ID | Pri | Title | Type |
|----|-----|-------|------|
| P0-001 | P0 | Regression test for op-bound sudo on dispatcher PATCH | Test |
| P0-002 | P0 | Lint/guard: sudo template must match a reachable strict registry entry | Test/Infra |
| P1-001 | P1 | Surface sudo_operation_mismatch inline in the modal | UI/Bug |
| P1-002 | P1 | Lock in scanCodexDirectory rolePlugin resolution with a test | Test |
| P2-001 | P2 | Reconcile version.json vs running build | Infra |
| P2-002 | P2 | Cemetery TTL / periodic purge | API/Hygiene |
| P2-003 | P2 | aim_login verify via authenticated probe | Test infra |
| P3-001 | P3 | Implement S023 abort-before-uninstall unit test | Test |
| P3-002 | P3 | Rewrite SCEN-016 S014 to Config-tab select | Authoring |
| P3-003 | P3 | Skip ChangeClient re-emission when IR unchanged | Perf |

**Headline:** the P0 BUG-001 fix (already landed in place this run) is the primary product.
The P0 test proposals (P0-001, P0-002) exist to prevent the same class of op-binding template
mismatch from ever silently bricking a strict route again.
