# gov-decoupling — verification report

**Repo:** ~/ai-maestro (branch `governance-rules`)
**Constitution:** docs/GOVERNANCE-RULES.md — R23 (Plugin↔Server Decoupling via the Frozen CLI Layer, CRITICAL/IRON), mirrored by CLAUDE.md "Plugin Abstraction Principle / decoupling invariant" and docs/PLUGIN-ABSTRACTION-PRINCIPLE.md.
**Scope:** Does any hook / MCP / bundled script / prompt-element call `/api/` or `:23000` directly instead of routing through the frozen `aimaestro-*.sh` / `amp-*.sh` / `aid-*.sh` CLI layer? Do those CLIs correctly hold the API calls while skills/commands stay API-free?

## Verdict at a glance

| Surface | Verdict |
|---|---|
| Frozen CLI layer (`amp-*.sh`, `aimaestro-*.sh`, `agent-*.sh`, `aid-*.sh`) holds the API calls | ✓ COMPLIANT |
| Prompt-elements (commands/skills under `plugins/amp-messaging/`) free of `/api/` syntax | ✓ COMPLIANT |
| The hook intermediary `aimaestro-hook.sh` exists and is the designated API boundary | ✓ COMPLIANT |
| **Core hook `scripts/ai-maestro-hook.cjs` routes through that intermediary** | ✗ **GAP — calls `/api/` directly, 6 sites, never shells out** |
| In-repo single canonical copy of each API-touching script (signing-readiness) | ◐ PARTIAL — `amp-*.sh` byte-forked into `plugins/amp-messaging/scripts/` |

Net: the decoupling model is **structurally sound at the script layer** — the only code that touches the API is the CLI/script layer (R23.2 ✓), and the plugin's `.md` elements are clean (R23.1 ✓ for prompt-elements). There is **one confirmed hard violation**: the core plugin's own hook (`ai-maestro-hook.cjs`) bypasses the very intermediary (`aimaestro-hook.sh`) that was purpose-built to be its API boundary.

---

## Finding 1 (HOT) — `ai-maestro-hook.cjs` bypasses the frozen CLI; calls `/api/` directly. Violates R23.1 / R23.3 / R23.5.

**Evidence (verified by reading the file):**

`scripts/ai-maestro-hook.cjs` makes 6 direct calls to `http://localhost:23000/api/...` and **never** shells out to `aimaestro-hook.sh` (no `child_process` / `spawn` / `exec` / `execFile` anywhere in the file):

- `:60` `fetch('http://localhost:23000/api/agents')` — `broadcastStatusUpdate` cwd→agent resolve
- `:79` `fetch('http://localhost:23000/api/sessions/activity/update', {POST})` — status broadcast
- `:142` `fetch('http://localhost:23000/api/agents')` — `sendMessageNotification` resolve
- `:155-156` `fetch('http://localhost:23000/api/sessions/<tmux>/command', {POST})` — inject message into tmux
- `:182` `fetch('http://localhost:23000/api/agents')` — `checkUnreadMessages` resolve
- `:212-213` `fetch('http://localhost:23000/api/messages?agent=...&box=inbox&status=unread')` — unread count

This is an explicit-text violation of:

- **R23.1** ("No plugin element — skill, agent, command, **HOOK**, MCP config/server, bundled script — may call the server API (`/api/…`) directly").
- **R23.3** (which names this exact file as the example of correct behaviour: "`ai-maestro-hook.cjs` is a thin shim over `aimaestro-hook.sh`").
- **R23.5** ("No element-level exception — not even the core `ai-maestro-plugin`").
- CLAUDE.md:1008 ("The core plugin's hook (`ai-maestro-hook.cjs`) goes through `aimaestro-hook.sh` exactly like every other plugin's elements").
- docs/PLUGIN-ABSTRACTION-PRINCIPLE.md:52 (same statement).

**The intermediary already exists and is unused.** `scripts/aimaestro-hook.sh` was written specifically to BE this hook's API boundary. Its header (`scripts/aimaestro-hook.sh:8-14`) states the design verbatim: hooks "BELONG in the plugin … but a plugin must NEVER call the server API directly … the hook is split in two: PLUGIN side: a thin `ai-maestro-hook.cjs` that … shells out to THIS script (no `fetch`, no `:23000`, no `/api/...`)." It exposes exactly the three operations the `.cjs` needs:
- `activity --cwd <dir> [flags]` → POST `/api/sessions/activity/update` (`scripts/aimaestro-hook.sh:108-143`)
- `notify --cwd <dir> --message <text>` → POST `/api/sessions/<tmux>/command` (`:145-166`)
- `check-messages --cwd <dir> [--json]` → GET `/api/messages?…&status=unread` (`:168-192`)

So the ai-maestro side of R23.3 is **done**; the only missing work is rewriting the `.cjs` to call it.

**Severity — HIGH (not merely cosmetic): the divergence is an exploitable wrong-target prompt-injection.** The `.cjs` cwd→agent matcher (`:64-71` and `:190-204`) matches in BOTH directions, including `agentWd.startsWith(cwd + '/')` (`:69`, `:201`) — i.e. it matches when the agent's workdir is a child of `cwd`, so `cwd === $HOME` matches *every* agent under `~/agents/`. The intermediary deliberately omits that branch — `aimaestro-hook.sh:70` matches only `$cwd | startswith($wd + "/")` (cwd at-or-below the agent), and its header (`:26-30`) warns this exact parent-match "caused cross-session prompt-injection when cwd was $HOME." Because `sendMessageNotification` (`:155`) POSTs an attacker-influenceable message string into a tmux session via `/command`, the parent-match can inject a notification into the WRONG agent's terminal. Routing through the CLI both decouples AND removes the injection path. Hence severity HIGH on real exploitability, even though `server_enforced` blocks pure authorization escalation.

