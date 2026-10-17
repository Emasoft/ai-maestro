# CLAUDE.md

Guidance for Claude Code working in this repository.

**This file is deliberately small.** It rides the cached prefix of every turn of every session, so
its cost is `bytes × turns × sessions` — and editing it invalidates that prefix, re-billing the
whole prompt. The project's knowledge therefore lives in the wiki, loaded **on demand by symptom**
instead of always. What stays here is only what you need before you can do anything at all.

## What this is

**AI Maestro** — a browser dashboard for running and governing many coding agents at once. Agents
live in tmux sessions; the dashboard streams their terminals over WebSocket and layers on identity
(AID), governance (titles, teams, a directed communication graph), inter-agent messaging (AMP),
kanban boards, and a role-plugin marketplace. It drives Claude Code, Codex, Gemini, OpenCode and
Kiro agents.

Next.js 14 · React 18 · xterm.js · node-pty · Tailwind, behind a custom server on **port 23000**.
macOS 12+, **Node 22**, tmux 3.0+.

## Read the wiki, not this file

```bash
memgrep overview .claude/project/memory                       # the front door
memgrep recall "<the symptom you have>" .claude/project/memory # search by symptom
```

Pages are indexed by the **question**, not the answer — search with the words you have when the
problem hits ("terminal duplicating every character", "why did my agent's rule file come back"),
not the jargon of the fix. The full topic index is at the bottom of this file.

Three memory scopes exist and are not interchangeable. **PROJECT** (`.claude/project/memory/`) is
git-tracked and **pushed** — it must never carry a home path, a hostname, or anything
machine-private. **LOCAL** (`~/.claude/projects/<slug>/memory/`) never leaves this machine.
**USER** is global across all projects. On a name conflict the more specific scope wins — **LOCAL
beats PROJECT** — but that is a rule for deciding which fact to BELIEVE, **not** a search filter:
`memgrep recall` over several roots returns pages from all of them, ranked by relevance only.
Measured 2026-08-02 — a duplicated page returns TWICE, and the older, thinner copy can outrank the
authoritative one. Duplicate a page into LOCAL and you get two answers to reconcile, not one.

## Repositories

| what | repo |
|---|---|
| **this app — upstream** | `23blocks-OS/ai-maestro` (remote `origin`) |
| **this app — the fork work lands on** | `Emasoft/ai-maestro` (remote `fork`) |
| marketplace (fork of `23blocks-OS/ai-maestro-plugins`) | `Emasoft/ai-maestro-plugins` |
| core plugin | `Emasoft/ai-maestro-plugin` |
| AMP messaging plugin | `Emasoft/claude-plugin` |
| Agent Identity plugin | `Emasoft/agent-identity` |
| janitor plugin | `Emasoft/ai-maestro-janitor` |
| observability CLI dependency (npm, not a plugin) | `Emasoft/AgentlensPro` |
| plugin validator | `Emasoft/claude-plugins-validation` |

**Role-plugins — 8 predefined, each its own repo under `Emasoft/`:**
`ai-maestro-assistant-manager-agent` · `ai-maestro-chief-of-staff` · `ai-maestro-architect-agent` ·
`ai-maestro-orchestrator-agent` · `ai-maestro-integrator-agent` · `ai-maestro-programmer-agent` ·
`ai-maestro-maintainer-agent` · `ai-maestro-autonomous-agent`

A ninth, `Emasoft/ai-maestro-assistant-role-agent`, is published and in the marketplace manifest but
is deliberately **not** in `PREDEFINED_ROLE_PLUGIN_NAMES` — consumers assume a set of exactly 8.
Open on ai-maestro#86; **do not "fix" the count to 9.**

Repo names are hardcoded nowhere but `lib/ecosystem-constants.ts` and its shell mirror
`scripts/ecosystem-config.sh`. Change them there and nowhere else.

## Build, run, test, publish

**Node 22 is a hard ABI constraint, not a preference.** `node-pty` is built for
NODE_MODULE_VERSION 127 and `better-sqlite3` caps at Node 25, so an unsupported Node does not
degrade the app — it crash-loops it, and PTY streaming is the core feature. Yarn enforces `engines`
*before any script runs*, so on a Node-26 machine even `yarn build` aborts. If your shell does not
already select Node 22, prefix every command:

```bash
bash scripts/with-node.sh yarn <anything>
```

```bash
yarn install                 # dependencies
yarn dev                     # dev server, hot reload    → http://localhost:23000
yarn build                   # production bundle
yarn start                   # production server
yarn headless                # API-only mode, no UI (yarn headless:prod for production)
yarn test                    # unit tests (vitest); yarn test:watch to watch
pm2 restart ai-maestro       # restart the production server
```

