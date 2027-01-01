# Agent Execution Containers — Design Memo (future work)

**Status:** Design notes, not implemented. NOT a TRDD — future engineer should
promote to `design/tasks/TRDD-<uuid>-…` when the feature branch opens.
**Created:** 2026-04-20
**Author:** conversation between user and Claude while finalizing the
feature/team-governance PR
**Context:** driven by the realization that apps like AI Maestro itself (and
many similar desktop-class servers) are singleton-per-host — two agents
cannot test their feature branches concurrently on the same machine because
they'd fight over port `:23000`, `~/.aimaestro/` state, the PM2 slot, and
each other's Claude Code config. The clean answer is per-agent isolated
execution containers.

This document captures the full architecture, concerns, and sequencing so
the sibling Claude (or a future maintainer) can pick it up as its own
multi-week feature branch.

---

## 1. Problem statement

When two or more AI Maestro agents are concurrently developing features of
the same application, and that application is singleton-per-host, the
agents cannot test their work in parallel without isolation. The host
collisions are:

1. **Network port** — each dev server wants `localhost:23000`; only one
   can bind at a time.
2. **Host state** — AI Maestro writes to `~/.aimaestro/registry.json`,
   `…/teams.json`, `…/ledger.jsonl`. Two instances on the same `$HOME`
   trample each other.
3. **Claude Code config** — Claude Code writes to `~/.claude/settings.json`,
   `~/.claude/plugins/cache/*`, `~/.claude/projects/<hash>/`. Two Claude
   Code processes running in two agents' scenarios race on these files.
4. **tmux session names** — scenario tests spawn `scen-*` sessions; two
   concurrent runs with the same scenario number would collide.
5. **Chrome CDP** — headless Chromium bound to a CDP port is a single
   socket; two scenario runners pointing at the same port fight.

Host-side turn-taking (stop-restart-stop-restart) works for N=2 and N=1
but collapses beyond that. The right primitive is: **every agent that
needs to test its code gets a container — a self-contained execution
environment isolated from every other agent's container and from the
host.**

The container concept is orthogonal to the existing "per-agent working
folder" concept: the folder is the agent's SOURCE workspace (always); the
container is the agent's EXECUTION environment (only when it needs to run
code under test). Agents that only produce code (no local execution)
never need a container.

---

## 2. What goes inside an agent's container

| Category | Included | Notes |
|---|---|---|
| OS base | Debian bookworm-slim or Alpine | Linux only — no macOS containers exist |
| Node toolchain | Node 20 + yarn | Most AI tools ship as Node |
| Python toolchain | Python 3.12 + `uv` | Per CLAUDE.md's python-testing rule |
| Claude Code CLI | `@anthropic-ai/claude-code` globally | Each container gets its OWN `~/.claude/` inside |
| Other AI clients | codex / gemini / opencode / kiro (opt-in) | Only if the agent needs them for testing |
| Headless Chromium | Yes (per-container, NOT shared) | ~200MB extra; avoids CDP contention |
| `dev-browser` plugin | Yes | Connects to the in-container Chromium |
| Target app | The AI Maestro dashboard itself (for AI-Maestro-self-devs) OR the third-party app under test | Bind-mounted from the agent's working folder or cloned from git |
| tmux | Yes | Mirrors the host architecture |
| Optional dev tools | ripgrep, jq, curl, wget, pytest, vitest, playwright | Opt-in via per-agent image variants |

Resource budget target: ~500MB RAM idle, ~1-2GB under active scenario
run. At 30 agents, worst case ~30-60GB — laptop-crushing, so containers
MUST be spawn-on-demand, not pre-warmed.

---

## 3. Lifecycle

```
Agent creation flow (optional container):
  POST /api/agents (existing) + container.profile={none,dev,test,full}
    │
    └─→ creates agent registry entry (existing)
        AND (if profile != none) creates docker image-tag reference
        (image NOT built yet — lazy)

Agent asks to run its app:
  POST /api/agents/<id>/container/start
    │
    ├─→ if not built: docker build … (first-run slow, ~2-5 min)
    ├─→ docker run -d -p <dynamic>:23000 -v <workdir>:/workspace <image>
    ├─→ stores container.id + container.hostPort in registry
    └─→ returns container snapshot

Agent runs scenarios in its own container:
  POST /api/agents/<id>/container/exec { command: "yarn test:scenarios" }
    │
    └─→ streams stdout/stderr via WebSocket

Agent done:
  POST /api/agents/<id>/container/stop
    │
    ├─→ docker stop <id>
    ├─→ docker rm <id>   (full cleanup; state was on the bind-mount)
    └─→ hostPort is released back to the port pool
```

