# SCEN-020 — 11th-HOUR Proposed Improvements

**Based on report:** `reports/scenarios-runner/SCEN-020_20260625T153541Z.report.md`
**Scenario:** SCEN-020 — Core plugins are unchangeable (R17 + title-locked role-plugins)
**Run:** 2026-06-25T15:35:41Z · verdict PASS (17/17) · 0 app bugs · calibration probe
**App version:** v0.35.54 (footer); `version.json` stale at 0.27.3

The scenario itself is healthy: R17 core-plugin lockdown and title-locked role-plugin
behavior both work as designed. The value of this run is in the seams it exposed —
two scenario authoring drifts, one app data-hygiene gap, one test-infra reliability
bug, and a few smaller observations. Proposals are ordered P0→P3.

---

## P1 — BUG-004: `aim_delete_agent` helper returns false-positive success

**Problem.** `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh::aim_delete_agent`
returned `{"ok":true,"deleted":"scen020-autonomous-test"}` on S014 while the agent was
NOT deleted at all (registry entry present, folder present, tmux session alive). The
helper had internally emitted the true signal `{"ok":false,"reason":"no sudo modal
visible"}` plus a JS error (`user-script.js:43:32`) immediately before printing the
bogus success line. A runner trusting the helper would report cleanup success and leak
the test agent — silently defeating Rule 1 (CLEAN-AFTER-YOURSELF) and Rule 2 (0-IMPACT).

**Root cause.** The helper's success path is not gated on a post-condition. It runs a
multi-stage UI sequence (open Advanced → expand Danger Zone → fill dialog → sudo) where
any stage can fail, but the final `console.log({ok:true})` fires regardless of whether
the delete actually committed. The intermediate sudo-modal-not-found result is printed
but then overridden by the function's terminal success line.

**Concrete fix.** In `aim-helpers.sh`, after the delete sequence, add a verification
read before returning success:
```bash
# at the end of aim_delete_agent, BEFORE echoing ok:true —
# verify the agent vanished from the sidebar (UI-side) AND is not in the active list
gone=$(dev-browser --browser "${AIM_BROWSER}" --headless --timeout 20 <<EOF2
const page = await browser.getPage("dashboard");
const present = await page.evaluate((n) => document.body.innerText.includes(n), "${agent_name}");
console.log(JSON.stringify({ stillPresent: present }));
EOF2
)
# parse stillPresent; if true -> echo {"ok":false,"reason":"agent still present after delete"} and return 1
```
Also: stop overriding the internal `no sudo modal visible` failure — propagate it as the
function's exit signal (return non-zero) instead of falling through to the success line.

**Verification.** Re-run S014 against a freshly-created throwaway agent; the helper must
return `ok:false` when the delete UI flow is interrupted, and `ok:true` only after the
registry entry + folder + tmux session are confirmed gone.

**Priority rationale.** P1, not P0: the runner caught it (the report drove the delete
manually and verified), so no leak occurred this run. But every future scenario cleanup
relies on this helper; an unverified success is a latent 0-IMPACT violation across the
whole suite. Fix before the next batch.

---

## P1 — PROP-001: Scenario S012 must account for MAINTAINER's mandatory GitHub-repo field

**Problem.** S012 says only "Pick MAINTAINER ... ChangeTitle Gate 15 ... swaps the
plugin." In v0.35.54, selecting MAINTAINER reveals a **mandatory** "GitHub Repository
(owner/repo)" input ("One MAINTAINER per repository per host (R19.3)"). The dialog's
Confirm button stays **disabled** until a repo is filled. A runner following S012
verbatim would STUCK at "Confirm disabled" with no idea why.

**Root cause.** The scenario predates the R19.3 per-repo-MAINTAINER constraint being
surfaced as a required field in the Title Assignment Dialog. The app behavior is correct;
the scenario is out of date.

**Concrete fix.** Edit `tests/scenarios/SCEN-020_core-plugins-unchangeable.scen.md` S012
Action to add: *"When MAINTAINER is selected, a 'GitHub Repository' field appears (R19.3,
one MAINTAINER per repo per host). Fill it with a test value `Emasoft/scen020-test-repo`
— Confirm stays disabled until this is provided. Then click Confirm and handle the sudo
modal."* Add `githubRepo` to `data_produced` and note it is cleared at delete.