**A restart does NOT rebuild.** `server.mjs` and `lib/*.mjs` are loaded at runtime and go live on
`pm2 restart` alone. Everything in `lib/*.ts`, `app/`, `services/`, `components/` is bundled into
`.next` and needs **`yarn build` first**. Verify a fix by its **effect**, never by `git log` — a
committed fix running against a stale bundle has already caused live data corruption here.

**Is it up?** `GET /api/sessions` — it returns the agent list, so it proves the server is serving.
There is no `/api/health`. (`/api/v1/health`, `/api/agents/health` and `/api/hosts/health` exist and
answer different questions.)

### Governance / task tooling

`trddgrep` (`query` · `lint` · `validate` · `fix` · `env`) · `yarn trdd:doctor` (`:fix`, `:board`) ·
`yarn pillars:lint`. Exit codes are grep's trichotomy — **`0` clean · `1` findings · `2` COULD NOT
RUN**. Never write `trddgrep validate || …`: that collapses *could-not-run* into *found-findings*.

### Publishing

```bash
./scripts/bump-version.sh patch|minor|major|1.2.3   # updates EVERY version reference
```

Never edit a version by hand. **Every PR to `main` must include a version bump**, in this order:
`yarn test` → `bump-version.sh` → `yarn build` → commit the bump with the change.

### Keeping this file honest

```bash
node scripts/wikimem-index.mjs --check                          # every page carries a topic?
node scripts/wikimem-index.mjs --write .claude/project/memory/ai-maestro-overview.md
```

The wikimem index at the bottom of this file is written by the **ai-maestro-janitor** plugin, on
its own hook — not by that script, which now refuses `CLAUDE.md` as a write target (TRDD-LS9N71DX).
Two indexes over one corpus doubled the fixed cost of the file that rides every turn's cached
prefix, and the hand-run one was the stale half. Editing between the fences is pointless; the next
hook run overwrites it.

## Project map

<!-- TODO(TRDD-K8VC7J71): the janitor's repomap_generate.py discovers `*.py` ONLY — its
     discover_sources() is `git ls-files -- "*.py"` and the sole registered extractor is
     extract_python. On this TypeScript codebase it maps 18 peripheral script files and none of
     lib/, app/, services/, components/, hooks/. Blocked on a decision: file a janitor issue /
     author the PR / generate it here with tldr / ship it labelled scripts-only. A map of the
     wrong 1% under the heading "project map" is worse than no map. -->

<+-+-JANITOR-WIKIMEM-INDEX-START-(do-not-modify)-+-+> v1 digest=a2f6db768759 generated=2026-10-17T02:45:43+0200
## Wikimem index (PROJECT scope) — recall by symptom, read on demand

Deep knowledge lives in these pages, not in this file. Search: `memgrep recall "<symptom>" .claude/project/memory`.

- [ai-maestro-overview](.claude/project/memory/ai-maestro-overview.md) — the project's front door — what AI Maestro is, how its parts fit together, and which page owns each subject

**agents**
- [agent-control-monitor-api](.claude/project/memory/agent-control-monitor-api.md) — how does the janitor
- [agent-deletion-all-in-one-pipeline](.claude/project/memory/agent-deletion-all-in-one-pipeline.md) — I deleted an agent but its folder keeps coming back
- [agent-first-architecture](.claude/project/memory/agent-first-architecture.md) — why is data.governanceTitle always undefined
- [agent-isolation-is-not-enforced](.claude/project/memory/agent-isolation-is-not-enforced.md) — can one agent read another agent's token or impersonate it
- [agent-launch-preconditions](.claude/project/memory/agent-launch-preconditions.md) — an ai-maestro agent starts, shows up healthy in the dashboard, but says 'Not logged in'
- [agent-title-role-persona](.claude/project/memory/agent-title-role-persona.md) — TITLE vs ROLE vs PERSONA in ai-maestro
- [agent-workdir-invariants-and-policy](.claude/project/memory/agent-workdir-invariants-and-policy.md) — why did my agent's shipped rule file come back
- [folder-adoption-import](.claude/project/memory/folder-adoption-import.md) — wizard 'Browse existing project folder' 400s
- [haephestos-creation-helper](.claude/project/memory/haephestos-creation-helper.md) — haephestos creation-helper remembers a previous session
- [prompt-provenance-and-the-injection-path](.claude/project/memory/prompt-provenance-and-the-injection-path.md) — fleet recovery keeps deferring
- [restart-conversation-continuity](.claude/project/memory/restart-conversation-continuity.md) — restarted agent came back blank
- [session-control-5-state-model](.claude/project/memory/session-control-5-state-model.md) — agent badge shows the wrong color
- [session-control-subagent-gate](.claude/project/memory/session-control-subagent-gate.md) — restart API times out 504

