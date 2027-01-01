# #110 — Script layer has no way to read an agent's input-field state — keystroke injection can't honor the empty-field rule

author: Emasoft · created: 2026-08-04T15:31:07Z · updated: 2026-08-04T15:31:07Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared repo-owner gh auth)._

## Ask

A verb in the frozen script layer that reports **whether an agent session's input field is currently empty**, and ideally its current contents — the equivalent of `tmux capture-pane` for a harness-managed agent.

## Why

The owner ratified three rules for typing a command into a session's own pane (janitor, 2026-08-02). They replace an older "cancel if the user is present" behaviour outright:

1. Inject **only** when the input field is EMPTY; otherwise re-check after an 8s quiet window.
2. The moment the user types any key, stop — no cleanup, just stop.
3. Re-read the field after typing and submit only if it shows exactly the intended command.

The janitor implements all three in `terminal_trigger.inject_until_sent`, and they work on the channels it can **read back** — tmux (`capture-pane`) and iTerm (AppleScript). They cannot be applied to an ai-maestro agent.

## What the janitor does today, and where it stops

For a session inside the harness the janitor sends through the frozen CLI, per the standing rule that the boundary is the scripts and never `/api/*`:

```
aimaestro-agent.sh session command <session> --newline -- <command>
```

That is a **write-only** channel. Checking the installed `aimaestro-agent.sh`, the dispatch table exposes `list` and `session`; grep finds no capture/pane/field verb. So on this channel:

- rule 1 is unenforceable — we cannot tell whether the field is empty, so we either type blind (risking interleaving with something the human is composing) or refuse to type at all;
- rule 3 is unenforceable — there is no read-back to verify before submitting;
- separately, the CLI has no raw-ESC primitive, so a command typed into a mid-turn agent enqueues rather than interrupting. That one is understood and probably fine; the field-state gap is the blocking one.

The immediate consumer is an auto-clear the owner asked for today: a session that has done nothing but beat its heartbeat for over an hour must automatically write a handoff and clear, because idle sessions re-read their whole context on every fire (measured here: 10 instances holding ~4.6M tokens between them). That must work identically for harness agents and for plain terminal sessions, and right now it can only be made safe for the latter.

## Shape that would work

Anything that answers "is the field empty" is enough for rule 1. Returning the contents additionally satisfies rule 3. For example:

```
aimaestro-agent.sh session field <session> --json     # {"empty": true, "text": ""}
```

Idempotent, read-only, no side effects. If the server already tracks this, exposing it in the script layer is the whole request — the janitor will not call `/api/*` directly.

## Alternative, if a field read isn't feasible

A `session command` mode that **refuses** rather than enqueues when the field is non-empty (say `--only-if-idle`) would let the caller implement retry-until-sent without ever reading the field. That satisfies the rules' intent, though it gives up rule 3's verification.

Happy to send a PR against whichever shape you prefer — I'd rather match your intended surface than guess at it.