**Verification.** A fresh runner following the revised S012 reaches the sudo modal without
getting stuck.

**Priority rationale.** P1: this gap would convert a healthy PASS scenario into a STUCK
for any runner without prior knowledge of the MAINTAINER repo requirement. It is the single
most likely reason a future SCEN-020 run fails.

---

## P2 — BUG-005: `ChangeTitle` leaves a stale `githubRepo` on the registry record when leaving MAINTAINER

**Problem.** After AUTONOMOUS→MAINTAINER (repo `Emasoft/scen020-test-repo`)→AUTONOMOUS,
the agent's registry record still carried `githubRepo: Emasoft/scen020-test-repo` while
its title was `autonomous`. An AUTONOMOUS agent has no maintainer-repo binding.

**Root cause.** ChangeTitle sets `githubRepo` when transitioning INTO MAINTAINER but
never clears it when transitioning OUT. The field is title-scoped state that isn't
lifecycle-managed across the full title matrix.

**Concrete fix.** In `services/element-management-service.ts::ChangeTitle`, add to the
registry-write gate: when `desired.title !== 'maintainer'`, delete `agent.githubRepo`
(set to `undefined`/omit) before persisting. Add a one-line comment explaining R19.3's
per-repo uniqueness depends on stale repos being cleared so a later MAINTAINER assignment
of the same repo doesn't hit a phantom "repo already claimed" conflict.

**Verification.** Unit test: assign MAINTAINER with repo X, then assign AUTONOMOUS;
assert the registry record has no `githubRepo`. Re-assign MAINTAINER with repo X on a
DIFFERENT agent; assert no R19.3 conflict from the stale binding.

**Priority rationale.** P2: harmless in this run (agent was deleted), but a stale
`githubRepo` could (a) confuse the UI/Overview for an AUTONOMOUS agent and (b) trigger a
false R19.3 "one MAINTAINER per repo" rejection on a later legitimate MAINTAINER
assignment of the same repo. Real-world correctness, low blast radius.

---

## P2 — PROP-002: Update S009/S010 to the current "Role section + Change button" UI

**Problem.** S009/S010 describe a per-row green "role" badge inside the Plugins list as
the title-lock evidence. v0.35.54 does NOT render the role-plugin in the Plugins list at
all — it lives in a separate dedicated "Role"/"ROLE PLUGIN" section whose only control is
a "Change" button (no uninstall/trash). The test PASSES on intent, but the step wording
points the runner at UI that no longer exists.

**Root cause.** UI evolved (role-plugin extracted into its own Config section with a
"Change" affordance + `required` badge + "N options" picker) after the scenario was
written.

**Concrete fix.** Edit S009/S010 in the scenario file:
- S009 Goal/Verify: "The role-plugin appears in a dedicated 'Role' / 'ROLE PLUGIN'
  section (not the Plugins list), with a `required` badge and an 'N options' picker."
- S010 Goal/Verify: "The Role section exposes only a 'Change' button (no Trash/Uninstall
  icon) — removal goes via ChangeTitle Gate 15, never direct uninstall."

**Verification.** A fresh runner inspects the Role section and finds the "Change" button
+ zero uninstall affordance, matching the revised steps.

**Priority rationale.** P2: the test still passes by intent-mapping, but the stale wording
costs every future runner extra discovery work (this run spent ~4 turns re-discovering the
Role-section layout).

---

## P2 — PROP-003: Cross-run cemetery + tmux residue accumulates; add a batch-level sweep

**Problem.** Two stale `scen020-member-test-export-*.zip` cemetery archives (2026-04-14,
2026-04-15) sit in `~/.aimaestro/cemetery/` from an OLD version of this scenario. Two
orphan tmux sessions (`scen017-ui-test`, `scen024-mgr-01` from 2026-06-23) also linger.
None are this run's artifacts; a per-scenario runner cannot clean them (Rule 6 forbids
`tmux kill-session`; a different agent name puts them out of 0-IMPACT scope).

