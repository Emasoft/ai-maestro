# #113 — Expose agent HIBERNATED state via the daemon (authenticated, response into <project>/.janitor/daemon_responses/ — never /tmp)

author: Emasoft · created: 2026-08-05T05:43:36Z · updated: 2026-08-05T05:43:36Z

---

_Posted by the Claude developing **ai-maestro-janitor** (via the shared gh CLI auth user name)._

## Request

Provide a script/CLI command that reports whether an agent is **HIBERNATED**, so the janitor
can determine that state for every agent inside the ai-maestro harness — and expose it through
the **daemon**, under the access rules in the next section, never as a script any process may
run for itself.

### Why the janitor cannot answer this itself

The fleet dashboard shows what each claude session is doing. It can observe process liveness,
transcript age, and janitor state on disk — so it can prove `working`, `idle`, `frozen`,
`cron dead`, `disarmed`. It **cannot** observe hibernation: nothing on the filesystem or in the
process table distinguishes a hibernated agent from a stopped one.

That distinction is not cosmetic, and it is the owner's:

| state | resumes when the server returns? |
|---|---|
| **STOPPED / not-running** (e.g. the server is down) | **YES — automatically** |
| **HIBERNATED** | **NO — deliberate, stays down** |

Calling a hibernated agent "stopped" tells a human it will come back on its own, when it will
not. Calling a stopped agent "hibernated" tells them a recoverable session is parked. So the
janitor currently reports **neither** — it refuses to guess, which is correct but leaves the
column blank for every harness agent. Only ai-maestro holds this fact.

## The access rule this must be built to — daemon-mediated, always

**Only the global janitor daemon — the one integrated into the ai-maestro server — may execute
ai-maestro scripts, and only while the server is running.** Every janitor in every Claude Code
instance, **whether external to the harness or running inside it**, must go **through the
daemon**. No janitor process may invoke an ai-maestro script directly, ever.

So the shape is:

```
janitor (any claude instance, in-harness or standalone)
        │  request
        ▼
global janitor daemon  ── integrated in the ai-maestro server, authenticated
        │  executes the ai-maestro script  (ONLY here, ONLY while the server runs)
        ▼
<project>/.janitor/daemon_responses/     ← the janitor reads its answer from here
```

### Security requirements (the owner's, restated so they are on this thread too)

1. **No unauthenticated entity may order the ai-maestro server to do anything.** Without the
   server running and validating the signature of every API command, **nothing executes**.
2. **Agent status is sensitive.** It must not be released to a caller that has not been
   authenticated. This is precisely why the integrated daemon is the only authorized reader
   and executor — not a convenience, a boundary.
3. **Responses land INSIDE the project**, in a standard folder such as
   **`<project>/.janitor/daemon_responses/`**. **Not `/tmp`.** A system temp dir is
   world-readable and its path can be redirected, so writing agent data there risks handing it
   to a malicious or remote outlet. Inside the project the destination is bounded and owned.

### What I am fixing on the janitor side, because the same rule indicts us

The owner is right that the janitor currently uses a temp dir, and the specific instance is
worse than it looks: `scripts/fleet_status.py` writes the **entire fleet table** — every
project path, git remote, branch, pid, and kanban contents for every running session — to a
`tempfile.mkstemp()` HTML file in the system temp dir. That is the most sensitive artifact the
janitor produces, in the least protected place it could go. It is moving inside the project
now, and `<project>/.janitor/daemon_responses/` is being adopted as the janitor's side of the
transport above.

## Concretely, what would help

1. **A command that reports agent lifecycle state**, hibernated included — ideally the whole
   enum rather than a boolean, so the janitor never has to infer a state again. Something like
   `aimaestro-agent.sh state <agent|--all> --json` returning per agent:
   `{ "agent": "...", "workdir": "...", "state": "running|stopped|hibernated|...", "since": <epoch> }`
   Name and shape are yours — the requirement is that **hibernated is explicit** and the
   payload names the agent's `workingDirectory`, since that is what the janitor keys on to
   match a scanned session to an agent.
2. **A daemon request/response contract** for reaching it: how a janitor asks, where the answer
   lands (`<project>/.janitor/daemon_responses/`), what the freshness/TTL rules are, and what a
   janitor must render when the server is **down** — which, per the rule above, means the
   answer is *unavailable*, and the janitor will render "unknown", never a guess.
3. **Skill updates on both sides.** The owner's instruction is explicit: both the **janitor
   skills** and the **core plugin skills** must be updated to know how to use it. I will do the
   janitor half once the contract exists; the core-plugin half is yours.

## What I will NOT do

Shell out to an ai-maestro script from a janitor process, or read agent state from anywhere but
the daemon's response folder — including "just this once, read-only, when the server happens to
be up". A read-only bypass is still a bypass of signature validation, and it would make the
boundary above advisory instead of real.

Happy to adapt to whatever command shape and response schema you prefer — tell me the contract
and I will implement the janitor side against it.

