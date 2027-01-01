# TRDD-NB70FKKT — exec-from-agent-writable-tree: in-repo half landed (worker report)

Date: 2026-10-04 · Worktree: ~/ai-maestro (governance-rules) · No commit (orchestrator commits)

## What landed

1. **Census + O0RHX7K6 ship gate as an artifact** (boxes 1 and 4)
   - `lib/agent-exec-site-inventory.ts` (new): 10 entries covering all 5 remedy classes from
     the card's Remedies table, each with executing process, `sandboxed: false` typed literal
     (measured — nothing runs confined today; re-answer when the profile wires), status, remedy.
     Class 3's two routes are `remediated` (commit 070249691, verified in-source both routes);
     `dispatcher-stub` and `fleet-generic-path-lookup` are `accepted-hole` with the card's own
     rulings; 6 remain `open` (remedy + owner named: K4BEKT3L relocation, janitor's own cards).
   - `execSiteShipGate(wired)`: null while the profile is unwired; once `lib/agent-runtime.ts`
     carries a wiring marker (`agent-sandbox-profile` / `buildAgentSandboxProfile` /
     `sandbox-exec`), any `open` entry blocks shipping, naming the ids.
   - `tests/security/agent-exec-site-inventory.test.ts` (12 tests): census completeness, open-set
     pin, sandboxed-literal, both remediated entries, gate both branches (synthetic
     all-clear via emptied inventory), and the real chokepoint read asserting UNWIRED today.

2. **A4 remedy — keychain probe digest** (`lib/agent-keychain-probe.ts`)
   - Integrity test replaced: whole-body sha256 against the expected `KEYCHAIN_PROBE_SCRIPT`,
     run on EVERY call; the module-level `installed` short-circuit and
     `resetKeychainProbeInstallForTests` deleted. A body rewrite with an intact version marker
     (which the old substring check passed) is now detected and repaired pre-spawn; a tamper
     after the first install is caught too. TOCTOU window verify→pane `sh` named as the ceiling.
   - `tests/unit/agent-keychain-probe-digest.test.ts` (5 tests): fresh install, byte-identical
     no-op on intact, marker-preserving body-rewrite repaired, post-install tamper detected,
     per-call read spy.

3. **Stale comment** in `lib/tmux-server-keychain-watchdog.ts` referencing the deleted helper — fixed.

## Card edits

- Box 1 and box 4 ticked via `trddgrep check-box`.
- "Landed 2026-10-04" section appended to the card body (via direct edit after trddgrep append
  refused multi-line text; validate shows no NB70FKKT findings).
- `updated:` bumped automatically by trddgrep check-box.

## Verification

- vitest: 5 files, 104 tests passed (both new suites + all three sibling suites that touch the
  probe module: tmux-server-keychain-watchdog, agent-launch-preflight, sessions-service).
- `npx tsc --noEmit`: zero errors in every file I touched. Pre-existing errors at HEAD unrelated
  to this card remain (verified by stash-compare twice; other agents' concurrent in-flight edits
  are also present in the worktree and were left untouched).

## Incidents worth the orchestrator knowing

- Two `git stash` cycles (to baseline-compare tsc) collided with a concurrent agent's untracked
  files; my probe edit was transiently lost and restored from the stash content. Final tree
  verified: my 6 files match intent, the concurrent agent's files untouched by me.
- zsh quoting ate `'` chars in two fastedit snippet attempts (known `'` trap); both repaired and
  diffs re-read in full. One fastedit `--replace classes` duplicated a loop; removed and re-verified.

## Deliberately not done

- Per-site process column across ~300 sites — the card's own box-1 note says the answer is one
  of five values; recorded as residue in the card body.
- Fleet/janitor-side remediation (rank-1 `$MEMGREP_BIN` class) — lives in the janitor's tree,
  their own cards own it.