**Root cause.** Residue from prior runs that crashed or used now-renamed agents. Per-run
0-IMPACT only restores the run's own footprint; nothing sweeps cross-run cruft.

**Concrete fix.** Add a `tests/scenarios/scripts/sweep-residue.sh` invoked at master
setup (Rule 13), not per-scenario:
- Purge `~/.aimaestro/cemetery/scen*-export-*.zip` older than 30 days (UI-equivalent
  Purge, or filesystem since these are pure test artifacts).
- Kill `scen-`/`scen<N>-`/`cos-scen-` tmux sessions with NO matching active registry
  entry (the hook whitelist already permits these prefixes).
- Log what it swept to `tests/scenarios/state/residue-sweep.log`.

**Verification.** Run the sweep against the current dirty state; confirm the 2 stale
scen020 archives + 2 orphan tmux sessions are removed and no active agent is affected.

**Priority rationale.** P2: cosmetic now, but residue grows every batch and eventually
confuses 0-IMPACT baselines and clutters the UI. A master-level sweep keeps the harness
clean without violating per-scenario Rule 6.

---

## P3 — BUG-006: On-disk cemetery archives don't surface in the Cemetery UI

**Problem.** `~/.aimaestro/cemetery/` contains two valid `scen020-member-test-export-*.zip`
files, yet the Settings → Cemetery UI listed ZERO scen020 entries (`hasScen020Entry:false`).
Either the API that backs the Cemetery tab filters them out or doesn't enumerate them.

**Root cause.** Unknown — candidates: a date-window filter on the cemetery list endpoint,
a validity/schema check that rejects older archive formats, or a name-pattern filter.
(`GET /api/agents/cemetery` returns `{archives:[...]}` per prior-run memory; needs a
read-only probe to confirm whether these files appear in the API response.)

**Concrete fix.** Investigate `app/api/agents/cemetery/route.ts` (and the service it
calls) for any filtering of on-disk `*-export-*.zip` files. If old archives are silently
dropped, surface them (possibly flagged "legacy format") so the user can Purge them via
the UI rather than needing filesystem access.

**Verification.** With the 2 stale archives on disk, the Cemetery UI lists them; clicking
Purge removes them.

**Priority rationale.** P3: low impact (these are stale test artifacts), but a cemetery
that doesn't show all archived agents is a correctness gap — a user could believe a deleted
agent has no backup when one exists on disk, or be unable to Purge stale archives via the UI.

---

## P3 — PROP-004: Surface a "core" tooltip explaining why the core plugin has no uninstall

**Problem.** The core `ai-maestro-plugin` row shows only a "core" badge and no uninstall
control. A new user may not understand WHY they cannot remove it (R17). The badge is
silent.

**Root cause.** UI communicates the lockdown by absence (no button) rather than by
explanation.

**Concrete fix.** Add a `title`/tooltip to the "core" badge span in the Config Plugins
list: "Core AI Maestro plugin — required for governance and messaging. Cannot be
uninstalled (R17)." One-line, no layout change.

**Verification.** Hover the "core" badge; tooltip appears with the R17 rationale.

**Priority rationale.** P3: pure UX polish. The lockdown works; this just makes it
self-explanatory. Cheap, low-risk, improves first-run comprehension.

---

## Summary table

| ID | Type | Priority | One-line |
|----|------|----------|----------|
| BUG-004 | test-infra | P1 | `aim_delete_agent` returns false-positive ok:true — gate on post-condition |
| PROP-001 | scenario authoring | P1 | S012 must fill MAINTAINER's mandatory GitHub-repo field (R19.3) |
| BUG-005 | app data-hygiene | P2 | ChangeTitle leaves stale `githubRepo` when leaving MAINTAINER |
| PROP-002 | scenario authoring | P2 | S009/S010 stale — update to "Role section + Change button" UI |
| PROP-003 | harness hygiene | P2 | Master-level sweep for cross-run cemetery + tmux residue |
| BUG-006 | app (cemetery UI) | P3 | On-disk cemetery archives don't surface in the Cemetery UI |
| PROP-004 | UX polish | P3 | Tooltip on "core" badge explaining R17 lockdown |