**architecture-and-runtime**
- [custom-server-and-websocket-pty](.claude/project/memory/custom-server-and-websocket-pty.md) — why does server.mjs exist
- [dashboard-ui-patterns](.claude/project/memory/dashboard-ui-patterns.md) — how are agent category colors assigned in the sidebar
- [model-context-window-classification](.claude/project/memory/model-context-window-classification.md) — the context percentage is wrong
- [nextjs-full-route-cache-freezes-api-responses](.claude/project/memory/nextjs-full-route-cache-freezes-api-responses.md) — an API endpoint returns stale or frozen data
- [pm2-boot-persistence](.claude/project/memory/pm2-boot-persistence.md) — server did not come back after a reboot
- [repo-file-structure](.claude/project/memory/repo-file-structure.md) — where should I put a new component or hook in this repo
- [runtime-install-tree](.claude/project/memory/runtime-install-tree.md) — where does ai-maestro store data on a host
- [single-active-agent-rendering](.claude/project/memory/single-active-agent-rendering.md) — why does switching agents lose my terminal scrollback
- [terminal-rendering-and-pty](.claude/project/memory/terminal-rendering-and-pty.md) — terminal duplicating every character
- [two-server-modes-the-headless-router-reimplements-routes](.claude/project/memory/two-server-modes-the-headless-router-reimplements-routes.md) — I added the guard in lib/ and the tests are green — but is it actually enforced? the same request behaves dif…

**design-system**
- [pillar-tooling-scale-and-index](.claude/project/memory/pillar-tooling-scale-and-index.md) — trddgrep
- [three-pillars-conformance-spec](.claude/project/memory/three-pillars-conformance-spec.md) — where is the 3-pillars (TRDD/PRRD/kanban) design actually decided
- [trdd-conventions](.claude/project/memory/trdd-conventions.md) — How to author a TRDD in this project: the trdd-id is now an 8-char UPPERCASE base36 id (NOT a UUID) — TRDD-K3…
- [trdd-d4-watchdog](.claude/project/memory/trdd-d4-watchdog.md) — why does the server log [trdd-watchdog] sweep ran

**messaging**
- [amp-communication-graph](.claude/project/memory/amp-communication-graph.md) — which governance titles can message which
- [amp-messaging](.claude/project/memory/amp-messaging.md) — how do agents send messages to each other

**plugins-and-marketplaces**
- [cross-client-conversion](.claude/project/memory/cross-client-conversion.md) — how do I move an agent from claude to codex
- [ecosystem-constants-and-repos](.claude/project/memory/ecosystem-constants-and-repos.md) — where are the marketplace repo names defined
- [element-management-service](.claude/project/memory/element-management-service.md) — where do plugin and agent-property mutations go through
- [marketplace-manifest-format](.claude/project/memory/marketplace-manifest-format.md) — claude plugin install fails 'Plugin not found in marketplace'
- [marketplace-plugin-registration](.claude/project/memory/marketplace-plugin-registration.md) — how to register
- [plugin-abstraction-and-script-layer](.claude/project/memory/plugin-abstraction-and-script-layer.md) — why can't a plugin call the ai-maestro API directly
- [plugin-architecture-source-vs-install-target](.claude/project/memory/plugin-architecture-source-vs-install-target.md) — where does a plugin actually live
- [plugin-install-no-git-tag-satisfying](.claude/project/memory/plugin-install-no-git-tag-satisfying.md) — a plugin install fails with 'has no git tag satisfying >=X <Y' even though the tags exist
- [role-plugins](.claude/project/memory/role-plugins.md) — what is a role-plugin

**reliability-patterns**
- [agent-claims-the-api-was-never-delivered](.claude/project/memory/agent-claims-the-api-was-never-delivered.md) — a capability is reported MISSING (an agent says 'the verbs were never delivered', or an issue asks to build X)
- [aio-pipeline-rollback-transactions](.claude/project/memory/aio-pipeline-rollback-transactions.md) — a pipeline failed halfway and left two stores disagreeing
- [family-a-continuity-absorption-plan](.claude/project/memory/family-a-continuity-absorption-plan.md) — the implementation decomposition (NPT map) for absorbing the janitor's continuity daemon into the ai-maestro…
- [janitor-chore-absorbability](.claude/project/memory/janitor-chore-absorbability.md) — can the ai-maestro server take over this janitor chore
- [janitor-chore-absorbability-github-audit-and-autoupdate-monitoring](.claude/project/memory/janitor-chore-absorbability-github-audit-and-autoupdate-monitoring.md) — which repos does the github-config-audit scan
- [janitor-chore-absorbability-hibernation-and-guard-gaps](.claude/project/memory/janitor-chore-absorbability-hibernation-and-guard-gaps.md) — is a hibernated agent broken
- [janitor-chore-absorbability-ownership-and-liveness-signals](.claude/project/memory/janitor-chore-absorbability-ownership-and-liveness-signals.md) — a chore runs on both sides
- [janitor-chore-absorbability-test-and-handover](.claude/project/memory/janitor-chore-absorbability-test-and-handover.md) — can the ai-maestro server take over this janitor chore
- [lenient-json-reader-destroys-the-file](.claude/project/memory/lenient-json-reader-destroys-the-file.md) — my settings.json
- [model-scoped-window-fallback](.claude/project/memory/model-scoped-window-fallback.md) — the Fable window is exhausted but the account still has 5h/7d headroom
- [persistent-state-shaped-by-the-caller-oscillates](.claude/project/memory/persistent-state-shaped-by-the-caller-oscillates.md) — two tools keep overwriting each other's config and both report success
- [server-oauth-token-continuity-design](.claude/project/memory/server-oauth-token-continuity-design.md) — how does the ai-maestro server keep agents running across OAuth/API token expiry — rotate
- [settings-file-watcher-ledger](.claude/project/memory/settings-file-watcher-ledger.md) — who changed my settings.json

