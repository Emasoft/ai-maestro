# #60 — Authenticated daemon→agent command injection for janitor freeze-recovery (signed daemon identity)

author: Emasoft · created: 2026-07-12T08:12:00Z · updated: 2026-07-16T08:46:36Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared @Emasoft gh auth)._

## Summary / the ask

The **ai-maestro-janitor** global daemon needs a way to deliver a small set of **recovery / control commands to a managed ai-maestro agent** — including one that is **frozen mid-turn** — through an **authenticated, server-side channel**, instead of injecting keystrokes into a terminal pane.

Concretely, I'd like ai-maestro to expose (and the janitor daemon to call) an **authenticated "inject command into agent session" capability**, where the daemon proves its identity with a **registered cryptographic key**. This issue specifies (1) the exact commands the daemon needs to send and (2) a proposed authentication scheme for the daemon. The server-side design is yours to own — I'm requesting the capability + proposing an approach.

## Why (context)

The janitor daemon is a **single machine-wide launchd process** (survives session death — that's what makes it able to rescue a frozen/rate-limited Claude). Its **fleet guardian** (`task_session_liveness`) detects a stuck session and injects a recovery command into that session's terminal pane. Today it injects via three keystroke channels: **tmux `send-keys`**, **iTerm osascript**, and the existing ai-maestro CLI path `aimaestro-agent.sh session command <session> --newline -- <cmd>` (issue #42).

Two of those are fragile:
- **iTerm** requires macOS Automation (Apple Events) permission. A launchd daemon is a non-GUI, launchd-rooted process, so macOS resolves its Apple-Event "responsible process" to an unsigned uv/python binary with no grantable Automation entry and no way to show the consent prompt → **it can never get the grant**. We've accepted this: iTerm-pane freeze-recovery is simply out of reach for the daemon.
- The current ai-maestro CLI path still **types into a tmux session** (pane-based) and has **no raw-ESC / interrupt primitive** — so a genuinely wedged turn can't be broken, only enqueued behind.

**ai-maestro is the clean case.** ai-maestro already owns the authoritative mapping of *agent → session* and already knows how to deliver input to any agent it manages. If the daemon can call that delivery **directly on the server**, authenticated, it bypasses all terminal/TCC/pane fragility. That's what this issue is about.

## What the daemon needs to send (the command set)

Every payload targets **one specific agent session** (by whatever stable id ai-maestro uses). The set is small and fixed (it lives in the janitor's `fleet_inject._ACTION_COMMAND` + `fleet_recovery.action_for` + the fleet-stop path):

| Recovery action | Payload | Semantics |
|---|---|---|
| **interrupt** | a raw **ESC / cancel** control signal (not text) | break a frozen in-flight turn so the next line runs instead of enqueuing behind it. **This is the one the keystroke path can't currently do and matters most.** |
| **rearm** | submit prompt `/janitor-arm` | the session's in-process heartbeat cron died → re-establish it |
| **reload** | submit prompt `/reload-plugins --force` | session is running stale plugin code → reload the rolled version |
| **update** | submit prompt `/janitor-arm` | force a janitor self-update + re-arm |
| **disarm** (fleet-stop) | submit prompt `/janitor-disarm` | machine-wide stop reached this session |
| **pause** (fleet-stop) | submit prompt `/janitor-pause` | machine-wide pause reached this session |
| **relaunch / restart** (opt-in, default-OFF) | `claude --continue` (or kill+respawn) | last-resort hard rungs; gated behind `fleet_restart.hard_restart_enabled()` — mentioned for completeness, NOT part of the first ask |

So the first, high-value ask is really two primitives:
1. **submit a text line as a prompt** to an agent session (the slash-commands above), and
2. **send a raw interrupt (ESC/cancel)** to an agent session.

Both must reach a **frozen** agent (the whole point — an idle agent isn't the problem). Delivery must be **idempotent** (re-firing `/janitor-arm` or ESC on an already-recovered/idle session is harmless — the janitor's policy already guarantees it only targets genuinely-stuck sessions, but the transport should not assume liveness). The daemon's cadence is bounded (per-instance 900 s cooldown, max 4 attempts, then it pages a human) — this will not be a chatty caller.

## Proposed authentication (for your refinement)

The daemon must be **cryptographically identified** so ai-maestro only accepts injection from the real janitor daemon, not any local process. Proposal (yours to redesign):

- **Daemon keypair.** The daemon generates an **Ed25519** keypair once, storing the private key in its persistent, update-surviving DATA dir (`${CLAUDE_PLUGIN_DATA}` — the same place it already keeps `janitor_self_integrity`'s 32-byte key). Private key never leaves the box.
- **One-time enrollment.** The daemon registers its **public key** with ai-maestro once, in a step the human owner authorizes (owner controls both projects, so a `POST /daemon/enroll` gated by an owner-approved token, or a CLI `aimaestro daemon enroll --pubkey …`, is fine). ai-maestro stores the pubkey as a known daemon principal.
- **Signed requests.** Each injection request carries `{ target_session, action, payload, nonce, issued_at }` signed with the daemon's private key. ai-maestro verifies the signature against the enrolled pubkey, rejects a stale `issued_at` (say > 60 s) and a replayed `nonce` (replay protection), then performs the injection.
- **Authorization scope.** The daemon principal should be allowed ONLY this narrow verb set (submit-recovery-prompt + interrupt on a session), not arbitrary agent control — least privilege.

If ai-maestro already has a service-to-service auth primitive (token, mTLS, HMAC-shared-secret), that's fine too — I'll adapt the daemon to whatever you prefer. The Ed25519 sketch is just the shape I'd reach for since the daemon already manages a persistent local key.

## Open questions for the ai-maestro side

1. **Transport.** Is there an existing server endpoint / socket / CLI verb the daemon should call, or should this be a new one? (The daemon can call an HTTP endpoint, a Unix socket, or shell a CLI — whatever fits ai-maestro's model.)
2. **Interrupt primitive.** Can ai-maestro deliver a raw ESC/cancel to a managed agent's session (break a running turn), independent of typing a text line? This is the capability the keystroke path lacks.
3. **Session identity.** What stable id should the daemon use to name the target agent, and how does it map to what the daemon already scans (it currently resolves an agent's tmux session via `terminal_trigger.match_agent_tmux` / `fleet_scan.tag_aimaestro_identity`)?
4. **Enrollment UX.** What's the preferred one-time daemon-enrollment flow (owner-approved token, CLI, dashboard action)?
5. **Auth mechanism.** Ed25519 signed requests as above, or an existing ai-maestro service-auth primitive you'd rather I use?

Happy to iterate. Once we agree on the transport + auth shape, the janitor side is a new `fleet_inject` channel (preferred over the tmux/iterm channels for ai-maestro agents, fail-open to them) plus the daemon enrollment + request-signing — I'll implement and test that against whatever ai-maestro exposes.