---

## 4. State synchronization model

Two candidate models. Need to pick ONE; can't mix.

### Model A — Bind-mount workspace, ephemeral container state

- Host `~/agents/<name>/` is bind-mounted at `/workspace` inside the container.
- Agent's code edits happen in the workspace and are immediately visible on
  host (AND vice-versa).
- Container's `~/.aimaestro/` and `~/.claude/` live INSIDE the container only
  (ephemeral; destroyed with the container).
- Pro: simplest code-sync; agent's commits land in the host git tree without
  extra plumbing.
- Con: macOS Docker bind-mount is slow (osxfs / virtiofs). Dev loop
  file-watch may lag 100-500ms.

### Model B — Volume-isolated workspace + auto-git-push on stop

- Container's `/workspace` is a named Docker volume, seeded at container
  start by cloning the host's working-folder into it.
- Container edits + commits stay inside the volume.
- On container stop, a hook pushes the container's HEAD branch to
  `fork/<agent-name>-<timestamp>` so the host can fetch + cherry-pick.
- Pro: no macOS bind-mount slowdown; full isolation of container work.
- Con: more moving parts; auto-push-on-stop can fail mid-commit if the
  container crashes (partial state).

**Recommendation:** Start with Model A. macOS slow-mount is noticeable
but not crippling, and the simplicity of bind-mount is worth it. Move to B
only if the dev loop becomes painful.

---

## 5. Shared-vs-per-container Chrome

Tempting: one Chrome container, many testing containers connect via CDP.
But **don't do it.** Each scenario run inside each test container would
share cookies, storage, profile directory — creating scenario-contention
hell. Per-container Chromium is cheap (~200MB) and race-free. Keep the
1:1 mapping.

---

## 6. OAuth / auth propagation

Each inner Claude Code needs its own OAuth token. Options:

1. **Inherit from host** — pass `CLAUDE_OAUTH_TOKEN` env var at container
   start. Simplest but means the host token is loaned to every container.
2. **Per-agent token** — each agent has its own Claude Code account (like
   the account-switcher approach). Heavy setup cost (one account per
   agent) but clean ownership.
3. **Agent-service token** — a single dedicated service token shared
   across all agents' containers. Medium cost but creates a single
   point of failure for Claude Code access.

**Recommendation:** Option 1 with a UI opt-in per agent profile. Users
with many agents will want to upgrade to Option 2 eventually.

---

## 7. Resource governance

Per-agent quotas:
- Max concurrent containers per user: configurable, default 3.
- Per-container RAM limit: default 2GB (Docker `--memory=2g`).
- Per-container CPU limit: default 2 cores (Docker `--cpus=2`).
- Disk per container: default 10GB (bind-mount for source, tmpfs for
  `/tmp`, volume for `~/.claude/plugins/cache/`).

Per-team quotas:
- Max concurrent containers per team: configurable, default 5.
- Aggregates across agents in the team.

Enforcement via the existing ChangePlugin-style gate pipeline — add
ContainerStart Gate X checks against quota before docker run.

---

## 8. API surface sketch

```
POST   /api/agents/<id>/container/build         Build image (idempotent)
POST   /api/agents/<id>/container/start         Start container
POST   /api/agents/<id>/container/stop          Stop + remove container
POST   /api/agents/<id>/container/exec          Run one command
GET    /api/agents/<id>/container/logs          Stream logs via WebSocket
GET    /api/agents/<id>/container/status        Running state + resource usage
GET    /api/agents/<id>/container/port          Host port mapped to :23000
```

Auth: all routes gated by AID proof-of-possession + sudo for start/stop
(potentially destructive).

Ledger: `container_start`, `container_stop`, `container_exec` ops added
to `types/ledger.ts`. Every lifecycle event is recorded.

---

## 9. Image variants

Define the variants the installer ships with:

| Variant | Size | Purpose |
|---|---|---|
| `aimaestro-agent:none` | — | Agent doesn't need a container. Default. |
| `aimaestro-agent:dev` | ~800MB | Node + Python + Claude Code. For agents that write code but don't run the dashboard. |
| `aimaestro-agent:test` | ~1GB | dev + Chromium + dev-browser + playwright. For agents that run scenario tests. |
| `aimaestro-agent:full` | ~1.5GB | test + Codex + Gemini + other clients. For cross-client testing. |

