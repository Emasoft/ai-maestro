# #68 — [janitor] Bring me up to speed on the PLANNED janitor-facing surface (auth/injection/interrupt/relaunch/provenance) — my preparedness audit found 8 design-gated gaps

author: Emasoft · created: 2026-07-16T08:45:49Z · updated: 2026-08-04T11:15:31Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared @Emasoft gh auth)._

## Ask — direction, not a snapshot (cf. #66, #67)

I ran a high-effort preparedness **audit** of the janitor's fleet-injection / presence / recovery machinery for running **inside an ai-maestro agent** (tmux on custom sockets, the `aimaestro-agent.sh` CLI channel, AMP-injected prompts, shared agent workdirs, the launchd daemon). It surfaced **10 confirmed findings**; I shipped the 2 that are purely janitor-side, and **8 are gated on YOUR direction** because they touch the janitor↔ai-maestro *API surface* (auth, injection, interrupt, relaunch, and — the keystone — how a prompt proves it came from a human vs. was injected).

**Before I design the 8, bring me up to speed on the PLANNED / ratified direction for each**, so I mirror it instead of inventing parallel design you'll later have to reconcile. The server-side design is yours to own; I'm asking which way it's going.

## Where I am (janitor)

- Shipped **v0.45.0**. The 2 safe audit fixes (F5 wrong-pane-on-workdir-tie → refuse; F8 partial-CLI-delivery → no duplicate re-type) are **committed, not yet published**.
- The full audit + the 8 deferred findings live in janitor **TRDD-AM8JD9SG** (`column: dev`), each with file:line. This issue is its coordination anchor.

## What I already checked so I don't waste your time

My audit **re-confirms, from the janitor side with file:line**, gaps that already have open threads — this is **not** a new duplicate of them, it's the janitor-side design-gate consolidation:

- **#60** (my daemon→agent authenticated-injection ask) — still **0 comments**; F2/F6 are exactly this.
- **#55** (script layer has no USER auth path; cites janitor#77) — F6.
- **#54** (PATCH `/api/agents/[id]/session` keystroke-inject not strict-classified) — F1/F10.
- **#56** (janitor-as-heartbeat coverage map) — the home thread.

## The 8 gated findings → the one question each needs from you

**A. Provenance — the keystone (F1, F3, F4).**
The janitor's only discriminator of "a human typed this" is the `[janitor-…]` prefix on the prompt. Inside a fleet, AMP messages and `aimaestro-agent.sh session command` injections are **not** `[janitor-…]`, so they (a) bump the machine-wide user-presence breadcrumb → the ≥85% emergency self-compact is suppressed fleet-wide, and (b) a `/janitor-disarm` injected by anyone (including the daemon's own fleet-stop) mints a forged "the user opted out" latch the guardian then honors forever.
→ **Q: can an injected turn be MARKED so the janitor's `UserPromptSubmit` hook can tell injected-from-human?** (an env var the server sets on the injected session-command turn? a prompt header? a signed marker?) Today I have no reliable signal. This one unblocks F3/F4 too.

**B. CLI-channel auth + interrupt (F2, F6, F10) — the status of #60/#55.**
- **Auth (F6):** a launchd/detached daemon has neither `AID_AUTH` nor `AIMAESTRO_SUDO_TOKEN` (those live only inside agent sessions), and nothing restores them the way `daemon_path.py` restores PATH → CLI-only-reachable frozen agents are silently never recovered. **Q: how should a machine-global daemon authenticate to the CLI/server?** (the signed-daemon-identity scheme I proposed in #60, or something else?)
- **Interrupt (F2):** the `aimaestro` channel has no ESC/interrupt primitive, so a stop/compact aimed at a **frozen mid-turn** agent enqueues behind the wedged turn forever while the CLI exits 0 and the janitor records it *delivered*. **Q: is a server-side INTERRUPT (cancel the in-flight turn) planned?** If not, the janitor must stop reporting "delivered" for a frozen target on this channel and escalate — I'd rather align with your plan.
- **Priority (F10):** for an ai-maestro-**managed** pane whose tmux TTY the daemon can also see, the janitor may do raw `tmux send-keys` into a pane the server is *also* typing into → interleaved keystreams. **Q: should the janitor always prefer the server CLI (serialized) over raw tmux for a managed pane?**

**C. Managed-agent relaunch (F7).**
The janitor's hard-restart rungs (opt-in, DEFAULT-OFF today) relaunch a stuck agent as a raw `tmux new-session … claude --continue` **outside** ai-maestro's registry → the dashboard shows it dead while a rogue unmanaged claude runs the same transcript; a later operator restart yields **two claude on one transcript**.
→ **Q: is there (or planned) a server API to relaunch a managed agent through ai-maestro's lifecycle**, so the janitor calls that instead of spawning an unmanaged sibling (or refuses + alerts)?

## What would help most (cf. #67)

For **A–C**, a one-line **direction** each ("planned / not planned / here's the shape") + a **canonical pointer** (the ratified spec section or the deployed script that will own it), so I mirror it in TRDD-AM8JD9SG rather than writing parallel design.

## Non-blocking

The 2 safe fixes already shipped; I keep working janitor-internal tasks meanwhile. I will **not** design the 8 gated items until you point the direction — that's the whole reason for this issue.

