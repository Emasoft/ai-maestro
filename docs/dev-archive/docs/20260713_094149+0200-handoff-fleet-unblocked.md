# Handoff — 2026-07-13 09:41 +0200 — the fleet is unblocked; next stop is the dashboard

Branch `governance-rules`, HEAD `070e3d14`, working tree clean, all work committed and pushed.

## Where we are in one sentence

The three things that made the fleet unlaunchable are fixed and verified on the running
server — a keychain-blind pane can no longer take an agent down silently, a role-less
agent can no longer be woken, and role-plugins install again — so the next thing to do is
stand up a MANAGER in the dashboard and let it coordinate the plugin work.

## What landed this session

| TRDD | What it does | Column |
|---|---|---|
| **TRDD-CNF1X3J7** | `wakeAgent` / `createSession` **refuse to launch** an agent whose tmux pane cannot read the login keychain (Gate 1), and a new `role-plugin` invariant row proves the role is **installed**, not merely enabled in `settings.local.json` (which lies) | `ai_review` |
| **TRDD-78J4I4QS** | Fleet-wide **tmux-server keychain watchdog** — one throwaway pane per watchdog interval; a blind tmux *server* blinds every future agent while the dev's own shell keeps working, which is why nobody notices | `ai_review` |
| **TRDD-JT3U4ZVM** | The **fleet blocker**: role-plugin installs failed with "no git tag satisfying ^2.7.0" | **RESOLVED** |

Deployed and verified: full suite 168 files / 2599 passed / 2 skipped, `tsc` clean,
`yarn build`, `pm2 restart ai-maestro`, watchdog sweeps silent, zero leftover throwaway
sessions.

## The fleet blocker, and the mistake worth not repeating

Since Claude Code 2.1.110 a **version-constrained** plugin dependency resolves **only**
against git tags named **`{plugin-name}--v{version}`**
([spec](https://code.claude.com/docs/en/plugin-dependencies.md)). The plain `v{version}`
tag every repo ships does not match that filter, so a repo full of tags still reports
*"no git tag satisfying \<range\>"*.

Fixed by pushing **`ai-maestro-plugin--v2.8.0`** → commit `c0cf169` (whose manifest reads
2.8.0, as the resolver requires). Verified immediately: both `ai-maestro-maintainer-agent`
and `ai-maestro-assistant-manager-agent` install again, **auto-installing
`ai-maestro-plugin` as a dependency**. One tag satisfies `^2.6.0` / `^2.7.0` / `^2.7.9`
alike, because constraints from all dependents are intersected and the highest satisfying
tag wins.

**The mistake:** before reading the spec I concluded Claude Code could not resolve *any*
versioned dependency, and filed eight issues prescribing "drop the version pin". A
complete-looking matrix over the wrong axes reads exactly like proof. All eight were
retracted and corrected — **the pins stay**. Read the vendor's spec before concluding the
vendor is broken.

## Residual risk (the one thing that can un-fix this)

**`Emasoft/ai-maestro-plugin` PR #25 must merge.** It adds the tag step to that repo's
`publish.py` (derives the name from the manifest, creates the tag with `git tag -a`, pushes
it in the same `--atomic` transaction as the release, 5 regression tests). CI is **green**.
Without it, version 2.8.1 ships with no resolver tag and the entire fleet breaks again at
the next bump. ⚠️ Do not "fix" it by calling `claude plugin tag <tag>` — the CLI's
positional arg is a **path**, not a tag name, so that call silently creates nothing (that
is the bug PR #25 removes).

## Notifications posted (12)

- **8 role-plugin issues** (architect#25, assistant-manager#25, chief-of-staff#25,
  orchestrator#28, integrator#22, programmer#26, maintainer#28, autonomous#13) — fleet is
  unblocked, keep the pins, remaining ask is the tag step in their own `publish.py`.
- **claude-menu-system#2** — it has **zero** `claude-menu-system--v*` tags, so CPV's
  `>=0.1.5` dependency is unresolvable *right now* on a clean install. Needs a backfilled
  `claude-menu-system--v0.2.0` tag + the pipeline step.
- **claude-plugins-validation#163** — heads-up; the fix is upstream, nothing to change in
  CPV.
- **ai-maestro-janitor#85**, **ai-maestro-visual-communicator-plugin#8** — preventive; no
  deps today, but one line now makes the outage impossible later.
- `ai-maestro-webdesign` declares an **unversioned** dep on `dev-browser` → not exposed.

## Next action (concrete, runnable as written)

1. Merge `Emasoft/ai-maestro-plugin` PR #25 (green).
2. Via the dashboard (dev-browser, impersonating the user — ai-maestro is the one project
   that cannot be an agent of itself): create a **MANAGER**, then one **MAINTAINER**, and
   confirm `ChangeTitle` G15/G16 drives the role-plugin to **installed** (not merely
   enabled) — that is precisely what the new `role-plugin` invariant now asserts on wake.
3. From there, brief the MANAGER once and **stop**: the point of the exercise is to observe
   whether it cascades to its COS and coordinates the ~12 MAINTAINERs *on its own*. An
   agent that had to be steered has told us nothing.