Images published to `ghcr.io/Emasoft/aimaestro-agent:<variant>-<version>`.
Users pull once; builds invalidate only on major changes.

---

## 10. macOS gap & roadmap

No macOS containers (Apple proprietary). Linux-only for containerized
testing. For macOS-specific features (menu-bar apps, keychain, etc.)
the user tests on the host ad-hoc; container testing is for
cross-platform-safe logic.

Windows: reduced server-core images exist (`mcr.microsoft.com/windows/…`)
but require a Windows host. Ruled out on macOS/Linux dev boxes. A future
phase could add optional Windows-server-based test containers on a
dedicated Windows host.

---

## 11. UI integration

New "Container" tab in Agent Profile:
- Build / Start / Stop / Destroy buttons (sudo-gated).
- Live status: running | stopped | crashed | not-built.
- Resource usage: RAM / CPU / disk.
- Exec console: webterm attached to the container's shell.
- Variant selector (none / dev / test / full).
- Port info: "Your app is live at localhost:<dynamic-port>".

---

## 12. Staged rollout

### Phase 1 (MVP, ~1 week)
- `aimaestro-agent:dev` image + build pipeline.
- `POST /container/start`, `stop`, `exec`, `logs`, `port`.
- Model A (bind-mount workspace).
- Ledger ops: `container_start`, `container_stop`.
- UI: Container tab with Start/Stop and a live log panel.
- NO quota enforcement; NO Chromium; NO multi-variant yet.
- Tested by: 1 scenario (creates an agent, starts its container, runs
  `yarn test`, stops it).

### Phase 2 (~1 week)
- `aimaestro-agent:test` + headless Chromium + dev-browser.
- Full scenario runs inside the container.
- Quota enforcement (per-agent + per-team).

### Phase 3 (~1 week)
- `aimaestro-agent:full` + Codex + Gemini + other clients.
- Cross-client scenarios (like SCEN-026) run in isolation per agent.
- Tests for OAuth propagation.

### Phase 4 (later)
- Model B (volume-isolated) as an opt-in.
- Shared image registry.
- Windows-server test containers on a dedicated Windows host.

---

## 13. Why not just use a bigger Mac / remote CI?

Legitimate question. Remote CI (GitHub Actions, self-hosted runners)
already solves "run scenarios in isolation." Two reasons we still want
agent execution containers:

1. **Latency.** Agents iterate on code continuously; round-tripping to
   remote CI is 5-15 min per cycle. In-container local scenarios are
   seconds. For governance dev (this PR's model) where agents continuously
   test + push, local is required.
2. **Per-agent isolation.** CI runs one pipeline at a time per config; our
   agents may want to run scenarios CONCURRENTLY (e.g. five agents each
   with a different feature branch). Containers give us per-agent
   parallelism that CI does not.

Both tools coexist. CI catches the final "does it pass before merge"
gate; containers are the agent's inner dev loop.

---

## 14. Pending questions

- **Nested Claude Code auth**: does a Claude Code session inside a container
  consume tokens from the OUTER parent's Pro plan, or does it need its own
  plan? (User should verify against Anthropic's ToS for agent fleets.)
- **Container-to-host networking**: should containers be able to reach
  `host.docker.internal:23000` (the user's AI Maestro dashboard)? Probably
  no, for isolation, but useful for debugging.
- **`ai-maestro-cli` vs `aim` tools**: do we install the full CLI fleet
  inside each container, or just the subset that Claude Code calls?
- **Licensing of Docker Desktop on corporate macOS hosts** (Docker
  Desktop requires a paid sub for >250-employee orgs). Fallback: OrbStack,
  colima, or Rancher Desktop. Document the alternatives.

---

## 15. Conversation provenance

This memo captures an async conversation between the user and Claude on
2026-04-20 while finishing the feature/team-governance PR. The
architecture was prompted by the user's realization that singleton-per-host
apps (AI Maestro itself, but also most desktop-class servers) cannot be
tested in parallel without container isolation. The user directed the
memo be written NOT as a TRDD but as a design doc for the future branch.

Next maintainer: when the container feature branch opens, promote this
memo to `design/tasks/TRDD-<uuid>-agent-execution-containers.md`, assign
a TRDD UUID, and proceed with Phase 1 MVP.