**Ownership — BOTH.** The dev/source copy of the hook lives here at `scripts/ai-maestro-hook.cjs`, but no installer in THIS repo wires it up (`grep` of `install*.sh` → none). The actually-installed copy ships from the `ai-maestro-plugin` repo (CLAUDE.md "3-Repo Split": the core plugin's only hook script is `scripts/ai-maestro-hook.cjs`). The fix must land in BOTH: (a) ai-maestro — rewrite the source `.cjs` (the intermediary it needs is already present), and (b) ai-maestro-plugin — mirror the rewrite and republish, since that is the binary users actually run. Coordinate the plugin-side change via GitHub (do NOT edit the plugin repo from here).

**Already tracked.** `design/proposals/TRDD-20260616_233854+0200-c94c60e9-script-ssot-and-signing-readiness.md` item L1-A2 (status: proposal, approval-tier 2, severity HIGH) documents this gap and the fix (item 2: `execFile('aimaestro-hook.sh', [...])`; acceptance criterion: "`ai-maestro-hook.cjs` makes ZERO direct `fetch('…/api/…')` calls"). The line numbers it cites (60,79,140,155,182,212) match today's file modulo a 2-line drift (140→142). The proposal is still in `design/proposals/` (not yet approved/planned), so the violation is live.

**Fix sketch:** rewrite the three `.cjs` API paths to `execFile('aimaestro-hook.sh', ['activity'|'notify'|'check-messages', '--cwd', cwd, …])` fire-and-forget; delete the in-`.cjs` cwd→agent resolver (and with it the parent-dir match) so the single authoritative match rule lives only in the CLI. Net: zero `fetch`/`:23000`/`/api/` in the `.cjs`, decoupling restored, injection path closed. Mirror to the `ai-maestro-plugin` repo and republish.

---

## Finding 2 (LOW, PARTIAL) — `amp-*.sh` byte-forked into the in-repo vendored plugin tree (adjacent to decoupling: two canonical copies of API-touching code).

**Evidence:** `plugins/amp-messaging/scripts/{amp-helper.sh, amp-send.sh, amp-init.sh, …}` exist alongside `scripts/amp-*.sh`. The same proposal (item L1-A1) reports `scripts/amp-helper.sh` (73 293 B) vs `plugins/amp-messaging/scripts/amp-helper.sh` (32 615 B) DIFFER (~40 KB drift). Both copies are script-layer (so both correctly *hold* their API calls — this is NOT a direction-of-coupling violation), but having two divergent canonical copies of every API-touching AMP executable means there is no single CLI implementation to keep frozen, which weakens the "one interface to keep stable" guarantee R23 rests on and blocks a content-hash signer (L1-A1).

**Severity LOW** for the decoupling dimension specifically (no element reaches the API the wrong way; the elements' `.md` files are clean). It is a maintainability/SSOT and signing-readiness concern. **Owner: ai-maestro** (collapse to one canonical `amp-*.sh` tree; installer copies/symlinks from it). Tracked by the same proposal.

---

## What is COMPLIANT (verified, not assumed)

- **Script layer correctly owns all API access (R23.2 ✓).** Counting `/api/`+`:23000` hits per file, every hit lives in `scripts/{amp-*,aimaestro-*,agent-*,aid-*,list-agents,index-all-agents,*install*,test-*}.sh` — i.e. the frozen CLI layer that R23.2 designates as the sole API-touching code. No TypeScript service, no React component is the "wrong" side of this — those are the server itself, which is allowed.
- **Prompt-elements are API-free (R23.1 ✓ for skills/commands).** `grep -rnE '/api/v?[0-9]?/?[a-z]'` over `plugins/**/*.md` returns nothing; the vendored `plugins/amp-messaging/{commands,skills}/*.md` carry no endpoint syntax. They reference the CLI by name, per the principle.
- **The hook intermediary is correctly designed (R23.3 ✓ on the ai-maestro side).** `aimaestro-hook.sh` is a clean, bounded (`--max-time`), auth-aware (`get_auth_args` + optional `X-Sudo-Token`) wrapper exposing exactly the three ops the hook needs. It is the correct boundary; the only problem is that the `.cjs` does not use it yet (Finding 1).
- **No MCP server in-repo couples to the API.** The only `.mcp.json` files found are test fixtures / janitor state, not shipped plugin MCP servers calling `/api/`.

---

## Cross-checks / caveats

- I read `scripts/ai-maestro-hook.cjs` (all 537 lines), `scripts/aimaestro-hook.sh` (all 202 lines), R22–R28 of `docs/GOVERNANCE-RULES.md`, and the c94c60e9 proposal — every cited line was opened, not inferred from a bare grep.
- The `.cjs` copy in THIS repo is the dev source; the runtime copy ships from `ai-maestro-plugin`. I confirmed no installer here references the `.cjs`. Hence owner=both for Finding 1.
- This dimension is decoupling-direction only. The proposal's items L1-A3 (helper SSOT erosion: 4 base-URL env names, duplicate `_api()`, inline auth-arg builds) are real but are CLI-internal consolidation, not a plugin→API direct-call, so they are out of scope here (noted for completeness, not re-reported).
