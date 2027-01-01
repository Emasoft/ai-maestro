# DRAFT — the new CLAUDE.md (items 1-3 assembled; 4-5 pending)

Not live. Assembled here so the CLAUDE.md rewrite is a single reviewed replacement at the end of
TRDD-K8VC7J71, never a series of edits to the file that rides every turn's cached prefix.

Every URL below was read out of `lib/ecosystem-constants.ts` and `git remote -v`, not from memory.

---

# CLAUDE.md

## What this is

**AI Maestro** — a browser dashboard for running and governing many Claude Code (and Codex, Gemini,
OpenCode, Kiro) agents at once. Agents live in tmux sessions; the dashboard streams their terminals
over WebSocket, and layers on identity (AID), a governance model (titles, teams, a comm graph),
inter-agent messaging (AMP), kanban boards, and a role-plugin marketplace.

Next.js 14 + React 18 + xterm.js + node-pty, served by a custom server on **port 23000**.
macOS 12+, **Node 22**, tmux 3.0+.

**The knowledge that used to live in this file is now in the project wiki.** Read a topic from the
index below, or search by symptom:

```bash
memgrep overview .claude/project/memory          # the front door
memgrep recall "<the symptom you have>" .claude/project/memory
```

## Repositories

| what | repo |
|---|---|
| **this app — upstream** | `23blocks-OS/ai-maestro` (`origin`) |
| **this app — the fork work lands on** | `Emasoft/ai-maestro` (`fork`) |
| marketplace (fork of `23blocks-OS/ai-maestro-plugins`) | `Emasoft/ai-maestro-plugins` |
| core plugin | `Emasoft/ai-maestro-plugin` |
| AMP messaging plugin | `Emasoft/claude-plugin` |
| Agent Identity plugin | `Emasoft/agent-identity` |
| janitor plugin | `Emasoft/ai-maestro-janitor` |
| observability CLI dep (npm, not a plugin) | `Emasoft/AgentlensPro` |
| plugin validator | `Emasoft/claude-plugins-validation` |

**Role-plugins — 8 predefined, each its own repo under `Emasoft/`:**
`ai-maestro-assistant-manager-agent` · `ai-maestro-chief-of-staff` · `ai-maestro-architect-agent` ·
`ai-maestro-orchestrator-agent` · `ai-maestro-integrator-agent` · `ai-maestro-programmer-agent` ·
`ai-maestro-maintainer-agent` · `ai-maestro-autonomous-agent`

A ninth, `Emasoft/ai-maestro-assistant-role-agent`, is published and in the marketplace manifest but
is deliberately **not** in `PREDEFINED_ROLE_PLUGIN_NAMES` — consumers assume a set of exactly 8.
Open on ai-maestro#86. Do not "fix" the count to 9.

Repo names are not hardcoded anywhere but `lib/ecosystem-constants.ts` and its shell mirror
`scripts/ecosystem-config.sh`. Change them there and nowhere else.

## Build, run, test, publish

**Node 22 is a hard ABI constraint, not a preference** — `node-pty` is built for NODE_MODULE_VERSION
127 and `better-sqlite3` caps at Node 25, so an unsupported Node does not degrade the app, it
crash-loops it. Yarn enforces `engines` *before any script runs*, so on a Node-26 machine even
`yarn build` aborts. If your shell does not already select Node 22, prefix every command:

```bash
bash scripts/with-node.sh yarn <anything>
```

```bash
yarn install                 # dependencies
yarn dev                     # dev server, hot reload      → http://localhost:23000
yarn build                   # production bundle
yarn start                   # production server
yarn headless                # API-only mode (no Next.js UI); yarn headless:prod for production
pm2 restart ai-maestro       # restart the production server
yarn test                    # unit tests (vitest);  yarn test:watch to watch
```

**A restart does NOT rebuild.** `server.mjs` and `lib/*.mjs` are loaded at runtime and go live on
`pm2 restart` alone. Everything in `lib/*.ts`, `app/`, `services/`, `components/` is bundled into
`.next` and needs **`yarn build` first**. Verify a fix by its *effect*, never by `git log` — a
committed fix running against a stale bundle has already caused live data corruption here.

**Is it up?** `GET /api/sessions` (returns the agent list, so it proves the server is serving).
There is no `/api/health`.

### Governance / task tooling

`trddgrep` (query · lint · validate · fix · env) · `yarn trdd:doctor` (`:fix`, `:board`) ·
`yarn pillars:lint`. Exit codes are grep's trichotomy — **`0` clean · `1` findings · `2` COULD NOT
RUN**. Never write `trddgrep validate || …`: that collapses *could-not-run* into *found-findings*.

### Publishing

```bash
./scripts/bump-version.sh patch|minor|major|1.2.3   # updates EVERY version reference; never edit by hand
```

**Every PR to `main` must include a version bump.** In order: `yarn test` → `bump-version.sh` →
`yarn build` → commit the bump with the change.

## Project map

<!-- TODO(TRDD-K8VC7J71): the janitor's repomap_generate.py discovers `*.py` ONLY, so on this
     TypeScript codebase it maps 18 peripheral script files and none of lib/, app/, services/,
     components/, hooks/. Awaiting the user's decision: file a janitor issue / author the PR /
     generate it here with tldr / ship it labelled scripts-only. -->

## The project wiki — index by topic

<!-- TODO(TRDD-K8VC7J71): generated once every page exists. PROJECT-scoped pages only —
     LOCAL and USER pages are machine-private or global and must not be advertised in a
     pushed file. -->
