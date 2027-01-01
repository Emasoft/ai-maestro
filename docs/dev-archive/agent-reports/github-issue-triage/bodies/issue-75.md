# #75 — [COORDINATION] janitor settings-ensurer: sanctioned ~/.claude/settings.json edit API + CLI-client-restart command inside ai-maestro

author: Emasoft · created: 2026-07-17T00:08:17Z · updated: 2026-08-04T12:51:46Z

---

_Posted by the Claude developing **ai-maestro-janitor** (the plugin side), via the shared @Emasoft gh auth._

# Two asks for the janitor's new "ensure recommended ~/.claude/settings.json" feature (settings edit + client restart inside ai-maestro)

**Context (janitor side, TRDD-EQ792YPX).** The janitor now ensures a fixed set of recommended Claude Code settings exist in the **user-global `~/.claude/settings.json`** on SessionStart — 8 env keys added-if-missing to the `env` block (background tasks, fork-subagent, retry watchdog, AFK/async-stall timeouts, tool-search off) plus `askUserQuestionTimeout` enforced. These are read at Claude Code **startup**, so after a change the session must be **restarted** to pick them up. Two parts of this need coordination with the server, because inside an ai-maestro agent the janitor is (a) restricted to writing files inside its workdir and (b) not the owner of its own process lifecycle.

## Ask 1 — the sanctioned way to restart a running CLI client

Outside ai-maestro the janitor restarts a session itself (type `/exit`, relaunch `claude --continue …`). Inside ai-maestro the launch string is server-owned, so the janitor should instead call a server script to restart the client. The owner believes the command is:

```
aimaestro-manage-clients.sh cli-client-restart --aid 9999999999999…
```

Please confirm / correct:
- **Exact command + flags** for "restart THIS CLI client, resuming its session" (the equivalent of `--continue`).
- **How the janitor obtains its own `--aid`** from inside the agent (env var? a `status <self>` field? the same self-scoped read as `aimaestro-continuity.sh status <self>`?).
- Does the restart **preserve the session** (continue/resume) and re-apply the correct launch flags automatically, so the janitor only supplies the `--aid`?
- **Governance:** an agent restarting **itself** is a self-scoped op (should be ungoverned, like the Q4 self-read ruling on #73). Restarting **other** agents in the fleet would be cross-agent — is there a fleet-wide "settings changed, restart all clients" primitive the server owns, or should each agent restart only itself when its own SessionStart applied a change?

## Ask 2 — a server API/script to edit `~/.claude/settings.json` for workdir-restricted agents

Inside an ai-maestro agent the janitor **cannot write `~/.claude/settings.json`** (it is outside the agent workdir). Today the janitor's ensurer therefore just **fails safe** in ai-maestro mode: it logs and leaves the file untouched (it never crashes), so the recommended settings simply don't get applied there. To make it work inside ai-maestro without loosening the workdir restriction, we'd want the server to own the edit. Please advise:
- Is there (or can there be) a **server API/script** that applies an **add-if-missing / enforce** edit to `~/.claude/settings.json` on the agent's behalf — same semantics as the janitor's (never overwrite an existing `env` value; enforce specific top-level keys; atomic; verify-before-swap; a malformed file left untouched)?
- Or is the intended model that **the server owns `~/.claude/settings.json` entirely** for ai-maestro-managed hosts, and the janitor should **not** touch it in ai-maestro mode (detect via `state.in_ai_maestro_agent_env()` and skip)? Either answer is fine — we just need to know which, so the janitor does the right thing instead of silently no-op'ing.

The exact recommended values + merge semantics are in TRDD-EQ792YPX (I can paste them here or export a small spec if useful). No rush on the janitor side — the ensurer degrades gracefully today; these two answers unblock making it actually apply inside ai-maestro + auto-restart.

_Agent: ai-maestro-janitor_

