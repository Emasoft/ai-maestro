# TRDD-903B7A20 REMAINING item: "#45 `presence` verb (aimaestro-agent.sh modules)" — VERIFIED ALREADY LANDED

Date: 2026-09-25 · Branch: fix/pillar-cli-issues-165-167 · Deliverable type: verification note (no code needed)

## Verdict

**PRESENT and matching the issue's ask.** The card's REMAINING list (TRDD-20260620_231518+0200-903b7a20,
STATE block line ~520) names this as a BOUNDED/mechanical item, but the verb was implemented and the
issue closed on 2026-07-12. No code was written; nothing in the working tree was touched.

## Evidence — the issue's exact ask vs. what shipped

Issue Emasoft/ai-maestro#45 (CLOSED 2026-07-12T07:36:10Z) asks, verbatim:

> **presence** — wraps `GET /api/users/me/presence` (+ `POST /api/sessions/me/user-input`). Used by
> `amama-presence-tracker` to compute the user's availability state (clock-anchored). **Clear gap — no verb exists.**

| #45's requirement | Status | Where |
|---|---|---|
| `presence` verb on aimaestro-agent.sh | DONE | dispatch arm `scripts/aimaestro-agent.sh:187` (`presence) [ "$mode" != run ] || cmd_presence "$@"`); help header line 25; listed by `--capabilities` (measured) |
| wraps `GET /api/users/me/presence` | DONE | `cmd_presence()` at `scripts/agent-commands.sh:256-273` — curls `${api_base}/api/users/me/presence`, prints JSON verbatim, exit 1 on empty response |
| `+ POST /api/sessions/me/user-input` | DONE | `cmd_session_user_input` at `scripts/agent-session.sh:277-284` — subcommand `session user-input` (`agent-session.sh:31`), POSTs `/api/sessions/me/user-input`. Both halves of the issue are covered |
| server endpoint exists | DONE | `app/api/users/me/presence/route.ts` (GET; returns `last_user_input_epoch` + `server_now_epoch`), `lib/user-presence.ts` |
| used by amama-presence-tracker (R23 frozen-CLI decoupling) | OUT OF SCOPE for this repo | the consumer lives in the AMAMA plugin repo; the CLI-side gap is closed |

## Provenance

Landed in commit `328168422` — "feat(cli): add aimaestro-agent.sh `presence` frozen verb — completes #45 (TRDD-fb75c4d1)"
(found via `git log -S cmd_presence -- scripts/agent-commands.sh`). Issue state: CLOSED 2026-07-12T07:36:10Z.

## Verification performed (2026-09-25)

1. **Verb registered in the one dispatch table** — `presence` arm present, `dispatch check`/`validate`/`run`
   all read the same case (TRDD-T3FXA0Y0 one-verb-list invariant). `bash scripts/aimaestro-agent.sh
   --capabilities` lists `presence` (measured against a fake API).
2. **End-to-end smoke** — fake HTTP server on 127.0.0.1:23499 (`AIMAESTRO_API_BASE`), `bash
   scripts/aimaestro-agent.sh presence` returned
   `{"last_user_input_epoch": 1758800000, "server_now_epoch": 1758800123}` with `exit=0` (measured).
   Output shape matches the route's documented response contract (route.ts header comment).
3. **Syntax gate** — `bash -n scripts/aimaestro-agent.sh` → OK (measured).
4. **shellcheck** — ran on `scripts/aimaestro-agent.sh`: clean, zero findings (measured).
5. **No repo tests target the CLI presence verb** — `tests/` has no `cmd_presence`/`presence` CLI test;
   only `tests/unit/aimaestro-agent-ctrl-c.test.ts` touches the script family (Ctrl-C trap, unrelated).
   Consistent with the card's note that shell verbs are verified by smoke, not vitest.

## Caveats

- `cmd_presence` takes no flags other than `-h|--help` — it does not support a `--set`/POST shape; the
  POST half of the issue lives under `session user-input` instead. That split matches how the script
  namespaces write ops under `session`, and the issue's wording ("+ POST …") reads as "both endpoints
  reachable via the frozen CLI", which is satisfied.
- Auth: the endpoint is session-cookie/AID_AUTH gated (`route.ts`); the smoke test passed unauthenticated
  against a fake server by design. No live-server check was made (out of scope for a bounded verify item;
  the route+verb pair was already live-verified when #45 closed).