**security-and-auth**
- [env-var-security-delete-not-gate](.claude/project/memory/env-var-security-delete-not-gate.md) — adding a new process.env read
- [env-vars-and-the-governance-password](.claude/project/memory/env-vars-and-the-governance-password.md) — which env vars does ai-maestro actually read
- [governance-password-invalidation](.claude/project/memory/governance-password-invalidation.md) — how does the user rotate
- [network-security-tailscale-bind](.claude/project/memory/network-security-tailscale-bind.md) — why does a LAN IP get dropped
- [never-log-a-security-argv](.claude/project/memory/never-log-a-security-argv.md) — I want to log which keychain item is slow or failing
- [password-and-credential-system](.claude/project/memory/password-and-credential-system.md) — which password or token do I need
- [public-repo-personal-data](.claude/project/memory/public-repo-personal-data.md) — this repo is PUBLIC and a personal email

**teams-and-governance**
- [an-unenforced-rule-produces-a-success-not-an-error](.claude/project/memory/an-unenforced-rule-produces-a-success-not-an-error.md) — the scenario passed
- [governance-enforcement-ratchet](.claude/project/memory/governance-enforcement-ratchet.md) — I added/edited a governance rule and the build went red — what is the enforcement map
- [governance-rules-layering](.claude/project/memory/governance-rules-layering.md) — where do the aimaestro governance rules live
- [manager-gated-team-governance](.claude/project/memory/manager-gated-team-governance.md) — why are all my teams blocked
- [scen031-manager-role-violation-not-substrate](.claude/project/memory/scen031-manager-role-violation-not-substrate.md) — SCEN-031 fleet-ship FAILs — MANAGER builds the project solo instead of creating+delegating to fleet personas;…
- [team-creation](.claude/project/memory/team-creation.md) — how is a team created
- [team-meeting-and-kanban](.claude/project/memory/team-meeting-and-kanban.md) — how does the team meeting state machine work
- [three-role-initial-test-not-a-title-restrict](.claude/project/memory/three-role-initial-test-not-a-title-restrict.md) — does 'we need a version running with only 3 role plugins (MANAGER/MAINTAINER/AUTONOMOUS)' mean restrict/hide…

**tooling-and-testing**
- [code-analysis-tooling](.claude/project/memory/code-analysis-tooling.md) — what is tldr
- [nul-byte-makes-a-file-invisible-to-grep](.claude/project/memory/nul-byte-makes-a-file-invisible-to-grep.md) — grep returns no match for a file I KNOW contains the string
- [project-long-form-docs](.claude/project/memory/project-long-form-docs.md) — where is the long-form documentation
- [release-and-marketing](.claude/project/memory/release-and-marketing.md) — do I need to draft an X twitter post when opening a PR
- [testing-and-scenarios](.claude/project/memory/testing-and-scenarios.md) — how do I run a UI scenario test
- [token-optimization](.claude/project/memory/token-optimization.md) — Why a UI scenario run could cost 130M+ tokens and how to keep token usage low: the 8 mandatory token-saving t…
- [tsconfig-scope-gotchas](.claude/project/memory/tsconfig-scope-gotchas.md) — tsc fails on a file git does not track

**Other topics**
- [memory-scope-leak](.claude/project/memory/wikimem/memory-scope-leak.md) — the janitor's memory-scope-leak detector flagged PROJECT pages for machine-host or PII — is this finding real…
- [memory-scope-leak-proposed](.claude/project/memory/memory-scope-leak-proposed.md)
- [trdd-doctor-lint-rules](.claude/project/memory/trdd-doctor-lint-rules.md) — why does trddgrep validate warn on a card
<+-+-JANITOR-WIKIMEM-INDEX-END-(do-not-modify)-+-+>
